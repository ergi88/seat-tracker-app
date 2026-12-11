# Graph Report - seat-tracker-app  (2026-12-08)

## Corpus Check
- 147 files · ~262,873 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .jsonl 3, (none) 1, .css 1)

## Summary
- 2548 nodes · 5270 edges · 134 communities (122 shown, 12 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 460 edges (avg confidence: 0.85)
- Token cost: 219,241 input · 0 output

## Graph Freshness
- Built from commit: `e866e9ae`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- model.js
- transfers.test.js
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
- shares.test.js
- Event.svelte
- Core Utilities
- eBileta Site Adapter
- fromP
- Stadium Map Rendering
- Notifications & Sync
- Venue Layouts
- sk.js
- PostTick Site Adapter
- VgScans.svelte
- Alert Rules Engine
- Profit Calculation
- Extension Manifest
- Efinity Site Adapter
- shapes.js
- venues.test.js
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
- core-events.js
- core-features.js
- Events.svelte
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
- sk.js
- plural
- Page.svelte
- sold.test.js
- TransferSheet.svelte
- AlertItem.svelte
- lots.test.js
- core-registry.js
- createTicketLot
- addPdfs
- money
- tickets.js
- icons.mjs
- ticketfile.js
- setUp
- vgview.js
- VitalBanner.svelte
- store.svelte.js
- core-score.js
- Tickets.svelte
- core-stages.js
- core-ticketalerts.js
- toTicket
- sweepDefault
- devDependencies
- CLAUDE.md
- fillPrice
- same
- me
- savePick
- isReceived
- .go
- unlink
- core-stubhub.js
- startSell
- useCats
- differ
- scripts
- VitalList.svelte
- Calculator.svelte
- vgview.test.js
- core-names.js
- saveResPick
- store.svelte.js
- fmt.js
- saveAccount
- Icon.svelte
- HandoverSheet.svelte
- EventForm.svelte
- must
- RequestCard.svelte
- core-update.js
- core-whose.js
- lek
- MergeSheet.svelte
- EventPicker.svelte
- VenueForm.svelte
- TransferOffer.svelte
- WhoseField.svelte
- actions.js
- FeaturesSheet.svelte
- Sheet.svelte
- Now.svelte
- MessageSheet.svelte
- NameSheet.svelte
- VenueSheet.svelte
- setMark
- core-face.js
- core-team.js
- scoreOf
- add
- DeleteListingSheet.svelte
- listingHit
- SellerField.svelte
- deleteAccount
- onTribune
- Stepper.svelte

## God Nodes (most connected - your core abstractions)
1. `must()` - 90 edges
2. `me()` - 72 edges
3. `Store` - 72 edges
4. `plural()` - 60 edges
5. `SK` - 59 edges
6. `store` - 54 edges
7. `Router` - 52 edges
8. `buildView()` - 47 edges
9. `router` - 44 edges
10. `money()` - 28 edges

## Surprising Connections (you probably didn't know these)
- `index.html (PWA shell, #app mount, loads /src/main.js)` --references--> `App icon (ticket shape on dark rounded square with green status dot)`  [INFERRED]
  index.html → public/icons/icon.svg
- `App icon (ticket shape on dark rounded square with green status dot)` --conceptually_related_to--> `Install on phone (Add to Home Screen / Install app, update prompt)`  [INFERRED]
  public/icons/icon.svg → README.md
- `view()` --calls--> `buildView()`  [EXTRACTED]
  tests/features.test.js → src/lib/model.js
- `GitHub Pages hosting (no own server)` --references--> `deploy.yml (Deploy to GitHub Pages workflow)`  [EXTRACTED]
  README.md → .github/workflows/deploy.yml
- `build job (checkout, npm ci, npm test, npm run build, upload dist)` --references--> `Shared code src/shared/sk (copies of extension core/sites modules)`  [EXTRACTED]
  .github/workflows/deploy.yml → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **App main tabs (Now, Events, Inventory, Money, Inbox)** — readme_now_tab, readme_events_tab, readme_inventory, readme_money_tab, readme_inbox_tab [EXTRACTED 1.00]
- **Test-build-publish pipeline to GitHub Pages** — _github_workflows_deploy_build, _github_workflows_deploy_deploy, readme_github_pages_hosting, readme_shared_core [INFERRED 0.85]
- **Lot-based cost and profit accounting** — readme_lot, readme_buy_price_from_lots, readme_stock_card, readme_to_buy, readme_sold_outside_viagogo [INFERRED 0.85]

## Communities (134 total, 12 thin omitted)

### Community 0 - "model.js"
Cohesion: 0.11
Nodes (39): autoMinutesOf(), autoSpentOf(), buildView(), buyLimitOf(), buyOf(), buysOf(), byNearest(), codeOf() (+31 more)

### Community 1 - "transfers.test.js"
Cohesion: 0.09
Nodes (23): emptyMirror(), prune(), SPECS, toAlert(), toDevice(), NotMemberError, pull(), splitFp() (+15 more)

### Community 2 - "Sold Tickets & Pricing"
Cohesion: 0.05
Nodes (38): ordinal(), qtyText(), cats, ev, fulls, groupsHere, hasMarket, hasOff (+30 more)

### Community 3 - "Deal Sheet UI"
Cohesion: 0.03
Nodes (66): ask, askShown, bought, breakEven, busy, buy, buyCurrency, buys (+58 more)

### Community 4 - "Sector Sheet & Seats"
Cohesion: 0.05
Nodes (32): bar, ev, { eventKey, sectorId, table = null }, freeTables, hiddenRows, loading, mine, myListings (+24 more)

### Community 5 - "Add Request Flow"
Cohesion: 0.08
Nodes (22): busy, catList, cats, client, error, ev, { eventKey = '', sec = '', qty: qtyIn = '', cats: catsIn = '' }, events (+14 more)

### Community 6 - "Viagogo Page Parser"
Cohesion: 0.09
Nodes (25): blocksOf(), cardOf(), eventOfVg(), fold(), listFooter(), listingCardOf(), listingDiffs(), listingKey() (+17 more)

### Community 7 - "Docs, Deploy & App Shell"
Cohesion: 0.08
Nodes (31): deploy.yml (Deploy to GitHub Pages workflow), BASE_PATH env (/<repo name>/), build job (checkout, npm ci, npm test, npm run build, upload dist), deploy job (actions/deploy-pages), index.html (PWA shell, #app mount, loads /src/main.js), App icon (ticket shape on dark rounded square with green status dot), Buying (Buy tab: stock, lots per account, price list), Demo mode (?demo, dev only) (+23 more)

### Community 8 - "Icon Generator & Inventory"
Cohesion: 0.05
Nodes (30): makeAllTickets(), stillCounted(), counted, counts, dismiss(), dismissed, FILTERS, heldGroups (+22 more)

### Community 9 - "Market Scan Comparison"
Cohesion: 0.08
Nodes (35): agoText(), byPrice(), compareMine(), compareScans(), compareStanding(), currencyOf(), dayOf(), diffScans() (+27 more)

### Community 10 - "Last Sales Parser"
Cohesion: 0.08
Nodes (13): blocksOf(), compare(), isPastWhen(), nextTarget(), parseToast(), priceSplit(), priceText(), readToast() (+5 more)

### Community 11 - "Package Dependencies"
Cohesion: 0.17
Nodes (14): dependencies, idb-keyval@^6.3.0, pdf-lib@^1.17.1, pdfjs-dist@^6.5.438, @supabase/supabase-js@^2.117.3, description, name, private (+6 more)

### Community 12 - "shares.test.js"
Cohesion: 0.11
Nodes (16): dayOf(), fin(), membersOf(), owesText(), pad(), roundRobin(), soldOrder(), splitOf() (+8 more)

### Community 13 - "Event.svelte"
Cohesion: 0.05
Nodes (42): longDay(), anchor, archive(), cur, deleting, done, ev, hand (+34 more)

### Community 14 - "Core Utilities"
Cohesion: 0.10
Nodes (14): byteLength(), cut(), dayStamp(), eventInfo(), fmtAt(), fmtClock(), inDailyWindow(), listingId() (+6 more)

### Community 15 - "eBileta Site Adapter"
Cohesion: 0.13
Nodes (20): aliasSector(), eventUrl(), idSMOf(), listEvents(), loadEvent(), parseEventList(), parsePrices(), parseSeats() (+12 more)

### Community 16 - "fromP"
Cohesion: 0.67
Nodes (3): fromP(), startEdit(), startPlace()

### Community 17 - "Stadium Map Rendering"
Cohesion: 0.12
Nodes (28): marketTone(), animateTo(), boxOf(), byPrice(), clampVb(), down(), drawnGroups, focus() (+20 more)

### Community 18 - "Notifications & Sync"
Cohesion: 0.18
Nodes (3): scanKey(), placeVenues(), Store

### Community 19 - "Venue Layouts"
Cohesion: 0.13
Nodes (17): AIR_ALBANIA_SECTIONS, CCH_HALL, CCH_SECTIONS, CCH_STAGE, DUESSELDORF_SECTIONS, flipX(), ICC_SECTIONS, KONGRESEVE_SECTIONS (+9 more)

### Community 20 - "sk.js"
Cohesion: 0.08
Nodes (27): acceptName(), checkFor(), summaryFor(), tribuneOf(), tribunesOf(), specOf(), SK, { market = 'viagogo' } (+19 more)

### Community 21 - "PostTick Site Adapter"
Cohesion: 0.14
Nodes (22): aliasSector(), buildCategories(), buildLayout(), catSlug(), decodeSeatsio(), eventCategories(), eventUrl(), fetchSeatsio() (+14 more)

### Community 22 - "VgScans.svelte"
Cohesion: 0.04
Nodes (42): allDays, B, bought, compared, cur, D, days, DEFAULTS (+34 more)

### Community 23 - "Alert Rules Engine"
Cohesion: 0.16
Nodes (17): badgeOf(), blocksFor(), cmpRow(), detail(), evaluate(), median(), nagAfter(), optionsFor() (+9 more)

### Community 24 - "Profit Calculation"
Cohesion: 0.13
Nodes (15): breakEvenAsk(), buyPriceOf(), currencyOf(), formatLek(), formatMoney(), fxNote(), fxStamp(), lekAt() (+7 more)

### Community 25 - "Extension Manifest"
Cohesion: 0.07
Nodes (26): extensionVersion, files, core/config.js, core/events.js, core/face.js, core/features.js, core/lastsales.js, core/market.js (+18 more)

### Community 26 - "Efinity Site Adapter"
Cohesion: 0.21
Nodes (12): attr(), barSeats(), barTables(), eventFromUrl(), extraFromUrl(), humanize(), loadEvent(), num() (+4 more)

### Community 27 - "shapes.js"
Cohesion: 0.12
Nodes (31): deleteDepositWithUndo(), depositErr(), editListing(), saveDeposit(), saveHandover(), setListingBuy(), teamPriceOf(), assignedFrom() (+23 more)

### Community 28 - "venues.test.js"
Cohesion: 0.12
Nodes (16): AIR, CCH, DUESSELDORF, DUS, HAMBURG, ICC, ISTANBUL, KONG (+8 more)

### Community 29 - "Core Settings"
Cohesion: 0.20
Nodes (17): badgesOn(), buyLimitsOf(), frac(), fxOverrideOf(), helperPages(), hm(), lastSaleEventsOf(), normalize() (+9 more)

### Community 30 - "Settings.svelte"
Cohesion: 0.08
Nodes (30): setDisplayName(), askPermission(), canBadge(), installed(), permission(), setBadge(), active, appNotify (+22 more)

### Community 31 - "Money.svelte"
Cohesion: 0.10
Nodes (19): PLATS, all, lastRead, listingGroups, listingsAll, listingTotals, partOf(), pipe (+11 more)

### Community 32 - "Router Navigation"
Cohesion: 0.11
Nodes (15): DEPTH, href, keep(), parse(), readSaved(), Router, sameSheet(), TABS (+7 more)

### Community 33 - "Prices Sheet"
Cohesion: 0.15
Nodes (12): currency, ev, { eventKey }, onlyMissing, priced, q, rows, save() (+4 more)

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

### Community 40 - "core-events.js"
Cohesion: 0.07
Nodes (27): apartOf(), check(), cleanDetails(), draftFromViagogo(), eventRow(), formOf(), isOver(), laneOf() (+19 more)

### Community 41 - "core-features.js"
Cohesion: 0.11
Nodes (15): cleanNumber(), ctxFor(), ended(), marketMoves(), normalize(), rowOf(), running(), sameViewer() (+7 more)

### Community 42 - "Events.svelte"
Cohesion: 0.15
Nodes (12): archived, live, match(), q, sections, showArchived, startOfToday(), unfolded (+4 more)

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
Nodes (79): acct, adding, after, allSales, autoPrice, busy, chosen, chosenE (+71 more)

### Community 51 - "NewLotSheet.svelte"
Cohesion: 0.05
Nodes (40): adding, addingPdfs, autoL, busy, ev, evName, f, files (+32 more)

### Community 52 - "deploy.yml"
Cohesion: 0.06
Nodes (32): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+24 more)

### Community 53 - "SalesBook.svelte"
Cohesion: 0.07
Nodes (25): all, allPicked(), byDate(), chosen, chosenNames, chosenTotal, DAYS, flip() (+17 more)

### Community 54 - "DepositSheet.svelte"
Cohesion: 0.08
Nodes (22): all, amount, amountAll, autoL, busy, currencies, d, f (+14 more)

### Community 55 - "demo.js"
Cohesion: 0.09
Nodes (30): airAlbaniaSectors(), barScan(), demoMirror(), demoScans(), demoShared(), demoVgDays(), demoVgScans(), FIXED (+22 more)

### Community 56 - "ticketpdf.js"
Cohesion: 0.19
Nodes (15): amountOf(), close(), CURRENCY, dayOf(), fold(), loadKit(), matchEvent(), MONTHS (+7 more)

### Community 57 - "sk.js"
Cohesion: 0.13
Nodes (9): dd, n, note, per, pTxt, rate, shown, { total = $bindable(null), auto = $bindable(true), autoL = null, qty = 1, foreign = null, currency = 'ALL', day = '' } (+1 more)

### Community 58 - "plural"
Cohesion: 0.13
Nodes (22): plural(), shareTicket(), tickOptions, deliverBy(), make(), markSold(), nameOfUser(), newStubhub() (+14 more)

### Community 59 - "Page.svelte"
Cohesion: 0.12
Nodes (15): ago(), freshness(), syncedText, { compact = false }, headline, muted, offline, online (+7 more)

### Community 60 - "sold.test.js"
Cohesion: 0.19
Nodes (14): groupSections(), bySection(), inPeriod(), normCode(), offMap(), PERIODS, saleCode(), stats() (+6 more)

### Community 61 - "TransferSheet.svelte"
Cohesion: 0.08
Nodes (25): busyOf(), byPage(), costShare(), isUp(), SOLD_PINS, transferable(), wholeLot(), allOn (+17 more)

### Community 62 - "AlertItem.svelte"
Cohesion: 0.25
Nodes (5): deleteAlertsWithUndo(), { a, emoji = '🔔', fresh = false }, dragging, dx, up()

### Community 63 - "lots.test.js"
Cohesion: 0.12
Nodes (19): ACTIVE, buyOfLots(), byAge(), digits(), fin(), finish(), groupKeyer(), lotsOf() (+11 more)

### Community 64 - "core-registry.js"
Cohesion: 0.22
Nodes (7): setNumber(), tick(), send(), eventForUrl(), eventKey(), resolveSector(), site()

### Community 65 - "createTicketLot"
Cohesion: 0.11
Nodes (33): afterPurchase(), boughtFromOf(), cleanAssigned(), countedLot(), createTicketLot(), deleteTicket(), followRequest(), insertTickets() (+25 more)

### Community 66 - "addPdfs"
Cohesion: 0.38
Nodes (7): addPdfs(), isPdf(), keyOf(), pick(), readFiles(), takeFiles(), toPages()

### Community 67 - "money"
Cohesion: 0.22
Nodes (9): money(), diffs, remove(), eachText(), usd(), dayMoney(), price(), usd() (+1 more)

### Community 68 - "tickets.js"
Cohesion: 0.32
Nodes (9): blankTickets(), expiredFiles(), KEEP_PDF_DAYS, matchPages(), orphanFiles(), parseSeats(), preTicksOf(), reservationSales() (+1 more)

### Community 69 - "icons.mjs"
Cohesion: 0.22
Nodes (5): dir, OUT, render(), ROOT, svg()

### Community 70 - "ticketfile.js"
Cohesion: 0.33
Nodes (6): bytesOf(), downloadTicket(), ready, save(), viewBytes(), viewTicket()

### Community 71 - "setUp"
Cohesion: 0.27
Nodes (10): matchSector(), pickAccount(), pickEvent(), rematch(), retick(), sectionGuess(), setUp(), today() (+2 more)

### Community 72 - "vgview.js"
Cohesion: 0.22
Nodes (18): changesOf(), DIFF_KINDS, evForMerge(), inStands(), kindTest(), listingsOf(), M(), mergedOf() (+10 more)

### Community 73 - "VitalBanner.svelte"
Cohesion: 0.17
Nodes (14): ring(), soundReady(), unlock(), groups, h, { height = $bindable(0) }, keys, letSound() (+6 more)

### Community 74 - "store.svelte.js"
Cohesion: 0.07
Nodes (29): svelte@^5.57.2, svelte, route, sheet, top, vitalH, setSnooze(), showNotification() (+21 more)

### Community 75 - "core-score.js"
Cohesion: 0.14
Nodes (15): baseScore(), competitionAdj(), convert(), demandAdj(), event(), finalScore(), lerp(), marginOf() (+7 more)

### Community 76 - "Tickets.svelte"
Cohesion: 0.16
Nodes (11): ticketRows(), all, byEvent, countOf(), FILTERS, g0, hits(), inv (+3 more)

### Community 77 - "core-stages.js"
Cohesion: 0.26
Nodes (9): autoSellPlan(), eventTime(), eventTimes(), infoTime(), parseSeats(), readDate(), saleStage(), ticketStatus() (+1 more)

### Community 78 - "core-ticketalerts.js"
Cohesion: 0.23
Nodes (12): leftText(), lotsOf(), message(), namedBy(), noTickets(), openSales(), salePicks(), sharedSold() (+4 more)

### Community 79 - "toTicket"
Cohesion: 0.28
Nodes (15): addTickets(), checkSerials(), cleanSerial(), fileIn(), fillFromPdf(), ownTicket(), pdfBlob(), replaceTicketPdf() (+7 more)

### Community 80 - "sweepDefault"
Cohesion: 0.67
Nodes (4): lastSalePutBack(), sweepDefault(), FIX, fix()

### Community 81 - "devDependencies"
Cohesion: 0.24
Nodes (8): devDependencies, @sveltejs/vite-plugin-svelte@^7.3.1, vite@^8.3.4, vite-plugin-pwa@^1.3.0, @sveltejs/vite-plugin-svelte, vite, vite-plugin-pwa, pkg

### Community 83 - "fillPrice"
Cohesion: 0.50
Nodes (4): fillPrice(), pickRequest(), pickSector(), priceOfSector()

### Community 84 - "same"
Cohesion: 0.50
Nodes (4): loose, lst, openSales, same()

### Community 85 - "me"
Cohesion: 0.14
Nodes (26): acceptTransfer(), afterSync(), autoJoin(), autoReserve(), autoSell(), cancelTransfer(), clearStalePins(), declineTransfer() (+18 more)

### Community 86 - "savePick"
Cohesion: 0.67
Nodes (3): pickOf(), savePick(), togglePick()

### Community 87 - "isReceived"
Cohesion: 0.67
Nodes (3): isReceived(), notCame, spareN

### Community 90 - "core-stubhub.js"
Cohesion: 0.13
Nodes (12): isBotPage(), listFooter(), myListingOf(), myListingsOf(), mySaleOf(), mySalesOf(), objectAt(), readEventInfo() (+4 more)

### Community 94 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, icons, preview, sync-core, test

### Community 95 - "VitalList.svelte"
Cohesion: 0.39
Nodes (6): busy, done(), { groups = [], onleave = null }, nameOf(), plural(), what()

### Community 96 - "Calculator.svelte"
Cohesion: 0.11
Nodes (15): breakEven, buy, buyCurrency, keep, keepPct, keepShown, learned, perTicket (+7 more)

### Community 97 - "vgview.test.js"
Cohesion: 0.16
Nodes (12): daysTable(), listScore(), marketMapOf(), sortGroups(), SORTS, teamListingsFor(), ev, [newer, older, oldest] (+4 more)

### Community 98 - "core-names.js"
Cohesion: 0.24
Nodes (14): addSeen(), checkOf(), cleanCodes(), codesText(), find(), fromRow(), keyOf(), listFor() (+6 more)

### Community 99 - "saveResPick"
Cohesion: 0.67
Nodes (3): resPickOf(), saveResPick(), toggleRes()

### Community 100 - "store.svelte.js"
Cohesion: 0.22
Nodes (5): bank, longDate(), othersText(), v, waitingL

### Community 101 - "fmt.js"
Cohesion: 0.25
Nodes (13): eventDate(), eventDay(), eventWhen(), MONTHS, pad2(), saleEvent(), saleRefs(), saleSeats() (+5 more)

### Community 102 - "saveAccount"
Cohesion: 0.50
Nodes (4): saveAccount(), save(), addEmail(), addEmail()

### Community 103 - "Icon.svelte"
Cohesion: 0.09
Nodes (14): q, rows, v, missing, q, rows, v, { name, size = 24, filled = false } (+6 more)

### Community 104 - "HandoverSheet.svelte"
Cohesion: 0.09
Nodes (22): amount, autoAmount, busy, f, fee, h, iSell, itemSub() (+14 more)

### Community 105 - "EventForm.svelte"
Cohesion: 0.09
Nodes (20): asking, built, busy, check, d, errors, { event = null, from = null, purchases = [], onsaved = () => {}, oncancel = null }, failed (+12 more)

### Community 106 - "must"
Cohesion: 0.12
Nodes (39): addStubhubListing(), cancelReservation(), claimOnce(), confirmReservation(), deleteStubhubSale(), dropLinks(), dropShare(), editStubhubSale() (+31 more)

### Community 107 - "RequestCard.svelte"
Cohesion: 0.18
Nodes (7): bought, dragging, dx, freeText, profit, { r, showEvent = false }, statusText

### Community 108 - "core-update.js"
Cohesion: 0.43
Nodes (4): blocks(), compare(), pending(), requiredFrom()

### Community 109 - "core-whose.js"
Cohesion: 0.17
Nodes (11): allocate(), coverOf(), itemsOf(), labelOf(), markOf(), owedOf(), partOf(), partsAll() (+3 more)

### Community 110 - "lek"
Cohesion: 0.14
Nodes (14): lek(), save(), remove(), dropTicket(), seatLine(), forMe, itemText(), longDate() (+6 more)

### Community 111 - "MergeSheet.svelte"
Cohesion: 0.14
Nodes (15): mergeEvents(), mergePreview(), asking, busy, ev, { from = '' }, list, merge() (+7 more)

### Community 112 - "EventPicker.svelte"
Cohesion: 0.12
Nodes (14): startText(), makeEvent(), save(), events, fromLoose(), label(), loose, making (+6 more)

### Community 113 - "VenueForm.svelte"
Cohesion: 0.15
Nodes (11): VENUES, busy, check, drawing, f, fields(), save(), sectionCount (+3 more)

### Community 114 - "TransferOffer.svelte"
Cohesion: 0.12
Nodes (14): alerts, clearAll(), EMOJI, offers, seenBefore, v, accept(), account (+6 more)

### Community 115 - "WhoseField.svelte"
Cohesion: 0.15
Nodes (8): canSave, choice, gone, mates, names0, typed, { who = null, label = 'Whose', team = [], names = [], lotWho = null, ticket = false, disabled = false, onpick }, whoKey

### Community 116 - "actions.js"
Cohesion: 0.08
Nodes (50): addRequest(), bumpQty(), createEvent(), CRITERIA, deepMerge(), deleteEvent(), deleteName(), deleteRequestWithUndo() (+42 more)

### Community 117 - "FeaturesSheet.svelte"
Cohesion: 0.29
Nodes (5): busy, ev, { eventKey = '' }, v, view

### Community 118 - "Sheet.svelte"
Cohesion: 0.11
Nodes (12): a, bought, busy, f, { id = null }, remove(), dragging, dy (+4 more)

### Community 119 - "Now.svelte"
Cohesion: 0.11
Nodes (18): clock(), day(), fromToday(), when(), sub(), timeLine(), byEvent, counts (+10 more)

### Community 120 - "MessageSheet.svelte"
Cohesion: 0.29
Nodes (6): busy, ev, { eventKey = null, section = '', to: only = null }, others, text, to

### Community 121 - "NameSheet.svelte"
Cohesion: 0.14
Nodes (12): busy, ev, { eventKey = '', market = 'viagogo', label = '' }, hint, nowText, only, picked, q (+4 more)

### Community 122 - "VenueSheet.svelte"
Cohesion: 0.20
Nodes (8): at, busy, { id = null }, names, remove(), showNames, toMap, v

### Community 123 - "setMark"
Cohesion: 0.67
Nodes (3): markText(), setMark(), whoName()

### Community 125 - "core-team.js"
Cohesion: 0.53
Nodes (3): conflicts(), score(), whoIsHere()

### Community 126 - "scoreOf"
Cohesion: 0.33
Nodes (6): currencyOf(), faceOfSection(), scoreOf(), sectorOf(), snapshotScore(), free()

### Community 128 - "DeleteListingSheet.svelte"
Cohesion: 0.25
Nodes (7): comesBack, confirm(), { id }, l, linked, r, unlink

### Community 129 - "listingHit"
Cohesion: 0.29
Nodes (8): hasSh, hiddenByStatus, listingHit(), listings, matches(), mk(), onPlat(), saleHit()

### Community 130 - "SellerField.svelte"
Cohesion: 0.33
Nodes (4): c0, choice, typed, { value = $bindable('') }

### Community 131 - "deleteAccount"
Cohesion: 0.50
Nodes (5): deleteAccount(), deletePurchase(), dropLots(), noTickets(), removeLotFiles()

### Community 132 - "onTribune"
Cohesion: 0.67
Nodes (3): onTribune(), offMap, soldOff

## Knowledge Gaps
- **10 isolated node(s):** `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)`, `Demo mode (?demo, dev only)`, `Inbox tab (alerts and team messages)` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1260 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `SK` connect `sk.js` to `model.js`, `DeleteListingSheet.svelte`, `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `SellerField.svelte`, `Icon Generator & Inventory`, `shares.test.js`, `Event.svelte`, `Stadium Map Rendering`, `Venue Layouts`, `VgScans.svelte`, `shapes.js`, `Settings.svelte`, `Money.svelte`, `Prices Sheet`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `demo.js`, `sk.js`, `TransferSheet.svelte`, `lots.test.js`, `tickets.js`, `vgview.js`, `VitalBanner.svelte`, `store.svelte.js`, `Tickets.svelte`, `VitalList.svelte`, `Calculator.svelte`, `vgview.test.js`, `store.svelte.js`, `fmt.js`, `Icon.svelte`, `HandoverSheet.svelte`, `EventForm.svelte`, `must`, `RequestCard.svelte`, `lek`, `MergeSheet.svelte`, `VenueForm.svelte`, `WhoseField.svelte`, `actions.js`, `FeaturesSheet.svelte`, `Now.svelte`, `NameSheet.svelte`, `VenueSheet.svelte`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **What connects `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `model.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10609756097560975 - nodes in this community are weakly interconnected._
- **Why does `Store` connect `Notifications & Sync` to `DeleteListingSheet.svelte`, `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `sk.js`, `VgScans.svelte`, `Settings.svelte`, `Money.svelte`, `Router Navigation`, `Prices Sheet`, `Buys Card`, `Events.svelte`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `Page.svelte`, `TransferSheet.svelte`, `VitalBanner.svelte`, `store.svelte.js`, `Tickets.svelte`, `VitalList.svelte`, `Calculator.svelte`, `store.svelte.js`, `Icon.svelte`, `HandoverSheet.svelte`, `EventForm.svelte`, `RequestCard.svelte`, `lek`, `MergeSheet.svelte`, `EventPicker.svelte`, `VenueForm.svelte`, `TransferOffer.svelte`, `actions.js`, `FeaturesSheet.svelte`, `Sheet.svelte`, `Now.svelte`, `MessageSheet.svelte`, `NameSheet.svelte`, `VenueSheet.svelte`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `transfers.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09309309309309309 - nodes in this community are weakly interconnected._
- **Why does `Router` connect `Router Navigation` to `DeleteListingSheet.svelte`, `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `sk.js`, `VgScans.svelte`, `Settings.svelte`, `Money.svelte`, `Prices Sheet`, `Buys Card`, `Events.svelte`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `TransferSheet.svelte`, `store.svelte.js`, `Tickets.svelte`, `.go`, `VitalList.svelte`, `store.svelte.js`, `Icon.svelte`, `HandoverSheet.svelte`, `RequestCard.svelte`, `lek`, `MergeSheet.svelte`, `TransferOffer.svelte`, `FeaturesSheet.svelte`, `Sheet.svelte`, `Now.svelte`, `MessageSheet.svelte`, `NameSheet.svelte`, `VenueSheet.svelte`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `Sold Tickets & Pricing` be split into smaller, more focused modules?**
  _Cohesion score 0.046511627906976744 - nodes in this community are weakly interconnected._