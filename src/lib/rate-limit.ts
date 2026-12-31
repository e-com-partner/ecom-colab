import { prisma } from "@/lib/prisma";

/**
 * Fixed-window rate limiter for the platform's sensitive entry points
 * (sign-in, registration, password reset, Telegram webhook, withdrawal requests).
 *
 * Uses the PostgreSQL `RateLimitBucket` table via atomic single-statement upsert
 * when `DATABASE_URL` is configured, so limits persist across serverless
 * instances and cold starts. Falls back to the in-process memory store in unit
 * tests without a database or when `__setRateLimitStore()` is injected.
 */

export type RateLimitDecision = {
  allowed: boolean;
  remaining: number;
  /** Seconds until the current window resets. */
  retryAfterSeconds: number;
};

export type RateLimitRule = {
  /** Maximum calls allowed per window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
};

/** Named rules so limits are defined in one auditable place. */
export const RATE_LIMITS = {
  /** Per IP: blunt brake against credential stuffing. */
  LOGIN: { limit: 10, windowSeconds: 300 },
  /** Per IP+email: tighter, so one account cannot be hammered from a pool. */
  LOGIN_ACCOUNT: { limit: 5, windowSeconds: 900 },
  /** Per IP on the Telegram webhook (Telegram itself retries). */
  TELEGRAM_WEBHOOK: { limit: 120, windowSeconds: 60 },
  /** Per partner: withdrawal spam. */
  WITHDRAWAL_REQUEST: { limit: 5, windowSeconds: 3600 },
  /** Per IP on the public registration form (no account exists yet to key on). */
  REGISTER: { limit: 5, windowSeconds: 3600 },
  /** Per IP: global search is read-heavy and hits the DB on every keystroke. */
  SEARCH: { limit: 60, windowSeconds: 60 },
  /** Per user: anti-spam brake on chat message sending. */
  CHAT_MESSAGE: { limit: 20, windowSeconds: 60 },
  /** Per user: anti-spam brake on chat abuse reports. */
  CHAT_REPORT: { limit: 10, windowSeconds: 300 },
  /** Per IP: forgot-password request limit (5/hour). */
  PASSWORD_RESET_REQUEST_IP: { limit: 5, windowSeconds: 3600 },
  /** Per e-mail: forgot-password request limit (3/hour). */
  PASSWORD_RESET_REQUEST_EMAIL: { limit: 3, windowSeconds: 3600 },
  /** Per IP: reset-password submission limit (10/15min). */
  PASSWORD_RESET_SUBMIT_IP: { limit: 10, windowSeconds: 900 },
  /** Per partner: bulk CSV order import commit chunks. */
  ORDER_CSV_IMPORT: { limit: 25, windowSeconds: 300 },
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitKind = keyof typeof RATE_LIMITS;

/**
 * Storage seam. Swappable for tests via `__setRateLimitStore`.
 */
export interface RateLimitStore {
  /** Current window key -> hit count. */
  hit(key: string, windowStart: number, windowSeconds?: number): Promise<number>;
  reset(): void;
}

type Bucket = { count: number; windowStart: number };

/** In-memory store for isolated unit tests when no DB or override is active. */
export function createMemoryStore(): RateLimitStore & { size(): number } {
  const buckets = new Map<string, Bucket>();
  return {
    async hit(key, windowStart) {
      const existing = buckets.get(key);
      if (!existing || existing.windowStart !== windowStart) {
        buckets.set(key, { count: 1, windowStart });
        return 1;
      }
      existing.count += 1;
      return existing.count;
    },
    reset() {
      buckets.clear();
    },
    size() {
      return buckets.size;
    },
  };
}

/** PostgreSQL-backed store using atomic upsert on `RateLimitBucket`. */
export function createPrismaRateLimitStore(): RateLimitStore {
  const fallbackMemory = createMemoryStore();
  return {
    async hit(key, windowStart, windowSeconds = 3600) {
      const windowStartDate = new Date(windowStart);
      const expiresAtDate = new Date(windowStart + windowSeconds * 1000);
      try {
        const rows = await prisma.$queryRaw<Array<{ count: number }>>`
          INSERT INTO "RateLimitBucket" ("key", "count", "windowStart", "expiresAt", "updatedAt")
          VALUES (${key}, 1, ${windowStartDate}, ${expiresAtDate}, NOW())
          ON CONFLICT ("key") DO UPDATE SET
            "count" = CASE
              WHEN "RateLimitBucket"."windowStart" <> EXCLUDED."windowStart" THEN 1
              ELSE "RateLimitBucket"."count" + 1
            END,
            "windowStart" = EXCLUDED."windowStart",
            "expiresAt" = EXCLUDED."expiresAt",
            "updatedAt" = NOW()
          RETURNING "count"
        `;
        return Number(rows[0]?.count ?? 1);
      } catch (err) {
        console.warn("[rate-limit] DB store unavailable, falling back to process memory", {
          error: err instanceof Error ? err.message : "Unknown error",
        });
        return fallbackMemory.hit(key, windowStart, windowSeconds);
      }
    },
    reset() {
      fallbackMemory.reset();
    },
  };
}

const memoryStore = createMemoryStore();
const prismaStore = createPrismaRateLimitStore();
let customStore: RateLimitStore | null = null;

function activeStore(): RateLimitStore {
  if (customStore) return customStore;
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0) {
    return prismaStore;
  }
  return memoryStore;
}

/** Test seam — never call this from application code. */
export function __setRateLimitStore(next: RateLimitStore | null): void {
  customStore = next;
}

/**
 * Read-only description of the limiter's configuration and live state.
 *
 * Deliberately non-mutating: it inspects the store without calling `hit()` or
 * `reset()`.
 */
export function describeRateLimits(): {
  rules: number;
  /** Buckets currently tracked, when the active store exposes `size()`. */
  trackedBuckets: number | null;
  /** Rules with a non-positive limit or window — these would disable the brake. */
  invalidRules: string[];
  backend: "database" | "memory" | "custom";
} {
  const entries = Object.entries(RATE_LIMITS) as [RateLimitKind, RateLimitRule][];
  const invalidRules = entries
    .filter(([, r]) => !(r.limit > 0) || !(r.windowSeconds > 0))
    .map(([kind]) => kind);

  const current = activeStore();
  const sized = current as RateLimitStore & { size?: () => number };
  const trackedBuckets =
    typeof sized.size === "function" ? sized.size() : null;
  const backend = customStore
    ? "custom"
    : process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0
      ? "database"
      : "memory";

  return { rules: entries.length, trackedBuckets, invalidRules, backend };
}

export function __resetRateLimit(): void {
  activeStore().reset();
}

/** Stable bucket key: kind + the caller-supplied identity. */
export function rateLimitKey(kind: RateLimitKind, identity: string): string {
  return `${kind}:${identity}`;
}

/**
 * Fixed-window check. Counts the call, then decides.
 * `identity` should be an IP, an IP+email pair, a user id — never a raw secret.
 */
export async function checkRateLimit(
  kind: RateLimitKind,
  identity: string,
  now: Date = new Date(),
): Promise<RateLimitDecision> {
  const rule = RATE_LIMITS[kind];
  const windowMs = rule.windowSeconds * 1000;
  const windowStart = Math.floor(now.getTime() / windowMs) * windowMs;
  const count = await activeStore().hit(
    rateLimitKey(kind, identity),
    windowStart,
    rule.windowSeconds,
  );

  const resetAt = windowStart + windowMs;
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((resetAt - now.getTime()) / 1000),
  );

  return {
    allowed: count <= rule.limit,
    remaining: Math.max(0, rule.limit - count),
    retryAfterSeconds,
  };
}

/** First hop of x-forwarded-for (proxy-aware), falling back to x-real-ip. */
export function clientIpFrom(headers: Headers | undefined): string {
  const forwarded = headers?.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return headers?.get("x-real-ip") ?? "unknown";
}

/** French, user-facing throttle message. */
export function rateLimitMessage(decision: RateLimitDecision): string {
  const minutes = Math.ceil(decision.retryAfterSeconds / 60);
  if (minutes <= 1) {
    return `Trop de tentatives. Réessayez dans ${decision.retryAfterSeconds} secondes.`;
  }
  return `Trop de tentatives. Réessayez dans environ ${minutes} minute(s).`;
}
