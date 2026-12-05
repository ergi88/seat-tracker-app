# Graph Report - seat-tracker-app  (2026-12-05)

## Corpus Check
- 134 files · ~232,672 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .css 1)

## Summary
- 2321 nodes · 4787 edges · 128 communities (115 shown, 13 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 378 edges (avg confidence: 0.85)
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
- TabBar.svelte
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
- App.svelte
- evenOut
- Tickets.svelte
- core-stages.js
- core-ticketalerts.js
- toTicket
- createEvent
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
- AccountSheet.svelte
- saveResPick
- store.svelte.js
- fmt.js
- saveAccount
- Icon.svelte
- HandoverSheet.svelte
- EventForm.svelte
- must
- store
- core-update.js
- core-whose.js
- key
- MergeSheet.svelte
- EventPicker.svelte
- VenueForm.svelte
- TransferOffer.svelte
- WhoseField.svelte
- actions.js
- FeaturesSheet.svelte
- Sheet.svelte
- LastSales.svelte
- MessageSheet.svelte
- MuteSheet.svelte
- DateTile.svelte
- setMark
- SignIn.svelte
- core-team.js
- sectorOf
- add

## God Nodes (most connected - your core abstractions)
1. `must()` - 86 edges
2. `Store` - 70 edges
3. `me()` - 68 edges
4. `plural()` - 55 edges
5. `SK` - 53 edges
6. `store` - 52 edges
7. `Router` - 50 edges
8. `buildView()` - 44 edges
9. `router` - 42 edges
10. `money()` - 26 edges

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

## Communities (128 total, 13 thin omitted)

### Community 0 - "model.js"
Cohesion: 0.10
Nodes (39): buyOfLots(), autoMinutesOf(), autoSpentOf(), buildView(), buyLimitOf(), buyOf(), buysOf(), codeOf() (+31 more)

### Community 1 - "transfers.test.js"
Cohesion: 0.09
Nodes (22): emptyMirror(), prune(), SPECS, toAlert(), toDevice(), NotMemberError, pull(), splitFp() (+14 more)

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
Cohesion: 0.04
Nodes (38): busy, catList, cats, client, error, ev, { eventKey = '', sec = '', qty: qtyIn = '', cats: catsIn = '' }, events (+30 more)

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
Cohesion: 0.17
Nodes (14): dependencies, idb-keyval@^6.3.0, pdf-lib@^1.17.1, pdfjs-dist@^6.5.438, @supabase/supabase-js@^2.117.3, description, name, private (+6 more)

### Community 12 - "shares.test.js"
Cohesion: 0.20
Nodes (13): demoShared(), dayOf(), fin(), membersOf(), owesText(), pad(), roundRobin(), soldOrder() (+5 more)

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
Cohesion: 0.24
Nodes (13): assignedOf(), base(), dropSale(), flashRow(), fromP(), persist(), saveNote(), savePlace() (+5 more)

### Community 17 - "Stadium Map Rendering"
Cohesion: 0.13
Nodes (25): animateTo(), byPrice(), clampVb(), down(), focus(), geometry(), info, lastTap (+17 more)

### Community 19 - "Venue Layouts"
Cohesion: 0.13
Nodes (17): AIR_ALBANIA_SECTIONS, CCH_HALL, CCH_SECTIONS, CCH_STAGE, DUESSELDORF_SECTIONS, flipX(), ICC_SECTIONS, KONGRESEVE_SECTIONS (+9 more)

### Community 20 - "TabBar.svelte"
Cohesion: 0.29
Nodes (5): active, atRisk, attention, tabs, unread

### Community 21 - "PostTick Site Adapter"
Cohesion: 0.14
Nodes (22): aliasSector(), buildCategories(), buildLayout(), catSlug(), decodeSeatsio(), eventCategories(), eventUrl(), fetchSeatsio() (+14 more)

### Community 22 - "VgScans.svelte"
Cohesion: 0.05
Nodes (30): allDays, bought, compared, cur, D, days, DEFAULTS, deleting (+22 more)

### Community 23 - "Alert Rules Engine"
Cohesion: 0.16
Nodes (17): badgeOf(), blocksFor(), cmpRow(), detail(), evaluate(), median(), nagAfter(), optionsFor() (+9 more)

### Community 24 - "Profit Calculation"
Cohesion: 0.16
Nodes (13): breakEvenAsk(), buyPriceOf(), currencyOf(), formatLek(), formatMoney(), lekAt(), parseMoney(), parseNumber() (+5 more)

### Community 25 - "Extension Manifest"
Cohesion: 0.09
Nodes (22): extensionVersion, files, core/config.js, core/events.js, core/features.js, core/lastsales.js, core/market.js, core/profit.js (+14 more)

### Community 26 - "Efinity Site Adapter"
Cohesion: 0.21
Nodes (12): attr(), barSeats(), barTables(), eventFromUrl(), extraFromUrl(), humanize(), loadEvent(), num() (+4 more)

### Community 27 - "shapes.js"
Cohesion: 0.16
Nodes (25): editListing(), saveHandover(), setListingBuy(), assignedFrom(), forOf(), numOr(), time(), toAccount() (+17 more)

### Community 28 - "venues.test.js"
Cohesion: 0.12
Nodes (16): AIR, CCH, DUESSELDORF, DUS, HAMBURG, ICC, ISTANBUL, KONG (+8 more)

### Community 29 - "Core Settings"
Cohesion: 0.22
Nodes (15): badgesOn(), buyLimitsOf(), fxOverrideOf(), helperPages(), hm(), lastSaleEventsOf(), normalize(), notifyType() (+7 more)

### Community 30 - "Settings.svelte"
Cohesion: 0.08
Nodes (29): setDisplayName(), askPermission(), canBadge(), installed(), permission(), setBadge(), active, appNotify (+21 more)

### Community 31 - "Money.svelte"
Cohesion: 0.10
Nodes (23): win(), byNearest(), all, hiddenByStatus, lastRead, listingGroups, listingHit(), listings (+15 more)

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
Cohesion: 0.13
Nodes (11): setEventBuyLimit(), setSiteBuyLimit(), b, editing, { ev }, eventLimit, openId, saveLimits() (+3 more)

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
Nodes (20): apartOf(), check(), cleanDetails(), draftFromViagogo(), eventRow(), formOf(), isOver(), lookAlikes() (+12 more)

### Community 41 - "core-features.js"
Cohesion: 0.12
Nodes (17): cleanNumber(), ctxFor(), ended(), marketMoves(), normalize(), rowOf(), running(), sameViewer() (+9 more)

### Community 42 - "Events.svelte"
Cohesion: 0.27
Nodes (9): archived, live, match(), q, sections, showArchived, startOfToday(), sub() (+1 more)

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
Nodes (74): acct, adding, after, allSales, autoPrice, busy, chosen, chosenE (+66 more)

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
Cohesion: 0.12
Nodes (24): airAlbaniaSectors(), barScan(), demoMirror(), demoScans(), demoVgDays(), demoVgScans(), FIXED, freeSeats() (+16 more)

### Community 56 - "ticketpdf.js"
Cohesion: 0.19
Nodes (15): amountOf(), close(), CURRENCY, dayOf(), fold(), loadKit(), matchEvent(), MONTHS (+7 more)

### Community 57 - "sk.js"
Cohesion: 0.08
Nodes (17): SK, c0, choice, typed, { value = $bindable('') }, dd, n, note (+9 more)

### Community 58 - "plural"
Cohesion: 0.13
Nodes (21): plural(), tickOptions, deliverBy(), dropTicket(), make(), markSold(), nameOfUser(), newStubhub() (+13 more)

### Community 59 - "Page.svelte"
Cohesion: 0.11
Nodes (14): svelte@^5.57.2, svelte, showNotification(), { compact = false }, headline, muted, offline, online (+6 more)

### Community 60 - "sold.test.js"
Cohesion: 0.23
Nodes (12): bySection(), inPeriod(), normCode(), offMap(), PERIODS, saleCode(), stats(), pickSold() (+4 more)

### Community 61 - "TransferSheet.svelte"
Cohesion: 0.07
Nodes (29): busyOf(), byPage(), costShare(), isUp(), SOLD_PINS, transferable(), wholeLot(), allOn (+21 more)

### Community 62 - "AlertItem.svelte"
Cohesion: 0.25
Nodes (5): deleteAlertsWithUndo(), { a, emoji = '🔔', fresh = false }, dragging, dx, up()

### Community 63 - "lots.test.js"
Cohesion: 0.12
Nodes (18): ACTIVE, digits(), fin(), finish(), groupKeyer(), lotsOf(), norm(), ownFigures() (+10 more)

### Community 64 - "core-registry.js"
Cohesion: 0.33
Nodes (3): eventForUrl(), resolveSector(), site()

### Community 65 - "createTicketLot"
Cohesion: 0.14
Nodes (23): afterPurchase(), boughtFromOf(), cleanAssigned(), countedLot(), createTicketLot(), deleteTicket(), followRequest(), makeTickets() (+15 more)

### Community 66 - "addPdfs"
Cohesion: 0.32
Nodes (8): bytesOf(), addPdfs(), isPdf(), keyOf(), pick(), readFiles(), takeFiles(), toPages()

### Community 67 - "money"
Cohesion: 0.25
Nodes (8): money(), diffs, remove(), save(), eachText(), dayMoney(), price(), soldText()

### Community 68 - "tickets.js"
Cohesion: 0.32
Nodes (9): blankTickets(), expiredFiles(), KEEP_PDF_DAYS, matchPages(), orphanFiles(), parseSeats(), preTicksOf(), reservationSales() (+1 more)

### Community 69 - "icons.mjs"
Cohesion: 0.22
Nodes (5): dir, OUT, render(), ROOT, svg()

### Community 70 - "ticketfile.js"
Cohesion: 0.32
Nodes (7): downloadTicket(), ready, save(), shareTicket(), viewBytes(), viewTicket(), share()

### Community 71 - "setUp"
Cohesion: 0.27
Nodes (10): matchSector(), pickAccount(), pickEvent(), rematch(), retick(), sectionGuess(), setUp(), today() (+2 more)

### Community 72 - "vgview.js"
Cohesion: 0.19
Nodes (19): changesOf(), currencyOf(), DIFF_KINDS, inStands(), kindTest(), listingsOf(), M(), ordinal() (+11 more)

### Community 73 - "VitalBanner.svelte"
Cohesion: 0.17
Nodes (14): ring(), soundReady(), unlock(), groups, h, { height = $bindable(0) }, keys, letSound() (+6 more)

### Community 74 - "App.svelte"
Cohesion: 0.11
Nodes (16): route, sheet, top, vitalH, router, update, comesBack, confirm() (+8 more)

### Community 76 - "Tickets.svelte"
Cohesion: 0.18
Nodes (10): all, byEvent, countOf(), FILTERS, g0, hits(), inv, only (+2 more)

### Community 77 - "core-stages.js"
Cohesion: 0.26
Nodes (9): autoSellPlan(), eventTime(), eventTimes(), infoTime(), parseSeats(), readDate(), saleStage(), ticketStatus() (+1 more)

### Community 78 - "core-ticketalerts.js"
Cohesion: 0.23
Nodes (12): leftText(), lotsOf(), message(), namedBy(), noTickets(), openSales(), salePicks(), sharedSold() (+4 more)

### Community 79 - "toTicket"
Cohesion: 0.27
Nodes (15): acceptTransfer(), addTickets(), checkSerials(), cleanSerial(), fileIn(), fillFromPdf(), insertTickets(), moveStrayPdfs() (+7 more)

### Community 80 - "createEvent"
Cohesion: 0.20
Nodes (17): createEvent(), deleteEvent(), deleteVenue(), eventFields(), linkItems(), moveOnto(), noLinkFn(), problems() (+9 more)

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
Cohesion: 0.13
Nodes (25): afterSync(), autoJoin(), autoReserve(), autoSell(), cancelTransfer(), clearStalePins(), declineTransfer(), deleteListingWithUndo() (+17 more)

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
Cohesion: 0.39
Nodes (6): busy, done(), { groups = [], onleave = null }, nameOf(), plural(), what()

### Community 96 - "soldOnStubhub"
Cohesion: 0.29
Nodes (12): addStubhubListing(), deleteStubhubSale(), editStubhubSale(), endStubhubListing(), ownListing(), ownStubhubSale(), patchStubhubListing(), round2() (+4 more)

### Community 97 - "vgview.test.js"
Cohesion: 0.29
Nodes (6): ME, daysTable(), ev, [newer, older, oldest], NOW, v

### Community 98 - "AccountSheet.svelte"
Cohesion: 0.29
Nodes (6): a, bought, busy, f, { id = null }, remove()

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
Cohesion: 0.09
Nodes (14): q, rows, v, missing, q, rows, v, { name, size = 24, filled = false } (+6 more)

### Community 104 - "HandoverSheet.svelte"
Cohesion: 0.05
Nodes (37): lek(), amount, autoAmount, busy, f, fee, h, iSell (+29 more)

### Community 105 - "EventForm.svelte"
Cohesion: 0.09
Nodes (20): asking, built, busy, check, d, errors, { event = null, from = null, purchases = [], onsaved = () => {}, oncancel = null }, failed (+12 more)

### Community 106 - "must"
Cohesion: 0.17
Nodes (25): cancelReservation(), confirmReservation(), dropShare(), joinReservation(), linkTickets(), ownReservation(), ownTicket(), pickReserved() (+17 more)

### Community 107 - "store"
Cohesion: 0.09
Nodes (20): ago(), freshness(), store, byEvent, counts, justSold, muted, v (+12 more)

### Community 108 - "core-update.js"
Cohesion: 0.43
Nodes (4): blocks(), compare(), pending(), requiredFrom()

### Community 109 - "core-whose.js"
Cohesion: 0.16
Nodes (12): byAge(), allocate(), coverOf(), itemsOf(), labelOf(), markOf(), owedOf(), partOf() (+4 more)

### Community 110 - "key"
Cohesion: 0.25
Nodes (8): clock(), when(), archive(), remove(), delNewest(), key(), pickedIds, shownMeta

### Community 111 - "MergeSheet.svelte"
Cohesion: 0.14
Nodes (15): mergeEvents(), mergePreview(), asking, busy, ev, { from = '' }, list, merge() (+7 more)

### Community 112 - "EventPicker.svelte"
Cohesion: 0.10
Nodes (18): day(), fromToday(), startText(), makeEvent(), timeLine(), past(), soon(), events (+10 more)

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
Cohesion: 0.10
Nodes (36): addRequest(), bumpQty(), claimOnce(), CRITERIA, deepMerge(), deleteAccount(), deleteDepositWithUndo(), deletePurchase() (+28 more)

### Community 117 - "FeaturesSheet.svelte"
Cohesion: 0.19
Nodes (12): lastSalePutBack(), busy, ev, { eventKey = '' }, FIX, fix(), setNumber(), tick() (+4 more)

### Community 118 - "Sheet.svelte"
Cohesion: 0.12
Nodes (11): at, busy, { id = null }, remove(), v, dragging, dy, openedAt (+3 more)

### Community 119 - "LastSales.svelte"
Cohesion: 0.40
Nodes (3): days, { sales = [], showEvent = false, limit = 0 }, shown

### Community 120 - "MessageSheet.svelte"
Cohesion: 0.29
Nodes (6): busy, ev, { eventKey = null, section = '', to: only = null }, others, text, to

### Community 121 - "MuteSheet.svelte"
Cohesion: 0.40
Nodes (5): setSnooze(), choices, muted, pick(), until

### Community 122 - "DateTile.svelte"
Cohesion: 0.50
Nodes (3): d, past, { time = null, size = 'md' }

### Community 123 - "setMark"
Cohesion: 0.67
Nodes (3): markText(), setMark(), whoName()

### Community 124 - "SignIn.svelte"
Cohesion: 0.33
Nodes (4): busy, email, error, password

### Community 125 - "core-team.js"
Cohesion: 0.53
Nodes (3): conflicts(), score(), whoIsHere()

### Community 126 - "sectorOf"
Cohesion: 0.67
Nodes (3): sectorOf(), sectorPrices(), free()

## Knowledge Gaps
- **10 isolated node(s):** `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)`, `Demo mode (?demo, dev only)`, `Inbox tab (alerts and team messages)` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1150 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `SK` connect `sk.js` to `model.js`, `transfers.test.js`, `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `Stadium Map Rendering`, `Venue Layouts`, `shapes.js`, `Settings.svelte`, `Money.svelte`, `Prices Sheet`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `demo.js`, `Page.svelte`, `TransferSheet.svelte`, `lots.test.js`, `tickets.js`, `vgview.js`, `VitalBanner.svelte`, `App.svelte`, `Tickets.svelte`, `VitalList.svelte`, `vgview.test.js`, `store.svelte.js`, `fmt.js`, `Icon.svelte`, `HandoverSheet.svelte`, `EventForm.svelte`, `must`, `store`, `MergeSheet.svelte`, `VenueForm.svelte`, `WhoseField.svelte`, `actions.js`, `FeaturesSheet.svelte`, `Sheet.svelte`, `LastSales.svelte`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **What connects `Blue Ticket Motif with Green Status Dot`, `Apple Touch Icon (home-screen app icon)`, `BASE_PATH env (/<repo name>/)` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `model.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1048780487804878 - nodes in this community are weakly interconnected._
- **Why does `Router` connect `Router Navigation` to `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `TabBar.svelte`, `VgScans.svelte`, `Settings.svelte`, `Money.svelte`, `Prices Sheet`, `Buys Card`, `Events.svelte`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `TransferSheet.svelte`, `App.svelte`, `Tickets.svelte`, `.go`, `VitalList.svelte`, `AccountSheet.svelte`, `store.svelte.js`, `Icon.svelte`, `HandoverSheet.svelte`, `store`, `MergeSheet.svelte`, `TransferOffer.svelte`, `FeaturesSheet.svelte`, `Sheet.svelte`, `MessageSheet.svelte`, `MuteSheet.svelte`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Should `transfers.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09243697478991597 - nodes in this community are weakly interconnected._
- **Why does `Store` connect `Notifications & Sync` to `Sold Tickets & Pricing`, `Deal Sheet UI`, `Sector Sheet & Seats`, `Add Request Flow`, `Icon Generator & Inventory`, `Event.svelte`, `TabBar.svelte`, `VgScans.svelte`, `Settings.svelte`, `Money.svelte`, `Router Navigation`, `Prices Sheet`, `Buys Card`, `Events.svelte`, `PurchaseSheet.svelte`, `NewLotSheet.svelte`, `SalesBook.svelte`, `DepositSheet.svelte`, `Page.svelte`, `TransferSheet.svelte`, `VitalBanner.svelte`, `App.svelte`, `Tickets.svelte`, `VitalList.svelte`, `AccountSheet.svelte`, `store.svelte.js`, `Icon.svelte`, `HandoverSheet.svelte`, `EventForm.svelte`, `store`, `MergeSheet.svelte`, `EventPicker.svelte`, `VenueForm.svelte`, `TransferOffer.svelte`, `actions.js`, `FeaturesSheet.svelte`, `Sheet.svelte`, `MessageSheet.svelte`, `MuteSheet.svelte`, `SignIn.svelte`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `Sold Tickets & Pricing` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._