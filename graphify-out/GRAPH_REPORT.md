# Graph Report - seat-tracker-app  (2026-12-22)

## Corpus Check
- 200 files · ~348,570 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .jsonl 3, (none) 2, .css 1)

## Summary
- 3287 nodes · 6777 edges · 172 communities (141 shown, 31 thin omitted)
- Extraction: 90% EXTRACTED · 10% INFERRED · 0% AMBIGUOUS · INFERRED: 663 edges (avg confidence: 0.85)
- Token cost: 219,241 input · 0 output

## Graph Freshness
- Built from commit: `6ec022e0`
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
- assignedOf
- Stadium Map Rendering
- Notifications & Sync
- venues.test.js
- NamesCheck.svelte
- PostTick Site Adapter
- VgScans.svelte
- Alert Rules Engine
- Profit Calculation
- Extension Manifest
- Efinity Site Adapter
- shapes.js
- NotesSheet.svelte
- Core Settings
- Settings.svelte
- Money.svelte
- Router Navigation
- Prices Sheet
- Sales Aggregation
- Buys Card
- venues.js
- SoldCharts.svelte
- Request Toggles
- Listing Link & Delete
- core-events.js
- core-features.js
- ReturnBook.svelte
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
- Now.svelte
- names.test.js
- TransferSheet.svelte
- AlertItem.svelte
- lots.test.js
- core-registry.js
- must
- WhatsNew.svelte
- money
- tickets.js
- icons.mjs
- ticketfile.js
- addPdfs
- vgview.js
- VitalBanner.svelte
- store.svelte.js
- core-score.js
- Tickets.svelte
- core-stages.js
- core-ticketalerts.js
- offerTransfer
- core-listscan.js
- lek
- core-reviews.js
- fillPrice
- same
- afterSync
- savePick
- mirror
- .go
- scripts
- core-stubhub.js
- venueFor
- useCats
- differ
- isReceived
- VitalList.svelte
- Calculator.svelte
- vgview.test.js
- core-names.js
- saveResPick
- store.svelte.js
- fmt.js
- returns.js
- TransferOffer.svelte
- HandoverSheet.svelte
- EventForm.svelte
- soldOnStubhub
- core-layouts.js
- core-update.js
- core-whose.js
- lek
- MergeSheet.svelte
- EventPicker.svelte
- VenueForm.svelte
- Sheet.svelte
- core-pricewatch.js
- me
- N
- router
- Events.svelte
- me
- NameSheet.svelte
- VenueSheet.svelte
- setMark
- core-face.js
- core-team.js
- ReviewBook.svelte
- add
- setUp
- evenOut
- sk.js
- keyOf
- core-returns.js
- Stepper.svelte
- DateTile.svelte
- startSell
- sold.js
- core-listingsync.js
- ME
- reviews.js
- lastsaleask.js
- returns.test.js
- reviews.test.js
- charts.js
- key
- sync-core.mjs
- show1
- RequestCard.svelte
- round2
- listingHit
- scoreOf
- xOf
- CompareCard.svelte
- clear
- setDone
- t

## God Nodes (most connected - your core abstractions)
1. `must()` - 107 edges
2. `me()` - 87 edges
3. `Store` - 79 edges
4. `plural()` - 78 edges
5. `SK` - 77 edges
6. `buildView()` - 66 edges
7. `store` - 61 edges
8. `Router` - 57 edges
9. `router` - 49 edges
10. `money()` - 34 edges

## Surprising Connections (you probably didn't know these)
- `index.html (PWA shell, #app mount, loads /src/main.js)` --references--> `App icon (ticket shape on dark rounded square with green status dot)`  [INFERRED]
  index.html → public/icons/icon.svg
- `App icon (ticket shape on dark rounded square with green status dot)` --conceptually_related_to--> `Install on phone (Add to Home Screen / Install app, update prompt)`  [INFERRED]
  public/icons/icon.svg → README.md
- `view()` --calls--> `buildView()`  [EXTRACTED]
  tests/features.test.js → src/lib/model.js
- `view()` --calls--> `buildView()`  [EXTRACTED]
  tests/listingsync.test.js → src/lib/model.js
- `view()` --calls--> `buildView()`  [EXTRACTED]
  tests/pricewatch.test.js → src/lib/model.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **App main tabs (Now, Events, Inventory, Money, Inbox)** — readme_now_tab, readme_events_tab, readme_inventory, readme_money_tab, readme_inbox_tab [EXTRACTED 1.00]
