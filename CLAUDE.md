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
2. **Reading the other repo is allowed** when you need content that isn't in this repo. You may read the files you need there, and move them between the repos if needed.
3. **Follow the other repo's rules when working in it.** `seat-tracker-extension` has its own `CLAUDE.md`, other `.md` files, a `graphify-out/` folder, and mandatory graphify rules. Whenever you read or work in that repo, follow its rules, never this repo's.
4. **Do nothing on your own without permission.** Don't read or act on anything unless you've been properly allowed to.
5. **Every update goes to both repos, and needs permission first.** Before making any update that has to happen, stop and ask the user for permission. Only then apply the change to both repos.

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
