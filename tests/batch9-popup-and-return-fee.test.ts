import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PARTNER_LANDING_CONTENT } from "@/app/devenir-partenaire/content";

describe("Batch 9 — FAQ return fee and FullscreenPopupModal portal safeguards", () => {
  it("contains the exact return fee breakdown in the refusal FAQ answer without earnings promises", () => {
    const refusalFaq = PARTNER_LANDING_CONTENT.faqs.find(
      (f) => f.question === "وإذا الحريف رفض الطلبية؟",
    );
    expect(refusalFaq).toBeDefined();
    expect(refusalFaq?.answer).toBe(
      "ما تتحسبلكش عمولة على الطلبية هذيكا. وإذا ترفضت ولا رجعت ولا تلغات بعد ما خرجت للتوصيل، فما معلوم رجوع 4 د.ت يتقسم بينك وبين المنصة حسب نسبة عمولتك في الطلبية هذيكا (مثلاً بنسبة 30٪ حصتك 1.2 د.ت)، وإذا رصيدك ما يكفيش يتخصم من أرباحك الجاية. الإلغاء قبل الشحن ما فيه حتى معلوم رجوع. وإذا كانت مأكدة بخدمة التأكيد متاعنا، معلوم التأكيد يتخصم منك.",
    );
  });

  it("renders FullscreenPopupModal via createPortal into document.body with viewport height cap, internal scroll, RTL support, and scroll lock", () => {
    const modalSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/announcements/fullscreen-popup-modal.tsx"),
      "utf8",
    );

    expect(modalSrc).toContain('import { createPortal } from "react-dom"');
    expect(modalSrc).toContain("createPortal(");
    expect(modalSrc).toContain("document.body");
    expect(modalSrc).toContain("useSyncExternalStore");
    expect(modalSrc).toContain("max-h-[calc(100dvh-2rem)]");
    expect(modalSrc).toContain("overflow-y-auto");
    expect(modalSrc).toContain("document.body.style.overflow");
    expect(modalSrc).toContain("document.documentElement.style.overflow");
    expect(modalSrc).toContain("z-50");
    expect(modalSrc).toContain('dir={isRtl ? "rtl" : "ltr"}');
    expect(modalSrc).toContain("rtl:rotate-180");
    expect(modalSrc).toContain("trackPopupDisplayedAction");
    expect(modalSrc).toContain("dismissPartnerPopupAction");
  });

  it("leaves PageTransition untouched without modifying transition wrappers", () => {
    const ptSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/ui/page-transition.tsx"),
      "utf8",
    );
    expect(ptSrc).toContain("animate-fade-up");
  });
});