- **Test-build-publish pipeline to GitHub Pages** — _github_workflows_deploy_build, _github_workflows_deploy_deploy, readme_github_pages_hosting, readme_shared_core [INFERRED 0.85]
- **Lot-based cost and profit accounting** — readme_lot, readme_buy_price_from_lots, readme_stock_card, readme_to_buy, readme_sold_outside_viagogo [INFERRED 0.85]

## Communities (172 total, 31 thin omitted)

### Community 0 - "model.js"
Cohesion: 0.09
Nodes (45): autoMinutesOf(), autoSpentOf(), buildView(), buyLimitOf(), buyOf(), buysOf(), byNearest(), codeOf() (+37 more)

### Community 1 - "transfers.test.js"
Cohesion: 0.11
Nodes (20): MATE, emptyMirror(), prune(), SPECS, toAlert(), toDevice(), toFeatureRow(), NotMemberError (+12 more)

### Community 2 - "Sold Tickets & Pricing"
Cohesion: 0.05
Nodes (39): cats, ev, fulls, groupsHere, hasMarket, hasOff, hasStanding, { key, view: startView = '' } (+31 more)

### Community 3 - "Deal Sheet UI"
Cohesion: 0.03
Nodes (68): ask, askShown, bought, breakEven, busy, buy, buyCurrency, buys (+60 more)

### Community 4 - "Sector Sheet & Seats"
Cohesion: 0.05
Nodes (32): bar, ev, { eventKey, sectorId, table = null }, freeTables, hiddenRows, loading, mine, myListings (+24 more)

### Community 5 - "Add Request Flow"
Cohesion: 0.08
Nodes (22): busy, catList, cats, client, error, ev, { eventKey = '', sec = '', qty: qtyIn = '', cats: catsIn = '' }, events (+14 more)

### Community 6 - "Viagogo Page Parser"
Cohesion: 0.08
Nodes (30): adjustOf(), blocksOf(), cardOf(), eventOfVg(), fold(), listFooter(), listingCardOf(), listingDiffs() (+22 more)

