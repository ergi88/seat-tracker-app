# Graph Report - seat-tracker-app  (2026-11-26)

## Corpus Check
- 93 files · ~109,790 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1050 nodes · 1845 edges · 52 communities (46 shown, 6 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 49 edges (avg confidence: 0.69)
- Token cost: 219,241 input · 0 output

## Community Hubs (Navigation)
- Demo Data & Lot Model
- Store Actions & Mutations
- Sold Tickets & Pricing
- Deal Sheet UI
- Sector Sheet & Seats
- Add Request Flow
- Viagogo Page Parser
- Docs, Deploy & App Shell
- Icon Generator & Inventory
- Market Scan Comparison
- Last Sales Parser
- Package Dependencies
- App Tabs & Sheets
- Date & Money Formatting
- Core Utilities
- eBileta Site Adapter
- Delete & Confirm Sheets
- Stadium Map Rendering
- Notifications & Sync
- Venue Layouts
- Event Page
- PostTick Site Adapter
- Viagogo Listing View
- Alert Rules Engine
- Profit Calculation
- Extension Manifest
- Efinity Site Adapter
- Supabase & Persistence
- Accounts & Inbox Pages
- Core Settings
- App Badge & Settings
- Calculator & Money Inputs
- Router Navigation
- Prices Sheet
- Sales Aggregation
- Buys Card
- Core Sync Script
- PWA Install Prompt
- Request Toggles
- Listing Link & Delete
- Team Presence
- Write Boundary Test
- Icon 192
- Icon 512
- Maskable Icon
- Listing Draft Save
- Apple Touch Icon
- Win Text Helpers
- Vite Config

## God Nodes (most connected - your core abstractions)
1. `buildView()` - 31 edges
2. `must()` - 24 edges
3. `Store` - 22 edges
4. `me()` - 17 edges
5. `updateRequest()` - 17 edges
6. `time()` - 16 edges
7. `files` - 15 edges
8. `Seat Tracker app (phone PWA)` - 14 edges
9. `demoMirror()` - 12 edges
10. `lotsOf()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `App icon (ticket shape on dark rounded square with green status dot)` --conceptually_related_to--> `Install on phone (Add to Home Screen / Install app, update prompt)`  [INFERRED]
  public/icons/icon.svg → README.md
- `index.html (PWA shell, #app mount, loads /src/main.js)` --references--> `App icon (ticket shape on dark rounded square with green status dot)`  [INFERRED]
  index.html → public/icons/icon.svg
- `index.html (PWA shell, #app mount, loads /src/main.js)` --implements--> `Seat Tracker app (phone PWA)`  [INFERRED]
  index.html → README.md
- `index.html (PWA shell, #app mount, loads /src/main.js)` --implements--> `Install on phone (Add to Home Screen / Install app, update prompt)`  [INFERRED]
  index.html → README.md
- `save()` --calls--> `addRequest()`  [EXTRACTED]
  src/routes/AddRequest.svelte → src/lib/actions.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **App main tabs (Now, Events, Inventory, Money, Inbox)** — readme_now_tab, readme_events_tab, readme_inventory, readme_money_tab, readme_inbox_tab [EXTRACTED 1.00]
- **Lot-based cost and profit accounting** — readme_lot, readme_buy_price_from_lots, readme_stock_card, readme_to_buy, readme_sold_outside_viagogo [INFERRED 0.85]
- **Test-build-publish pipeline to GitHub Pages** — _github_workflows_deploy_build, _github_workflows_deploy_deploy, readme_github_pages_hosting, readme_shared_core [INFERRED 0.85]

## Communities (52 total, 6 thin omitted)

### Community 0 - "Demo Data & Lot Model"
Cohesion: 0.05
Nodes (69): airAlbaniaSectors(), barScan(), demoMirror(), demoScans(), demoVgScans(), FIXED, freeSeats(), MATE (+61 more)

### Community 1 - "Store Actions & Mutations"
Cohesion: 0.07
Nodes (65): addRequest(), bumpQty(), cleanAssigned(), CRITERIA, deepMerge(), deleteAccount(), deleteAlertsWithUndo(), deleteListingWithUndo() (+57 more)

### Community 2 - "Sold Tickets & Pricing"
Cohesion: 0.06
Nodes (41): money(), bySection(), inPeriod(), normCode(), offMap(), PERIODS, saleCode(), stats() (+33 more)

### Community 3 - "Deal Sheet UI"
Cohesion: 0.05
Nodes (37): ask, askShown, bought, breakEven, busy, buy, buyCurrency, buys (+29 more)

### Community 4 - "Sector Sheet & Seats"
Cohesion: 0.05
Nodes (37): add(), bar, catsText(), differ, freeTables, hiddenRows, loading, mine (+29 more)

### Community 5 - "Add Request Flow"
Cohesion: 0.05
Nodes (25): busy, catList, cats, client, error, ev, evKey, focused (+17 more)

### Community 6 - "Viagogo Page Parser"
Cohesion: 0.10
Nodes (24): blocksOf(), cardOf(), fold(), listFooter(), listingCardOf(), listingDiffs(), listingKey(), listingStatus() (+16 more)

### Community 7 - "Docs, Deploy & App Shell"
Cohesion: 0.08
Nodes (35): deploy.yml (Deploy to GitHub Pages workflow), BASE_PATH env (/<repo name>/), build job (checkout, npm ci, npm test, npm run build, upload dist), deploy job (actions/deploy-pages), index.html (PWA shell, #app mount, loads /src/main.js), App icon (ticket shape on dark rounded square with green status dot), Buy price from your lots, Buying (Buy tab: stock, lots per account, price list) (+27 more)

### Community 8 - "Icon Generator & Inventory"
Cohesion: 0.07
Nodes (24): dir, OUT, render(), ROOT, svg(), counts, dismiss(), dismissed (+16 more)

### Community 9 - "Market Scan Comparison"
Cohesion: 0.10
Nodes (21): byPrice(), compareMine(), compareStanding(), diffScans(), emptyStore(), fingerprintOf(), fitsQty(), matchSignedOut() (+13 more)

### Community 10 - "Last Sales Parser"
Cohesion: 0.09
Nodes (12): blocksOf(), isPastWhen(), nextTarget(), parseToast(), priceSplit(), priceText(), readToast(), scanPlan() (+4 more)

### Community 11 - "Package Dependencies"
Cohesion: 0.07
Nodes (26): idb-keyval, dependencies, idb-keyval, @supabase/supabase-js, description, devDependencies, svelte, @sveltejs/vite-plugin-svelte (+18 more)

### Community 12 - "App Tabs & Sheets"
Cohesion: 0.11
Nodes (16): DEPTH, href, TABS, bought, busy, f, comesBack, r (+8 more)

### Community 13 - "Date & Money Formatting"
Cohesion: 0.11
Nodes (15): ago(), clock(), day(), freshness(), fromToday(), when(), archived, live (+7 more)

### Community 14 - "Core Utilities"
Cohesion: 0.10
Nodes (14): byteLength(), cut(), dayStamp(), eventInfo(), fmtAt(), fmtClock(), inDailyWindow(), listingId() (+6 more)

### Community 15 - "eBileta Site Adapter"
Cohesion: 0.14
Nodes (22): aliasSector(), eventFromUrl(), eventPageUrl(), eventUrl(), idSMOf(), listEvents(), loadEvent(), parseEventList() (+14 more)

### Community 16 - "Delete & Confirm Sheets"
Cohesion: 0.15
Nodes (17): plural(), assignedOf(), remove(), confirm(), dropSale(), fillPrice(), flashRow(), persist() (+9 more)

### Community 17 - "Stadium Map Rendering"
Cohesion: 0.16
Nodes (21): animateTo(), byPrice(), clampVb(), down(), focus(), geometry(), info, lastTap (+13 more)

### Community 18 - "Notifications & Sync"
Cohesion: 0.15
Nodes (3): showNotification(), Store, supaDb()

### Community 19 - "Venue Layouts"
Cohesion: 0.13
Nodes (19): AIR_ALBANIA_SECTIONS, flipX(), KONGRESEVE_SECTIONS, matchVenue(), mirror(), poly(), rect(), remember() (+11 more)

### Community 20 - "Event Page"
Cohesion: 0.09
Nodes (20): anchor, archive(), done, mine, myListings, offMap, only, open (+12 more)

### Community 21 - "PostTick Site Adapter"
Cohesion: 0.18
Nodes (16): aliasSector(), buildCategories(), buildLayout(), catSlug(), decodeSeatsio(), eventUrl(), fetchSeatsio(), formatOf() (+8 more)

### Community 22 - "Viagogo Listing View"
Cohesion: 0.17
Nodes (15): changesOf(), DIFF_KINDS, inStands(), kindTest(), listingsOf(), M(), QTYS, search() (+7 more)

### Community 23 - "Alert Rules Engine"
Cohesion: 0.16
Nodes (17): badgeOf(), blocksFor(), cmpRow(), detail(), evaluate(), median(), nagAfter(), optionsFor() (+9 more)

### Community 24 - "Profit Calculation"
Cohesion: 0.18
Nodes (10): breakEvenAsk(), currencyOf(), formatLek(), formatMoney(), parseMoney(), parseNumber(), priceRange(), profitOf() (+2 more)

### Community 25 - "Extension Manifest"
Cohesion: 0.12
Nodes (16): extensionVersion, files, core/config.js, core/lastsales.js, core/market.js, core/profit.js, core/registry.js, core/rules.js (+8 more)

### Community 26 - "Efinity Site Adapter"
Cohesion: 0.21
Nodes (12): attr(), barSeats(), barTables(), eventFromUrl(), extraFromUrl(), humanize(), loadEvent(), num() (+4 more)

### Community 27 - "Supabase & Persistence"
Cohesion: 0.17
Nodes (6): SK, supa, unreachable(), update, freeText, profit

### Community 29 - "Core Settings"
Cohesion: 0.21
Nodes (13): badgesOn(), buyLimitsOf(), fxOverrideOf(), helperPages(), hm(), lastSaleEventsOf(), normalize(), num() (+5 more)

### Community 30 - "App Badge & Settings"
Cohesion: 0.20
Nodes (9): canBadge(), setBadge(), active, go(), line(), SECTIONS, setActive(), spy() (+1 more)

### Community 31 - "Calculator & Money Inputs"
Cohesion: 0.14
Nodes (7): perTicket, hiddenByStatus, lastRead, listingGroups, listings, listingTotals, sales

### Community 32 - "Router Navigation"
Cohesion: 0.22
Nodes (6): keep(), parse(), readSaved(), Router, sameSheet(), writeSaved()

### Community 33 - "Prices Sheet"
Cohesion: 0.18
Nodes (9): currency, onlyMissing, priced, q, rows, save(), saving, SOURCE (+1 more)

### Community 34 - "Sales Aggregation"
Cohesion: 0.25
Nodes (6): addTo(), emptySum(), groupSales(), rate(), saleFromApi(), sectionParts()

### Community 35 - "Buys Card"
Cohesion: 0.18
Nodes (5): editing, eventLimit, openId, siteLimit, unused

### Community 36 - "Core Sync Script"
Cohesion: 0.24
Nodes (8): check(), copy(), FILES, flat(), MANIFEST, ROOT, SOURCE, TARGET

### Community 38 - "Request Toggles"
Cohesion: 0.25
Nodes (8): setDone(), act(), field(), syncRequests(), toggleBought(), toggleCat(), toggleDone(), up()

### Community 39 - "Listing Link & Delete"
Cohesion: 0.33
Nodes (6): del(), delListing(), linkListing(), tell(), then(), track()

### Community 40 - "Team Presence"
Cohesion: 0.53
Nodes (3): conflicts(), score(), whoIsHere()

### Community 43 - "Icon 192"
Cohesion: 1.00
Nodes (3): App Icon 192px (PWA icon), Green Status/Active Indicator Dot, Ticket Symbol (blue ticket stub)

### Community 44 - "Icon 512"
Cohesion: 1.00
Nodes (3): App Icon 512px (PWA), Green Status/Availability Dot, Blue Ticket Motif

### Community 45 - "Maskable Icon"
Cohesion: 1.00
Nodes (3): Maskable PWA App Icon (512px), Green Status Badge (available/active indicator), Ticket Glyph (blue ticket with notches)

### Community 46 - "Listing Draft Save"
Cohesion: 0.67
Nodes (3): kindOf(), resetDraft(), saveListing()

## Knowledge Gaps
- **278 isolated node(s):** `name`, `private`, `version`, `type`, `description` (+273 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Store` connect `Notifications & Sync` to `Store Actions & Mutations`, `Sold Tickets & Pricing`, `Supabase & Persistence`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Why does `Router` connect `Router Navigation` to `Delete & Confirm Sheets`, `Sold Tickets & Pricing`, `Supabase & Persistence`, `App Tabs & Sheets`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Why does `SK` connect `Supabase & Persistence` to `Demo Data & Lot Model`, `Store Actions & Mutations`, `Sold Tickets & Pricing`, `Date & Money Formatting`, `Venue Layouts`, `Viagogo Listing View`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _278 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Demo Data & Lot Model` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._
- **Should `Store Actions & Mutations` be split into smaller, more focused modules?**
  _Cohesion score 0.06775268419104036 - nodes in this community are weakly interconnected._
- **Should `Sold Tickets & Pricing` be split into smaller, more focused modules?**
  _Cohesion score 0.058673469387755105 - nodes in this community are weakly interconnected._