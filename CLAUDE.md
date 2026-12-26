# CLAUDE.md

## graphify (mandatory)

This repo has a graphify knowledge graph in `graphify-out/`. The following rules are mandatory:

1. **Graph first.** Before using Grep, Glob, find, rg, or Read, you must first consult the graph via `graphify query`, `graphify path`, `graphify explain`, or `graphify-out/wiki/index.md`.
2. **Always check the graph** when:
   - tracing call chains,
   - mapping cross-module dependencies,
   - checking the blast radius of a refactor.
3. **Fallback.** Grep/Glob/find/rg/Read may be used only:
   - after graphify returns no relevant nodes, or
   - when inspecting files that are not indexed in the graph.

## Linked repo: seat-tracker-extension (inviolable)

This repo is linked to `../seat-tracker-extension` (same parent folder). The rules below cannot be broken:

1. **Keep both repos working in parallel.** Every feature that is added, updated, or removed is linked between the two repos. Verification, updates, syncing, and any other work must take both repos into account.
2. **Reading and writing both repos is always allowed, without asking.** You may read, change, and move files in either repo whenever the work needs it.
3. **Follow the other repo's rules when working in it.** `seat-tracker-extension` has its own `CLAUDE.md`, other `.md` files, a `graphify-out/` folder, and mandatory graphify rules. Whenever you read or work in that repo, follow its rules, never this repo's.
4. **Every update goes to both repos.** When a change has a counterpart in the other repo, apply it there too.

## Versions and changes (mandatory)

- Never change the version on a branch (manifest.json in the extension, package.json in the app).
- Every change adds one note to changes/ in the repo it changes:
  changes/<who>-<short-name>.md with front matter type (feature|fix), where
  (extension|app|both|database) and by, then one to three plain sentences about what someone
  using Seat Tracker sees. Database changes are noted in the extension with where: database.
  A change in both repos gets a note in each. The tests fail without one.
- Only the releaser makes a release, on main: ./release.sh (extension) or npm run release (app).
  It picks the version from the notes (any feature: minor, only fixes: patch, --major by hand),
  writes the changelog entry, deletes the notes and commits. Never edit core/changelog.js or
  src/changelog.json by hand.
- The app's requests must never say seat-tracker-extension/ in X-Client-Info: the database
  would judge the app's version against the extension's required version.