### Community 7 - "Docs, Deploy & App Shell"
Cohesion: 0.07
Nodes (34): deploy.yml (Deploy to GitHub Pages workflow), BASE_PATH env (/<repo name>/), build job (checkout, npm ci, npm test, npm run build, upload dist), deploy job (actions/deploy-pages), graphify (mandatory), Linked repo: seat-tracker-extension (inviolable), Versions and changes (mandatory), index.html (PWA shell, #app mount, loads /src/main.js) (+26 more)

### Community 8 - "Icon Generator & Inventory"
Cohesion: 0.05
Nodes (34): makeAllTickets(), stillCounted(), counted, counts, dismiss(), dismissed, FILTERS, heldGroups (+26 more)

### Community 9 - "Market Scan Comparison"
Cohesion: 0.07
Nodes (40): agoText(), byPrice(), compactRows(), compareMine(), compareScans(), compareStanding(), currencyOf(), dayOf() (+32 more)

### Community 10 - "Last Sales Parser"
Cohesion: 0.07
Nodes (26): answerText(), blocksOf(), compare(), dayOf(), eachUsd(), eventDay(), eventLine(), inDollars() (+18 more)

### Community 11 - "Package Dependencies"
Cohesion: 0.10
Nodes (24): dependencies, idb-keyval@^6.3.0, pdf-lib@^1.17.1, pdfjs-dist@^6.5.438, @supabase/supabase-js@^2.117.3, description, devDependencies, svelte@^5.57.2 (+16 more)

### Community 12 - "shares.test.js"
Cohesion: 0.20
Nodes (13): demoShared(), dayOf(), fin(), membersOf(), owesText(), pad(), roundRobin(), soldOrder() (+5 more)

### Community 13 - "Event.svelte"
Cohesion: 0.03
Nodes (62): anchor, cur, deleting, done, enrolled, enrolledFailed, ev, everyValue (+54 more)

### Community 14 - "Core Utilities"
Cohesion: 0.09
Nodes (16): byteLength(), cut(), dayStamp(), eventInfo(), fmtAt(), fmtClock(), inDailyWindow(), listingId() (+8 more)

### Community 15 - "eBileta Site Adapter"
Cohesion: 0.13
Nodes (20): aliasSector(), eventUrl(), idSMOf(), listEvents(), loadEvent(), parseEventList(), parsePrices(), parseSeats() (+12 more)

### Community 16 - "assignedOf"
Cohesion: 0.24
Nodes (13): assignedOf(), base(), dropSale(), flashRow(), fromP(), persist(), saveNote(), savePlace() (+5 more)

### Community 17 - "Stadium Map Rendering"
Cohesion: 0.07
Nodes (38): marketTone(), byEvent, who(), animateTo(), boxOf(), byPrice(), clampVb(), down() (+30 more)

### Community 19 - "venues.test.js"
Cohesion: 0.07
Nodes (27): AIR, CCH, DUESSELDORF, DUS, HAMBURG, ICC, ISTANBUL, KONG (+19 more)

### Community 20 - "NamesCheck.svelte"
Cohesion: 0.14
Nodes (13): accept(), allSectors, busy, c, { ev }, fromText, named, readAgain() (+5 more)

### Community 21 - "PostTick Site Adapter"
Cohesion: 0.13
Nodes (24): aliasSector(), buildCategories(), buildLayout(), catSlug(), decodeSeatsio(), eventCategories(), eventUrl(), fetchSeatsio() (+16 more)

### Community 22 - "VgScans.svelte"
Cohesion: 0.03
Nodes (43): allDays, B, bought, compared, cur, D, days, DEFAULTS (+35 more)

### Community 23 - "Alert Rules Engine"
Cohesion: 0.16
Nodes (17): badgeOf(), blocksFor(), cmpRow(), detail(), evaluate(), median(), nagAfter(), optionsFor() (+9 more)

### Community 24 - "Profit Calculation"
Cohesion: 0.11
Nodes (23): breakEvenAsk(), buyPriceOf(), currencyOf(), formatLek(), formatMoney(), fxNote(), fxStamp(), lekAt() (+15 more)

### Community 25 - "Extension Manifest"
Cohesion: 0.06
Nodes (34): extensionVersion, files, core/changes.js, core/config.js, core/events.js, core/face.js, core/features.js, core/lastsales.js (+26 more)

### Community 26 - "Efinity Site Adapter"
Cohesion: 0.21
Nodes (12): attr(), barSeats(), barTables(), eventFromUrl(), extraFromUrl(), humanize(), loadEvent(), num() (+4 more)

### Community 27 - "shapes.js"
Cohesion: 0.11
Nodes (32): deleteStubhubSale(), editListing(), editStubhubSale(), ownStubhubSale(), patchStubhubListing(), saveHandover(), setListingBuy(), shErr() (+24 more)

### Community 28 - "NotesSheet.svelte"
Cohesion: 0.07
Nodes (39): canEdit(), defaultFilter(), FILTER_LABEL, FILTERS, fixedChoices(), isMine(), KIND_LABEL, KINDS (+31 more)

### Community 29 - "Core Settings"
Cohesion: 0.16
Nodes (21): pickGroups, badgesOn(), buyLimitsOf(), frac(), fxOverrideOf(), helperPages(), hm(), lastSaleEventsOf() (+13 more)

### Community 30 - "Settings.svelte"
Cohesion: 0.07
Nodes (36): setDisplayName(), askPermission(), canBadge(), installed(), permission(), setBadge(), active, appNotify (+28 more)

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

### Community 36 - "venues.js"
Cohesion: 0.05
Nodes (36): AIR_ALBANIA_BOWL, AIR_ALBANIA_SECTIONS, CCH_HALL, CCH_SECTIONS, CCH_STAGE, CL, DUESSELDORF_SECTIONS, FLOOR (+28 more)

### Community 37 - "SoldCharts.svelte"
Cohesion: 0.05
Nodes (38): allMedian, allRows, bw, cap1, cap3, days, emptyText, H3 (+30 more)

### Community 38 - "Request Toggles"
Cohesion: 0.11
Nodes (24): fromRequest(), setBought(), updateRequest(), act(), cancelRes(), confirmRes(), dropShSale(), endSh() (+16 more)

### Community 39 - "Listing Link & Delete"
Cohesion: 0.50
Nodes (4): del(), delListing(), tell(), then()

### Community 40 - "core-events.js"
Cohesion: 0.07
Nodes (27): apartOf(), check(), cleanDetails(), draftFromViagogo(), eventRow(), formOf(), isOver(), laneOf() (+19 more)

### Community 41 - "core-features.js"
Cohesion: 0.11
Nodes (15): cleanNumber(), ctxFor(), ended(), marketMoves(), normalize(), rowOf(), running(), sameViewer() (+7 more)

### Community 42 - "ReturnBook.svelte"
Cohesion: 0.06
Nodes (30): inPeriod(), badge, bar, built, clockOf(), comparing, dayText(), dragging (+22 more)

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
Nodes (77): acct, adding, after, allSales, autoPrice, busy, chosen, chosenE (+69 more)

### Community 51 - "NewLotSheet.svelte"
Cohesion: 0.05
Nodes (40): adding, addingPdfs, autoL, busy, ev, evName, f, files (+32 more)

### Community 52 - "deploy.yml"
Cohesion: 0.06
Nodes (32): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+24 more)

