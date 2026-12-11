# FACTS — verified facts and open items

## Owner-provided (accepted as input)
- New project, no existing repository.
- Target season: 2026/27.
- Cloudflare account exists. No custom domain. Use *.pages.dev.
- Preferred project slug: mzagy-kora.
- Rules source: official FPL help pages and official Premier League pages, fetched by the agent (phase R).
- xG and Clean Sheet source (D-12): official Premier League website, subject to verification.

## Not yet verified (must be confirmed before dependent work)
- [ ] FPL endpoint behaviour for: bootstrap-static, entry summary, history, picks per gameweek, transfers, event live, fixtures. Probe result: NOT RECEIVED.
- [ ] Whether FPL responses include CORS headers (proxy is planned regardless, for caching and allowlisting).
- [ ] Round state field names in bootstrap-static (is_current, is_next, finished, data_checked).
- [ ] Whether picks are visible for a given entry and gameweek (privacy and timing).
- [ ] Meaning of the transfers event field (needed for the Free Hit baseline, M5).
- [ ] Meaning of history fields: points, event_transfers_cost, points_on_bench, bank, chips (needed for M4).
- [ ] Standings response shape for leagues-classic (needed for M2, D-34).
- [ ] Whether a RATE_LIMITER binding is available on the owner's account.
- [ ] Whether the project slug mzagy-kora is accepted by Cloudflare.
- [ ] All 2026/27 rule values (phase R).
- [ ] robots.txt and terms for the official Premier League site (D-12).

## Not available or not configured
- xG and Clean Sheet data: not_configured until D-12 passes all three checks.
- Contact email (D-25): placeholder {{CONTACT_EMAIL}}.
