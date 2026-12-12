export const ar = {
  app: {
    name: 'مزاجي كورة',
    nameLatin: 'MZAGY KORA',
    documentTitle: 'مزاجي كورة | MZAGY KORA',
    tagline: 'متابعة فرق الفانتازي محليًا، بالعربية والإنجليزية.',
    foundation: 'واجهة الأساس — لا بيانات بعد.',
    skipToContent: 'تخطي إلى المحتوى الرئيسي',
  },
  actions: {
    switchToLight: 'التبديل إلى المظهر الفاتح',
    switchToDark: 'التبديل إلى المظهر الداكن',
    english: 'English',
    arabic: 'العربية',
  },
  nav: {
    primary: 'التنقل الرئيسي',
    dashboard: 'لوحة التحكم',
    teams: 'الفرق',
    planner: 'المخطط',
    compare: 'المقارنة',
    explore: 'استكشاف',
    legal: 'بكل وضوح',
  },
  pages: {
    dashboard: {
      title: 'لوحة التحكم',
      description: 'ملخص فرقك المحلية ومجموعاتك سيظهر هنا.',
      placeholder: 'هذه الميزة لم تُبنَ بعد.',
    },
    teams: {
      title: 'الفرق',
      description: 'أضف فرق الفانتازي بالمعرّف وتابعها محليًا على هذا الجهاز.',
    },
    planner: {
      title: 'المخطط',
      description: 'خطط لتشكيلاتك ومسوداتك محليًا من هنا لاحقًا.',
      placeholder: 'هذه الميزة لم تُبنَ بعد.',
    },
    compare: {
      title: 'المقارنة',
      description: 'قارن الفرق المحفوظة محليًا من هنا لاحقًا.',
      placeholder: 'هذه الميزة لم تُبنَ بعد.',
    },
    explore: {
      title: 'استكشاف',
      description: 'استكشف إحصاءات الفانتازي الرسمية من هنا لاحقًا.',
      placeholder: 'هذه الميزة لم تُبنَ بعد.',
    },
  },
  teams: {
    demoLabel: 'بيانات تجريبية. ليست من FPL.',
    demoBadge: 'تجريبي',
    modeLabel: 'وضع البيانات',
    modeReal: 'بيانات حقيقية',
    modeDemo: 'الوضع التجريبي',
    demoHint: 'تبدأ معرّفات الوضع التجريبي من 2000000000. البيانات التجريبية محفوظة على هذا الجهاز فقط.',
    demoQuickAdd: 'إضافة فريق تجريبي',
    teamIdLabel: 'معرّف الفريق',
    teamIdPlaceholder: '123456',
    teamIdHint: 'أدخل المعرّف الرقمي للفريق. المعرّف مجرد وسيلة تعريف وليس وسيلة دخول.',
    nicknameLabel: 'اللقب (اختياري)',
    nicknamePlaceholder: 'مثال: فريقي الرئيسي',
    nicknameHint: 'حتى 40 حرفًا.',
    addButton: 'إضافة الفريق',
    adding: 'جارٍ الإضافة…',
    listTitle: 'فرقك المحفوظة على هذا الجهاز',
    unnamedTeam: 'فريق بدون لقب',
    added: 'أُضيف',
    edit: 'تعديل اللقب',
    save: 'حفظ',
    cancel: 'إلغاء',
    remove: 'إزالة',
    removeConfirmTitle: 'إزالة هذا الفريق؟',
    removeConfirmBody: 'هذا يزيل الفريق من هذا الجهاز فقط ولا يؤثر في FPL بأي شكل.',
    removeConfirmButton: 'إزالة من هذا الجهاز',
    retry: 'حاول مرة أخرى',
    nicknameInputLabel: 'لقب جديد',
    states: {
      loading: 'جارٍ تحميل فرقك…',
      emptyTitle: 'لا فرق بعد',
      emptyBody: 'أضف فريقًا بمعرّفه أعلاه. تُحفظ الفرق على هذا الجهاز فقط ولا تُرسل إلى أي خادم.',
      error: 'تعذّر تحميل فرقك المحفوظة من هذا الجهاز.',
      not_found: 'لم يتم العثور على فريق بهذا المعرّف.',
      private_or_unavailable: 'هذا الفريق غير متاح حاليًا أو بياناته غير عامة.',
      rate_limited: 'طلبات كثيرة جدًا في وقت قصير. انتظر قليلًا ثم حاول مرة أخرى.',
      unavailable_source: 'مصدر البيانات غير متاح الآن. تحقق من الاتصال ثم حاول مرة أخرى.',
    },
    errors: {
      empty: 'أدخل معرّف الفريق أولًا.',
      not_integer: 'معرّف الفريق يجب أن يكون رقمًا صحيحًا فقط.',
      out_of_range: 'معرّف الفريق خارج النطاق الصحيح.',
      duplicate: 'هذا الفريق موجود بالفعل على هذا الجهاز.',
      nickname_too_long: 'اللقب أطول من 40 حرفًا.',
      demo_id_required: 'في الوضع التجريبي تُقبل المعرّفات من 2000000000 فأعلى فقط.',
      real_mode_demo_id: 'هذا المعرّف ضمن نطاق التجريبي. بدّل إلى الوضع التجريبي لإضافته.',
    },
  },
  legal: {
    title: 'بكل وضوح',
    taglineLine1: 'توقعات أقل',
    taglineLine2: 'إدارة أذكى',
    featuresTitle: 'مميزات التطبيق',
    badgeSoon: 'قريباً',
    featureTeamsTitle: 'كل فرقك في شاشة واحدة',
    featureTeamsBody: 'أضف أكثر من فريق فانتازي برقم الـ Team ID، وتابعهم كلهم جنب بعض من غير ما تتنقّل بين فرقك كل مرة.',
    featurePlannerTitle: 'مسوّدة فريقك للجولات الجاية',
    featurePlannerBody: 'تجهيز انتقالاتك وتغييراتك قبل تنفيذها، وترتيب خطة الجولات القادمة بهدوء ووضوح.',
    termsTitle: 'الشروط باختصار',
    doesTitle: 'إحنا بنعمل إيه',
    doesSubtitle: 'الجزء المفيد',
    doesItem1: 'بنعرضلك بيانات الفانتازي في شكل أوضح.',
    doesItem2: 'بنحللها معاك قبل ما تاخد قرار.',
    doesItem3: 'بنجيب الداتا من مصادر مرتبطة بالفانتازي.',
    doesntTitle: 'إحنا مش بنعمله',
    doesntSubtitle: 'فريقك بأمان',
    doesntItem1: 'ما بنعدّلش ولا ننقل ولا نغيّر في فريقك أي حاجة.',
    doesntItem2: 'ما بنبيعش بياناتك ولا بنشاركها مع أي حد.',
    doesntItem3: 'ما بنوعدكش بنقط أو نتائج معينة.',
    doesntItem4: 'إحنا مش تابعين رسميًا لـ Fantasy Premier League ولا Premier League.',
    decisionTitle: 'في الآخر: القرار قرارك، وإحنا هنا نساعدك تفكر.',
    contactUs: 'كلّمنا',
    officialSite: 'موقع FPL الرسمي',
    back: 'العودة إلى لوحة التحكم',
    independentTitle: 'مستقل وغير رسمي',
    independentBody:
      'مزاجي كورة تطبيق مستقل وغير رسمي. وهو ليس تابعًا لـ Fantasy Premier League أو Premier League.',
    dataTitle: 'بياناتك على جهازك',
    dataBody:
      'تبقى تفضيلاتك على هذا الجهاز. الميزات التي ستُضاف لاحقًا ستحفظ بياناتها محليًا على جهازك فقط أيضًا، ولن ترسلها إلى خادم خاص بالتطبيق.',
    contactEmail: '167242025+Mlesh7l@users.noreply.github.com',
  },
  update: {
    title: 'يوجد إصدار جديد',
    body: 'الإصدار الجديد جاهز. أعد تحميل التطبيق لاستخدامه.',
    reload: 'إعادة التحميل',
    dismiss: 'تجاهل',
  },
  notFound: {
    title: 'الصفحة غير موجودة',
    body: 'الرابط الذي فتحته غير موجود في هذه الواجهة.',
    back: 'العودة إلى لوحة التحكم',
  },
} as const;