### Community 53 - "SalesBook.svelte"
Cohesion: 0.07
Nodes (26): win(), all, allPicked(), byDate(), chosen, chosenNames, chosenTotal, DAYS (+18 more)

### Community 54 - "DepositSheet.svelte"
Cohesion: 0.08
Nodes (22): all, amount, amountAll, autoL, busy, currencies, d, f (+14 more)

### Community 55 - "demo.js"
Cohesion: 0.09
Nodes (33): airAlbaniaSectors(), barScan(), demoLayouts(), demoMirror(), demoScans(), demoVenue(), demoVgDays(), demoVgScans() (+25 more)

### Community 56 - "ticketpdf.js"
Cohesion: 0.23
Nodes (15): amountOf(), close(), CURRENCY, dayOf(), fold(), matchEvent(), matchSector(), MONTHS (+7 more)

### Community 57 - "sk.js"
Cohesion: 0.13
Nodes (9): dd, n, note, per, pTxt, rate, shown, { total = $bindable(null), auto = $bindable(true), autoL = null, qty = 1, foreign = null, currency = 'ALL', day = '' } (+1 more)

### Community 58 - "plural"
Cohesion: 0.10
Nodes (27): plural(), shareTicket(), remove(), pwAhead(), deliverBy(), dropTicket(), make(), markSold() (+19 more)

### Community 59 - "Now.svelte"
Cohesion: 0.06
Nodes (28): ago(), freshness(), counts, justSold, muted, togglePin(), v, ZERO (+20 more)

### Community 60 - "names.test.js"
Cohesion: 0.26
Nodes (9): checkFor(), groupSections(), onTribune(), summaryFor(), tribuneOf(), tribunesOf(), offMap, soldOff (+1 more)

### Community 61 - "TransferSheet.svelte"
Cohesion: 0.07
Nodes (29): busyOf(), byPage(), costShare(), isUp(), SOLD_PINS, transferable(), wholeLot(), allOn (+21 more)

### Community 62 - "AlertItem.svelte"
Cohesion: 0.20
Nodes (8): deleteAlertsWithUndo(), requestPriceUpdate(), { a, emoji = '🔔', fresh = false }, dragging, dx, press(), pressing, up()

### Community 63 - "lots.test.js"
Cohesion: 0.11
Nodes (22): ACTIVE, buyOfLots(), byAge(), digits(), fin(), finish(), groupKeyer(), lotsOf() (+14 more)

### Community 64 - "core-registry.js"
Cohesion: 0.22
Nodes (7): setNumber(), tick(), send(), eventForUrl(), eventKey(), resolveSector(), site()

### Community 65 - "must"
Cohesion: 0.11
Nodes (47): addTickets(), afterPurchase(), autoJoin(), cancelReservation(), checkSerials(), cleanSerial(), confirmReservation(), countedLot() (+39 more)

### Community 66 - "WhatsNew.svelte"
Cohesion: 0.19
Nodes (11): publishOnce(), showNotification(), supaDb(), APP_VERSION, markSeen(), read(), SEEN_KEY, updatedNow() (+3 more)

### Community 67 - "money"
Cohesion: 0.13
Nodes (15): money(), diffs, minNote, remove(), eachText(), usd(), dayMoney(), price() (+7 more)

### Community 68 - "tickets.js"
Cohesion: 0.22
Nodes (13): blankTickets(), expiredFiles(), KEEP_PDF_DAYS, matchPages(), orphanFiles(), parseSeats(), preTicksOf(), reservationSales() (+5 more)

