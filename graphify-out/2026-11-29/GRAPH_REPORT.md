# Graph Report - seat-tracker-app  (2026-11-28)

## Corpus Check
- 106 files · ~157,009 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .css 1)

## Summary
- 1783 nodes · 3558 edges · 101 communities (89 shown, 12 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 263 edges (avg confidence: 0.85)
- Token cost: 219,241 input · 0 output

## Graph Freshness
- Built from commit: `a2efe897`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- model.js
- shapes.js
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
- me
- fmt.js
- Core Utilities
- eBileta Site Adapter
- assignedOf
- Stadium Map Rendering
- Notifications & Sync
- Venue Layouts
- Event Page
- PostTick Site Adapter
- VgScans.svelte
- Alert Rules Engine
- Profit Calculation
- Extension Manifest
- Efinity Site Adapter
- actions.js
- store
- Core Settings
- Settings.svelte
- Money.svelte
- Router Navigation
- Prices Sheet
- Sales Aggregation
- Buys Card
- Core Sync Script
- PWA Install Prompt
- Request Toggles
- Listing Link & Delete
- Team Presence
- must
- ref_node_assert
- Icon 192
- Icon 512
- Maskable Icon
- Listing Draft Save
- Apple Touch Icon
- Win Text Helpers
- PurchaseSheet.svelte
- NewLotSheet.svelte
- deploy.yml
- SalesBook.svelte
- DepositSheet.svelte
- demo.js
- ticketpdf.js
- Calculator.svelte
- plural
- Sheet.svelte
- sold.test.js
- SpentField.svelte
- lots.js
- lots.test.js
- core-registry.js
- RequestCard.svelte
- App.svelte
- money
- tickets.js
- icons.mjs
- ticketfile.js
- setUp
- venues.test.js
- VitalBanner.svelte
- store.svelte.js
- soldOnStubhub
- Tickets.svelte
- core-stages.js
- core-ticketalerts.js
- fillFromPdf
- MuteSheet.svelte
- devDependencies
- CLAUDE.md
- fillPrice
- same
- sk.js
- savePick
- Stepper.svelte
- .go
- unlink
- keyOf
- startSell
- useCats
- differ
- scripts
- VitalList.svelte
- deleteAccount
- saveAccount
- isReceived
- saveResPick
- byDate

## God Nodes (most connected - your core abstractions)
1. `must()` - 62 edges
2. `Store` - 58 edges
3. `Router` - 42 edges
4. `me()` - 41 edges
5. `store` - 40 edges
6. `SK` - 39 edges
7. `plural()` - 38 edges
8. `router` - 34 edges
9. `buildView()` - 32 edges
10. `money()` - 24 edges

## Surprising Connections (you probably didn't know these)
- `index.html (PWA shell, #app mount, loads /src/main.js)` --references--> `App icon (ticket shape on dark rounded square with green status dot)`  [INFERRED]
  index.html → public/icons/icon.svg
- `App icon (ticket shape on dark rounded square with green status dot)` --conceptually_related_to--> `Install on phone (Add to Home Screen / Install app, update prompt)`  [INFERRED]
  public/icons/icon.svg → README.md
- `GitHub Pages hosting (no own server)` --references--> `deploy.yml (Deploy to GitHub Pages workflow)`  [EXTRACTED]
  README.md → .github/workflows/deploy.yml
- `build job (checkout, npm ci, npm test, npm run build, upload dist)` --references--> `Shared code src/shared/sk (copies of extension core/sites modules)`  [EXTRACTED]
  .github/workflows/deploy.yml → README.md
- `run()` --calls--> `lotsOf()`  [EXTRACTED]
  tests/lots.test.js → src/lib/lots.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **App main tabs (Now, Events, Inventory, Money, Inbox)** — readme_now_tab, readme_events_tab, readme_inventory, readme_money_tab, readme_inbox_tab [EXTRACTED 1.00]
- **Test-build-publish pipeline to GitHub Pages** — _github_workflows_deploy_build, _github_workflows_deploy_deploy, readme_github_pages_hosting, readme_shared_core [INFERRED 0.85]
- **Lot-based cost and profit accounting** — readme_lot, readme_buy_price_from_lots, readme_stock_card, readme_to_buy, readme_sold_outside_viagogo [INFERRED 0.85]

## Communities (101 total, 12 thin omitted)

### Community 0 - "model.js"
Cohesion: 0.14
Nodes (29): autoMinutesOf(), autoSpentOf(), buildView(), buyLimitOf(), buyOf(), buysOf(), byNearest(), codeOf() (+21 more)

### Community 1 - "shapes.js"
Cohesion: 0.13
Nodes (27): editListing(), setListingBuy(), assignedFrom(), emptyMirror(), numOr(), prune(), SPECS, time() (+19 more)

### Community 2 - "Sold Tickets & Pricing"
Cohesion: 0.07
Nodes (25): cats, ev, hasOff, hasStanding, { key, view: startView = '' }, listings, map, minBlock (+17 more)

### Community 3 - "Deal Sheet UI"
Cohesion: 0.03
Nodes (65): ask, askShown, bought, breakEven, busy, buy, buyCurrency, buys (+57 more)

### Community 4 - "Sector Sheet & Seats"
Cohesion: 0.05
Nodes (32): bar, ev, { eventKey, sectorId, table = null }, freeTables, hiddenRows, loading, mine, myListings (+24 more)

### Community 5 - "Add Request Flow"
Cohesion: 0.08
Nodes (22): busy, catList, cats, client, error, ev, { eventKey = '', sec = '', qty: qtyIn = '', cats: catsIn = '' }, events (+14 more)

### Community 6 - "Viagogo Page Parser"
Cohesion: 0.10
Nodes (24): blocksOf(), cardOf(), fold(), listFooter(), listingCardOf(), listingDiffs(), listingKey(), listingStatus() (+16 more)

### Community 7 - "Docs, Deploy & App Shell"
Cohesion: 0.08
Nodes (31): deploy.yml (Deploy to GitHub Pages workflow), BASE_PATH env (/<repo name>/), build job (checkout, npm ci, npm test, npm run build, upload dist), deploy job (actions/deploy-pages), index.html (PWA shell, #app mount, loads /src/main.js), App icon (ticket shape on dark rounded square with green status dot), Buying (Buy tab: stock, lots per account, price list), Demo mode (?demo, dev only) (+23 more)

### Community 8 - "Icon Generator & Inventory"
Cohesion: 0.06
Nodes (29): makeAllTickets(), stillCounted(), counted, counts, dismiss(), dismissed, FILTERS, inv (+21 more)

### Community 9 - "Market Scan Comparison"
Cohesion: 0.10
Nodes (21): byPrice(), compareMine(), compareStanding(), diffScans(), emptyStore(), fingerprintOf(), fitsQty(), matchSignedOut() (+13 more)

### Community 10 - "Last Sales Parser"
Cohesion: 0.09
Nodes (11): blocksOf(), isPastWhen(), nextTarget(), parseToast(), priceSplit(), priceText(), readToast(), scanPlan() (+3 more)

### Community 11 - "Package Dependencies"
Cohesion: 0.15
Nodes (15): dependencies, idb-keyval@^6.3.0, pdf-lib@^1.17.1, pdfjs-dist@^6.5.438, @supabase/supabase-js@^2.117.3, description, name, private (+7 more)

### Community 12 - "me"
Cohesion: 0.18
Nodes (25): afterPurchase(), cleanAssigned(), countedLot(), createTicketLot(), deleteAlertsWithUndo(), deleteListingWithUndo(), deleteTicket(), followRequest() (+17 more)

### Community 13 - "fmt.js"
Cohesion: 0.07
Nodes (35): ago(), clock(), day(), freshness(), fromToday(), longDay(), when(), win() (+27 more)

### Community 14 - "Core Utilities"
Cohesion: 0.10
Nodes (14): byteLength(), cut(), dayStamp(), eventInfo(), fmtAt(), fmtClock(), inDailyWindow(), listingId() (+6 more)

### Community 15 - "eBileta Site Adapter"
Cohesion: 0.13
Nodes (20): aliasSector(), eventUrl(), idSMOf(), listEvents(), loadEvent(), parseEventList(), parsePrices(), parseSeats() (+12 more)

### Community 16 - "assignedOf"
Cohesion: 0.24
Nodes (13): assignedOf(), base(), dropSale(), flashRow(), fromP(), persist(), saveNote(), savePlace() (+5 more)

### Community 17 - "Stadium Map Rendering"
Cohesion: 0.13
Nodes (25): animateTo(), byPrice(), clampVb(), down(), focus(), geometry(), info, lastTap (+17 more)

### Community 19 - "Venue Layouts"
Cohesion: 0.23
Nodes (12): AIR_ALBANIA_SECTIONS, flipX(), KONGRESEVE_SECTIONS, matchVenue(), mirror(), poly(), rect(), remember() (+4 more)

### Community 20 - "Event Page"
Cohesion: 0.07
Nodes (25): anchor, archive(), done, ev, { key }, mine, myListings, offMap (+17 more)

### Community 21 - "PostTick Site Adapter"
Cohesion: 0.17
Nodes (16): aliasSector(), buildCategories(), buildLayout(), catSlug(), decodeSeatsio(), eventUrl(), fetchSeatsio(), formatOf() (+8 more)

### Community 22 - "VgScans.svelte"
Cohesion: 0.06
Nodes (43): changesOf(), currencyOf(), DIFF_KINDS, inStands(), kindTest(), listingsOf(), M(), ordinal() (+35 more)

### Community 23 - "Alert Rules Engine"
Cohesion: 0.16
Nodes (17): badgeOf(), blocksFor(), cmpRow(), detail(), evaluate(), median(), nagAfter(), optionsFor() (+9 more)

### Community 24 - "Profit Calculation"
Cohesion: 0.15
Nodes (12): breakEvenAsk(), currencyOf(), formatLek(), formatMoney(), lekAt(), parseMoney(), parseNumber(), pickRates() (+4 more)

### Community 25 - "Extension Manifest"
Cohesion: 0.11
Nodes (18): extensionVersion, files, core/config.js, core/lastsales.js, core/market.js, core/profit.js, core/registry.js, core/rules.js (+10 more)

### Community 26 - "Efinity Site Adapter"
Cohesion: 0.21
Nodes (12): attr(), barSeats(), barTables(), eventFromUrl(), extraFromUrl(), humanize(), loadEvent(), num() (+4 more)

### Community 27 - "actions.js"
Cohesion: 0.11
Nodes (32): addRequest(), afterSync(), autoJoin(), autoReserve(), autoSell(), bumpQty(), CRITERIA, deepMerge() (+24 more)

### Community 28 - "store"
Cohesion: 0.08
Nodes (14): alerts, clearAll(), EMOJI, seenBefore, v, { a, emoji = '🔔', fresh = false }, dragging, dx (+6 more)

### Community 29 - "Core Settings"
Cohesion: 0.22
Nodes (15): badgesOn(), buyLimitsOf(), fxOverrideOf(), helperPages(), hm(), lastSaleEventsOf(), normalize(), notifyType() (+7 more)

### Community 30 - "Settings.svelte"
Cohesion: 0.09
Nodes (25): setDisplayName(), askPermission(), active, appNotify, ask(), autoCount, builtAt, go() (+17 more)

### Community 31 - "Money.svelte"
Cohesion: 0.10
Nodes (17): all, hiddenByStatus, lastRead, listingGroups, listingHit(), listings, listingTotals, matches() (+9 more)

### Community 32 - "Router Navigation"
Cohesion: 0.10
Nodes (15): DEPTH, keep(), parse(), readSaved(), Router, sameSheet(), TABS, writeSaved() (+7 more)

### Community 33 - "Prices Sheet"
Cohesion: 0.17
Nodes (11): currency, ev, { eventKey }, onlyMissing, priced, q, rows, save() (+3 more)

### Community 34 - "Sales Aggregation"
Cohesion: 0.22
Nodes (7): addTo(), emptySum(), groupSales(), rate(), saleFromApi(), seatsOf(), sectionParts()

### Community 35 - "Buys Card"
Cohesion: 0.14
Nodes (8): b, editing, { ev }, eventLimit, openId, siteLimit, unused, used

### Community 36 - "Core Sync Script"
Cohesion: 0.23
Nodes (9): check(), copy(), FILES, flat(), MANIFEST, ROOT, SOURCE, TARGET (+1 more)

### Community 37 - "PWA Install Prompt"
Cohesion: 0.18
Nodes (5): inApp, Install, install, busy, { tabbar = true }

### Community 38 - "Request Toggles"
Cohesion: 0.11
Nodes (24): fromRequest(), setBought(), setDone(), updateRequest(), act(), cancelRes(), confirmRes(), dropShSale() (+16 more)

### Community 39 - "Listing Link & Delete"
Cohesion: 0.50
Nodes (4): del(), delListing(), tell(), then()

### Community 40 - "Team Presence"
Cohesion: 0.53
Nodes (3): conflicts(), score(), whoIsHere()

### Community 41 - "must"
Cohesion: 0.23
Nodes (22): cancelReservation(), clearStalePins(), confirmReservation(), dropOldPdfs(), joinReservation(), ownReservation(), ownTicket(), pickReserved() (+14 more)

### Community 42 - "ref_node_assert"
Cohesion: 0.14
Nodes (8): ME, ACTIONS, files, NEVER, ev, [newer, older], NOW, v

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

### Community 49 - "PurchaseSheet.svelte"
Cohesion: 0.02
Nodes (68): acct, adding, after, allSales, autoPrice, busy, choices, chosen (+60 more)

### Community 51 - "NewLotSheet.svelte"
Cohesion: 0.05
Nodes (37): adding, autoL, busy, choices, ev, evName, f, fileName (+29 more)

### Community 52 - "deploy.yml"
Cohesion: 0.06
Nodes (32): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+24 more)

### Community 53 - "SalesBook.svelte"
Cohesion: 0.08
Nodes (21): all, allPicked(), chosen, chosenNames, chosenTotal, DAYS, flip(), fmtDate() (+13 more)

### Community 54 - "DepositSheet.svelte"
Cohesion: 0.08
Nodes (21): all, amount, amountAll, autoL, busy, currencies, d, f (+13 more)

### Community 55 - "demo.js"
Cohesion: 0.17
Nodes (17): airAlbaniaSectors(), barScan(), demoMirror(), demoScans(), demoVgScans(), FIXED, freeSeats(), MATE (+9 more)

### Community 56 - "ticketpdf.js"
Cohesion: 0.21
Nodes (14): amountOf(), close(), CURRENCY, dayOf(), fold(), matchEvent(), MONTHS, orderRefFromName() (+6 more)

### Community 57 - "Calculator.svelte"
Cohesion: 0.11
Nodes (15): breakEven, buy, buyCurrency, keep, keepPct, keepShown, learned, perTicket (+7 more)

### Community 58 - "plural"
Cohesion: 0.17
Nodes (17): plural(), tickOptions, deliverBy(), dropTicket(), make(), markSold(), newStubhub(), notSold() (+9 more)

### Community 59 - "Sheet.svelte"
Cohesion: 0.08
Nodes (19): svelte@^5.57.2, svelte, { compact = false }, headline, muted, offline, online, open (+11 more)

### Community 60 - "sold.test.js"
Cohesion: 0.23
Nodes (12): bySection(), inPeriod(), normCode(), offMap(), PERIODS, saleCode(), stats(), pickSold() (+4 more)

### Community 61 - "SpentField.svelte"
Cohesion: 0.13
Nodes (9): dd, n, note, per, pTxt, rate, shown, { total = $bindable(null), auto = $bindable(true), autoL = null, qty = 1, foreign = null, currency = 'ALL', day = '' } (+1 more)

### Community 62 - "lots.js"
Cohesion: 0.29
Nodes (12): ACTIVE, buyOfLots(), byAge(), digits(), fin(), finish(), groupKeyer(), lotsOf() (+4 more)

### Community 63 - "lots.test.js"
Cohesion: 0.14
Nodes (7): pipelineOf(), ev, isPaid(), lekOf(), NOW, run(), SOON

### Community 64 - "core-registry.js"
Cohesion: 0.22
Nodes (7): send(), add(), then(), eventForUrl(), eventKey(), resolveSector(), site()

### Community 65 - "RequestCard.svelte"
Cohesion: 0.18
Nodes (7): bought, dragging, dx, freeText, profit, { r, showEvent = false }, statusText

### Community 66 - "App.svelte"
Cohesion: 0.09
Nodes (21): route, sheet, top, vitalH, canBadge(), installed(), permission(), setBadge() (+13 more)

### Community 67 - "money"
Cohesion: 0.20
Nodes (10): lek(), money(), diffs, remove(), save(), eachText(), siteText(), price() (+2 more)

### Community 68 - "tickets.js"
Cohesion: 0.32
Nodes (9): blankTickets(), expiredFiles(), KEEP_PDF_DAYS, matchPages(), orphanFiles(), parseSeats(), preTicksOf(), reservationSales() (+1 more)

### Community 69 - "icons.mjs"
Cohesion: 0.22
Nodes (5): dir, OUT, render(), ROOT, svg()

### Community 70 - "ticketfile.js"
Cohesion: 0.28
Nodes (8): bytesOf(), downloadTicket(), ready, save(), shareTicket(), viewBytes(), viewTicket(), share()

### Community 71 - "setUp"
Cohesion: 0.27
Nodes (10): matchSector(), pickAccount(), pickEvent(), rematch(), retick(), sectionGuess(), setUp(), today() (+2 more)

### Community 72 - "venues.test.js"
Cohesion: 0.22
Nodes (7): VENUES, AIR, KONG, MAX, REAL, SEN, SENIDAH

### Community 73 - "VitalBanner.svelte"
Cohesion: 0.17
Nodes (14): ring(), soundReady(), unlock(), groups, h, { height = $bindable(0) }, keys, letSound() (+6 more)

### Community 74 - "store.svelte.js"
Cohesion: 0.07
Nodes (26): showNotification(), store, comesBack, confirm(), { id }, l, linked, r (+18 more)

### Community 75 - "soldOnStubhub"
Cohesion: 0.23
Nodes (15): addStubhubListing(), deleteStubhubSale(), editStubhubSale(), endStubhubListing(), isActive(), linkTickets(), ownListing(), ownStubhubSale() (+7 more)

### Community 76 - "Tickets.svelte"
Cohesion: 0.16
Nodes (11): ticketRows(), all, byEvent, countOf(), FILTERS, g0, hits(), inv (+3 more)

### Community 77 - "core-stages.js"
Cohesion: 0.26
Nodes (9): autoSellPlan(), eventTime(), eventTimes(), infoTime(), parseSeats(), readDate(), saleStage(), ticketStatus() (+1 more)

### Community 78 - "core-ticketalerts.js"
Cohesion: 0.30
Nodes (10): leftText(), lotsOf(), message(), namedBy(), noTickets(), salePicks(), soldText(), takeOff() (+2 more)

### Community 79 - "fillFromPdf"
Cohesion: 0.31
Nodes (11): addTickets(), checkSerials(), cleanSerial(), fileIn(), fillFromPdf(), pdfBlob(), replaceTicketPdf(), ticketPath() (+3 more)

### Community 80 - "MuteSheet.svelte"
Cohesion: 0.40
Nodes (5): setSnooze(), choices, muted, pick(), until

### Community 81 - "devDependencies"
Cohesion: 0.24
Nodes (8): devDependencies, @sveltejs/vite-plugin-svelte@^7.3.1, vite@^8.3.4, vite-plugin-pwa@^1.3.0, @sveltejs/vite-plugin-svelte, vite, vite-plugin-pwa, pkg

### Community 83 - "fillPrice"
Cohesion: 0.50
Nodes (4): fillPrice(), pickRequest(), pickSector(), priceOfSector()

### Community 84 - "same"
Cohesion: 0.50
Nodes (4): loose, lst, openSales, same()

### Community 85 - "sk.js"
Cohesion: 0.32
Nodes (4): SK, { counts = {}, badges = {}, to = null }, shown, { status, badges = [] }

### Community 86 - "savePick"
Cohesion: 0.67
Nodes (3): pickOf(), savePick(), togglePick()

### Community 94 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, icons, preview, sync-core, test

### Community 95 - "VitalList.svelte"
Cohesion: 0.43
Nodes (5): busy, done(), { groups = [], onleave = null }, plural(), what()

### Community 96 - "deleteAccount"
Cohesion: 0.50
Nodes (5): deleteAccount(), deletePurchase(), dropLots(), noTickets(), removeLotFiles()

### Community 97 - "saveAccount"
Cohesion: 0.50
Nodes (4): saveAccount(), save(), addEmail(), addEmail()

### Community 98 - "isReceived"
Cohesion: 0.67
Nodes (3): isReceived(), notCame, spareN

### Community 99 - "saveResPick"
Cohesion: 0.67
Nodes (3): resPickOf(), saveResPick(), toggleRes()

### Community 100 - "byDate"
Cohesion: 0.67
Nodes (3): byDate(), g, numbers

## Knowledge Gaps
- **10 isolated node(s):** `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)`, `Demo mode (?demo, dev only)`, `Inbox tab (alerts and team messages)` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 885 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `SK` connect `sk.js` to `model.js`, `shapes.js`, `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `fmt.js`, `Stadium Map Rendering`, `Venue Layouts`, `Event Page`, `VgScans.svelte`, `actions.js`, `Settings.svelte`, `Money.svelte`, `Prices Sheet`, `ref_node_assert`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `demo.js`, `Calculator.svelte`, `SpentField.svelte`, `lots.js`, `lots.test.js`, `RequestCard.svelte`, `tickets.js`, `VitalBanner.svelte`, `store.svelte.js`, `Tickets.svelte`, `VitalList.svelte`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **What connects `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `model.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13763440860215054 - nodes in this community are weakly interconnected._
- **Why does `Store` connect `Notifications & Sync` to `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `fmt.js`, `Event Page`, `VgScans.svelte`, `actions.js`, `store`, `Settings.svelte`, `Money.svelte`, `Router Navigation`, `Prices Sheet`, `Buys Card`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `Calculator.svelte`, `Sheet.svelte`, `RequestCard.svelte`, `App.svelte`, `VitalBanner.svelte`, `store.svelte.js`, `Tickets.svelte`, `MuteSheet.svelte`, `VitalList.svelte`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `shapes.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13306451612903225 - nodes in this community are weakly interconnected._
- **Why does `Router` connect `Router Navigation` to `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `fmt.js`, `Event Page`, `VgScans.svelte`, `store`, `Settings.svelte`, `Money.svelte`, `Prices Sheet`, `Buys Card`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `Sheet.svelte`, `RequestCard.svelte`, `App.svelte`, `store.svelte.js`, `Tickets.svelte`, `MuteSheet.svelte`, `.go`, `VitalList.svelte`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `Sold Tickets & Pricing` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._