type Widen<T> = {
  [K in keyof T]: T[K] extends string ? string : Widen<T[K]>;
};

export type Messages = Widen<typeof ar>;

export const en: Messages = {
  app: {
    name: 'MZAGY KORA',
    nameLatin: 'MZAGY KORA',
    documentTitle: 'MZAGY KORA | مزاجي كورة',
    tagline: 'Follow your fantasy teams locally, in Arabic and English.',
    foundation: 'Foundation shell — no data yet.',
    skipToContent: 'Skip to main content',
  },
  actions: {
    switchToLight: 'Switch to light theme',
    switchToDark: 'Switch to dark theme',
    english: 'English',
    arabic: 'العربية',
  },
  nav: {
    primary: 'Primary navigation',
    dashboard: 'Dashboard',
    teams: 'Teams',
    planner: 'Planner',
    compare: 'Compare',
    explore: 'Explore',
    legal: 'In Plain Terms',
  },
  pages: {
    dashboard: {
      title: 'Dashboard',
      description: 'A summary of your local teams and groups will appear here.',
      placeholder: 'This feature is not built yet.',
    },
    teams: {
      title: 'Teams',
      description: 'Add fantasy teams by ID and follow them locally on this device.',
    },
    planner: {
      title: 'Planner',
      description: 'Plan squads and drafts locally from here later.',
      placeholder: 'This feature is not built yet.',
    },
    compare: {
      title: 'Compare',
      description: 'Compare locally saved teams from here later.',
      placeholder: 'This feature is not built yet.',
    },
    explore: {
      title: 'Explore',
      description: 'Explore official fantasy statistics from here later.',
      placeholder: 'This feature is not built yet.',
    },
  },
  teams: {
    demoLabel: 'Demo data. Not from FPL.',
    demoBadge: 'Demo',
    modeLabel: 'Data mode',
    modeReal: 'Real data',
    modeDemo: 'Demo mode',
    demoHint: 'Demo IDs start at 2000000000. Demo data is stored only on this device.',
    demoQuickAdd: 'Add a demo team',
    teamIdLabel: 'Team ID',
    teamIdPlaceholder: '123456',
    teamIdHint: 'Enter the numeric team ID. The ID is only an identifier.',
    nicknameLabel: 'Nickname (optional)',
    nicknamePlaceholder: 'e.g. My main team',
    nicknameHint: 'Up to 40 characters.',
    addButton: 'Add team',
    adding: 'Adding…',
    listTitle: 'Your teams, saved on this device',
    unnamedTeam: 'Unnamed team',
    added: 'Added',
    edit: 'Edit nickname',
    save: 'Save',
    cancel: 'Cancel',
    remove: 'Remove',
    removeConfirmTitle: 'Remove this team?',
    removeConfirmBody: 'This removes the team only from this device. It does not affect FPL in any way.',
    removeConfirmButton: 'Remove locally',
    retry: 'Retry',
    nicknameInputLabel: 'New nickname',
    states: {
      loading: 'Loading your teams…',
      emptyTitle: 'No teams yet',
      emptyBody: 'Add a team by its ID above. Teams are stored only on this device and are never sent to an app server.',
      error: 'Your saved teams could not be loaded from this device.',
      not_found: 'No team was found with this ID.',
      private_or_unavailable: 'This team is currently unavailable or its data is not public.',
      rate_limited: 'Too many requests in a short time. Wait a moment, then try again.',
      unavailable_source: 'The data source is unavailable right now. Check your connection, then try again.',
    },
    errors: {
      empty: 'Enter a team ID first.',
      not_integer: 'The team ID must be a whole number.',
      out_of_range: 'The team ID is outside the valid range.',
      duplicate: 'This team is already saved on this device.',
      nickname_too_long: 'The nickname is longer than 40 characters.',
      demo_id_required: 'Demo mode only accepts IDs of 2000000000 and above.',
      real_mode_demo_id: 'This ID is in the demo range. Switch to demo mode to add it.',
    },
  },
  legal: {
    title: 'In Plain Terms',
    taglineLine1: 'Lower expectations...',
    taglineLine2: 'Smarter management.',
    featuresTitle: 'App features',
    badgeSoon: 'Coming soon',
    featureTeamsTitle: 'All your teams on one screen',
    featureTeamsBody: 'Add more than one FPL team by Team ID and follow them side by side without switching between your teams every time.',
    featurePlannerTitle: 'Your draft for the coming gameweeks',
    featurePlannerBody: 'Prepare your transfers and changes before confirming them, and arrange the upcoming gameweeks calmly and clearly.',
    termsTitle: 'Terms in brief',
    doesTitle: 'What we do',
    doesSubtitle: 'The useful part',
    doesItem1: 'We present fantasy data in a clearer form.',
    doesItem2: 'We analyze it with you before you make a decision.',
    doesItem3: 'We fetch the data from sources connected to fantasy.',
    doesntTitle: "What we don't do",
    doesntSubtitle: 'Your team stays safe',
    doesntItem1: 'We never edit, transfer, or change anything in your team.',
    doesntItem2: 'We never sell or share your data.',
    doesntItem3: 'We never promise points or results.',
    doesntItem4: 'We are not officially affiliated with Fantasy Premier League or the Premier League.',
    decisionTitle: 'In the end: the decision is yours, and we are here to help you think.',
    contactUs: 'Contact us',
    officialSite: 'Official FPL site',
    back: 'Back to Dashboard',
    independentTitle: 'Independent and unofficial',
    independentBody:
      'MZAGY KORA is an independent and unofficial app. It is not affiliated with Fantasy Premier League or the Premier League.',
    dataTitle: 'Your data stays on your device',
    dataBody:
      'Your preferences stay on this device. Features added later will also store their data locally on your device only and will not send it to an app server.',
    contactEmail: '167242025+Mlesh7l@users.noreply.github.com',
  },
  update: {
    title: 'A new version is ready',
    body: 'The new version is ready. Reload the app to use it.',
    reload: 'Reload',
    dismiss: 'Dismiss',
  },
  notFound: {
    title: 'Page not found',
    body: 'The link you opened does not exist in this shell.',
    back: 'Back to Dashboard',
  },
};

export type Locale = 'ar' | 'en';

export const locales: readonly Locale[] = ['ar', 'en'];

export const translations: Record<Locale, Messages> = { ar, en };

export function translate(locale: Locale, path: string): string {
  const value = path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        node !== null && typeof node === 'object'
          ? (node as Record<string, unknown>)[key]
          : undefined,
      translations[locale] as unknown,
    );
  return typeof value === 'string' ? value : path;
}