### Community 69 - "icons.mjs"
Cohesion: 0.10
Nodes (18): dir, OUT, render(), ROOT, svg(), checkIn(), noteFiles(), notesIn() (+10 more)

### Community 70 - "ticketfile.js"
Cohesion: 0.40
Nodes (5): downloadTicket(), ready, save(), viewBytes(), viewTicket()

### Community 71 - "addPdfs"
Cohesion: 0.32
Nodes (8): bytesOf(), addPdfs(), isPdf(), keyOf(), pick(), readFiles(), takeFiles(), toPages()

### Community 72 - "vgview.js"
Cohesion: 0.19
Nodes (20): changesOf(), DIFF_KINDS, evForMerge(), inStands(), kindTest(), listingsOf(), M(), mergedOf() (+12 more)

### Community 73 - "VitalBanner.svelte"
Cohesion: 0.09
Nodes (20): ring(), soundReady(), unlock(), inApp, Install, install, busy, go() (+12 more)

### Community 74 - "store.svelte.js"
Cohesion: 0.06
Nodes (30): svelte, route, sheet, top, vitalH, router, store, update (+22 more)

### Community 75 - "core-score.js"
Cohesion: 0.12
Nodes (19): baseScore(), competitionAdj(), convert(), demandAdj(), event(), finalScore(), lerp(), listedPrice() (+11 more)

### Community 76 - "Tickets.svelte"
Cohesion: 0.16
Nodes (11): ticketRows(), all, byEvent, countOf(), FILTERS, g0, hits(), inv (+3 more)

### Community 77 - "core-stages.js"
Cohesion: 0.26
Nodes (10): autoSellPlan(), eventOver(), eventTime(), eventTimes(), infoTime(), parseSeats(), readDate(), saleStage() (+2 more)

### Community 78 - "core-ticketalerts.js"
Cohesion: 0.23
Nodes (12): leftText(), lotsOf(), message(), namedBy(), noTickets(), openSales(), salePicks(), sharedSold() (+4 more)

### Community 79 - "offerTransfer"
Cohesion: 0.23
Nodes (12): acceptTransfer(), cancelTransfer(), declineTransfer(), dropHandover(), offerTransfer(), offerWhere(), refreshTransfers(), setWhose() (+4 more)

### Community 80 - "core-listscan.js"
Cohesion: 0.12
Nodes (20): assignedCounts(), byDue(), canScan(), covers(), deviceOf(), everyOf(), listedSectors(), listingsOn() (+12 more)

### Community 81 - "lek"
Cohesion: 0.09
Nodes (16): lek(), save(), remove(), cur, expectText, hover, o, pts (+8 more)

### Community 82 - "core-reviews.js"
Cohesion: 0.12
Nodes (20): adviceOf(), beforeBuckets(), dayNum(), daysBetween(), fillR(), groupBy(), kindIn(), marketOf() (+12 more)

### Community 83 - "fillPrice"
Cohesion: 0.50
Nodes (4): fillPrice(), pickRequest(), pickSector(), priceOfSector()

### Community 84 - "same"
Cohesion: 0.50
Nodes (4): loose, lst, openSales, same()

### Community 85 - "afterSync"
Cohesion: 0.22
Nodes (10): afterSync(), autoReserve(), autoSell(), clearStalePins(), dropOldPdfs(), moveStrayPdfs(), sweepPdfs(), autoSellPlan() (+2 more)

### Community 86 - "savePick"
Cohesion: 0.67
Nodes (3): pickOf(), savePick(), togglePick()

### Community 87 - "mirror"
Cohesion: 0.29
Nodes (7): flipX(), mirror(), o2(), poly(), rect(), sphere(), wembley()

### Community 89 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, icons, preview, release, sync-core, test

### Community 90 - "core-stubhub.js"
Cohesion: 0.11
Nodes (14): firstPage(), isBotPage(), listFooter(), myListingOf(), myListingsOf(), mySaleOf(), mySalesOf(), objectAt() (+6 more)

### Community 91 - "venueFor"
Cohesion: 0.50
Nodes (4): matchVenue(), remember(), remembered(), venueFor()

### Community 94 - "isReceived"
Cohesion: 0.67
Nodes (3): isReceived(), notCame, spareN

