# Domain docs

Single-context. How the engineering skills read this repo's domain documentation.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root: the project's terms.
- **`docs/adr/`**: ADRs that touch the area you're about to work in. Numbers come only from the register in `docs/adr/README.md`.
- **`docs/spec.md`** is the product's source of truth, with stable requirement IDs such as `DLY-04`. Cite them. **`docs/roadmap.md`** holds the ticket row and the stack decisions.

If one of these doesn't cover your topic, proceed silently.

## Use the glossary's vocabulary

When your output names a domain concept (an issue title, a test name, a refactor proposal), use the term as `GLOSSARY.md` defines it. Don't drift to synonyms.

If a concept you need isn't in the glossary, either you're inventing language the project doesn't use (reconsider) or there's a real gap: note it for the PM.

## Flag ADR conflicts

If your output contradicts an existing ADR, say so rather than silently overriding:

> _Contradicts ADR-0031 (Expo Router with native tabs), but worth reopening because…_

A decision that departs from an ADR or the spec is a new ADR from a reserved number, in the same pull request.
