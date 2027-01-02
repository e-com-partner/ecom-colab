import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import {
  PARTNER_LANDING_CONTENT,
  buildRegisterHref,
  extractReferralParam,
} from "@/app/devenir-partenaire/content";

vi.mock("next-auth", () => ({
  default: () => ({
    auth: (handler: (req: NextRequest & { auth?: unknown }) => unknown) => handler,
  }),
}));

import middleware from "@/middleware";

type MiddlewareFn = (
  req: NextRequest & { auth?: { user?: { role: string } } | null },
) => Promise<Response> | Response;

const runMiddleware = middleware as unknown as MiddlewareFn;

function makeReq(urlPath: string, role?: string) {
  const req = new NextRequest(`http://localhost:3000${urlPath}`) as NextRequest & {
    auth?: { user?: { role: string } } | null;
  };
  req.auth = role ? { user: { role } } : null;
  return req;
}

describe("devenir-partenaire content and ref preservation", () => {
  it("keeps the exact Tunisian Darija texts requested", () => {
    expect(PARTNER_LANDING_CONTENT.title).toBe("ولّي شريك في E-com Partner");
    expect(PARTNER_LANDING_CONTENT.subtitle).toBe(
      "منصّة تونسية تخليك تبدا تجارتك من غير ما تشري ستوك ولا تخزّن حتى حاجة. عمولتك تصل إلى 90٪ من هامش الربح.",
    );
    expect(PARTNER_LANDING_CONTENT.ctaButton).toBe("سجّل توّا");
    expect(PARTNER_LANDING_CONTENT.howItWorksTitle).toBe("كيفاش تخدم؟");
    expect(PARTNER_LANDING_CONTENT.steps.map((s) => `${s.number}. ${s.text}`)).toEqual([
      "1. سجّل حسابك — وحسابك يتفعّل من طرف الإدارة.",
      "2. اختار منتجاتك — من الكتالوج، مع Marketing Kit (صور، فيديوهات ونصوص).",
      "3. بيع وإحنا نوصّلو — تسجّل الطلبية، ونحنا نحضّروها ونوصّلوها للحريف.",
    ]);
    expect(PARTNER_LANDING_CONTENT.codTitle).toBe("كيفاش يخدم الخلاص عند الاستلام؟");
    expect(PARTNER_LANDING_CONTENT.codPoints).toEqual([
      "الحريف يخلّص كي توصلو الطلبية.",
      "نحنا نتكفلو بتجهيز الطلبات والتنسيق مع شركات التوصيل.",
    ]);
    expect(PARTNER_LANDING_CONTENT.faqTitle).toBe("الأسئلة الشائعة");
    expect(PARTNER_LANDING_CONTENT.faqs).toEqual([
      {
        question: "نحتاج نشري ستوك؟",
        answer: "لا، ما تشريش ستوك ولا تخزّن حتى حاجة.",
      },
      {
        question: "شكون يتكفّل بالتوصيل؟",
        answer: "نحنا.",
      },
      {
        question: "كيفاش تتحسب العمولة؟",
        answer:
          "ربحك يتحسب حسب سعر كل منتج. وكل شريك عندو مستوى، وكل مستوى له نسبة عمولة قد تصل إلى 90٪ من هامش الربح.",
      },
      {
        question: "وإذا الحريف رفض الطلبية؟",
        answer:
          "ما تتحسبلكش عمولة على الطلبية هذيكا. وإذا ترفضت ولا رجعت ولا تلغات بعد ما خرجت للتوصيل، فما معلوم رجوع 4 د.ت يتقسم بينك وبين المنصة حسب نسبة عمولتك في الطلبية هذيكا (مثلاً بنسبة 30٪ حصتك 1.2 د.ت)، وإذا رصيدك ما يكفيش يتخصم من أرباحك الجاية. الإلغاء قبل الشحن ما فيه حتى معلوم رجوع. وإذا كانت مأكدة بخدمة التأكيد متاعنا، معلوم التأكيد يتخصم منك.",
      },
    ]);
    expect(PARTNER_LANDING_CONTENT.finalTitle).toBe("جاهز تبدا؟");
  });

  it("preserves ?ref= on register links and omits it when empty", () => {
    expect(extractReferralParam(undefined)).toBeNull();
    expect(extractReferralParam("   ")).toBeNull();
    expect(extractReferralParam(["CODE1", "CODE2"])).toBe("CODE1");

    expect(buildRegisterHref(undefined)).toBe("/register");
    expect(buildRegisterHref("  ")).toBe("/register");
    expect(buildRegisterHref("PARTNER42")).toBe("/register?ref=PARTNER42");
    expect(buildRegisterHref("a b&c")).toBe("/register?ref=a%20b%26c");
  });

  it("renders the page in RTL and routes all CTA links to registerHref", () => {
    const pageSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/devenir-partenaire/page.tsx"),
      "utf8",
    );
    expect(pageSrc).toContain('dir="rtl"');
    expect(pageSrc).toContain('lang="ar"');
    const matches = pageSrc.match(/<Link href=\{registerHref\}>/g) ?? [];
    expect(matches.length).toBe(3);
  });

  it("adds the كيفاش تولّي شريك؟ link on the login form", () => {
    const loginSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/(auth)/login/login-form.tsx"),
      "utf8",
    );
    const authI18nSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/auth/auth-i18n.ts"),
      "utf8",
    );
    expect(loginSrc).toContain("howToBecomePartner");
    expect(authI18nSrc).toContain("كيفاش تولّي شريك؟");
    expect(loginSrc).toContain("/devenir-partenaire");
  });
});

describe("middleware public and private route protection", () => {
  it("allows unauthenticated access to /devenir-partenaire with or without ?ref=", async () => {
    const resPlain = await runMiddleware(makeReq("/devenir-partenaire"));
    expect(resPlain.status).toBe(200);
    expect(resPlain.headers.get("location")).toBeNull();

    const resWithRef = await runMiddleware(makeReq("/devenir-partenaire?ref=ALI99"));
    expect(resWithRef.status).toBe(200);
    expect(resWithRef.headers.get("location")).toBeNull();
  });

  it("still redirects unauthenticated visitors away from private routes", async () => {
    const privatePaths = [
      "/dashboard",
      "/tableau-de-bord",
      "/commandes",
      "/catalogue",
      "/confirmation",
      "/chat",
      "/parametres",
    ];

    for (const privatePath of privatePaths) {
      const res = await runMiddleware(makeReq(privatePath));
      expect(res.status).toBe(307);
      const location = res.headers.get("location");
      expect(location).toBe(
        `http://localhost:3000/login?callbackUrl=${encodeURIComponent(privatePath)}`,
      );
    }
  });

  it("preserves role-based protections for authenticated users", async () => {
    const partnerToAdmin = await runMiddleware(makeReq("/dashboard", "PARTNER"));
    expect(partnerToAdmin.status).toBe(307);
    expect(partnerToAdmin.headers.get("location")).toBe("http://localhost:3000/tableau-de-bord");

    const adminToPartner = await runMiddleware(makeReq("/tableau-de-bord", "ADMIN"));
    expect(adminToPartner.status).toBe(307);
    expect(adminToPartner.headers.get("location")).toBe("http://localhost:3000/dashboard");
  });
});