### Community 95 - "VitalList.svelte"
Cohesion: 0.39
Nodes (6): busy, done(), { groups = [], onleave = null }, nameOf(), plural(), what()

### Community 96 - "Calculator.svelte"
Cohesion: 0.11
Nodes (15): breakEven, buy, buyCurrency, keep, keepPct, keepShown, learned, perTicket (+7 more)

### Community 97 - "vgview.test.js"
Cohesion: 0.14
Nodes (16): daysTable(), faceInfo(), listedText(), listScore(), multText(), multTitle(), namesShown(), sortGroups() (+8 more)

### Community 98 - "core-names.js"
Cohesion: 0.20
Nodes (20): addSeen(), checkOf(), cleanCodes(), codesText(), display(), displayAll(), find(), fromRow() (+12 more)

### Community 99 - "saveResPick"
Cohesion: 0.67
Nodes (3): resPickOf(), saveResPick(), toggleRes()

### Community 100 - "store.svelte.js"
Cohesion: 0.22
Nodes (5): bank, longDate(), othersText(), v, waitingL

### Community 101 - "fmt.js"
Cohesion: 0.15
Nodes (19): eventDate(), eventDay(), eventWhen(), longDay(), MONTHS, pad2(), saleEvent(), saleRefs() (+11 more)

### Community 102 - "returns.js"
Cohesion: 0.17
Nodes (23): codeText(), costOf(), day10(), entriesOf(), eventName(), fin(), groupRows(), isEstimate() (+15 more)

### Community 103 - "TransferOffer.svelte"
Cohesion: 0.12
Nodes (14): alerts, clearAll(), EMOJI, offers, seenBefore, v, accept(), account (+6 more)

### Community 104 - "HandoverSheet.svelte"
Cohesion: 0.09
Nodes (22): amount, autoAmount, busy, f, fee, h, iSell, itemSub() (+14 more)

### Community 105 - "EventForm.svelte"
Cohesion: 0.09
Nodes (21): asking, built, busy, check, d, errors, { event = null, from = null, purchases = [], onsaved = () => {}, oncancel = null }, failed (+13 more)

### Community 106 - "soldOnStubhub"
Cohesion: 0.13
Nodes (25): addStubhubListing(), claimOnce(), dropLinks(), dropShare(), isActive(), isMine(), linkTickets(), pickReserved() (+17 more)

### Community 108 - "core-update.js"
Cohesion: 0.43
Nodes (4): blocks(), compare(), pending(), requiredFrom()

### Community 109 - "core-whose.js"
Cohesion: 0.17
Nodes (11): allocate(), coverOf(), itemsOf(), labelOf(), markOf(), owedOf(), partOf(), partsAll() (+3 more)

### Community 110 - "lek"
Cohesion: 0.22
Nodes (8): forMe, itemText(), longDate(), mine, openKey, statusText(), ticketsText(), v

### Community 111 - "MergeSheet.svelte"
Cohesion: 0.14
Nodes (15): mergeEvents(), mergePreview(), asking, busy, ev, { from = '' }, list, merge() (+7 more)

### Community 112 - "EventPicker.svelte"
Cohesion: 0.09
Nodes (20): day(), fromToday(), startText(), sub(), makeEvent(), timeLine(), save(), past() (+12 more)

### Community 113 - "VenueForm.svelte"
Cohesion: 0.07
Nodes (31): askLayouts(), askShorten(), bulkCodes, bulkStand, busy, check, drawing, f (+23 more)

### Community 114 - "Sheet.svelte"
Cohesion: 0.09
Nodes (17): setSnooze(), busy, ev, { eventKey = null, section = '', to: only = null }, others, text, to, choices (+9 more)

### Community 115 - "core-pricewatch.js"
Cohesion: 0.17
Nodes (14): alertText(), cash(), checks(), compare(), eligible(), everyOf(), failedText(), profit() (+6 more)

### Community 116 - "me"
Cohesion: 0.08
Nodes (51): acceptName(), askLastSale(), createEvent(), CRITERIA, deepMerge(), deleteAccount(), deleteEvent(), deleteName() (+43 more)

### Community 117 - "N"
Cohesion: 0.15
Nodes (13): inScope(), applyShorten(), fill(), N(), num(), setBulk(), sortStands(), standCount() (+5 more)

### Community 118 - "router"
Cohesion: 0.08
Nodes (18): comesBack, { id }, l, linked, r, unlink, busy, ev (+10 more)

