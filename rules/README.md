# rules/ — official 2026/27 FPL rules (phase R)

`2026-27.json` is the single source of 2026/27 rules for later phases (D-08).
Every value comes from an official page fetched on **2026-12-12**. Nothing was
taken from memory, a previous season, or a third-party site. Each field follows
D-09 exactly: `value`, `status` (`verified` / `not_found` / `conflict`),
`sourceUrl`, `quote`. Verified quotes are copied verbatim (whitespace
normalized) from the snapshot of their `sourceUrl`.

## Pages used (all HTTP 200; no URL was unfetchable)

Snapshots are the rendered text of each page (FPL help accordions expanded;
Premier League articles extracted from the official page HTML), each with a
title/URL header. `snapshots/index.json` lists every snapshot with its
`sha256`, `url`, `retrievedAt` (`2026-12-12`) and `httpStatus` (200).

| Snapshot id | URL | Used for |
|---|---|---|
| `fpl-help` | https://fantasy.premierleague.com/en/help | Corroboration: budget £100.0m, squad of 15, captain doubled, 1 free transfer + 4-point hit, rollover max five, four chips / two sets / no carry-over, deadline 90 minutes before first kick-off |
| `fpl-help-rules` | https://fantasy.premierleague.com/en/help/rules | **Primary source** for almost every required field (quoted in `2026-27.json`) |
| `fpl-help-faqs` | https://fantasy.premierleague.com/en/help/faqs | Cross-checks: formation, vice-captain, Triple Captain passing to vice-captain, selling price, rollover cap, deadlines, chip windows |
| `fpl-help-new` | https://fantasy.premierleague.com/en/help/new | `season` ("2026/27"); 2026/27 game updates |
| `pl-fpl-basics-managing-your-team` | https://www.premierleague.com/en/news/2174899/fpl-basics-managing-your-team | Starting-XI formation minima **including at least two midfielders** (see Differences), captain/vice-captain and bench corroboration |
| `pl-fpl-basics-making-transfers` | https://www.premierleague.com/en/news/2174907/fpl-basics-making-transfers | Corroboration: £100.0m budget, 1 free transfer, rollover to five, 4-point cost; selling-price fall example (see Field notes) |
| `pl-fpl-basics-chips` | https://www.premierleague.com/en/news/2174900/fpl-basics-chips | Chip counts (TWO of each; all four usable twice a season), Gameweek 1 restrictions for Free Hit and Wildcard |
| `pl-fpl-basics-scoring` | https://www.premierleague.com/en/news/2174909/fpl-basics-scoring | Cross-check only: action scoring table agrees with the FPL Rules scoring section. No field derived (see Not added) |
| `pl-fpl-changes-2026-27` | https://www.premierleague.com/en/news/4679873/all-you-need-to-know-about-changes-to-fpl-for-202627 | Corroboration: two chip sets / eight chips total, roll up to five free transfers. Also one half of the `chips.firstHalfDeadline` conflict below |

The FPL `/help` address redirects/serves the same content under `/en/help`;
snapshot `url` values record the final canonical `/en/...` page URLs.

## Field statuses (required fields)

All required fields are present with an explicit status. No required field is
`not_found`.

| Field | Status |
|---|---|
| `season` | verified (`"2026/27"`) |
| `squad.size` | verified (15) |
| `squad.maxPlayersPerClub` | verified (3) |
| `squad.positionQuotas` | verified |
| `squad.startingXIFormationRules` | verified |
| `budget.initial` | verified (£100 million) |
| `sellingPrice.rule` | verified |
| `transfers.freePerGameweek` | verified (1 after first deadline) |
| `transfers.rollover` | verified (cap: maximum 5 stored) |
| `transfers.hitPoints` | verified (4) |
| `chips.list` | verified (Bench Boost, Free Hit, Triple Captain, Wildcard; 2 each) |
| `captain.multiplier` | verified (2) |
| `captain.viceCaptainRule` | verified |
| `autoSubs.rule` | verified |
| `deadlines.rule` | verified (90 minutes before first kick-off) |

## Added fields (beyond the required list)

- `transfers.maxPerGameweekWithoutChip` — **verified (20)**. FPL Rules,
  Transfer rules: "At other times you are limited to 20 transfers in any
  single Gameweek. This rule does not apply when playing a Wildcard or a
  Free Hit chip." Added because a drafts/transfers engine (M5) needs it.
- `chips.firstHalfDeadline` — **conflict** (`value: null`, both quotes and
  URLs recorded). See Conflict below. Isolated to the first-half chip
  deadline datetime; chip names, counts and effects agree across sources.

## Conflict

