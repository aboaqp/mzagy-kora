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
      description: 'أضف فرق الفانتازي وتابعها محليًا من هنا لاحقًا.',
      placeholder: 'هذه الميزة لم تُبنَ بعد.',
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
      description: 'Add and follow fantasy teams locally from here later.',
      placeholder: 'This feature is not built yet.',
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
