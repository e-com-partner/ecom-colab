export type AuthLang = "fr" | "ar" | "en";

export interface AuthDictionary {
  dir: "ltr" | "rtl";
  langName: string;
  login: {
    title: string;
    subtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    showPassword: string;
    hidePassword: string;
    submitButton: string;
    submitting: string;
    newPartner: string;
    createAccount: string;
    pendingAlertTitle: string;
    pendingAlertText: string;
    invalidCredentialsError: string;
    forgotPassword: string;
    howToBecomePartner: string;
  };
  forgotPassword: {
    title: string;
    subtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    submitButton: string;
    submitting: string;
    backToLogin: string;
    sentTitle: string;
    sentText: string;
    unavailableTitle: string;
    unavailableText: string;
    invalidEmailError: string;
    rateLimitError: string;
    genericError: string;
  };
  resetPassword: {
    title: string;
    subtitle: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    partnerHint: string;
    strongHint: string;
    submitButton: string;
    submitting: string;
    backToLogin: string;
    invalidTitle: string;
    invalidText: string;
    requestNewLink: string;
    successTitle: string;
    successText: string;
    signInButton: string;
    mismatchError: string;
    tooShortError: string;
    tooLongError: string;
    strongRuleError: string;
    rateLimitError: string;
    genericError: string;
  };
  register: {
    title: string;
    subtitle: string;
    approvalNoticeTitle: string;
    approvalNoticeText: string;
    personalInfoLegend: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    securityLegend: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    partnerInfoLegend: string;
    inviteCodeLabel: string;
    inviteCodePlaceholder: string;
    experienceLabel: string;
    experiencePlaceholder: string;
    experienceDebutant: string;
    experienceIntermediaire: string;
    experienceExpert: string;
    termsLabel: string;
    termsPrefix: string;
    termsLinkText: string;
    termsSuffix: string;
    submitButton: string;
    submitting: string;
    alreadyRegistered: string;
    loginLink: string;
    successTitle: string;
    successPendingTitle: string;
    successPendingText: string;
    backToLogin: string;
  };
  hero: {
    loginBadge: string;
    loginTitle: string;
    loginSubtitle: string;
    loginPoints: [string, string, string];
    registerBadge: string;
    registerTitle: string;
    registerSubtitle: string;
    registerPoints: [string, string, string];
    authenticatedAccess: string;
    catalogTitle: string;
    catalogDesc: string;
    ordersTitle: string;
    ordersDesc: string;
    walletTitle: string;
    walletDesc: string;
    onboardingProcess: string;
    verificationRequired: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    step3Title: string;
    step3Desc: string;
  };
}