### Community 119 - "Events.svelte"
Cohesion: 0.21
Nodes (9): archived, live, match(), q, sections, showArchived, startOfToday(), unfolded (+1 more)

### Community 120 - "me"
Cohesion: 0.08
Nodes (38): addNote(), addRequest(), assignNote(), bumpQty(), deleteListingWithUndo(), deleteNote(), deleteRequestWithUndo(), editNote() (+30 more)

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

### Community 126 - "ReviewBook.svelte"
Cohesion: 0.11
Nodes (9): DEFAULT_PERIOD, PERIODS, all, book, { filter = () => true }, open, period, t (+1 more)

### Community 128 - "setUp"
Cohesion: 0.50
Nodes (5): pickAccount(), pickEvent(), sectionGuess(), setUp(), today()

### Community 130 - "sk.js"
Cohesion: 0.10
Nodes (13): SK, { market = 'viagogo' }, sh, c0, choice, typed, { value = $bindable('') }, { counts = {}, badges = {}, to = null } (+5 more)

### Community 132 - "core-returns.js"
Cohesion: 0.18
Nodes (12): badges(), clocksOf(), compare(), dayNum(), days(), itemOf(), ranked(), smallBar() (+4 more)

### Community 134 - "DateTile.svelte"
Cohesion: 0.50
Nodes (3): d, past, { time = null, size = 'md' }

### Community 138 - "sold.js"
Cohesion: 0.21
Nodes (13): bySection(), inPeriod(), normCode(), offMap(), PERIODS, saleCode(), stats(), pickedSection (+5 more)

### Community 139 - "core-listingsync.js"
Cohesion: 0.18
Nodes (9): choicesOf(), cooldownUntil(), doneText(), jobsOf(), lastLine(), pcOf(), resultLine(), stateOf() (+1 more)

### Community 140 - "ME"
Cohesion: 0.15
Nodes (9): ME, specOf(), iso(), job(), NOW, view(), withNames(), NOW (+1 more)

### Community 141 - "reviews.js"
Cohesion: 0.29
Nodes (14): expectLocked(), day10(), eventOf(), fin(), kOf(), listingsOf(), lotReview(), periodFrom() (+6 more)

### Community 142 - "lastsaleask.js"
Cohesion: 0.25
Nodes (12): clock(), ANSWER_MS, askLine(), asksFor(), at(), isOpen(), saleText(), SHOWN_MS (+4 more)

### Community 143 - "returns.test.js"
Cohesion: 0.20
Nodes (12): GROUPS, ev, exampleView(), isPaid(), lekOf(), lot(), NOW, old (+4 more)

### Community 144 - "reviews.test.js"
Cohesion: 0.18
Nodes (10): days, isPaid(), lekOf(), lot(), mirror, NOW, PAST, SOON (+2 more)

### Community 145 - "charts.js"
Cohesion: 0.27
Nodes (11): DAY_MS, dayTick(), dayTicks(), jitter(), MONTHS, nearest(), niceStep(), niceTicks() (+3 more)

### Community 146 - "key"
Cohesion: 0.15
Nodes (13): when(), archive(), lsPress(), pin(), pwSet(), remove(), setPc(), toggleSoldSector() (+5 more)

### Community 147 - "sync-core.mjs"
Cohesion: 0.23
Nodes (9): check(), copy(), FILES, flat(), MANIFEST, ROOT, SOURCE, TARGET (+1 more)

### Community 148 - "show1"
Cohesion: 0.23
Nodes (12): dayLong(), usd(), colorOf(), local(), move1(), move2(), move3(), short() (+4 more)

### Community 149 - "RequestCard.svelte"
Cohesion: 0.18
Nodes (7): bought, dragging, dx, freeText, profit, { r, showEvent = false }, statusText

### Community 150 - "round2"
Cohesion: 0.24
Nodes (10): boughtFromOf(), cleanAssigned(), deleteDepositWithUndo(), depositErr(), expectRowOf(), purchaseRow(), round2(), saveDeposit() (+2 more)

### Community 151 - "listingHit"
Cohesion: 0.24
Nodes (10): hasSh, hiddenByStatus, listingHit(), listings, matches(), mk(), onPlat(), returnHit() (+2 more)

### Community 152 - "scoreOf"
Cohesion: 0.29
Nodes (7): currencyOf(), faceOfSection(), scoreOf(), sectorOf(), sectorPrices(), snapshotScore(), free()

