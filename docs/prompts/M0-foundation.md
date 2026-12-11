# Phase M0: Foundation

Gate: none.
Read `00-global-contract.md` first. Then read `DECISIONS.md`, `FACTS.md`, `STATUS.md`, and `REQUIREMENTS.md`.

## Goal

Create the application shell that every later phase builds on. M0 has no FPL data, no proxy, no IndexedDB, and no calculations. It delivers a bilingual, accessible, installable shell with placeholder pages.

## Scope

1. **Project setup.** Vite, React, TypeScript in strict mode, npm. Tailwind CSS with logical utilities only (contract section 3). Configure the test runner with Vitest and React Testing Library. Install only the packages M0 uses. Other approved packages (Dexie, TanStack Query, zod, and so on) are added in the phase that first uses them.
2. **Internationalisation.** Arabic (`ar`, RTL) and English (`en`, LTR). Every key exists in both languages. Switching language sets `lang` and `dir` on `<html>`. The default language is Arabic.
3. **Responsive shell.**
   - Mobile: bottom navigation.
   - Desktop: sidebar navigation.
   - Five destinations: Dashboard, Teams, Planner, Compare, Explore.
   - Choose the breakpoint with a Tailwind breakpoint and report the value you chose. Do not invent a new decision.
   - Navigation must work by keyboard and expose the current page with `aria-current`.
4. **Theme.** Dark and light. Default follows `prefers-color-scheme`. A user toggle overrides it and is stored in `localStorage`. Both themes meet WCAG 2.2 AA (D-24). Respect reduced motion.
5. **Placeholder pages.** Five pages, one per destination. Each shows its name and one line stating that the feature is not built yet. No button may do nothing (REQ-048). Use no text that implies an account, login, or FPL write (REQ-049).
6. **Logo and icons.**
   - A logo SVG under `src/assets/` or `public/`.
   - A script `scripts/build-icons.ts` that generates PWA icons (192, 512, maskable 512, and apple-touch-icon) under `public/icons/`.
   - The script must run without the network.
   - Rasterising SVG to PNG normally needs a dependency. No such dependency is approved in `DECISIONS.md`. If no approved method exists, stop at this item, report it, and do not add a package.
7. **Fonts.** Self-host IBM Plex Sans Arabic with Tajawal as fallback (D-27). Include the OFL licence text for each font under `public/fonts/` or `src/assets/fonts/`. Do not load fonts from a CDN or Google Fonts (D-39).
8. **Legal text (bilingual).** A page reachable from the shell that states:
   - The app is independent and unofficial, and is not affiliated with Fantasy Premier League or the Premier League.
   - The app is read-only with respect to FPL and does not log in.
   - Contact address: `167242025+Mlesh7l@users.noreply.github.com` (D-25b).
   - Data stays on the device (D-18), with a note that it will be added as features arrive.
   - No text claims to be an official product.
9. **PWA shell caching.** Use `vite-plugin-pwa`. The app shell works offline after first load. Only the shell is cached in M0. Caching of API responses is not part of M0.
10. **Service worker update prompt (D-30).** When a new version is ready, show a prompt with a button to reload and a button to dismiss. Both buttons must work.

## Out of scope

- Any FPL request, proxy route, `/api/*` function, or Cloudflare Function (M1).
- Dexie or any IndexedDB code (M1).
- Team input, calculations, charts, or rules reading (M1 onward).
- Playwright (M8).
- Deployment of any kind (the owner deploys).

## Accessibility and quality requirements

- Every interactive element has a visible focus style.
- Every control is operable by keyboard.
- Touch targets are at least 24 by 24 CSS pixels (WCAG 2.2 criterion 2.5.8). Primary navigation targets are larger.
- Text contrast is at least 4.5:1 for normal text and 3:1 for large text, in both themes.
- Palette starts from navy `#0B1220`, lime `#B8F34A`, and neutral `#F5F7F2`. Adjust only where contrast fails. Do not write the final values into `FACTS.md`. Propose them in your report (contract section 11). The owner records them.

## Deliverables

- Application source under `src/`.
- Icon script `scripts/build-icons.ts` and generated icons under `public/icons/`.
- Font files and licence texts.
- Web app manifest with name `MZAGY KORA`, short name in both languages where the format allows, `lang` and `dir` set per locale, and theme colours.
- Tests under `src/` (Vitest and RTL).
- Report in the format from contract section 13.

## Procedure

1. Check that the four docs and the contract are present and non-empty. If not, stop.
2. Write a plan listing the files you will create and the REQ IDs tagged M0 in `REQUIREMENTS.md` that you will cover.
3. Set up the project and install the M0 packages.
4. Build the i18n layer first, then the shell, then the pages, then theme, fonts, icons, legal text, and PWA.
5. Write the tests listed below.
6. Run typecheck, lint, test, and build. Paste the real counts.
7. Check for the placeholder address: `grep -rn "{{CONTACT_EMAIL}}" src/ public/ scripts/` must return zero matches. `docs/` is excluded because it documents the placeholder.
8. Update the M0 row in `STATUS.md` and the M0 rows in `REQUIREMENTS.md`.
9. End with the report.

## Required tests

- **Key parity:** every i18n key exists in `ar` and `en`. The test fails on any missing key in either language.
- **Direction:** switching language changes `lang` and `dir` on `<html>`.
- **Navigation:** all five destinations render. The current destination has `aria-current="page"`.
- **Keyboard:** a test tabs through the navigation and activates a destination with Enter.
- **Theme:** the toggle changes the theme and persists it. The default follows the system preference.
- **Placeholder pages:** each page renders its title and has no button without a handler.
- **Legal page:** the text contains the unofficial and non-affiliation statement and the D-25b address. It does not contain the words "account", "login", or "password".
- **Service worker update prompt:** the reload button and dismiss button each call their handler.
- **Manifest:** name is `MZAGY KORA`, icons referenced in the manifest exist in `public/icons/`, and `lang` values are `ar` and `en`.

Tests use no network. Do not write a test whose only check is that a function exists (contract section 9).

## Stop conditions (in addition to the contract)

- No approved method exists to rasterise the logo for icons. Stop at item 6 and report.
- Fonts cannot be obtained from a source you can verify. Stop at item 7 and report the URL and status.
- Contrast cannot reach AA with the given palette in one of the themes. Report the failing pairs and the values you tried. Do not change the palette without reporting it.

## Report

End with the contract section 13 format. Also list:
- The breakpoint value you chose.
- Each icon file with its size.
- Each font file with its licence file.
- The proposed final palette values with their contrast ratios for each pair.
- The output of the placeholder grep.
- Any REQ ID tagged M0 that is not DONE, with the reason.
