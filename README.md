# mzagy-kora

A planning-stage project for the 2026/27 Fantasy Premier League (FPL) season:
track FPL teams locally, compare gameweeks, and plan drafts — with official
FPL data only, bilingual (Arabic RTL / English LTR), and no login.

> **Status: planning only — no application code yet.**
> Probe P0 has not run yet, and all phases are `NOT STARTED`.
> See [docs/STATUS.md](docs/STATUS.md) for the phase tracker.

## Planned features

Based on [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md):

- Add FPL teams by Team ID, validated through a proxy before saving
- Groups and dashboard, with public-league sections
- Gameweek view (list and pitch), captain and transfer scoring
- Season history chart with a table alternative
- Local drafts and a rules engine for 2026/27 (official sources only)
- Backup export/import and team comparison
- Explore page using official FPL data only

## Repository contents

```
docs/
  DECISIONS.md        Decision log (D-01 …)
  FACTS.md            Verified facts and open (unverified) items
  REQUIREMENTS.md     Requirement traceability matrix (REQ-001 …)
  STATUS.md           Current phase, gates, blockers, pending decisions
  prompts/            One implementation prompt per phase
    00-global-contract.md
    M0-foundation.md
    M1-fpl-teams-data-path.md
    M2-groups-dashboard.md
    M3-gameweek-view.md
    M4-history-chart.md
    M5-drafts-rules.md
    M6-backup-comparison.md
    M7-explore.md
    M8-release.md
    R-rules-2026-27.md
```

## Implementation phases

| Phase | Description | Gate |
|---|---|---|
| P0 | Probe FPL endpoints (owner runs locally) | none |
| R | Verify official 2026/27 rules | parallel with M0 |
| M0 | Foundation | none |
| M1 | FPL teams and data path | M0 |
| M2 | Groups and dashboard | M1 |
| M3 | Gameweek view | M2 |
| M4 | History chart | M3 |
| M5 | Drafts and rules | R + M3 |
| M6 | Backup and comparison | M5 |
| M7 | Explore | M3 + M4 |
| M8 | Release | all previous phases |

Start with [docs/STATUS.md](docs/STATUS.md), then
[docs/prompts/00-global-contract.md](docs/prompts/00-global-contract.md).