export const AUTH_DICTIONARY: Record<AuthLang, AuthDictionary> = {
  fr: {
    dir: "ltr",
    langName: "Français",
    login: {
      title: "Connexion",
      subtitle: "Connectez-vous pour accéder à votre espace de gestion.",
      emailLabel: "Adresse e-mail",
      emailPlaceholder: "votre@email.tn",
      passwordLabel: "Mot de passe",
      passwordPlaceholder: "Votre mot de passe",
      showPassword: "Afficher le mot de passe",
      hidePassword: "Masquer le mot de passe",
      submitButton: "Se connecter",
      submitting: "Connexion en cours…",
      newPartner: "Nouveau partenaire ?",
      createAccount: "Créer un compte",
      pendingAlertTitle: "Compte en attente",
      pendingAlertText:
        "Votre compte partenaire est en attente de validation par l'administrateur.",
      invalidCredentialsError:
        "Identifiants invalides. Vérifiez votre e-mail et votre mot de passe.",
      forgotPassword: "Mot de passe oublié ?",
      howToBecomePartner: "Comment devenir partenaire ?",
    },
    forgotPassword: {
      title: "Mot de passe oublié",
      subtitle:
        "Saisissez votre adresse e-mail pour recevoir un lien de réinitialisation.",
      emailLabel: "Adresse e-mail",
      emailPlaceholder: "votre@email.tn",
      submitButton: "Envoyer le lien de réinitialisation",
      submitting: "Envoi en cours…",
      backToLogin: "Retour à la connexion",
      sentTitle: "Vérifiez votre boîte e-mail",
      sentText:
        "Si un compte actif correspond à cette adresse e-mail, un lien de réinitialisation valable 1 heure vient d'être envoyé.",
      unavailableTitle: "Service temporairement indisponible",
      unavailableText:
        "La réinitialisation du mot de passe est momentanément indisponible. Contactez l'administrateur.",
      invalidEmailError: "Veuillez saisir une adresse e-mail valide.",
      rateLimitError: "Trop de tentatives. Veuillez réessayer plus tard.",
      genericError: "Une erreur est survenue. Veuillez réessayer.",
    },
    resetPassword: {
      title: "Nouveau mot de passe",
      subtitle: "Choisissez un nouveau mot de passe pour votre compte.",
      newPasswordLabel: "Nouveau mot de passe",
      newPasswordPlaceholder: "8 caractères minimum",
      confirmPasswordLabel: "Confirmer le mot de passe",
      confirmPasswordPlaceholder: "Répétez le mot de passe",
      partnerHint: "Entre 8 et 128 caractères.",
      strongHint:
        "8 à 128 caractères, avec au moins une majuscule, une minuscule et un chiffre.",
      submitButton: "Réinitialiser le mot de passe",
      submitting: "Réinitialisation…",
      backToLogin: "Retour à la connexion",
      invalidTitle: "Lien expiré ou déjà utilisé",
      invalidText:
        "Ce lien de réinitialisation n'est plus valide (il expire après 1 heure et ne peut être utilisé qu'une seule fois).",
      requestNewLink: "Demander un nouveau lien",
      successTitle: "Mot de passe mis à jour",
      successText:
        "Votre mot de passe a été réinitialisé. Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.",
      signInButton: "Se connecter",
      mismatchError: "Les deux mots de passe ne correspondent pas.",
      tooShortError: "Le mot de passe doit contenir au moins 8 caractères.",
      tooLongError: "Le mot de passe ne doit pas dépasser 128 caractères.",
      strongRuleError:
        "Le mot de passe doit contenir au moins une majuscule, une minuscule et un chiffre.",
      rateLimitError: "Trop de tentatives. Veuillez réessayer plus tard.",
      genericError: "Une erreur est survenue. Veuillez réessayer.",
    },
    register: {
      title: "Créer un compte partenaire",
      subtitle:
        "Inscrivez-vous pour rejoindre le réseau et accéder à votre espace de vente.",
      approvalNoticeTitle: "Validation requise",
      approvalNoticeText:
        "Votre compte sera activé par un administrateur après vérification.",
      personalInfoLegend: "Informations personnelles",
      fullNameLabel: "Nom complet",
      fullNamePlaceholder: "Ex. Sami Bouazizi",
      emailLabel: "Adresse e-mail",
      emailPlaceholder: "sami@exemple.tn",
      phoneLabel: "Téléphone (8 chiffres)",
      phonePlaceholder: "22 333 444",
      securityLegend: "Sécurité du compte",
      passwordLabel: "Mot de passe",
      passwordPlaceholder: "8 caractères minimum",
      confirmPasswordLabel: "Confirmer le mot de passe",
      confirmPasswordPlaceholder: "Répétez le mot de passe",
      partnerInfoLegend: "Informations partenaire",
      inviteCodeLabel: "Code d'invitation",
      inviteCodePlaceholder: "Code fourni par votre contact",
      experienceLabel: "Expérience e-commerce",
      experiencePlaceholder: "Choisir…",
      experienceDebutant: "Débutant",
      experienceIntermediaire: "Intermédiaire",
      experienceExpert: "Expert",
      termsLabel: "J'accepte les conditions d'utilisation de la plateforme.",
      termsPrefix: "J'accepte les ",
      termsLinkText: "conditions d'utilisation de la plateforme",
      termsSuffix: ".",
      submitButton: "Créer mon compte partenaire",
      submitting: "Création en cours…",
      alreadyRegistered: "Déjà inscrit ?",
      loginLink: "Se connecter",
      successTitle: "Compte créé avec succès",
      successPendingTitle: "Validation en attente",
      successPendingText:
        "Votre demande est enregistrée et sera validée par l'administrateur. Vous pourrez vous connecter dès son activation.",
      backToLogin: "Retour à la connexion",
    },
    hero: {
      loginBadge: "Espace Sécurisé",
      loginTitle: "Espace Partenaire & Administration",
      loginSubtitle:
        "Accédez à votre tableau de bord pour piloter vos commandes, consulter le catalogue et suivre vos commissions.",
      loginPoints: [
        "Gestion des commandes et suivi des statuts de livraison",
        "Consultation du catalogue et des produits assignés",
        "Suivi du portefeuille et des demandes de retrait",
      ],
      registerBadge: "Réseau Partenaire",
      registerTitle: "Rejoindre le Réseau Partenaire",
      registerSubtitle:
        "Inscrivez-vous pour collaborer avec la plateforme et accéder à votre espace de vente dédié.",
      registerPoints: [
        "Accès au catalogue des produits pour vos ventes",
        "Programme de parrainage et attribution de commissions",
        "Validation de chaque compte par l'administration",
      ],
      authenticatedAccess: "Accès Authentifié",
      catalogTitle: "Catalogue & Produits",
      catalogDesc: "Articles assignés et tarification partenaire",
      ordersTitle: "Gestion des Commandes",
      ordersDesc: "Suivi des statuts d'expédition et livraisons",
      walletTitle: "Portefeuille & Retraits",
      walletDesc: "Consultation des soldes et demandes de retrait",
      onboardingProcess: "Processus d'adhésion partenaire",
      verificationRequired: "Vérification requise",
      step1Title: "1. Formulaire d'inscription",
      step1Desc: "Saisie des informations de contact et d'expérience",
      step2Title: "2. Validation par l'administrateur",
      step2Desc: "Activation manuelle après vérification du profil",
      step3Title: "3. Accès au catalogue & parrainage",
      step3Desc: "Vente de produits et suivi des commissions associées",
    },
  },
  ar: {
    dir: "rtl",
    langName: "العربية",
    login: {
      title: "تسجيل الدخول",
      subtitle: "سجّل الدخول للوصول إلى لوحة التحكم الخاصة بك.",
      emailLabel: "البريد الإلكتروني",
      emailPlaceholder: "votre@email.tn",
      passwordLabel: "كلمة المرور",
      passwordPlaceholder: "كلمة المرور الخاصة بك",
      showPassword: "إظهار كلمة المرور",
      hidePassword: "إخفاء كلمة المرور",
      submitButton: "تسجيل الدخول",
      submitting: "جاري تسجيل الدخول…",
      newPartner: "شريك جديد؟",
      createAccount: "إنشاء حساب",
      pendingAlertTitle: "الحساب قيد المراجعة",
      pendingAlertText:
        "حساب الشريك الخاص بك قيد انتظار التأكيد من قبل إدارة المنصة.",
      invalidCredentialsError:
        "بيانات الدخول غير صحيحة. يرجى التحقق من البريد وكلمة المرور.",
      forgotPassword: "نسيت كلمة المرور؟",
      howToBecomePartner: "كيفاش تولّي شريك؟",
    },
    forgotPassword: {
      title: "نسيت كلمة المرور",
      subtitle: "أدخل بريدك الإلكتروني لتلقي رابط إعادة تعيين كلمة المرور.",
      emailLabel: "البريد الإلكتروني",
      emailPlaceholder: "votre@email.tn",
      submitButton: "إرسال رابط إعادة التعيين",
      submitting: "جاري الإرسال…",
      backToLogin: "العودة إلى تسجيل الدخول",
      sentTitle: "تحقق من بريدك الإلكتروني",
      sentText:
        "إذا كان هناك حساب نشط مرتبط بهذا البريد الإلكتروني، فقد تم إرسال رابط إعادة التعيين (صالح لمدة ساعة واحدة).",
      unavailableTitle: "الخدمة غير متوفرة مؤقتاً",
      unavailableText:
        "خدمة إعادة تعيين كلمة المرور غير متوفرة مؤقتاً. يرجى التواصل مع الإدارة.",
      invalidEmailError: "يرجى إدخال بريد إلكتروني صحيح.",
      rateLimitError: "تم تجاوز الحد المسموح من المحاولات. يرجى المحاولة لاحقاً.",
      genericError: "حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.",
    },
    resetPassword: {
      title: "تعيين كلمة مرور جديدة",
      subtitle: "اختر كلمة مرور جديدة لحسابك.",
      newPasswordLabel: "كلمة المرور الجديدة",
      newPasswordPlaceholder: "8 أحرف على الأقل",
      confirmPasswordLabel: "تأكيد كلمة المرور",
      confirmPasswordPlaceholder: "أعد كتابة كلمة المرور",
      partnerHint: "بين 8 و128 حرفاً.",
      strongHint:
        "من 8 إلى 128 حرفاً، مع حرف كبير وحرف صغير ورقم واحد على الأقل.",
      submitButton: "حفظ كلمة المرور الجديدة",
      submitting: "جاري التحديث…",
      backToLogin: "العودة إلى تسجيل الدخول",
      invalidTitle: "الرابط منتهي الصلاحية أو مستخدم بالفعل",
      invalidText:
        "رابط إعادة التعيين هذا لم يعد صالحاً (ينتهي بعد ساعة واحدة ويُستخدم مرة واحدة فقط).",
      requestNewLink: "طلب رابط جديد",
      successTitle: "تم تحديث كلمة المرور بنجاح",
      successText:
        "تم تغيير كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.",
      signInButton: "تسجيل الدخول",
      mismatchError: "كلمتا المرور غير متطابقتين.",
      tooShortError: "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.",
      tooLongError: "يجب ألا تتجاوز كلمة المرور 128 حرفاً.",
      strongRuleError:
        "يجب أن تحتوي كلمة المرور على حرف كبير وحرف صغير ورقم واحد على الأقل.",
      rateLimitError: "تم تجاوز الحد المسموح من المحاولات. يرجى المحاولة لاحقاً.",
      genericError: "حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.",
    },
    register: {
      title: "إنشاء حساب شريك",
      subtitle:
        "سجّل الآن للانضمام إلى شبكة الشركاء والوصول إلى فضاء البيع الخاص بك.",
      approvalNoticeTitle: "تأكيد الحساب مطلوب",
      approvalNoticeText:
        "سيتم تفعيل حسابك من قِبل مسؤول النظام بعد التحقق من البيانات.",
      personalInfoLegend: "المعلومات الشخصية",
      fullNameLabel: "الاسم الكامل",
      fullNamePlaceholder: "مثال: سامي بوعزيزي",
      emailLabel: "البريد الإلكتروني",
      emailPlaceholder: "sami@exemple.tn",
      phoneLabel: "رقم الهاتف (8 أرقام)",
      phonePlaceholder: "22 333 444",
      securityLegend: "أمان الحساب",
      passwordLabel: "كلمة المرور",
      passwordPlaceholder: "8 أحرف على الأقل",
      confirmPasswordLabel: "تأكيد كلمة المرور",
      confirmPasswordPlaceholder: "أعد كتابة كلمة المرور",
      partnerInfoLegend: "معلومات الشريك",
      inviteCodeLabel: "رمز الدعوة",
      inviteCodePlaceholder: "الرمز المقدم من جهة الاتصال",
      experienceLabel: "الخبرة في التجارة الإلكترونية",
      experiencePlaceholder: "اختر…",
      experienceDebutant: "مبتدئ",
      experienceIntermediaire: "متوسط",
      experienceExpert: "خبير",
      termsLabel: "أوافق على شروط استخدام المنصة.",
      termsPrefix: "أوافق على ",
      termsLinkText: "شروط استخدام المنصة",
      termsSuffix: ".",
      submitButton: "إنشاء حساب الشريك",
      submitting: "جاري إنشاء الحساب…",
      alreadyRegistered: "لديك حساب بالفعل؟",
      loginLink: "تسجيل الدخول",
      successTitle: "تم إنشاء الحساب بنجاح",
      successPendingTitle: "في انتظار التفعيل",
      successPendingText:
        "تم تسجيل طلبك بنجاح وسيقوم المسؤول بمراجعته وتفعيله قريباً. ستتمكن من تسجيل الدخول فور التفعيل.",
      backToLogin: "العودة إلى تسجيل الدخول",
    },
    hero: {
      loginBadge: "فضاء آمن",
      loginTitle: "فضاء الشركاء والإدارة",
      loginSubtitle:
        "لوحة تحكم مركزية لإدارة ومتابعة طلبياتك، تصفح المنتجات ومتابعة رصيد العمولات.",
      loginPoints: [
        "إدارة الطلبيات ومتابعة مسار حالات التوصيل",
        "تصفح كتالوج المنتجات والسلع المتاحة",
        "متابعة رصيد المحفظة وطلبات السحب المالي",
      ],
      registerBadge: "شبكة الشركاء",
      registerTitle: "الانضمام إلى شبكة الشركاء",
      registerSubtitle:
        "أنشئ حسابك للتعاون مع المنصة والوصول إلى أدوات ومنتجات التجارة الإلكترونية.",
      registerPoints: [
        "الوصول إلى كتالوج المنتجات لبدء عمليات البيع",
        "برنامج الإحالة واحتساب العمولات المستحقة",
        "مراجعة وتفعيل الحسابات يدوياً من طرف الإدارة",
      ],
      authenticatedAccess: "دخول موثّق",
      catalogTitle: "الكتالوج والمنتجات",
      catalogDesc: "المنتجات المخصصة وأسعار الشركاء",
      ordersTitle: "إدارة الطلبات",
      ordersDesc: "متابعة حالات الشحن والتسليم",
      walletTitle: "المحفظة والسحوبات",
      walletDesc: "الاطلاع على الأرصدة وطلبات السحب",
      onboardingProcess: "مسار انضمام الشركاء",
      verificationRequired: "مراجعة مطلوبة",
      step1Title: "1. استمارة التسجيل",
      step1Desc: "إدخال بيانات الاتصال والخبرة التجارية",
      step2Title: "2. مراجعة وتفعيل الإدارة",
      step2Desc: "تفعيل الحساب بعد التحقق من الملف الشخصي",
      step3Title: "3. فتح الكتالوج ونظام الإحالة",
      step3Desc: "بدء بيع المنتجات وتحصيل العمولات المستحقة",
    },
  },
  en: {
    dir: "ltr",
    langName: "English",
    login: {
      title: "Sign In",
      subtitle: "Sign in to access your management dashboard.",
      emailLabel: "Email address",
      emailPlaceholder: "your@email.com",
      passwordLabel: "Password",
      passwordPlaceholder: "Your password",
      showPassword: "Show password",
      hidePassword: "Hide password",
      submitButton: "Sign in",
      submitting: "Signing in…",
      newPartner: "New partner?",
      createAccount: "Create an account",
      pendingAlertTitle: "Account Pending",
      pendingAlertText:
        "Your partner account is pending administrator validation.",
      invalidCredentialsError:
        "Invalid credentials. Please verify your email and password.",
      forgotPassword: "Forgot password?",
      howToBecomePartner: "How to become a partner?",
    },
    forgotPassword: {
      title: "Forgot password",
      subtitle: "Enter your email address to receive a password reset link.",
      emailLabel: "Email address",
      emailPlaceholder: "your@email.com",
      submitButton: "Send reset link",
      submitting: "Sending…",
      backToLogin: "Back to Sign In",
      sentTitle: "Check your inbox",
      sentText:
        "If an active account matches this email address, a password reset link valid for 1 hour has been sent.",
      unavailableTitle: "Temporarily unavailable",
      unavailableText:
        "Password reset is temporarily unavailable. Please contact an administrator.",
      invalidEmailError: "Please enter a valid email address.",
      rateLimitError: "Too many attempts. Please try again later.",
      genericError: "An error occurred. Please try again.",
    },
    resetPassword: {
      title: "Set a new password",
      subtitle: "Choose a new password for your account.",
      newPasswordLabel: "New password",
      newPasswordPlaceholder: "Minimum 8 characters",
      confirmPasswordLabel: "Confirm password",
      confirmPasswordPlaceholder: "Repeat password",
      partnerHint: "Between 8 and 128 characters.",
      strongHint:
        "8 to 128 characters, including at least one uppercase letter, one lowercase letter, and one digit.",
      submitButton: "Reset password",
      submitting: "Resetting…",
      backToLogin: "Back to Sign In",
      invalidTitle: "Link expired or already used",
      invalidText:
        "This reset link is no longer valid (links expire after 1 hour and can only be used once).",
      requestNewLink: "Request a new link",
      successTitle: "Password updated",
      successText:
        "Your password has been reset. You can now sign in with your new password.",
      signInButton: "Sign in",
      mismatchError: "Passwords do not match.",
      tooShortError: "Password must be at least 8 characters long.",
      tooLongError: "Password must not exceed 128 characters.",
      strongRuleError:
        "Password must include at least one uppercase letter, one lowercase letter, and one digit.",
      rateLimitError: "Too many attempts. Please try again later.",
      genericError: "An error occurred. Please try again.",
    },
    register: {
      title: "Create Partner Account",
      subtitle:
        "Sign up to join the partner network and access your dedicated sales workspace.",
      approvalNoticeTitle: "Approval Required",
      approvalNoticeText:
        "Your account will be activated by an administrator after review.",
      personalInfoLegend: "Personal Information",
      fullNameLabel: "Full name",
      fullNamePlaceholder: "e.g. Sami Bouazizi",
      emailLabel: "Email address",
      emailPlaceholder: "sami@example.com",
      phoneLabel: "Phone number (8 digits)",
      phonePlaceholder: "22 333 444",
      securityLegend: "Account Security",
      passwordLabel: "Password",
      passwordPlaceholder: "Minimum 8 characters",
      confirmPasswordLabel: "Confirm password",
      confirmPasswordPlaceholder: "Repeat password",
      partnerInfoLegend: "Partner Information",
      inviteCodeLabel: "Invitation code",
      inviteCodePlaceholder: "Code provided by your contact",
      experienceLabel: "E-commerce experience",
      experiencePlaceholder: "Select…",
      experienceDebutant: "Beginner",
      experienceIntermediaire: "Intermediate",
      experienceExpert: "Expert",
      termsLabel: "I agree to the platform terms of service.",
      termsPrefix: "I agree to the platform ",
      termsLinkText: "Terms of Use",
      termsSuffix: ".",
      submitButton: "Create my partner account",
      submitting: "Creating account…",
      alreadyRegistered: "Already registered?",
      loginLink: "Sign in",
      successTitle: "Account Created Successfully",
      successPendingTitle: "Validation Pending",
      successPendingText:
        "Your registration is recorded and will be verified by an administrator. You will be able to sign in once activated.",
      backToLogin: "Back to Sign In",
    },
    hero: {
      loginBadge: "Secure Access",
      loginTitle: "Partner & Admin Workspace",
      loginSubtitle:
        "Access your centralized dashboard to manage customer orders, browse the catalogue, and track your commissions.",
      loginPoints: [
        "Order management and delivery status tracking",
        "Product catalogue browsing and assigned items",
        "Wallet balance tracking and withdrawal requests",
      ],
      registerBadge: "Partner Network",
      registerTitle: "Join the Partner Network",
      registerSubtitle:
        "Sign up to collaborate with the platform and access your dedicated sales workspace.",
      registerPoints: [
        "Access to product catalogue for your sales activity",
        "Referral attribution and commission tracking",
        "Account approval process verified by administrators",
      ],
      authenticatedAccess: "Authenticated Access",
      catalogTitle: "Catalog & Products",
      catalogDesc: "Assigned items and partner pricing",
      ordersTitle: "Order Management",
      ordersDesc: "Shipment status and delivery tracking",
      walletTitle: "Wallet & Withdrawals",
      walletDesc: "Balance overview and withdrawal requests",
      onboardingProcess: "Partner Onboarding Process",
      verificationRequired: "Verification Required",
      step1Title: "1. Registration Form",
      step1Desc: "Enter contact details and commercial experience",
      step2Title: "2. Admin Review & Activation",
      step2Desc: "Manual account activation upon profile review",
      step3Title: "3. Catalog Access & Referral",
      step3Desc: "Sell exclusive products and collect commissions",
    },
  },
};
