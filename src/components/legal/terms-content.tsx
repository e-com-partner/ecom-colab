"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, FileText, ShieldCheck } from "lucide-react";
import { EcomPartnerLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { LanguageSelector } from "@/components/i18n/language-selector";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useI18n } from "@/lib/i18n";

type TermsSection = {
  title: string;
  paragraphs: string[];
};

const TERMS_COPY: Record<
  "fr" | "en" | "ar",
  {
    badge: string;
    title: string;
    subtitle: string;
    backHome: string;
    backRegister: string;
    lastUpdatedLabel: string;
    sections: TermsSection[];
    draftNoteTitle: string;
    draftNoteBody: string;
  }
> = {
  fr: {
    badge: "Cadre opérationnel",
    title: "Conditions d'utilisation",
    subtitle:
      "Règles de fonctionnement actuelles de la plateforme EcomPartner pour la gestion des commandes en paiement à la livraison (COD) et l'espace partenaire.",
    backHome: "Accueil",
    backRegister: "Retour à l'inscription",
    lastUpdatedLabel: "Version alignée sur le fonctionnement vérifié de la plateforme",
    sections: [
      {
        title: "1. Objet de la plateforme",
        paragraphs: [
          "EcomPartner met à disposition des partenaires autorisés et de l'équipe opérationnelle un espace de gestion pour la soumission de commandes en paiement à la livraison (Cash on Delivery / COD), la confirmation, le suivi logistique et le calcul des commissions.",
        ],
      },
      {
        title: "2. Accès, inscription et validation du compte",
        paragraphs: [
          "L'ouverture d'un compte partenaire s'effectue par code d'invitation valide. Chaque nouvelle demande est créée avec le statut « En attente » et demeure inactive tant qu'un administrateur ne l'a pas approuvée.",
          "Les identifiants d'accès sont personnels. Toute tentative de contournement des contrôles d'accès ou de sécurité peut entraîner la suspension ou la fermeture du compte.",
        ],
      },
      {
        title: "3. Catalogue, prix de vente et confirmation des commandes",
        paragraphs: [
          "Les commandes sont enregistrées avec un prix unitaire conforme aux règles tarifaires et au seuil minimum de contribution configurés sur la plateforme.",
          "Selon l'option sélectionnée lors de la saisie, la confirmation est effectuée par le partenaire avant soumission ou confiée au service de confirmation de la plateforme lorsque ce mode est choisi.",
          "À la création et à la confirmation, un instantané financier fige les montants retenus pour la commande (prix, coûts enregistrés, contribution et part partenaire).",
        ],
      },
      {
        title: "4. Traitement logistique, livraisons et retours",
        paragraphs: [
          "Les commandes confirmées et validées passent par les étapes de préparation, emballage, expédition et livraison. Les transitions de statut sont contrôlées côté serveur selon le rôle de chaque intervenant.",
          "En cas de commande refusée ou retournée avant livraison finale, le traitement financier applique la règle de coût de retour configurée dans les paramètres de la plateforme (par défaut ou selon le paramétrage actif défini par l'administration).",
        ],
      },
      {
        title: "5. Portefeuille, délai de règlement et retraits",
        paragraphs: [
          "Les gains enregistrés à la livraison passent d'abord en statut « En attente » pendant la durée de règlement configurée par la plateforme, puis basculent en solde « Disponible » une fois l'échéance atteinte.",
          "Les demandes de retrait sont soumises au montant minimum et au solde disponible net vérifié par le grand livre, puis traitées et validées par l'administration.",
        ],
      },
      {
        title: "6. Programme de parrainage",
        paragraphs: [
          "Lorsqu'un partenaire s'inscrit via un lien ou code de parrainage, le rattachement est qualifié selon la règle active de la plateforme après livraison effective, et les commissions correspondantes suivent le circuit d'approbation et de règlement prévu.",
        ],
      },
      {
        title: "7. Utilisation loyale et traçabilité",
        paragraphs: [
          "Le partenaire s'engage à saisir des coordonnées clients exactes et à n'enregistrer que des commandes réelles acceptées pour livraison COD. Les opérations financières, changements de statut et paramètres système font l'objet d'une journalisation d'audit.",
        ],
      },
    ],
    draftNoteTitle: "Mentions légales complémentaires",
    draftNoteBody:
      "Ce document décrit uniquement les règles techniques et opérationnelles en vigueur dans la plateforme. L'identification juridique complète de l'éditeur, les coordonnées officielles de contact ainsi que la politique de conservation des données et de règlement des litiges sont fixées par l'exploitant.",
  },
  en: {
    badge: "Operational Framework",
    title: "Terms of Use",
    subtitle:
      "Current operating rules of the EcomPartner platform for Cash-on-Delivery (COD) order management and partner workspace access.",
    backHome: "Home",
    backRegister: "Back to registration",
    lastUpdatedLabel: "Aligned with verified current platform behavior",
    sections: [
      {
        title: "1. Platform Purpose",
        paragraphs: [
          "EcomPartner provides authorized partners and the operations team with a workspace to submit Cash-on-Delivery (COD) orders, manage confirmation and fulfilment workflows, and track partner earnings.",
        ],
      },
      {
        title: "2. Access, Registration, and Account Approval",
        paragraphs: [
          "Partner registration requires a valid invitation code. Every newly submitted partner account starts in Pending status and remains inactive until reviewed and activated by an administrator.",
          "Access credentials are strictly personal. Any attempt to bypass access or security controls may result in account suspension or closure.",
        ],
      },
      {
        title: "3. Catalogue, Selling Price, and Order Confirmation",
        paragraphs: [
          "Orders are recorded using the pricing and minimum contribution rules configured on the platform.",
          "Depending on the option chosen during creation, confirmation is either provided directly by the partner or routed to the platform confirmation service.",
          "At creation and confirmation, an immutable financial snapshot freezes the order figures (selling price, recorded costs, contribution, and partner share).",
        ],
      },
      {
        title: "4. Fulfilment, Deliveries, and Returns",
        paragraphs: [
          "Confirmed and validated orders proceed through preparation, packaging, shipping, and delivery stages. Status transitions are enforced server-side according to each user's role.",
          "When an order is refused or returned during delivery, financial handling follows the return-cost rule configured in platform settings by the administration.",
        ],
      },
      {
        title: "5. Wallet, Settlement Window, and Withdrawals",
        paragraphs: [
          "Partner earnings booked upon delivery first enter Pending status for the configured settlement delay before becoming Available in the wallet.",
          "Withdrawal requests are subject to the configured minimum threshold and verified available ledger balance, and are reviewed and processed by the administration.",
        ],
      },
      {
        title: "6. Referral Program",
        paragraphs: [
          "When a partner registers through an invitation link or code, qualification follows the platform's active delivery rule and referral commissions follow the configured approval and payout workflow.",
        ],
      },
      {
        title: "7. Fair Use and Audit Trail",
        paragraphs: [
          "Partners commit to submitting accurate customer contact information and genuine COD orders. Financial movements, status transitions, and system setting updates are recorded in an audit log.",
        ],
      },
    ],
    draftNoteTitle: "Additional Legal Notices",
    draftNoteBody:
      "This page summarizes verified platform operating rules only. Full corporate legal details, official contact information, data retention terms, and dispute resolution clauses are published by the platform operator.",
  },
  ar: {
    badge: "الإطار التشغيلي",
    title: "شروط الاستخدام",
    subtitle:
      "القواعد التشغيلية الحالية لمنصة EcomPartner لإدارة طلبات الدفع عند الاستلام (COD) وفضاء الشركاء.",
    backHome: "الرئيسية",
    backRegister: "العودة إلى التسجيل",
    lastUpdatedLabel: "نسخة مطابقة لسلوك المنصة المعتمد حالياً",
    sections: [
      {
        title: "1. موضوع المنصة",
        paragraphs: [
          "توفر منصة EcomPartner للشركاء المعتمدين وفريق العمليات فضاءً موحداً لإدارة طلبات الدفع عند الاستلام (COD) والتأكيد والمتابعة اللوجستية واحتساب العمولات.",
        ],
      },
      {
        title: "2. التسجيل والموافقة على الحساب",
        paragraphs: [
          "يتطلب إنشاء حساب شريك رمز دعوة صالحاً. يبدأ كل حساب جديد بحالة «قيد الانتظار» ولا يُفعّل إلا بعد مراجعة وموافقة الإدارة.",
          "بيانات الدخول شخصية، وأي محاولة لتجاوز ضوابط الوصول أو الأمان قد تؤدي إلى تعليق الحساب أو إغلاقه.",
        ],
      },
      {
        title: "3. الكتالوج وأسعار البيع والتأكيد",
        paragraphs: [
          "تُسجل الطلبات وفق قواعد التسعير والحد الأدنى للمساهمة المحددة في إعدادات المنصة.",
          "يتم تأكيد الطلب إما مباشرة من طرف الشريك عند الإدخال أو عبر خدمة التأكيد بالمنصة عند اختيارها، مع تثبيت لقطة مالية تحفظ الأرقام المعتمدة للطلب.",
        ],
      },
      {
        title: "4. اللوجستيك والتوصيل والمرتجعات",
        paragraphs: [
          "تمر الطلبات المؤكدة والمعتمدة بمراحل التحضير والتغليف والشحن والتوصيل وفق صلاحيات مضبوطة على الخادم.",
          "في حال رفض الطرد أو إرجاعه قبل التسليم النهائي، تُطبق قاعدة تكلفة الإرجاع المضبوطة من قبل الإدارة في إعدادات المنصة.",
        ],
      },
      {
        title: "5. المحفظة وفترة التسوية والسحب",
        paragraphs: [
          "تُقيد أرباح الشريك عند التسليم كرصيد معلق خلال مدة التسوية المضبوطة في النظام، ثم تتحول إلى رصيد متاح عند حلول الموعد.",
          "تخضع طلبات السحب للحد الأدنى المضبوط وللرصيد المتاح الفعلي في السجل المالي، وتتم مراجعتها وتنفيذها من طرف الإدارة.",
        ],
      },
      {
        title: "6. برنامج الإحالة",
        paragraphs: [
          "تخضع الإحالات المسجلة عبر رمز الدعوة لقواعد التأهيل المعتمدة عند أول تسليم مؤهل ولمسار الموافقة والدفع الخاص بعمولات الإحالة.",
        ],
      },
      {
        title: "7. الاستخدام السليم وسجل التدقيق",
        paragraphs: [
          "يلتزم الشريك بإدخال بيانات حرفاء دقيقة وطلبات حقيقية مخصصة للدفع عند الاستلام. تخضع الحركات المالية وتغييرات الحالة وإعدادات النظام لسجل تدقيق.",
        ],
      },
    ],
    draftNoteTitle: "بيانات قانونية تكميلية",
    draftNoteBody:
      "توضح هذه الصفحة القواعد التقنية والتشغيلية الفعلية للمنصة فقط. تُستكمل البيانات القانونية للجهة المشغلة ووسائل التواصل الرسمية وشروط حفظ البيانات وفض النزاعات من طرف مشغل المنصة.",
  },
};

export function TermsOfUseView() {
  const { locale, isRtl } = useI18n();
  const copy = TERMS_COPY[locale] ?? TERMS_COPY.fr;
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="shrink-0">
            <EcomPartnerLogo variant="compact" />
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSelector />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link href="/register">
              <BackIcon className="h-4 w-4" aria-hidden="true" />
              <span>{copy.backRegister}</span>
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/">{copy.backHome}</Link>
          </Button>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-8">
          <div className="mb-6 space-y-3 border-b border-border pb-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.badge}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{copy.title}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{copy.subtitle}</p>
            <p className="text-xs text-muted-foreground/80">{copy.lastUpdatedLabel}</p>
          </div>

          <div className="space-y-6">
            {copy.sections.map((section) => (
              <section key={section.title} className="space-y-2">
                <h2 className="text-base font-semibold text-foreground">{section.title}</h2>
                {section.paragraphs.map((p, idx) => (
                  <p key={idx} className="text-sm leading-relaxed text-muted-foreground">
                    {p}
                  </p>
                ))}
              </section>
            ))}
          </div>

          <div className="mt-8 flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold text-foreground">{copy.draftNoteTitle}</p>
              <p className="leading-relaxed">{copy.draftNoteBody}</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