### Community 153 - "xOf"
Cohesion: 0.33
Nodes (7): bars, dots, groupOf(), medianPts, shownGroups, xOf(), yOf1()

### Community 155 - "CompareCard.svelte"
Cohesion: 0.33
Nodes (4): cmp, LINES, named, { rows = [] }

### Community 156 - "clear"
Cohesion: 0.50
Nodes (4): skip(), clear(), keys(), leave()

### Community 157 - "setDone"
Cohesion: 0.67
Nodes (3): setDone(), toggleDone(), up()

## Knowledge Gaps
- **10 isolated node(s):** `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)`, `Demo mode (?demo, dev only)`, `Inbox tab (alerts and team messages)` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1592 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **31 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `SK` connect `sk.js` to `model.js`, `transfers.test.js`, `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `reviews.js`, `lastsaleask.js`, `Event.svelte`, `returns.test.js`, `charts.js`, `Stadium Map Rendering`, `reviews.test.js`, `NamesCheck.svelte`, `RequestCard.svelte`, `VgScans.svelte`, `shapes.js`, `CompareCard.svelte`, `Settings.svelte`, `Money.svelte`, `Prices Sheet`, `venues.js`, `SoldCharts.svelte`, `ReturnBook.svelte`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `demo.js`, `sk.js`, `names.test.js`, `TransferSheet.svelte`, `lots.test.js`, `WhatsNew.svelte`, `tickets.js`, `icons.mjs`, `vgview.js`, `VitalBanner.svelte`, `store.svelte.js`, `Tickets.svelte`, `lek`, `VitalList.svelte`, `Calculator.svelte`, `vgview.test.js`, `store.svelte.js`, `fmt.js`, `returns.js`, `HandoverSheet.svelte`, `EventForm.svelte`, `lek`, `MergeSheet.svelte`, `VenueForm.svelte`, `me`, `router`, `NameSheet.svelte`, `VenueSheet.svelte`, `ReviewBook.svelte`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._
- **What connects `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `model.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09042553191489362 - nodes in this community are weakly interconnected._
- **Why does `Store` connect `Notifications & Sync` to `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `NamesCheck.svelte`, `RequestCard.svelte`, `VgScans.svelte`, `NotesSheet.svelte`, `Settings.svelte`, `Money.svelte`, `Router Navigation`, `Prices Sheet`, `Buys Card`, `ReturnBook.svelte`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `Now.svelte`, `TransferSheet.svelte`, `AlertItem.svelte`, `WhatsNew.svelte`, `money`, `VitalBanner.svelte`, `store.svelte.js`, `Tickets.svelte`, `VitalList.svelte`, `Calculator.svelte`, `store.svelte.js`, `TransferOffer.svelte`, `HandoverSheet.svelte`, `EventForm.svelte`, `lek`, `MergeSheet.svelte`, `EventPicker.svelte`, `VenueForm.svelte`, `Sheet.svelte`, `me`, `router`, `Events.svelte`, `NameSheet.svelte`, `VenueSheet.svelte`, `ReviewBook.svelte`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Should `transfers.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10752688172043011 - nodes in this community are weakly interconnected._
- **Why does `store` connect `store.svelte.js` to `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `NamesCheck.svelte`, `RequestCard.svelte`, `VgScans.svelte`, `NotesSheet.svelte`, `Settings.svelte`, `Money.svelte`, `Router Navigation`, `Prices Sheet`, `Buys Card`, `ReturnBook.svelte`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `Now.svelte`, `TransferSheet.svelte`, `AlertItem.svelte`, `WhatsNew.svelte`, `money`, `VitalBanner.svelte`, `Tickets.svelte`, `VitalList.svelte`, `Calculator.svelte`, `store.svelte.js`, `TransferOffer.svelte`, `HandoverSheet.svelte`, `EventForm.svelte`, `lek`, `MergeSheet.svelte`, `EventPicker.svelte`, `VenueForm.svelte`, `Sheet.svelte`, `me`, `router`, `Events.svelte`, `NameSheet.svelte`, `VenueSheet.svelte`, `ReviewBook.svelte`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `Sold Tickets & Pricing` be split into smaller, more focused modules?**
  _Cohesion score 0.045454545454545456 - nodes in this community are weakly interconnected._