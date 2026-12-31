import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  RETURN_COST_RULE_OPTIONS,
  resolveReturnCostRuleSelection,
  SETTING_DEFAULTS,
  SETTING_KEYS,
  type ReturnCostRule,
} from "@/modules/settings/defaults";
import { fr } from "@/lib/i18n/dictionaries/fr";
import { en } from "@/lib/i18n/dictionaries/en";
import { ar } from "@/lib/i18n/dictionaries/ar";

const mockedLocale = { value: "fr" as "fr" | "en" | "ar" };

vi.mock("@/lib/i18n", () => ({
  useI18n: () => ({
    locale: mockedLocale.value,
    dict: mockedLocale.value === "ar" ? ar : mockedLocale.value === "en" ? en : fr,
  }),
}));

vi.mock("@/app/(admin)/parametres/commission/actions", () => ({
  saveCommissionSettings: vi.fn(),
}));

describe("system settings defaults", () => {
  it("has a default for every declared setting key", () => {
    for (const key of Object.values(SETTING_KEYS)) {
      expect(SETTING_DEFAULTS[key]).toBeDefined();
    }
  });

  it("defaults settlement period to 48 hours", () => {
    expect(SETTING_DEFAULTS[SETTING_KEYS.SETTLEMENT_PERIOD_HOURS]).toBe(48);
  });

  it("defaults minimum withdrawal to 100 DT", () => {
    expect(SETTING_DEFAULTS[SETTING_KEYS.MIN_WITHDRAWAL_AMOUNT]).toBe(100);
  });

  it("defaults return cost rule to SHARED_4_DT (approved business rule)", () => {
    const rule: ReturnCostRule =
      SETTING_DEFAULTS[SETTING_KEYS.RETURN_COST_RULE];
    expect(rule).toBe("SHARED_4_DT");
  });

  it("resolves saved return-cost rules while falling back to SHARED_4_DT when missing or unknown", () => {
    expect(resolveReturnCostRuleSelection(undefined)).toBe("SHARED_4_DT");
    expect(resolveReturnCostRuleSelection(null)).toBe("SHARED_4_DT");
    expect(resolveReturnCostRuleSelection("")).toBe("SHARED_4_DT");
    expect(resolveReturnCostRuleSelection("UNKNOWN_RULE")).toBe("SHARED_4_DT");

    expect(resolveReturnCostRuleSelection("SHARED_4_DT")).toBe("SHARED_4_DT");
    expect(resolveReturnCostRuleSelection("REVERSE_PENDING_EARNING")).toBe("REVERSE_PENDING_EARNING");
    expect(resolveReturnCostRuleSelection("REVERSE_PLUS_DELIVERY")).toBe("REVERSE_PLUS_DELIVERY");
    expect(resolveReturnCostRuleSelection("NO_COST")).toBe("NO_COST");

    const sharedOpt = RETURN_COST_RULE_OPTIONS.find((o) => o.value === "SHARED_4_DT");
    expect(sharedOpt).toBeDefined();
    expect(sharedOpt?.labels.fr).toContain("4 DT");
    expect(sharedOpt?.labels.en).toContain("4 DT");
    expect(sharedOpt?.labels.ar).toContain("4 د.ت");
  });

  it("renders CommissionRulesForm with SHARED_4_DT fallback when unset, preserves valid saved values, and localizes FR/EN/AR labels", async () => {
    const { CommissionRulesForm } = await import(
      "@/app/(admin)/parametres/commission/commission-form"
    );

    // 1. Missing setting -> defaults selected option to SHARED_4_DT
    for (const loc of ["fr", "en", "ar"] as const) {
      mockedLocale.value = loc;
      const html = renderToStaticMarkup(
        React.createElement(CommissionRulesForm, { settings: [], canEdit: true }),
      );
      expect(html).toContain('value="SHARED_4_DT" selected=""');
      expect(html).toContain(
        RETURN_COST_RULE_OPTIONS.find((o) => o.value === "SHARED_4_DT")!.labels[loc],
      );
    }

    // 2. Saved valid rule (e.g. SHARED_4_DT or NO_COST or REVERSE_PENDING_EARNING) is preserved
    mockedLocale.value = "fr";
    const savedSharedHtml = renderToStaticMarkup(
      React.createElement(CommissionRulesForm, {
        settings: [{ key: "finance.return_cost_rule", description: "", value: "SHARED_4_DT" }],
        canEdit: true,
      }),
    );
    expect(savedSharedHtml).toContain('value="SHARED_4_DT" selected=""');

    const savedLegacyHtml = renderToStaticMarkup(
      React.createElement(CommissionRulesForm, {
        settings: [{ key: "finance.return_cost_rule", description: "", value: "NO_COST" }],
        canEdit: true,
      }),
    );
    expect(savedLegacyHtml).toContain('value="NO_COST" selected=""');
  });
});
