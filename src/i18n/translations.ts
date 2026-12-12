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
    legal: 'النص القانوني',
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
    demoHint: 'تبدأ معرّفات الوضع التجريبي من 900001. البيانات التجريبية محفوظة على هذا الجهاز فقط.',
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
      demo_id_required: 'في الوضع التجريبي تُقبل المعرّفات من 900001 فأعلى فقط.',
      real_mode_demo_id: 'هذا المعرّف ضمن نطاق التجريبي. بدّل إلى الوضع التجريبي لإضافته.',
    },
  },
  legal: {
    title: 'النص القانوني',
    back: 'العودة إلى لوحة التحكم',
    independentTitle: 'مستقل وغير رسمي',
    independentBody:
      'مزاجي كورة تطبيق مستقل وغير رسمي. وهو ليس تابعًا لـ Fantasy Premier League أو Premier League، ولا يدّعي أنه منتج رسمي منهما.',
    readonlyTitle: 'للقراءة فقط بالنسبة إلى الفانتازي',
    readonlyBody:
      'التطبيق يقرأ بيانات الفانتازي فقط ولا يكتب إليها أبدًا. لا يطلب منك تسجيل الدخول، ولا يرسل أي شيء إلى الفانتازي.',
    dataTitle: 'بياناتك على جهازك',
    dataBody:
      'تبقى تفضيلاتك على هذا الجهاز. الميزات التي ستُضاف لاحقًا ستحفظ بياناتها محليًا على جهازك فقط أيضًا، ولن ترسلها إلى خادم خاص بالتطبيق.',
    contactTitle: 'التواصل',
    contactBody: 'للتواصل معنا عبر البريد:',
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
    legal: 'Legal notice',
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
    demoHint: 'Demo IDs start at 900001. Demo data is stored only on this device.',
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
      demo_id_required: 'Demo mode only accepts IDs of 900001 and above.',
      real_mode_demo_id: 'This ID is in the demo range. Switch to demo mode to add it.',
    },
  },
  legal: {
    title: 'Legal notice',
    back: 'Back to Dashboard',
    independentTitle: 'Independent and unofficial',
    independentBody:
      'MZAGY KORA is an independent and unofficial app. It is not affiliated with Fantasy Premier League or the Premier League, and it does not claim to be an official product of either.',
    readonlyTitle: 'Read-only with respect to FPL',
    readonlyBody:
      'The app only reads fantasy data and never writes to it. It never asks you to sign in, and it never sends anything to FPL.',
    dataTitle: 'Your data stays on your device',
    dataBody:
      'Your preferences stay on this device. Features added later will also store their data locally on your device only and will not send it to an app server.',
    contactTitle: 'Contact',
    contactBody: 'Contact us at:',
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
