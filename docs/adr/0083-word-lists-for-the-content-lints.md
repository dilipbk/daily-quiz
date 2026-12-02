# 0083. Word lists for the content lints

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-11-23, accepted 2026-12-02 |
| **Ticket** | `CT-02` |
| **Requirements** | EG-35, EG-36, L10N-06, TX-09; ADR 0021 (the near-neighbour lint) |

## Context

`content:validate` checks two things against fixed lists. A region tag must be an assigned ISO 3166-1 alpha-2 code (`region.invalid_code`). A typed answer that allows typos is compared with real answers a player could mistake for it, and country names and element names are two of those sources (`typed.near_neighbour`, `typed.near_place`). The tool needs these lists as data, with a known source, a version and a licence, so that a reader can tell where each entry came from and how to refresh it.

## Decision

Three lists and one set of codes live as TypeScript constants in `packages/content-tools/src/data/`. They are constants, not JSON, so they load the same way in a browser, on Hermes and in Node. Each file starts with a comment naming its source, version, the date it was checked and its licence.

| Data | Source | Version | Licence |
|---|---|---|---|
| `regionCodes`: 249 assigned ISO 3166-1 alpha-2 codes | Unicode CLDR, `cldr-json`, `cldr-localenames-full/main/en/territories.json` | 49.0.0, checked 2026-11-23 | Unicode License v3; the notice is kept in the file header |
| `countryNames`: the English name of each code | the same file, default names only | 49.0.0 | the same |
| `elementNames`: 118 elements, IUPAC spelling | IUPAC Periodic Table of the Elements (4 May 2022 edition), `iupac.org` | checked 2026-11-23 | facts; no licence applies |
| `elementNameUsSpellings`: `aluminum`, `cesium` | the American spellings of the two names that differ from IUPAC's | | facts |

How the region codes are built: take every two-letter, upper-case key in the CLDR territory file and drop the ones ISO does not officially assign (AC, CP, CQ, DG, EA, EU, EZ, IC, TA, UN, QO, XA, XB, XK, ZZ) and every `-alt-` variant. That leaves exactly 249. `XK` (Kosovo) is user-assigned in ISO, so a file that tags it is refused. `UK` is not an ISO code either; the code for the United Kingdom is `GB`.

Element names use IUPAC's spelling (aluminium, caesium, sulfur). EG-15 asks for American spelling in questions, so a typed answer can be `aluminum` or `cesium`. The lint reads both lists as candidates. The test that counts 118 covers `elementNames` only.

**To refresh.** Find the latest tag with `gh api repos/unicode-org/cldr-json/releases/latest --jq .tag_name`. Fetch `territories.json` and `LICENSE` at that tag, repeat the filtering above, replace the two arrays and the header, and run the tests: they hold the count at 249 and check that the names are unique once normalized. For the elements, check IUPAC's page for a new element or a spelling change. The tests hold the count at 118. Record the new tag and date in the file header and in a new row here or a new ADR.

## Alternatives considered

- **The UN M49 country list.** It is free to read, but it is a statistical list. It covers areas and regions as well, and its codes are not the ISO codes content authors write.
- **ISO's own platform.** It is the authority, but the data is not freely redistributable, and a repository can't carry it.
- **A library such as `i18n-iso-countries`.** It would hide the source and version inside `node_modules`, add a third dependency to a pure entry that needs only `yaml` and `zod` beside the workspace packages, and would not load in the same way everywhere. A generated constant with a header is easier to review.
- **JSON files.** They need import attributes in Node and a loader on Hermes.

## Consequences

- The near-neighbour lint, lint (a), reads `countryNames`, `elementNames` and `elementNameUsSpellings`. `typed.near_place` uses `countryNames`.
- CLDR names are modern short English names ("Czechia", "Myanmar (Burma)"). The lint reads each name in two more forms a player may type: with "&" read as "and" ("Bosnia & Herzegovina" as "Bosnia and Herzegovina"), and each part around a parenthetical on its own ("Myanmar (Burma)" as "Myanmar" and "Burma"). An answer a player types with another common name is not covered; the bank's own answers cover those.
- Capitals are not in this release. A list of them is proposed ticket P3, which needs its own source and licence check.
- A refresh is a small pull request: new constants, new header, green tests.
