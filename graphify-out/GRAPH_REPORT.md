# Graph Report - seat-tracker-app  (2026-12-17)

## Corpus Check
- 167 files · ~299,964 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .jsonl 3, (none) 2, .css 1)

## Summary
- 2851 nodes · 5927 edges · 138 communities (122 shown, 16 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 556 edges (avg confidence: 0.85)
- Token cost: 219,241 input · 0 output

## Graph Freshness
- Built from commit: `340e5063`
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
- ticketErr
- Request Toggles
- Listing Link & Delete
- core-events.js
- core-features.js
- events.test.js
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
- names.test.js
- TransferSheet.svelte
- AlertItem.svelte
- lots.test.js
- core-registry.js
- createTicketLot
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
- ShareCard.svelte
- transfers.js
- fillPrice
- same
- setTicketSale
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
- listscan.test.js
- Icon.svelte
- HandoverSheet.svelte
- EventForm.svelte
- soldOnStubhub
- core-layouts.js
- core-update.js
- core-whose.js
- lek
- MergeSheet.svelte
- setNoteDone
- VenueForm.svelte
- MuteSheet.svelte
- WhoseField.svelte
- me
- N
- router
- Now.svelte
- actions.js
- NameSheet.svelte
- VenueSheet.svelte
- setMark
- core-face.js
- core-team.js
- unlink
- add
- setUp
- evenOut
- sk.js
- keyOf
- saveAccount
- Stepper.svelte
- DateTile.svelte
- startSell

## God Nodes (most connected - your core abstractions)
1. `must()` - 101 edges
2. `me()` - 80 edges
3. `Store` - 75 edges
4. `plural()` - 67 edges
5. `SK` - 65 edges
6. `store` - 57 edges
7. `Router` - 55 edges
8. `buildView()` - 53 edges
9. `router` - 47 edges
10. `files` - 29 edges

## Surprising Connections (you probably didn't know these)
- `index.html (PWA shell, #app mount, loads /src/main.js)` --references--> `App icon (ticket shape on dark rounded square with green status dot)`  [INFERRED]
  index.html → public/icons/icon.svg
- `App icon (ticket shape on dark rounded square with green status dot)` --conceptually_related_to--> `Install on phone (Add to Home Screen / Install app, update prompt)`  [INFERRED]
  public/icons/icon.svg → README.md
- `view()` --calls--> `buildView()`  [EXTRACTED]
  tests/features.test.js → src/lib/model.js
- `handIn()` --calls--> `buildView()`  [EXTRACTED]
  tests/model.test.js → src/lib/model.js
- `mateListing()` --calls--> `toTeamPrice()`  [EXTRACTED]
  tests/model.test.js → src/lib/shapes.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **App main tabs (Now, Events, Inventory, Money, Inbox)** — readme_now_tab, readme_events_tab, readme_inventory, readme_money_tab, readme_inbox_tab [EXTRACTED 1.00]
- **Test-build-publish pipeline to GitHub Pages** — _github_workflows_deploy_build, _github_workflows_deploy_deploy, readme_github_pages_hosting, readme_shared_core [INFERRED 0.85]
- **Lot-based cost and profit accounting** — readme_lot, readme_buy_price_from_lots, readme_stock_card, readme_to_buy, readme_sold_outside_viagogo [INFERRED 0.85]

## Communities (138 total, 16 thin omitted)

### Community 0 - "model.js"
Cohesion: 0.11
Nodes (34): buyOfLots(), autoMinutesOf(), buildView(), buyLimitOf(), buyOf(), buysOf(), codeOf(), currencyOf() (+26 more)

### Community 1 - "transfers.test.js"
Cohesion: 0.12
Nodes (19): emptyMirror(), prune(), SPECS, toAlert(), toDevice(), NotMemberError, pull(), splitFp() (+11 more)

### Community 2 - "Sold Tickets & Pricing"
Cohesion: 0.04
Nodes (55): bySection(), inPeriod(), normCode(), offMap(), PERIODS, saleCode(), stats(), ordinal() (+47 more)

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
Cohesion: 0.08
Nodes (28): blocksOf(), cardOf(), eventOfVg(), fold(), listFooter(), listingCardOf(), listingDiffs(), listingKey() (+20 more)

### Community 7 - "Docs, Deploy & App Shell"
Cohesion: 0.07
Nodes (34): deploy.yml (Deploy to GitHub Pages workflow), BASE_PATH env (/<repo name>/), build job (checkout, npm ci, npm test, npm run build, upload dist), deploy job (actions/deploy-pages), graphify (mandatory), Linked repo: seat-tracker-extension (inviolable), Versions and changes (mandatory), index.html (PWA shell, #app mount, loads /src/main.js) (+26 more)

### Community 8 - "Icon Generator & Inventory"
Cohesion: 0.05
Nodes (31): makeAllTickets(), stillCounted(), counted, counts, dismiss(), dismissed, FILTERS, heldGroups (+23 more)

### Community 9 - "Market Scan Comparison"
Cohesion: 0.07
Nodes (40): agoText(), byPrice(), compactRows(), compareMine(), compareScans(), compareStanding(), currencyOf(), dayOf() (+32 more)

### Community 10 - "Last Sales Parser"
Cohesion: 0.08
Nodes (15): blocksOf(), compare(), eventDay(), eventLine(), isPastWhen(), nextTarget(), parseToast(), priceSplit() (+7 more)

### Community 11 - "Package Dependencies"
Cohesion: 0.11
Nodes (23): dependencies, idb-keyval@^6.3.0, pdf-lib@^1.17.1, pdfjs-dist@^6.5.438, @supabase/supabase-js@^2.117.3, description, devDependencies, svelte@^5.57.2 (+15 more)

### Community 12 - "shares.test.js"
Cohesion: 0.20
Nodes (13): demoShared(), dayOf(), fin(), membersOf(), owesText(), pad(), roundRobin(), soldOrder() (+5 more)

### Community 13 - "Event.svelte"
Cohesion: 0.04
Nodes (59): longDay(), anchor, archive(), cur, deleting, done, enrolled, enrolledFailed (+51 more)

### Community 14 - "Core Utilities"
Cohesion: 0.09
Nodes (16): byteLength(), cut(), dayStamp(), eventInfo(), fmtAt(), fmtClock(), inDailyWindow(), listingId() (+8 more)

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
Cohesion: 0.16
Nodes (4): scanKey(), showNotification(), Store, supaDb()

### Community 19 - "venues.test.js"
Cohesion: 0.07
Nodes (25): AIR, CCH, DUESSELDORF, DUS, HAMBURG, ICC, ISTANBUL, KONG (+17 more)

### Community 20 - "NamesCheck.svelte"
Cohesion: 0.14
Nodes (13): accept(), allSectors, busy, c, { ev }, fromText, named, readAgain() (+5 more)

### Community 21 - "PostTick Site Adapter"
Cohesion: 0.14
Nodes (22): aliasSector(), buildCategories(), buildLayout(), catSlug(), decodeSeatsio(), eventCategories(), eventUrl(), fetchSeatsio() (+14 more)

### Community 22 - "VgScans.svelte"
Cohesion: 0.03
Nodes (43): allDays, B, bought, compared, cur, D, days, DEFAULTS (+35 more)

### Community 23 - "Alert Rules Engine"
Cohesion: 0.16
Nodes (17): badgeOf(), blocksFor(), cmpRow(), detail(), evaluate(), median(), nagAfter(), optionsFor() (+9 more)

### Community 24 - "Profit Calculation"
Cohesion: 0.13
Nodes (15): breakEvenAsk(), buyPriceOf(), currencyOf(), formatLek(), formatMoney(), fxNote(), fxStamp(), lekAt() (+7 more)

### Community 25 - "Extension Manifest"
Cohesion: 0.06
Nodes (30): extensionVersion, files, core/changes.js, core/config.js, core/events.js, core/face.js, core/features.js, core/lastsales.js (+22 more)

### Community 26 - "Efinity Site Adapter"
Cohesion: 0.21
Nodes (12): attr(), barSeats(), barTables(), eventFromUrl(), extraFromUrl(), humanize(), loadEvent(), num() (+4 more)

### Community 27 - "shapes.js"
Cohesion: 0.17
Nodes (20): assignedFrom(), forOf(), numOr(), time(), toAccount(), toDeposit(), toHandover(), toHandoverItem() (+12 more)

### Community 28 - "NotesSheet.svelte"
Cohesion: 0.07
Nodes (41): canEdit(), defaultFilter(), FILTER_LABEL, FILTERS, fixedChoices(), isMine(), KIND_LABEL, KINDS (+33 more)

### Community 29 - "Core Settings"
Cohesion: 0.18
Nodes (18): badgesOn(), buyLimitsOf(), frac(), fxOverrideOf(), helperPages(), hm(), lastSaleEventsOf(), normalize() (+10 more)

### Community 30 - "Settings.svelte"
Cohesion: 0.08
Nodes (31): setDisplayName(), askPermission(), canBadge(), installed(), permission(), setBadge(), active, appNotify (+23 more)

### Community 31 - "Money.svelte"
Cohesion: 0.08
Nodes (29): win(), byNearest(), PLATS, all, hasSh, hiddenByStatus, lastRead, listingGroups (+21 more)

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
Cohesion: 0.06
Nodes (32): AIR_ALBANIA_SECTIONS, CCH_HALL, CCH_SECTIONS, CCH_STAGE, CL, DUESSELDORF_SECTIONS, FLOOR, ICC_SECTIONS (+24 more)

### Community 37 - "ticketErr"
Cohesion: 0.23
Nodes (19): addTickets(), checkSerials(), cleanSerial(), fileIn(), fillFromPdf(), moveStrayPdfs(), ownTicket(), pdfBlob() (+11 more)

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

### Community 42 - "events.test.js"
Cohesion: 0.18
Nodes (15): autoSpentOf(), lekOn(), spentBySeller(), placeVenues(), toEvent(), toVenue(), VENUES, handRow (+7 more)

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
Cohesion: 0.50
Nodes (4): listingSyncPlan(), kindOf(), resetDraft(), saveListing()

### Community 49 - "PurchaseSheet.svelte"
Cohesion: 0.02
Nodes (75): acct, adding, after, allSales, autoPrice, busy, chosen, chosenE (+67 more)

### Community 51 - "NewLotSheet.svelte"
Cohesion: 0.05
Nodes (41): adding, addingPdfs, autoL, busy, ev, evName, f, files (+33 more)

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
Cohesion: 0.10
Nodes (27): airAlbaniaSectors(), barScan(), demoLayouts(), demoMirror(), demoScans(), demoVenue(), demoVgDays(), demoVgScans() (+19 more)

### Community 56 - "ticketpdf.js"
Cohesion: 0.24
Nodes (14): amountOf(), close(), CURRENCY, dayOf(), fold(), matchEvent(), MONTHS, orderRefFromName() (+6 more)

### Community 57 - "sk.js"
Cohesion: 0.13
Nodes (9): dd, n, note, per, pTxt, rate, shown, { total = $bindable(null), auto = $bindable(true), autoL = null, qty = 1, foreign = null, currency = 'ALL', day = '' } (+1 more)

### Community 58 - "plural"
Cohesion: 0.12
Nodes (23): plural(), remove(), deliverBy(), dropTicket(), make(), markSold(), nameOfUser(), newStubhub() (+15 more)

### Community 59 - "Page.svelte"
Cohesion: 0.12
Nodes (15): ago(), freshness(), syncedText, { compact = false }, headline, muted, offline, online (+7 more)

### Community 60 - "names.test.js"
Cohesion: 0.29
Nodes (8): checkFor(), groupSections(), onTribune(), summaryFor(), tribuneOf(), tribunesOf(), offMap, NOW

### Community 61 - "TransferSheet.svelte"
Cohesion: 0.10
Nodes (18): allOn, busy, can, f, freeIds, { id = null }, lot, lotName (+10 more)

### Community 62 - "AlertItem.svelte"
Cohesion: 0.18
Nodes (8): deleteAlertsWithUndo(), when(), clearAll(), delScan(), { a, emoji = '🔔', fresh = false }, dragging, dx, up()

### Community 63 - "lots.test.js"
Cohesion: 0.11
Nodes (20): ACTIVE, digits(), fin(), finish(), groupKeyer(), lotsOf(), norm(), ownFigures() (+12 more)

### Community 64 - "core-registry.js"
Cohesion: 0.18
Nodes (9): setNumber(), tick(), send(), save(), eventForUrl(), eventKey(), resolveSector(), site() (+1 more)

### Community 65 - "createTicketLot"
Cohesion: 0.12
Nodes (33): afterPurchase(), boughtFromOf(), cleanAssigned(), countedLot(), createTicketLot(), deleteTicket(), followRequest(), insertTickets() (+25 more)

### Community 66 - "WhatsNew.svelte"
Cohesion: 0.27
Nodes (8): APP_VERSION, markSeen(), read(), SEEN_KEY, updatedNow(), write(), list, which

### Community 67 - "money"
Cohesion: 0.11
Nodes (17): money(), diffs, remove(), eachText(), usd(), dayMoney(), price(), usd() (+9 more)

### Community 68 - "tickets.js"
Cohesion: 0.22
Nodes (13): blankTickets(), expiredFiles(), KEEP_PDF_DAYS, matchPages(), orphanFiles(), parseSeats(), preTicksOf(), reservationSales() (+5 more)

### Community 69 - "icons.mjs"
Cohesion: 0.07
Nodes (28): dir, OUT, render(), ROOT, svg(), checkIn(), noteFiles(), notesIn() (+20 more)

### Community 70 - "ticketfile.js"
Cohesion: 0.33
Nodes (8): ticketFileUrl(), downloadTicket(), ready, save(), shareTicket(), viewBytes(), viewTicket(), share()

### Community 71 - "addPdfs"
Cohesion: 0.32
Nodes (8): bytesOf(), addPdfs(), isPdf(), keyOf(), pick(), readFiles(), takeFiles(), toPages()

### Community 72 - "vgview.js"
Cohesion: 0.18
Nodes (22): changesOf(), currencyOf(), DIFF_KINDS, faceOfSection(), inStands(), kindTest(), listingsOf(), M() (+14 more)

### Community 73 - "VitalBanner.svelte"
Cohesion: 0.09
Nodes (20): ring(), soundReady(), unlock(), inApp, Install, install, busy, go() (+12 more)

### Community 74 - "store.svelte.js"
Cohesion: 0.07
Nodes (33): svelte, route, sheet, top, vitalH, router, store, update (+25 more)

### Community 75 - "core-score.js"
Cohesion: 0.12
Nodes (19): baseScore(), competitionAdj(), convert(), demandAdj(), event(), finalScore(), lerp(), listedPrice() (+11 more)

### Community 76 - "Tickets.svelte"
Cohesion: 0.18
Nodes (10): all, byEvent, countOf(), FILTERS, g0, hits(), inv, only (+2 more)

### Community 77 - "core-stages.js"
Cohesion: 0.26
Nodes (9): autoSellPlan(), eventTime(), eventTimes(), infoTime(), parseSeats(), readDate(), saleStage(), ticketStatus() (+1 more)

### Community 78 - "core-ticketalerts.js"
Cohesion: 0.23
Nodes (12): leftText(), lotsOf(), message(), namedBy(), noTickets(), openSales(), salePicks(), sharedSold() (+4 more)

### Community 79 - "offerTransfer"
Cohesion: 0.23
Nodes (12): acceptTransfer(), cancelTransfer(), declineTransfer(), dropHandover(), offerTransfer(), offerWhere(), refreshTransfers(), setWhose() (+4 more)

### Community 80 - "core-listscan.js"
Cohesion: 0.12
Nodes (20): assignedCounts(), byDue(), canScan(), covers(), deviceOf(), everyOf(), listedSectors(), listingsOn() (+12 more)

### Community 81 - "ShareCard.svelte"
Cohesion: 0.20
Nodes (5): mine, others, owes, { split, me, compact = false, onopen = null }, who()

### Community 82 - "transfers.js"
Cohesion: 0.33
Nodes (7): busyOf(), byPage(), costShare(), isUp(), SOLD_PINS, transferable(), wholeLot()

### Community 83 - "fillPrice"
Cohesion: 0.50
Nodes (4): fillPrice(), pickRequest(), pickSector(), priceOfSector()

### Community 84 - "same"
Cohesion: 0.50
Nodes (4): loose, lst, openSales, same()

### Community 85 - "setTicketSale"
Cohesion: 0.13
Nodes (20): afterSync(), autoJoin(), autoReserve(), autoSell(), cancelReservation(), clearStalePins(), confirmReservation(), dropOldPdfs() (+12 more)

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
Cohesion: 0.16
Nodes (19): codeText(), eventDate(), eventDay(), eventWhen(), MONTHS, pad2(), saleEvent(), saleRefs() (+11 more)

### Community 102 - "listscan.test.js"
Cohesion: 0.32
Nodes (7): evForMerge(), marketMapOf(), mergedOf(), outsideOf(), evOf(), NOW, viewOf()

### Community 103 - "Icon.svelte"
Cohesion: 0.07
Nodes (19): q, rows, v, alerts, EMOJI, offers, seenBefore, v (+11 more)

### Community 104 - "HandoverSheet.svelte"
Cohesion: 0.08
Nodes (26): lek(), save(), amount, autoAmount, busy, f, fee, h (+18 more)

### Community 105 - "EventForm.svelte"
Cohesion: 0.06
Nodes (32): startText(), makeEvent(), asking, built, busy, check, d, errors (+24 more)

### Community 106 - "soldOnStubhub"
Cohesion: 0.14
Nodes (31): addStubhubListing(), claimOnce(), deleteStubhubSale(), dropLinks(), dropShare(), editListing(), editStubhubSale(), isActive() (+23 more)

### Community 108 - "core-update.js"
Cohesion: 0.43
Nodes (4): blocks(), compare(), pending(), requiredFrom()

### Community 109 - "core-whose.js"
Cohesion: 0.16
Nodes (12): byAge(), allocate(), coverOf(), itemsOf(), labelOf(), markOf(), owedOf(), partOf() (+4 more)

### Community 110 - "lek"
Cohesion: 0.22
Nodes (8): forMe, itemText(), longDate(), mine, openKey, statusText(), ticketsText(), v

### Community 111 - "MergeSheet.svelte"
Cohesion: 0.14
Nodes (15): mergeEvents(), mergePreview(), asking, busy, ev, { from = '' }, list, merge() (+7 more)

### Community 112 - "setNoteDone"
Cohesion: 0.43
Nodes (7): addNote(), assignNote(), deleteNote(), editNote(), noteSaid(), putNote(), setNoteDone()

### Community 113 - "VenueForm.svelte"
Cohesion: 0.07
Nodes (31): askLayouts(), askShorten(), bulkCodes, bulkStand, busy, check, drawing, f (+23 more)

### Community 114 - "MuteSheet.svelte"
Cohesion: 0.33
Nodes (6): setSnooze(), clock(), choices, muted, pick(), until

### Community 115 - "WhoseField.svelte"
Cohesion: 0.13
Nodes (9): byEvent, canSave, choice, gone, mates, names0, typed, { who = null, label = 'Whose', team = [], names = [], lotWho = null, ticket = false, disabled = false, onpick } (+1 more)

### Community 116 - "me"
Cohesion: 0.11
Nodes (35): acceptName(), createEvent(), deleteEvent(), deleteListingWithUndo(), deleteName(), deleteVenue(), eventFields(), eventIn() (+27 more)

### Community 117 - "N"
Cohesion: 0.15
Nodes (13): inScope(), applyShorten(), fill(), N(), num(), setBulk(), sortStands(), standCount() (+5 more)

### Community 118 - "router"
Cohesion: 0.08
Nodes (18): comesBack, confirm(), { id }, l, linked, r, unlink, busy (+10 more)

### Community 119 - "Now.svelte"
Cohesion: 0.06
Nodes (30): day(), fromToday(), archived, live, match(), q, sections, showArchived (+22 more)

### Community 120 - "actions.js"
Cohesion: 0.08
Nodes (40): addRequest(), bumpQty(), CRITERIA, deepMerge(), deleteAccount(), deleteDepositWithUndo(), deletePurchase(), deleteRequestWithUndo() (+32 more)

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

### Community 128 - "setUp"
Cohesion: 0.47
Nodes (6): matchSector(), pickAccount(), pickEvent(), sectionGuess(), setUp(), today()

### Community 130 - "sk.js"
Cohesion: 0.08
Nodes (13): SK, { market = 'viagogo' }, sh, c0, choice, typed, { value = $bindable('') }, { counts = {}, badges = {}, to = null } (+5 more)

### Community 132 - "saveAccount"
Cohesion: 0.50
Nodes (4): saveAccount(), save(), addEmail(), addEmail()

### Community 134 - "DateTile.svelte"
Cohesion: 0.50
Nodes (3): d, past, { time = null, size = 'md' }

## Knowledge Gaps
- **10 isolated node(s):** `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)`, `Demo mode (?demo, dev only)`, `Inbox tab (alerts and team messages)` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1394 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `SK` connect `sk.js` to `model.js`, `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `Stadium Map Rendering`, `NamesCheck.svelte`, `VgScans.svelte`, `shapes.js`, `Settings.svelte`, `Money.svelte`, `Prices Sheet`, `venues.js`, `events.test.js`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `demo.js`, `sk.js`, `names.test.js`, `lots.test.js`, `WhatsNew.svelte`, `tickets.js`, `icons.mjs`, `vgview.js`, `VitalBanner.svelte`, `store.svelte.js`, `Tickets.svelte`, `ShareCard.svelte`, `transfers.js`, `VitalList.svelte`, `Calculator.svelte`, `vgview.test.js`, `store.svelte.js`, `fmt.js`, `listscan.test.js`, `Icon.svelte`, `HandoverSheet.svelte`, `EventForm.svelte`, `lek`, `MergeSheet.svelte`, `VenueForm.svelte`, `WhoseField.svelte`, `router`, `Now.svelte`, `actions.js`, `NameSheet.svelte`, `VenueSheet.svelte`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **What connects `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `model.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1126984126984127 - nodes in this community are weakly interconnected._
- **Why does `Store` connect `Notifications & Sync` to `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `NamesCheck.svelte`, `VgScans.svelte`, `NotesSheet.svelte`, `Settings.svelte`, `Money.svelte`, `Router Navigation`, `Prices Sheet`, `Buys Card`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `Page.svelte`, `TransferSheet.svelte`, `WhatsNew.svelte`, `money`, `VitalBanner.svelte`, `store.svelte.js`, `Tickets.svelte`, `VitalList.svelte`, `Calculator.svelte`, `store.svelte.js`, `Icon.svelte`, `HandoverSheet.svelte`, `EventForm.svelte`, `lek`, `MergeSheet.svelte`, `VenueForm.svelte`, `MuteSheet.svelte`, `router`, `Now.svelte`, `actions.js`, `NameSheet.svelte`, `VenueSheet.svelte`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Should `transfers.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1206896551724138 - nodes in this community are weakly interconnected._
- **Why does `store` connect `store.svelte.js` to `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `NamesCheck.svelte`, `VgScans.svelte`, `NotesSheet.svelte`, `Settings.svelte`, `Money.svelte`, `Router Navigation`, `Prices Sheet`, `Buys Card`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `Page.svelte`, `TransferSheet.svelte`, `WhatsNew.svelte`, `money`, `VitalBanner.svelte`, `Tickets.svelte`, `VitalList.svelte`, `Calculator.svelte`, `store.svelte.js`, `Icon.svelte`, `HandoverSheet.svelte`, `EventForm.svelte`, `lek`, `MergeSheet.svelte`, `VenueForm.svelte`, `MuteSheet.svelte`, `router`, `Now.svelte`, `actions.js`, `NameSheet.svelte`, `VenueSheet.svelte`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `Sold Tickets & Pricing` be split into smaller, more focused modules?**
  _Cohesion score 0.043010752688172046 - nodes in this community are weakly interconnected._