const TUNIS_TZ = "Africa/Tunis";
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type PerformancePeriodPreset = "all" | "7d" | "30d" | "month" | "custom";

function formatDatePartsInTunis(date: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TUNIS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const pick = (type: Intl.DateTimeFormatPartTypes) => {
    const raw = parts.find((p) => p.type === type)?.value ?? "0";
    return Number(raw);
  };

  const hourRaw = pick("hour");
  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: hourRaw === 24 ? 0 : hourRaw,
    minute: pick("minute"),
    second: pick("second"),
  };
}

/** Validates an explicit YYYY-MM-DD calendar date. */
export function parseCalendarDate(value: string | undefined | null): {
  year: number;
  month: number;
  day: number;
} | null {
  if (!value) return null;
  const trimmed = value.trim();
  const match = trimmed.match(DATE_RE);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/** Converts a YYYY-MM-DD 00:00:00.000 calendar midnight in Africa/Tunis to its UTC Date. */
export function tunisDayStartUtc(dateStr: string): Date | null {
  const parsed = parseCalendarDate(dateStr);
  if (!parsed) return null;
  const targetAsUtc = Date.UTC(parsed.year, parsed.month - 1, parsed.day, 0, 0, 0, 0);

  // Resolve Africa/Tunis offset dynamically using Intl (typically UTC+01:00).
  const approx = new Date(targetAsUtc);
  const inTunis = formatDatePartsInTunis(approx);
  const tunisAsUtc = Date.UTC(
    inTunis.year,
    inTunis.month - 1,
    inTunis.day,
    inTunis.hour,
    inTunis.minute,
    inTunis.second,
    0,
  );
  const offsetMs = tunisAsUtc - approx.getTime();
  const candidate = new Date(targetAsUtc - offsetMs);

  // Second pass guards against any hypothetical DST edge.
  const verifyTunis = formatDatePartsInTunis(candidate);
  const verifyAsUtc = Date.UTC(
    verifyTunis.year,
    verifyTunis.month - 1,
    verifyTunis.day,
    verifyTunis.hour,
    verifyTunis.minute,
    verifyTunis.second,
    0,
  );
  const verifyOffsetMs = verifyAsUtc - candidate.getTime();
  return verifyOffsetMs === offsetMs ? candidate : new Date(targetAsUtc - verifyOffsetMs);
}

/** Returns the exclusive UTC upper bound (next day's 00:00:00.000 in Africa/Tunis). */
export function tunisNextDayStartUtc(dateStr: string): Date | null {
  const parsed = parseCalendarDate(dateStr);
  if (!parsed) return null;
  const next = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + 1));
  return tunisDayStartUtc(formatUtcYmd(next));
}

function formatUtcYmd(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, "0");
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayTunisDateString(now: Date = new Date()): string {
  const p = formatDatePartsInTunis(now);
  return `${String(p.year).padStart(4, "0")}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function shiftTunisDateString(dateStr: string, deltaDays: number): string {
  const parsed = parseCalendarDate(dateStr);
  if (!parsed) return dateStr;
  const dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + deltaDays));
  return formatUtcYmd(dt);
}

export function getTunisMonthStartDateString(dateStr: string): string {
  const parsed = parseCalendarDate(dateStr);
  if (!parsed) return dateStr;
  return `${String(parsed.year).padStart(4, "0")}-${String(parsed.month).padStart(2, "0")}-01`;
}

/** Builds a Prisma DateTime filter (`gte` start-of-day, `lt` next-day start) in Africa/Tunis. */
export function buildTunisCreatedAtFilter(range?: {
  from?: string;
  to?: string;
}): { gte?: Date; lt?: Date } | undefined {
  if (!range) return undefined;
  const fromUtc = range.from ? tunisDayStartUtc(range.from) : null;
  const toExclusiveUtc = range.to ? tunisNextDayStartUtc(range.to) : null;
  if (!fromUtc && !toExclusiveUtc) return undefined;
  return {
    ...(fromUtc ? { gte: fromUtc } : {}),
    ...(toExclusiveUtc ? { lt: toExclusiveUtc } : {}),
  };
}

/** Resolves `/mes-performances` period preset or explicit `from`/`to` dates in Africa/Tunis. */
export function resolvePerformancePeriod(
  params: { preset?: string; from?: string; to?: string },
  now: Date = new Date(),
): {
  preset: PerformancePeriodPreset;
  from: string;
  to: string;
  createdAtFilter?: { gte?: Date; lt?: Date };
} {
  const today = getTodayTunisDateString(now);
  const cleanFrom = parseCalendarDate(params.from) ? params.from!.trim() : "";
  const cleanTo = parseCalendarDate(params.to) ? params.to!.trim() : "";

  if (params.preset === "all") {
    return { preset: "all", from: "", to: "", createdAtFilter: undefined };
  }
  if (params.preset === "7d") {
    const from = shiftTunisDateString(today, -6);
    return {
      preset: "7d",
      from,
      to: today,
      createdAtFilter: buildTunisCreatedAtFilter({ from, to: today }),
    };
  }
  if (params.preset === "30d") {
    const from = shiftTunisDateString(today, -29);
    return {
      preset: "30d",
      from,
      to: today,
      createdAtFilter: buildTunisCreatedAtFilter({ from, to: today }),
    };
  }
  if (params.preset === "month") {
    const from = getTunisMonthStartDateString(today);
    return {
      preset: "month",
      from,
      to: today,
      createdAtFilter: buildTunisCreatedAtFilter({ from, to: today }),
    };
  }
  if (cleanFrom || cleanTo) {
    return {
      preset: "custom",
      from: cleanFrom,
      to: cleanTo,
      createdAtFilter: buildTunisCreatedAtFilter({
        from: cleanFrom || undefined,
        to: cleanTo || undefined,
      }),
    };
  }
  return { preset: "all", from: "", to: "", createdAtFilter: undefined };
}

/** Formats a Date as `YYYY-MM-DD HH:mm` in Africa/Tunis for unambiguous CSV export. */
export function formatTunisDateTime(date: Date): string {
  const p = formatDatePartsInTunis(date);
  const y = String(p.year).padStart(4, "0");
  const m = String(p.month).padStart(2, "0");
  const d = String(p.day).padStart(2, "0");
  const hh = String(p.hour).padStart(2, "0");
  const mm = String(p.minute).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

/** Formats a Date as `DD/MM/YY` in Africa/Tunis without locale bidi markers so `<bdi dir="ltr">` stays clean in AR/FR/EN. */
export function formatTunisShortDate(date: Date, _intlLocale?: string): string {
  return date.toLocaleDateString("fr-FR", {
    timeZone: TUNIS_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });
}
