# Graph Report - seat-tracker-app  (2026-12-05)

## Corpus Check
- 131 files · ~224,977 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .css 1)

## Summary
- 2272 nodes · 4666 edges · 124 communities (113 shown, 11 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 350 edges (avg confidence: 0.85)
- Token cost: 219,241 input · 0 output

## Graph Freshness
- Built from commit: `be949f32`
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
- Venue Layouts
- store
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
- DeleteListingSheet.svelte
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
- Calculator.svelte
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
- Sheet.svelte
- evenOut
- Tickets.svelte
- core-stages.js
- core-ticketalerts.js
- ticketErr
- actions.js
- devDependencies
- CLAUDE.md
- fillPrice
- same
- me
- savePick
- isReceived
- .go
- unlink
- keyOf
- startSell
- useCats
- differ
- scripts
- VitalList.svelte
- soldOnStubhub
- vgview.test.js
- deleteAccount
- saveResPick
- store.svelte.js
- fmt.js
- saveAccount
- Icon.svelte
- HandoverSheet.svelte
- EventForm.svelte
- must
- sk.js
- core-update.js
- core-whose.js
- key
- MergeSheet.svelte
- EventPicker.svelte
- VenueForm.svelte
- TransferOffer.svelte
- WhoseField.svelte
- addRequest
- ForOthersCard.svelte
- VenueSheet.svelte
- LastSales.svelte
- SellerField.svelte
- lek
- DateTile.svelte
- setMark

## God Nodes (most connected - your core abstractions)
1. `must()` - 83 edges
2. `Store` - 69 edges
3. `me()` - 65 edges
4. `plural()` - 55 edges
5. `SK` - 51 edges
6. `store` - 51 edges
7. `Router` - 49 edges
8. `buildView()` - 42 edges
9. `router` - 41 edges
10. `money()` - 26 edges

## Surprising Connections (you probably didn't know these)
- `index.html (PWA shell, #app mount, loads /src/main.js)` --references--> `App icon (ticket shape on dark rounded square with green status dot)`  [INFERRED]
  index.html → public/icons/icon.svg
- `App icon (ticket shape on dark rounded square with green status dot)` --conceptually_related_to--> `Install on phone (Add to Home Screen / Install app, update prompt)`  [INFERRED]
  public/icons/icon.svg → README.md
- `GitHub Pages hosting (no own server)` --references--> `deploy.yml (Deploy to GitHub Pages workflow)`  [EXTRACTED]
  README.md → .github/workflows/deploy.yml
- `build job (checkout, npm ci, npm test, npm run build, upload dist)` --references--> `Shared code src/shared/sk (copies of extension core/sites modules)`  [EXTRACTED]
  .github/workflows/deploy.yml → README.md
- `mirror()` --calls--> `demoMirror()`  [EXTRACTED]
  tests/events.test.js → src/lib/demo.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **App main tabs (Now, Events, Inventory, Money, Inbox)** — readme_now_tab, readme_events_tab, readme_inventory, readme_money_tab, readme_inbox_tab [EXTRACTED 1.00]
- **Test-build-publish pipeline to GitHub Pages** — _github_workflows_deploy_build, _github_workflows_deploy_deploy, readme_github_pages_hosting, readme_shared_core [INFERRED 0.85]
- **Lot-based cost and profit accounting** — readme_lot, readme_buy_price_from_lots, readme_stock_card, readme_to_buy, readme_sold_outside_viagogo [INFERRED 0.85]

## Communities (124 total, 11 thin omitted)

### Community 0 - "model.js"
Cohesion: 0.10
Nodes (41): messageTeam(), autoMinutesOf(), autoSpentOf(), buildView(), buyLimitOf(), buyOf(), buysOf(), byNearest() (+33 more)

### Community 1 - "transfers.test.js"
Cohesion: 0.10
Nodes (21): emptyMirror(), SPECS, toAlert(), toDevice(), NotMemberError, pull(), splitFp(), ACTIONS (+13 more)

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
Nodes (21): busy, catList, cats, client, error, ev, { eventKey = '', sec = '', qty: qtyIn = '', cats: catsIn = '' }, events (+13 more)

### Community 6 - "Viagogo Page Parser"
Cohesion: 0.09
Nodes (25): blocksOf(), cardOf(), eventOfVg(), fold(), listFooter(), listingCardOf(), listingDiffs(), listingKey() (+17 more)

### Community 7 - "Docs, Deploy & App Shell"
Cohesion: 0.08
Nodes (31): deploy.yml (Deploy to GitHub Pages workflow), BASE_PATH env (/<repo name>/), build job (checkout, npm ci, npm test, npm run build, upload dist), deploy job (actions/deploy-pages), index.html (PWA shell, #app mount, loads /src/main.js), App icon (ticket shape on dark rounded square with green status dot), Buying (Buy tab: stock, lots per account, price list), Demo mode (?demo, dev only) (+23 more)

### Community 8 - "Icon Generator & Inventory"
Cohesion: 0.05
Nodes (29): makeAllTickets(), stillCounted(), counted, counts, dismiss(), dismissed, FILTERS, heldGroups (+21 more)

### Community 9 - "Market Scan Comparison"
Cohesion: 0.09
Nodes (33): agoText(), byPrice(), compareMine(), compareScans(), compareStanding(), currencyOf(), dayOf(), diffScans() (+25 more)

### Community 10 - "Last Sales Parser"
Cohesion: 0.08
Nodes (13): blocksOf(), compare(), isPastWhen(), nextTarget(), parseToast(), priceSplit(), priceText(), readToast() (+5 more)

### Community 11 - "Package Dependencies"
Cohesion: 0.15
Nodes (15): dependencies, idb-keyval@^6.3.0, pdf-lib@^1.17.1, pdfjs-dist@^6.5.438, @supabase/supabase-js@^2.117.3, description, name, private (+7 more)

### Community 12 - "shares.test.js"
Cohesion: 0.11
Nodes (16): MATE, dayOf(), fin(), membersOf(), owesText(), pad(), roundRobin(), soldOrder() (+8 more)

### Community 13 - "Event.svelte"
Cohesion: 0.06
Nodes (31): longDay(), anchor, cur, deleting, done, ev, hand, inUse (+23 more)

### Community 14 - "Core Utilities"
Cohesion: 0.10
Nodes (14): byteLength(), cut(), dayStamp(), eventInfo(), fmtAt(), fmtClock(), inDailyWindow(), listingId() (+6 more)

### Community 15 - "eBileta Site Adapter"
Cohesion: 0.13
Nodes (20): aliasSector(), eventUrl(), idSMOf(), listEvents(), loadEvent(), parseEventList(), parsePrices(), parseSeats() (+12 more)

### Community 16 - "assignedOf"
Cohesion: 0.20
Nodes (15): unsellSharedElsewhere(), assignedOf(), base(), dropSale(), flashRow(), fromP(), persist(), save() (+7 more)

### Community 17 - "Stadium Map Rendering"
Cohesion: 0.13
Nodes (25): animateTo(), byPrice(), clampVb(), down(), focus(), geometry(), info, lastTap (+17 more)

### Community 18 - "Notifications & Sync"
Cohesion: 0.16
Nodes (4): placeVenues(), Store, supaDb(), mirror()

### Community 19 - "Venue Layouts"
Cohesion: 0.13
Nodes (17): AIR_ALBANIA_SECTIONS, CCH_HALL, CCH_SECTIONS, CCH_STAGE, DUESSELDORF_SECTIONS, flipX(), ICC_SECTIONS, KONGRESEVE_SECTIONS (+9 more)

### Community 20 - "store"
Cohesion: 0.09
Nodes (19): store, a, bought, busy, f, { id = null }, busy, email (+11 more)

### Community 21 - "PostTick Site Adapter"
Cohesion: 0.14
Nodes (22): aliasSector(), buildCategories(), buildLayout(), catSlug(), decodeSeatsio(), eventCategories(), eventUrl(), fetchSeatsio() (+14 more)

### Community 22 - "VgScans.svelte"
Cohesion: 0.05
Nodes (29): allDays, bought, compared, cur, D, days, DEFAULTS, deleting (+21 more)

### Community 23 - "Alert Rules Engine"
Cohesion: 0.16
Nodes (17): badgeOf(), blocksFor(), cmpRow(), detail(), evaluate(), median(), nagAfter(), optionsFor() (+9 more)

### Community 24 - "Profit Calculation"
Cohesion: 0.16
Nodes (13): breakEvenAsk(), buyPriceOf(), currencyOf(), formatLek(), formatMoney(), lekAt(), parseMoney(), parseNumber() (+5 more)

### Community 25 - "Extension Manifest"
Cohesion: 0.09
Nodes (21): extensionVersion, files, core/config.js, core/events.js, core/lastsales.js, core/market.js, core/profit.js, core/registry.js (+13 more)

### Community 26 - "Efinity Site Adapter"
Cohesion: 0.21
Nodes (12): attr(), barSeats(), barTables(), eventFromUrl(), extraFromUrl(), humanize(), loadEvent(), num() (+4 more)

### Community 27 - "shapes.js"
Cohesion: 0.15
Nodes (25): editListing(), setListingBuy(), assignedFrom(), forOf(), numOr(), time(), toAccount(), toDeposit() (+17 more)

### Community 28 - "venues.test.js"
Cohesion: 0.12
Nodes (16): AIR, CCH, DUESSELDORF, DUS, HAMBURG, ICC, ISTANBUL, KONG (+8 more)

### Community 29 - "Core Settings"
Cohesion: 0.22
Nodes (15): badgesOn(), buyLimitsOf(), fxOverrideOf(), helperPages(), hm(), lastSaleEventsOf(), normalize(), notifyType() (+7 more)

### Community 30 - "Settings.svelte"
Cohesion: 0.09
Nodes (26): askPermission(), canBadge(), installed(), permission(), setBadge(), active, appNotify, ask() (+18 more)

### Community 31 - "Money.svelte"
Cohesion: 0.10
Nodes (22): win(), all, hiddenByStatus, lastRead, listingGroups, listingHit(), listings, listingsAll (+14 more)

### Community 32 - "Router Navigation"
Cohesion: 0.11
Nodes (15): DEPTH, href, keep(), parse(), readSaved(), Router, sameSheet(), TABS (+7 more)

### Community 33 - "Prices Sheet"
Cohesion: 0.18
Nodes (10): currency, ev, { eventKey }, onlyMissing, priced, q, rows, saving (+2 more)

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
Cohesion: 0.15
Nodes (19): fromRequest(), setBought(), setDone(), updateRequest(), act(), cancelRes(), confirmRes(), field() (+11 more)

### Community 39 - "Listing Link & Delete"
Cohesion: 0.50
Nodes (4): del(), delListing(), tell(), then()

### Community 40 - "core-events.js"
Cohesion: 0.07
Nodes (20): apartOf(), check(), cleanDetails(), draftFromViagogo(), eventRow(), formOf(), isOver(), lookAlikes() (+12 more)

### Community 41 - "DeleteListingSheet.svelte"
Cohesion: 0.25
Nodes (8): deleteListingWithUndo(), comesBack, confirm(), { id }, l, linked, r, unlink

### Community 42 - "Events.svelte"
Cohesion: 0.31
Nodes (8): archived, live, match(), q, sections, showArchived, startOfToday(), v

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
Nodes (73): acct, adding, after, allSales, autoPrice, busy, chosen, chosenE (+65 more)

### Community 51 - "NewLotSheet.svelte"
Cohesion: 0.05
Nodes (39): adding, addingPdfs, autoL, busy, ev, evName, f, files (+31 more)

### Community 52 - "deploy.yml"
Cohesion: 0.06
Nodes (32): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+24 more)

### Community 53 - "SalesBook.svelte"
Cohesion: 0.07
Nodes (25): all, allPicked(), byDate(), chosen, chosenNames, chosenTotal, DAYS, flip() (+17 more)

### Community 54 - "DepositSheet.svelte"
Cohesion: 0.07
Nodes (28): deleteDepositWithUndo(), depositErr(), saveDeposit(), toDepositSale(), all, amount, amountAll, autoL (+20 more)

### Community 55 - "demo.js"
Cohesion: 0.13
Nodes (20): airAlbaniaSectors(), barScan(), demoMirror(), demoScans(), demoShared(), demoVgDays(), demoVgScans(), FIXED (+12 more)

### Community 56 - "ticketpdf.js"
Cohesion: 0.22
Nodes (14): amountOf(), close(), CURRENCY, dayOf(), fold(), matchEvent(), MONTHS, orderRefFromName() (+6 more)

### Community 57 - "Calculator.svelte"
Cohesion: 0.05
Nodes (28): breakEven, buy, buyCurrency, keep, keepPct, keepShown, learned, perTicket (+20 more)

### Community 58 - "plural"
Cohesion: 0.13
Nodes (20): dropLinks(), setReceived(), unlinkTicket(), plural(), bytesOf(), tickOptions, dropTicket(), make() (+12 more)

### Community 59 - "Page.svelte"
Cohesion: 0.12
Nodes (15): ago(), freshness(), syncedText, { compact = false }, headline, muted, offline, online (+7 more)

### Community 60 - "sold.test.js"
Cohesion: 0.23
Nodes (12): bySection(), inPeriod(), normCode(), offMap(), PERIODS, saleCode(), stats(), pickSold() (+4 more)

### Community 61 - "TransferSheet.svelte"
Cohesion: 0.08
Nodes (25): busyOf(), byPage(), costShare(), isUp(), SOLD_PINS, strayFiles(), transferable(), wholeLot() (+17 more)

### Community 62 - "AlertItem.svelte"
Cohesion: 0.22
Nodes (6): deleteAlertsWithUndo(), clearAll(), { a, emoji = '🔔', fresh = false }, dragging, dx, up()

### Community 63 - "lots.test.js"
Cohesion: 0.11
Nodes (20): ACTIVE, buyOfLots(), byAge(), byPage(), digits(), fin(), finish(), groupKeyer() (+12 more)

### Community 64 - "core-registry.js"
Cohesion: 0.22
Nodes (7): send(), add(), then(), eventForUrl(), eventKey(), resolveSector(), site()

### Community 65 - "createTicketLot"
Cohesion: 0.21
Nodes (12): afterPurchase(), boughtFromOf(), createTicketLot(), needSchema(), purchaseRow(), saveLotSpent(), savePurchase(), setSectorPrice() (+4 more)

### Community 66 - "addPdfs"
Cohesion: 0.38
Nodes (7): addPdfs(), isPdf(), keyOf(), pick(), readFiles(), takeFiles(), toPages()

### Community 67 - "money"
Cohesion: 0.29
Nodes (7): money(), diffs, eachText(), siteText(), dayMoney(), price(), soldText()

### Community 68 - "tickets.js"
Cohesion: 0.20
Nodes (15): makeTickets(), autoSellPlan(), blankTickets(), expiredFiles(), KEEP_PDF_DAYS, matchPages(), orphanFiles(), parseSeats() (+7 more)

### Community 69 - "icons.mjs"
Cohesion: 0.22
Nodes (5): dir, OUT, render(), ROOT, svg()

### Community 70 - "ticketfile.js"
Cohesion: 0.31
Nodes (9): ticketFile(), ticketFileUrl(), downloadTicket(), ready, save(), shareTicket(), viewBytes(), viewTicket() (+1 more)

### Community 71 - "setUp"
Cohesion: 0.47
Nodes (6): matchSector(), pickAccount(), pickEvent(), sectionGuess(), setUp(), today()

### Community 72 - "vgview.js"
Cohesion: 0.14
Nodes (14): currencyOf(), DIFF_KINDS, kindTest(), ordinal(), qtyLabel(), QTYS, qtyText(), qtyWords() (+6 more)

### Community 73 - "VitalBanner.svelte"
Cohesion: 0.17
Nodes (14): ring(), soundReady(), unlock(), groups, h, { height = $bindable(0) }, keys, letSound() (+6 more)

### Community 74 - "Sheet.svelte"
Cohesion: 0.06
Nodes (27): svelte@^5.57.2, svelte, route, sheet, top, vitalH, setSnooze(), router (+19 more)

### Community 76 - "Tickets.svelte"
Cohesion: 0.08
Nodes (24): day(), fromToday(), ticketRows(), sub(), timeLine(), byEvent, counts, justSold (+16 more)

### Community 77 - "core-stages.js"
Cohesion: 0.26
Nodes (9): autoSellPlan(), eventTime(), eventTimes(), infoTime(), parseSeats(), readDate(), saleStage(), ticketStatus() (+1 more)

### Community 78 - "core-ticketalerts.js"
Cohesion: 0.23
Nodes (12): leftText(), lotsOf(), message(), namedBy(), noTickets(), openSales(), salePicks(), sharedSold() (+4 more)

### Community 79 - "ticketErr"
Cohesion: 0.15
Nodes (25): addTickets(), checkSerials(), cleanSerial(), countedLot(), deleteTicket(), fileIn(), fillFromPdf(), followRequest() (+17 more)

### Community 80 - "actions.js"
Cohesion: 0.11
Nodes (35): bumpQty(), createEvent(), CRITERIA, deepMerge(), deleteEvent(), deleteRequestWithUndo(), eventFields(), isPlain() (+27 more)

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
Cohesion: 0.12
Nodes (31): acceptTransfer(), afterSync(), autoJoin(), autoReserve(), autoSell(), cancelTransfer(), clearStalePins(), declineTransfer() (+23 more)

### Community 86 - "savePick"
Cohesion: 0.67
Nodes (3): pickOf(), savePick(), togglePick()

### Community 87 - "isReceived"
Cohesion: 0.67
Nodes (3): isReceived(), notCame, spareN

### Community 94 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, icons, preview, sync-core, test

### Community 95 - "VitalList.svelte"
Cohesion: 0.36
Nodes (7): takenOff(), busy, done(), { groups = [], onleave = null }, nameOf(), plural(), what()

### Community 96 - "soldOnStubhub"
Cohesion: 0.18
Nodes (17): addStubhubListing(), cleanAssigned(), deleteStubhubSale(), editStubhubSale(), endStubhubListing(), ownListing(), ownStubhubSale(), patchStubhubListing() (+9 more)

### Community 97 - "vgview.test.js"
Cohesion: 0.24
Nodes (14): ME, changesOf(), daysTable(), inStands(), listingsOf(), M(), standChoices(), standKey() (+6 more)

### Community 98 - "deleteAccount"
Cohesion: 0.33
Nodes (7): deleteAccount(), deletePurchase(), dropLots(), noTickets(), removeLotFiles(), remove(), remove()

### Community 99 - "saveResPick"
Cohesion: 0.67
Nodes (3): resPickOf(), saveResPick(), toggleRes()

### Community 100 - "store.svelte.js"
Cohesion: 0.22
Nodes (5): bank, longDate(), othersText(), v, waitingL

### Community 101 - "fmt.js"
Cohesion: 0.27
Nodes (12): eventDate(), eventDay(), eventWhen(), MONTHS, pad2(), saleEvent(), saleRefs(), saleSeats() (+4 more)

### Community 102 - "saveAccount"
Cohesion: 0.50
Nodes (4): saveAccount(), save(), addEmail(), addEmail()

### Community 103 - "Icon.svelte"
Cohesion: 0.12
Nodes (8): q, rows, v, folded, pull, scroller, spinning, { title, subtitle = '', back = null, actions, aside, children, refresh = true }

### Community 104 - "HandoverSheet.svelte"
Cohesion: 0.09
Nodes (22): amount, autoAmount, busy, f, fee, h, iSell, itemSub() (+14 more)

### Community 105 - "EventForm.svelte"
Cohesion: 0.09
Nodes (20): asking, built, busy, check, d, errors, { event = null, from = null, purchases = [], onsaved = () => {}, oncancel = null }, failed (+12 more)

### Community 106 - "must"
Cohesion: 0.19
Nodes (22): cancelReservation(), claimOnce(), confirmReservation(), dropShare(), isActive(), joinReservation(), linkTickets(), ownReservation() (+14 more)

### Community 107 - "sk.js"
Cohesion: 0.08
Nodes (18): showNotification(), SK, supa, unreachable(), missing, q, rows, v (+10 more)

### Community 108 - "core-update.js"
Cohesion: 0.43
Nodes (4): blocks(), compare(), pending(), requiredFrom()

### Community 109 - "core-whose.js"
Cohesion: 0.17
Nodes (11): allocate(), coverOf(), itemsOf(), labelOf(), markOf(), owedOf(), partOf(), partsAll() (+3 more)

### Community 110 - "key"
Cohesion: 0.40
Nodes (5): remove(), delNewest(), key(), pickedIds, shownMeta

### Community 111 - "MergeSheet.svelte"
Cohesion: 0.14
Nodes (14): mergePreview(), asking, busy, ev, { from = '' }, list, merge(), needle (+6 more)

### Community 112 - "EventPicker.svelte"
Cohesion: 0.14
Nodes (12): startText(), makeEvent(), events, fromLoose(), loose, making, needle, past (+4 more)

### Community 113 - "VenueForm.svelte"
Cohesion: 0.15
Nodes (11): VENUES, busy, check, drawing, f, fields(), save(), sectionCount (+3 more)

### Community 114 - "TransferOffer.svelte"
Cohesion: 0.14
Nodes (12): alerts, EMOJI, offers, seenBefore, v, accept(), account, accounts (+4 more)

### Community 115 - "WhoseField.svelte"
Cohesion: 0.15
Nodes (8): canSave, choice, gone, mates, names0, typed, { who = null, label = 'Whose', team = [], names = [], lotWho = null, ticket = false, disabled = false, onpick }, whoKey

### Community 116 - "addRequest"
Cohesion: 0.22
Nodes (10): addRequest(), mySettings(), normalizeCats(), publish(), setArchived(), testPhone(), save(), track() (+2 more)

### Community 117 - "ForOthersCard.svelte"
Cohesion: 0.25
Nodes (7): forMe, itemText(), longDate(), mine, openKey, ticketsText(), v

### Community 118 - "VenueSheet.svelte"
Cohesion: 0.33
Nodes (6): deleteVenue(), at, busy, { id = null }, remove(), v

### Community 119 - "LastSales.svelte"
Cohesion: 0.29
Nodes (5): clock(), when(), days, { sales = [], showEvent = false, limit = 0 }, shown

### Community 120 - "SellerField.svelte"
Cohesion: 0.33
Nodes (4): c0, choice, typed, { value = $bindable('') }

### Community 121 - "lek"
Cohesion: 0.50
Nodes (4): lek(), statusText(), bare(), owes

### Community 122 - "DateTile.svelte"
Cohesion: 0.50
Nodes (3): d, past, { time = null, size = 'md' }

### Community 123 - "setMark"
Cohesion: 0.67
Nodes (3): markText(), setMark(), whoName()

## Knowledge Gaps
- **10 isolated node(s):** `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)`, `Demo mode (?demo, dev only)`, `Inbox tab (alerts and team messages)` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1132 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `SK` connect `sk.js` to `model.js`, `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `shares.test.js`, `Event.svelte`, `Stadium Map Rendering`, `Venue Layouts`, `shapes.js`, `Settings.svelte`, `Money.svelte`, `Prices Sheet`, `DeleteListingSheet.svelte`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `demo.js`, `Calculator.svelte`, `TransferSheet.svelte`, `lots.test.js`, `tickets.js`, `vgview.js`, `VitalBanner.svelte`, `Tickets.svelte`, `actions.js`, `VitalList.svelte`, `vgview.test.js`, `store.svelte.js`, `fmt.js`, `HandoverSheet.svelte`, `EventForm.svelte`, `MergeSheet.svelte`, `VenueForm.svelte`, `WhoseField.svelte`, `ForOthersCard.svelte`, `VenueSheet.svelte`, `LastSales.svelte`, `SellerField.svelte`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **What connects `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `model.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10077519379844961 - nodes in this community are weakly interconnected._
- **Why does `Store` connect `Notifications & Sync` to `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `store`, `VgScans.svelte`, `Settings.svelte`, `Money.svelte`, `Router Navigation`, `Prices Sheet`, `Buys Card`, `DeleteListingSheet.svelte`, `Events.svelte`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `Calculator.svelte`, `Page.svelte`, `TransferSheet.svelte`, `VitalBanner.svelte`, `Sheet.svelte`, `Tickets.svelte`, `actions.js`, `VitalList.svelte`, `store.svelte.js`, `Icon.svelte`, `HandoverSheet.svelte`, `EventForm.svelte`, `sk.js`, `MergeSheet.svelte`, `EventPicker.svelte`, `VenueForm.svelte`, `TransferOffer.svelte`, `ForOthersCard.svelte`, `VenueSheet.svelte`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Should `transfers.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09915966386554621 - nodes in this community are weakly interconnected._
- **Why does `store` connect `store` to `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `VgScans.svelte`, `Settings.svelte`, `Money.svelte`, `Router Navigation`, `Prices Sheet`, `Buys Card`, `DeleteListingSheet.svelte`, `Events.svelte`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `Calculator.svelte`, `Page.svelte`, `TransferSheet.svelte`, `VitalBanner.svelte`, `Sheet.svelte`, `Tickets.svelte`, `actions.js`, `VitalList.svelte`, `store.svelte.js`, `Icon.svelte`, `HandoverSheet.svelte`, `EventForm.svelte`, `sk.js`, `MergeSheet.svelte`, `EventPicker.svelte`, `VenueForm.svelte`, `TransferOffer.svelte`, `ForOthersCard.svelte`, `VenueSheet.svelte`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Should `Sold Tickets & Pricing` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._