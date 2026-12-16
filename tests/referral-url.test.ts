import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildReferralUrl, getReferralBaseUrl } from "@/modules/referrals/service";

const canonical = "https://e-com-partner.vercel.app";
const retired = "ecom-colab.vercel.app";

beforeEach(() => {
  for (const name of ["NEXT_PUBLIC_APP_URL", "VERCEL_PROJECT_PRODUCTION_URL", "VERCEL_URL", "NEXTAUTH_URL", "AUTH_URL"]) {
    vi.stubEnv(name, undefined);
  }
});
afterEach(() => vi.unstubAllEnvs());

describe("Referral URL generation", () => {
  it("uses the new site by default", () => {
    expect(buildReferralUrl("P001")).toBe(`${canonical}/register?ref=P001`);
  });

  it("trims and encodes distinct referral codes", () => {
    expect(buildReferralUrl("  P999_PARTNER  ")).toBe(`${canonical}/register?ref=P999_PARTNER`);
    expect(buildReferralUrl("P1+P2")).toBe(`${canonical}/register?ref=P1%2BP2`);
  });

  it("uses a valid explicit public origin without trailing slashes", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "  https://partners.example.com///  ");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "e-com-partner.vercel.app");
    expect(getReferralBaseUrl()).toBe("https://partners.example.com");
    expect(buildReferralUrl("P001")).toBe("https://partners.example.com/register?ref=P001");
  });

  it("falls back from a stale explicit base to the new Vercel production domain", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", `https://${retired}/`);
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "e-com-partner.vercel.app");
    expect(buildReferralUrl("P001")).toBe(`${canonical}/register?ref=P001`);
  });

  it("ignores obsolete aliases irrespective of case or a trailing DNS dot", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", `https://${retired.toUpperCase()}./`);
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", retired);
    expect(getReferralBaseUrl()).toBe(canonical);
  });

  it("uses Vercel's production hostname when explicitly available", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "partner-project.example.com");
    expect(buildReferralUrl("P001")).toBe("https://partner-project.example.com/register?ref=P001");
  });

  it("does not share an automatic preview domain or authentication origin", () => {
    vi.stubEnv("VERCEL_URL", "private-preview.vercel.app");
    vi.stubEnv("NEXTAUTH_URL", `https://${retired}`);
    vi.stubEnv("AUTH_URL", "https://auth.example.com");
    expect(buildReferralUrl("P001")).toBe(`${canonical}/register?ref=P001`);
  });

  it.each([
    "localhost:3000", "https://localhost", "https://127.0.0.1", "http://partners.example.com",
    "https://username:password@partners.example.com", "https://partners.example.com/login",
    "https://partners.example.com/?token=x", "https://partners.example.com/#auth",
  ])("ignores public-origin override %s when unusable", (origin) => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", origin);
    expect(getReferralBaseUrl()).toBe(canonical);
  });
});