`chips.firstHalfDeadline` (added field): the Gameweek 19 deadline that ends
the first set of chips is stated differently by two official pages fetched
on the same day:

- FPL Rules (`fpl-help-rules`): "The first set of these chips will be
  available from the start of your season until the Gameweek 19 deadline of
  Fri 1 Jan 20:30." (The same page's deadline table also lists Gameweek 19
  as Fri 1 Jan 20:30.)
- Premier League announcement of the 2026/27 changes (`pl-fpl-changes-2026-27`):
  "The first set of chips must be played before the Gameweek 19 deadline
  passes at 13:30 GMT on Saturday 2 January."

No value was chosen (D-09). This does not affect `chips.list`: both official
sources — and the FPL help introduction and Premier League basics chips
article — agree the four chips are Bench Boost, Free Hit, Triple Captain and
Wildcard, two of each (eight in total).

## Differences considered (not marked conflict)

- **Midfielder minimum in the starting XI.** The FPL Rules formation sentence
  ("1 goalkeeper, at least 3 defenders and at least 1 forward") does not
  mention midfielders. The Premier League managing-your-team article states
  the fuller rule including "at least two midfielders". This is a supplement,
  not a different value for goalkeeper/defenders/forwards, so
  `squad.startingXIFormationRules` is verified from that Premier League page
  and the second URL is recorded here (per phase R procedure step 4).
- **Wildcard availability in Gameweek 1.** FPL Rules say the first Wildcard
  is available after the first Gameweek; the Premier League basics chips
  article says Wildcard (and Free Hit) can't be played in Gameweek 1; the
  FPL FAQs say both chips are unavailable for the opening Gameweek. The
  `chips.list` restrictions use the explicit Gameweek 1 statements.

## Field notes (composite fields)

For composite verified fields the `quote` is the verbatim passage supporting
the core of the value in the `sourceUrl` snapshot; the remaining parts are
supported verbatim by the snapshots/sections below.

- `squad.positionQuotas`: squad part (GK 2, DEF 5, MID 5, FWD 3) is in the
  quoted FPL Rules squad-size passage. Starting-XI minima are in
  `squad.startingXIFormationRules` (Premier League managing article). No
  official page states separate starting-XI **maxima** for defenders,
  midfielders or forwards, so none are recorded; only the goalkeeper maximum
  of 1 is stated ("one goalkeeper"). Squad totals bound the XI counts.
- `sellingPrice.rule`: the rise formula (keep half the increase, rounded down
  to the nearest £0.1m) is quoted from FPL Rules. The fall behaviour in
  `onPriceFall` restates the Premier League basics transfers example
  (bought £5.0m, drops to £4.7m, selling price £4.7m; "Every £0.1m change is
  lost").
- `transfers.freePerGameweek`: "before first deadline: unlimited at no cost"
  is the first sentence of the FPL Rules Transfer rules section.
- `chips.list`: counts of 2 per chip are stated in the Premier League basics
  chips article ("This season you will have TWO of each chip"; "All four
  chips can each be used twice a season") and corroborated by the Premier
  League announcement (eight chips in total). Free Hit non-consecutive and
  saved-free-transfers-retained rules are in the FPL Rules chips section;
  Gameweek 1 restrictions are in the Premier League basics chips article.
- `captain.viceCaptainRule`: the general doubling rule is quoted from FPL
  Rules. Note for M3/M5: the FPL FAQs state the Triple Captain bonus passes
  to the vice-captain if the captain does not play (and is lost if neither
  plays); the chip effect itself is in `chips.list`.

## Not found / not added

- Required fields: nothing is `not_found`.
- Starting-XI maxima for DEF/MID/FWD: not stated on any fetched official
  page (see `squad.positionQuotas` note). Not invented.
- Action scoring tables (points per goal/assist/clean sheet, BPS table) are
  present in the snapshots and agree between FPL Rules and the Premier
  League scoring basics article, but no field was added: no document requires
  MZAGY KORA to recompute action-level points (official player points come
  from the FPL data path). This can be revisited if a later phase needs it.

## Verification

```sh
node scripts/verify-rules.ts
```

The script makes **no network calls**. It recomputes every snapshot SHA-256
against `snapshots/index.json`, checks that URLs are on official domains,
checks each D-09 field has exactly `value`/`status`/`sourceUrl`/`quote` with
status-consistent content, confirms every required field is present, confirms
each verified/conflict quote appears verbatim (whitespace-normalized) in the
snapshot for its URL, and confirms `season` equals `"2026/27"`.

Deviation from the optional-script wording in the phase prompt: the script
checks structure with plain TypeScript instead of zod, because zod is not a
direct dependency in `package.json` and adding a dependency is outside this
phase's allowed deliverables. Behaviour is otherwise as specified.
