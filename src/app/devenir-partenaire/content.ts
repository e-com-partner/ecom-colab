export interface PartnerLandingStep {
  number: string;
  text: string;
}

export interface PartnerLandingFaq {
  question: string;
  answer: string;
}

export const PARTNER_LANDING_CONTENT = {
  title: "ولّي شريك في E-com Partner",
  subtitle:
    "منصّة تونسية تخليك تبدا تجارتك من غير ما تشري ستوك ولا تخزّن حتى حاجة. عمولتك تصل إلى 90٪ من هامش الربح.",
  ctaButton: "سجّل توّا",
  howItWorksTitle: "كيفاش تخدم؟",
  steps: [
    {
      number: "1",
      text: "سجّل حسابك — وحسابك يتفعّل من طرف الإدارة.",
    },
    {
      number: "2",
      text: "اختار منتجاتك — من الكتالوج، مع Marketing Kit (صور، فيديوهات ونصوص).",
    },
    {
      number: "3",
      text: "بيع وإحنا نوصّلو — تسجّل الطلبية، ونحنا نحضّروها ونوصّلوها للحريف.",
    },
  ] as readonly PartnerLandingStep[],
  codTitle: "كيفاش يخدم الخلاص عند الاستلام؟",
  codPoints: [
    "الحريف يخلّص كي توصلو الطلبية.",
    "نحنا نتكفلو بتجهيز الطلبات والتنسيق مع شركات التوصيل.",
  ] as readonly string[],
  faqTitle: "الأسئلة الشائعة",
  faqs: [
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
  ] as readonly PartnerLandingFaq[],
  finalTitle: "جاهز تبدا؟",
} as const;

export function extractReferralParam(
  value: string | string[] | null | undefined,
): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

export function buildRegisterHref(
  ref: string | string[] | null | undefined,
): string {
  const code = extractReferralParam(ref);
  return code ? `/register?ref=${encodeURIComponent(code)}` : "/register";
}
