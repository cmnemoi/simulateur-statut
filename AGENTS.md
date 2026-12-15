# TDD / XP
- Work in small batches.
- Find the tiniest commit you can push in production ASAP.
- Commit atomically.
- For new behaviour, write the failing test before production code. 
- For refactoring, stay green and preserve behaviour.
- Run the relevant tests and static analysis before and after each batch, and fix anything you broke before continuing.

# Clean code
Whenever you write or refactor code, load the `micro-design` skill.

# Project
- Trunk-based development: commit small, green changes directly on `main`. No branches.
- Before each push, run `npm run build` and `npm run test:e2e`.
- Name things in French, with the words of `docs/glossaire.md`. Never translate a tax term.
- Published contracts keep their English keys: the exported JSON and the `fire-sim-pub-v3` settings.
- A behaviour change starts in `docs/specs/`, then gets a red test with its `@spec` link.
- Run `npm run references` only when a commit changes results on purpose.
