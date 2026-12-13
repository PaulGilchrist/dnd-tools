---
name: readme
description: Update README.md to ensure all currently implemented features are covered.
---

Do a really good review of this application starting with the following:

- README.md
- AGENTS.md (project agent instructions — keep consistent with README's feature claims)
- docs/architecture.md (authoritative structure doc — but verify against source if it predates recent commits)
- docs/app-exploration.md (plus the docs/app-exploration-archive-*.md files for history)
- docs/test-setup-playbook.md (mechanics/recipes — useful for ground-truth behavior claims)
- git commits since README.md's last update (`git log -1 --format=%ad -- README.md`, then `git log --oneline <that-date>..HEAD`)
- the live feature surface: `src/App.jsx` (route table) and `src/config/navRoutes.js` (nav + version-gated items)
- other relevant files (package.json scripts, public/data layout)

Gain a knowledge of what this application is, and what features it offers. Then use that information to make sure the current README.md mentions important features. This will help people who find the application on GitHub decide if they want to give it a try. The file already exists so update it as needed — README.md is the ONLY file this command may modify.

## dnd-tools specifics

- **Audience:** players and DMs evaluating the app on GitHub — not maintainers. Match the README's existing voice and format (emoji-led headings, feature-area sections).
- **Verify before claiming:** docs and READMEs both age. Confirm every feature claim against current code (route table, nav config, components) — never carry a claim forward just because a doc repeats it. Do not document planned/unbuilt roadmap items (unchecked items in `.opencode/plans/`) as shipped features.
- **Feature areas the README should demonstrably cover** (verify each against the live app/code first):
  - Dual 5e/2024 rule versions with a persisted toggle; 2024-only lanes (Backgrounds, Weapon Mastery, Maneuvers) hidden from nav under 5e; 5e-only content pages (Fighting Styles, Wild Magic Surge, Ability Scores) flagged under 2024
  - Lanes: Spells (known/prepared/bookmarked tracking), Monster Search + Monster Lore (type/subtype grouping), Magic Items, Equipment (weapon properties, version-filtered datasets), Rules reference (full-text general search with match navigation, races/subraces, classes with level tables + subclass/major options, conditions, feats), Locations with full-screen map images
  - Command palette (Cmd/Ctrl+K), `?index=` deep links that expand + scroll, shareable filter URLs (Copy link)
  - Persistence across sessions via localStorage (filters, bookmarks, known/prepared spells) with per-rule-version tracking
  - Dark/light theme, including cross-app theme carry-over with dnd-campaign-suite via the `?theme=` URL param
  - 3D dice roller tray (d4–d20 thrown over page content, sound toggle)
  - Print-friendly layouts (native browser printing)
- **Architecture facts worth reflecting accurately (or at least not contradicting):** no backend — static JSON data synced one-way from dnd-campaign-suite; deployed on GitHub Pages under the `/dnd-tools/` subpath (every URL needs the prefix); installable PWA manifest but NO service worker, so never claim offline support; session-scoped in-memory data cache (reloads refetch).
- **Companion-app section:** keep the dnd-campaign-suite relationship accurate (upstream data source + shared theme key/param). Verify the linked app/URL still exists.
- **Links:** check every URL in the README resolves — remember the GitHub Pages subpath, and the deployed site can lag `main` (cross-check against the local build when in doubt).
