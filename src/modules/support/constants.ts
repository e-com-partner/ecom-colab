export const WHATSAPP_SUPPORT = {
  displayNumber: "26 460 677",
  href: "https://wa.me/21626460677",
} as const;

export const HELP_YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@e-compartenaire";

export type HelpTutorialVideo = {
  id: string;
  url: string;
  thumbnailUrl: string;
  titleTunisianAr: string;
  subtitleFr: string;
  subtitleEn: string;
};

function makeTutorialVideo(
  id: string,
  titleTunisianAr: string,
  subtitleFr: string,
  subtitleEn: string,
): HelpTutorialVideo {
  return {
    id,
    url: `https://www.youtube.com/watch?v=${id}`,
    thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    titleTunisianAr,
    subtitleFr,
    subtitleEn,
  };
}

export const BEGINNER_HELP_VIDEOS: readonly HelpTutorialVideo[] = [
  makeTutorialVideo(
    "HuGql-AldqM",
    "كيفاش تسجّل في Ecom Partner وتفعّل حسابك في تونس",
    "Inscription et activation de votre compte partenaire (en arabe tunisien)",
    "How to register on Ecom Partner and activate your account (in Tunisian Arabic)",
  ),
  makeTutorialVideo(
    "FTKbNoJemwQ",
    "كيفاش تختار منتج من الـ Catalogue في تونس",
    "Choisir un produit depuis le catalogue (en arabe tunisien)",
    "How to pick a product from the catalog (in Tunisian Arabic)",
  ),
  makeTutorialVideo(
    "vAEER2IBabk",
    "أول طلبية بلا غلطة: كيفاش تعمل طلبية صحيحة خطوة بخطوة",
    "Enregistrer votre première commande étape par étape (en arabe tunisien)",
    "Submit your first order step by step without mistakes (in Tunisian Arabic)",
  ),
  makeTutorialVideo(
    "ZD04fUPDoak",
    "وين وصلت عمولتك؟ تتبع الطلبيات والسحب",
    "Suivre vos commandes, vos commissions et vos retraits (en arabe tunisien)",
    "Track orders, commission progress, and withdrawals (in Tunisian Arabic)",
  ),
  makeTutorialVideo(
    "SFfQ_oQff-s",
    "أخطاء المبتدئين في Ecom Partner وكيفاش تزيد مبيعاتك",
    "Éviter les erreurs fréquentes des débutants et développer vos ventes (en arabe tunisien)",
    "Avoid common beginner mistakes and grow your sales (in Tunisian Arabic)",
  ),
  makeTutorialVideo(
    "BIcUGVRIAnI",
    "كيفاش تعمل الترويج لمنتجاتك؟ الصور والنصوص الجاهزة",
    "Utiliser les visuels, vidéos et textes marketing prêts à l'emploi (en arabe tunisien)",
    "Promote products with ready-to-use visuals and ad copy (in Tunisian Arabic)",
  ),
];
