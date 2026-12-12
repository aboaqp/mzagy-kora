import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ar, en } from '../i18n/translations';
import { renderApp } from '../test/render-app';

const forbidden = /\b(account|login|password)\b/i;
const contactEmail = '167242025+Mlesh7l@users.noreply.github.com';

function mainScope() {
  return within(screen.getByRole('main'));
}

describe('Legal page pilot (In Plain Terms)', () => {
  it('en: tagline h1 in two lines and eyebrow screen name, with no last-updated line', () => {
    renderApp('/legal', 'en');
    const main = mainScope();

    const heading = main.getByRole('heading', { level: 1 });
    expect(heading.textContent).toContain('Lower expectations...');
    expect(heading.textContent).toContain('Smarter management.');
    // Eyebrow pill (a span; the footer nav link carries the same label).
    expect(
      main.getAllByText('In Plain Terms').some((el) => el.tagName === 'SPAN'),
    ).toBe(true);
    expect(document.body.textContent ?? '').not.toContain('Last updated:');
    expect(document.body.textContent ?? '').not.toContain('12 Dec 2026');
  });

  it('ar: tagline h1 in two lines and eyebrow screen name', () => {
    renderApp('/legal', 'ar');
    const main = mainScope();

    const heading = main.getByRole('heading', { level: 1 });
    expect(heading.textContent).toContain('توقعات أقل');
    expect(heading.textContent).toContain('إدارة أذكى');
    expect(
      main.getAllByText('بكل وضوح').some((el) => el.tagName === 'SPAN'),
    ).toBe(true);
    expect(document.body.textContent ?? '').not.toContain('آخر تحديث:');
  });

  it('en: feature cards with Coming soon badges and teams (never accounts) copy', () => {
    renderApp('/legal', 'en');
    const main = mainScope();

    expect(main.getByText('App features')).toBeInTheDocument();
    expect(main.getByText('All your teams on one screen')).toBeInTheDocument();
    expect(
      main.getByText(
        'Add more than one FPL team by Team ID and follow them side by side without switching between your teams every time.',
      ),
    ).toBeInTheDocument();
    expect(main.getByText('Your draft for the coming gameweeks')).toBeInTheDocument();
    expect(main.getAllByText('Coming soon')).toHaveLength(2);
  });

  it('en: card icons sit beside titles (h-11 tiles, badge in title row, terms list full-width below)', () => {
    renderApp('/legal', 'en');
    const main = mainScope();

    // Feature card: icon tile first, badge at the end of the title row.
    const featureTitle = main.getByRole('heading', {
      name: 'All your teams on one screen',
    });
    const featureCard = featureTitle.closest('article');
    expect(featureCard).not.toBeNull();
    const featureRow = featureTitle.parentElement;
    expect(featureRow).toHaveClass('flex', 'justify-between');
    expect(within(featureRow as HTMLElement).getByText('Coming soon')).toBeInTheDocument();
    expect(featureRow?.parentElement).toHaveClass('min-w-0', 'flex-1');
    const featureTile = featureCard?.querySelector('svg')?.parentElement;
    expect(featureTile).toHaveClass('h-11', 'w-11');
    expect(featureTile).not.toHaveClass('h-12');

    // Terms card: chip beside title/subtitle block, items list below header.
    const termTitle = main.getByRole('heading', { name: "What we don't do" });
    const termCard = termTitle.closest('article');
    expect(termCard).not.toBeNull();
    expect(termTitle.parentElement).toHaveClass('min-w-0');
    const chip = termCard?.querySelector('svg')?.parentElement;
    expect(chip).toHaveClass('h-11', 'w-11');
    expect(chip).not.toHaveClass('h-12');
    const list = termCard?.querySelector('ul');
    expect(list).not.toBeNull();
    expect(list).toHaveClass('mt-3');
    expect(termTitle.closest('ul')).toBeNull();
  });

  it('ar: feature titles present with both Coming soon badges', () => {
    renderApp('/legal', 'ar');
    const main = mainScope();

    expect(main.getByText('مميزات التطبيق')).toBeInTheDocument();
    expect(main.getByText('كل فرقك في شاشة واحدة')).toBeInTheDocument();
    expect(main.getByText('مسوّدة فريقك للجولات الجاية')).toBeInTheDocument();
    expect(main.getAllByText('قريباً')).toHaveLength(2);
  });

  it('en: terms-in-brief cards, decision card, and external official button', () => {
    renderApp('/legal', 'en');
    const main = mainScope();
    const text = document.body.textContent ?? '';

    expect(main.getByText('Terms in brief')).toBeInTheDocument();
    expect(main.getByText('What we do')).toBeInTheDocument();
    expect(main.getByText('The useful part')).toBeInTheDocument();
    expect(main.getByText('We analyze it with you before you make a decision.')).toBeInTheDocument();
    expect(main.getByText("What we don't do")).toBeInTheDocument();
    expect(main.getByText('Your team stays safe')).toBeInTheDocument();
    expect(
      main.getByText('We never edit, transfer, or change anything in your team.'),
    ).toBeInTheDocument();
    // Owner-removed know card: title, subtitle, and items stay absent.
    expect(text).not.toContain('What to know');
    expect(text).not.toContain('Between you and the app');
    expect(text).not.toContain('Your data is stored on your device.');
    expect(text).not.toContain(
      'Data may be delayed or differ from the official site — check the official site before important decisions.',
    );
    expect(text).not.toContain(
      'For personal use only; this content may not be republished.',
    );
    // Removed claim clause stays absent (affiliation sentence remains).
    expect(text).not.toContain('does not claim to be an official product');
    expect(
      main.getByText(
        'In the end: the decision is yours, and we are here to help you think.',
      ),
    ).toBeInTheDocument();

    const mailto = main.getByRole('link', { name: 'Contact us' });
    expect(mailto).toHaveAttribute('href', `mailto:${contactEmail}`);
    expect(mailto).toHaveClass('legal-deep-gradient', 'text-white');

    const official = main.getByRole('link', { name: 'Official FPL site' });
    expect(official).toHaveAttribute(
      'href',
      'https://fantasy.premierleague.com/',
    );
    expect(official).toHaveAttribute('target', '_blank');
    expect(official).toHaveAttribute('rel', 'noopener noreferrer');

    expect(text).not.toMatch(forbidden);
    expect(text).not.toMatch(/sync/i);
    expect(text).not.toContain('logos');
  });

  it('ar: terms cards include the exact analysis phrase and omit sync/logos sentences', () => {
    renderApp('/legal', 'ar');
    const main = mainScope();
    const text = document.body.textContent ?? '';

    expect(main.getByText('الشروط باختصار')).toBeInTheDocument();
    expect(main.getByText('إحنا بنعمل إيه')).toBeInTheDocument();
    expect(text).toContain('بنحللها معاك');
    expect(main.getByText('بنحللها معاك قبل ما تاخد قرار.')).toBeInTheDocument();
    expect(main.getByText('إحنا مش بنعمله')).toBeInTheDocument();
    expect(main.getByText('فريقك بأمان')).toBeInTheDocument();
    // Owner-removed know card stays absent in Arabic too.
    expect(text).not.toContain('محتاج تعرف');
    expect(text).not.toContain('اللي بينك وبين التطبيق');
    expect(text).not.toContain('بياناتك محفوظة على جهازك.');
    expect(text).not.toContain(
      'البيانات ممكن تتأخر أو تختلف عن الموقع الرسمي — راجع الموقع الرسمي قبل أي قرار مهم.',
    );
    expect(text).not.toContain('الاستخدام شخصي، وممنوع إعادة نشر المحتوى ده.');
    expect(text).not.toContain('ولا يدّعي أنه منتج رسمي منهما');
    expect(
      main.getByText('في الآخر: القرار قرارك، وإحنا هنا نساعدك تفكر.'),
    ).toBeInTheDocument();

    const mailto = main.getByRole('link', { name: 'كلّمنا' });
    expect(mailto).toHaveAttribute('href', `mailto:${contactEmail}`);
    const official = main.getByRole('link', { name: 'موقع FPL الرسمي' });
    expect(official).toHaveAttribute('target', '_blank');

    // Owner-omitted sentences stay absent in both languages.
    expect(text).not.toMatch(/تزامن|مزامنة|مزامنه/);
    expect(text).not.toContain('شعارات');
    expect(text).not.toMatch(forbidden);
  });

  it('en: full-terms section preserved by scroll; link and contact section removed', () => {
    renderApp('/legal', 'en');
    const main = mainScope();
    const text = document.body.textContent ?? '';

    // Owner removals: no full-terms link text, no contact heading, and
    // the email address no longer appears as visible page text. The
    // section itself stays (scroll-reachable, id + scroll margin kept).
    expect(text).not.toContain('Full terms');
    expect(main.queryByRole('heading', { name: 'Contact' })).toBeNull();
    expect(text).not.toContain(contactEmail);
    const section = document.querySelector('#full-terms');
    expect(section).not.toBeNull();
    expect(section).toHaveClass('scroll-mt-24');

    // Remaining legal bodies preserved byte-identical in content; the
    // read-only section is removed (its message now lives in the summary
    // card item asserted in the terms tests above).
    expect(text).toContain(en.legal.independentBody);
    expect(text).toContain(en.legal.dataBody);
    expect(main.getByText(en.legal.independentTitle)).toBeInTheDocument();
    expect(main.getByText(en.legal.dataTitle)).toBeInTheDocument();
    expect(text).not.toContain('Read-only with respect to FPL');

    // Decision-card mailto button intact (href source only for the email).
    const mailto = main.getByRole('link', { name: 'Contact us' });
    expect(mailto).toHaveAttribute('href', `mailto:${contactEmail}`);
    expect(text).not.toMatch(forbidden);
  });

  it('ar: full legal bodies preserved; contact section and visible email removed', () => {
    renderApp('/legal', 'ar');
    const text = document.body.textContent ?? '';
    expect(text).toContain(ar.legal.independentBody);
    expect(text).toContain(ar.legal.dataBody);
    expect(text).not.toContain('للقراءة فقط بالنسبة إلى الفانتازي');
    expect(text).toContain('Fantasy Premier League');
    expect(text).not.toContain('التواصل');
    expect(text).not.toContain('الشروط الكاملة');
    expect(text).not.toContain(contactEmail);
  });

  it('en: screen-name tab first (absolute, start), back link second (to /), both before the h1', () => {
    renderApp('/legal', 'en');
    const backLink = screen.getByRole('link', { name: 'Back to Dashboard' });
    expect(backLink).toHaveAttribute('href', '/');
    expect(backLink).toHaveClass('min-h-11');

    const tab = mainScope()
      .getAllByText('In Plain Terms')
      .find((el) => el.tagName === 'SPAN');
    if (!tab) {
      throw new Error('Screen-name tab pill not found');
    }
    expect(tab).toHaveClass(
      'bg-accent-bg',
      'text-on-accent',
      'rounded-full',
      'px-4',
      'py-1.5',
      'shadow-sm',
    );
    expect(tab).not.toHaveClass('border-line');
    const tabWrapper = tab.parentElement;
    expect(tabWrapper).toHaveClass('absolute', '-top-4', 'start-4', 'z-10');

    expect(
      tab.compareDocumentPosition(backLink) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.parentElement).toHaveClass(
      'legal-banner',
      'border-accent/40',
      'rounded-2xl',
    );
    expect(
      backLink.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('contains no forbidden wording on any English page', () => {
    for (const path of ['/', '/teams', '/planner', '/compare', '/explore', '/legal']) {
      window.localStorage.clear();
      const { unmount } = renderApp(path, 'en');
      expect(document.body.textContent ?? '', path).not.toMatch(forbidden);
      unmount();
      cleanup();
    }
  });
});
