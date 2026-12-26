# Seat Tracker app

The phone side of the Seat Tracker Chrome extension. It is an installable web app that reads and writes
the same Supabase database as the extension. There is no server of its own; it is hosted on GitHub Pages.

**The extension still does the scanning.** A web page cannot read eBileta, eFinity or Posttick, because
those sites don't allow it and eBileta needs your login. So the app shows what the PCs last scanned, and
says so loudly when no PC is online. Phone alerts keep coming through **ntfy**, even with the app closed.

| Tab | What it shows |
|---|---|
| **Now** | the requests that need you (LOW, SPLIT, SHORT), "Not scanned lately" (your Scan reminders), your events (a request of yours or a Features box ticked), "Just sold on viagogo" (the last 48 h), "No PC online" |
| **Events** | every tracked event, nearest date first; open one for its requests, buying, sectors and last sales. Next to the search: **Market scans** (viagogo's and StubHub's) |
| **Inventory** | the lots you bought, across all events: sold, listed, not listed yet, and the money. See [Inventory](#inventory) |
| **Money** | your viagogo listings and sales with profit in lek, worked out exactly as in the extension, the return on capital of your sales, and the price calculator |
| **Inbox** | the alerts sent to you this week, and team messages; send one with ✈. A **Competitor ahead** alert has its **Update to $N** button here too |
| **Settings** (👤 on Now; in the sidebar on a computer) | name, theme, ntfy topic + test, which alerts, quiet hours, **Price watch (yours)**, **Sync listings (yours)**, defaults, buying accounts and limits, PCs, **What's new**, the app's and the extension's versions ("App 1.0.0 · Extension 7.18.0") |

How it behaves:
- On a computer (a window 768 px wide or more) a sidebar replaces the bottom tabs, with Notes,
  Settings and the PCs' status at its foot; under 1024 px it narrows to icons. Lists become tables,
  and a sheet opens as a panel on the right (beside the page from 1280 px, so the list stays usable)
  or, for a short choice, as a dialog. On a phone everything stays as it was: bottom tabs and sheets.
- Swipe a request right to mark it done, or left to delete it (5 s to Undo).
- Tap a request or a listing for its sheet. Drag the sheet down, or use Back, to close it.
- A link out (viagogo, the ticket site) opens the phone's browser view. If the phone reloads the app
  when you close it, the sheet you had open comes back, on the same tab (within an hour, on the same
  page).
- Pull down on any list to sync.
- The home-screen icon shows how many requests need you.
- Every top bar has an **Online | N** pill: tap it for which PCs are online and when the others were
  last seen.
- **Settings → PCs** also says how many events each PC is picked to scan, and whether it can run
  listing scans now (or why not: offline, listing scans switched off, StubHub off, paused after a
  robot check, an extension before 7.18.0).
- **Settings → PCs** shows each PC's Seat Tracker version. The extension comes from the Chrome Web
  Store, which updates it by itself. A version required in a PC's **Updates** section counts 10
  minutes later: a PC on an older version gets a red dot and **needs update**, and does nothing for
  the team (no scans, no alerts) until it is updated. Such a PC can't check in either, so it counts as
  offline. The app itself is never stopped. (See the extension's README, *Updating to a new version*.)

## Events

There are two kinds of event, on one page:

- **Ticket-site events**: added on a PC from an eBileta, Posttick or eFinity link. Their seats are
  scanned and they take requests.
- **Events with no ticket site**: made with **New event** (the square + on Events, or **+ New event**
  wherever a lot picks its event). They are never scanned and take no requests; they have lots,
  tickets, listings, sales, market scans, last sales, the price list and the money like any event.

**The Events grid:** every event is a 4:3 card, 2 across on a phone, 3 on a tablet, 4 on a computer
(5 on a very wide screen). Its picture fills the card, blurred and darkened, with its day in the
corner and its name, time, venue and open requests (its type, on an event with no ticket site) over
it; **scans failing** shows in red, and a ribbon says **Postponed** or **Cancelled**. Coming up and No
date keep their stage headings (Tracked, Listed, Holding, Under review folded, Passed); **Past** and
**Archived** come last, greyed.

**Pictures:** anyone on the team gives an event a picture: the picture button on its card (on a
computer it shows when you point at the card), **Picture** on the event's page, or the **Picture** box
in New event and Edit event. Paste any picture's web address (right-click a picture on the web, **Copy
image address**). The app shows it from there and keeps no copy. The box tries it as you type and
shows it 4:3. An address that isn't a web address is refused. One that doesn't load (a wrong link, or a
site that won't let other sites show its pictures) is **warned, saved anyway**, and until it loads the
card shows the type's own art. An event with no picture shows its type's art (a pitch, a court, a
track, a stage, a festival, a theatre curtain, and a plain ticket for Other). The event's page shows the
same picture behind its day and venue. A PC's Edit event leaves the picture as it is.

**The New event form:** **Type** (Football, Basketball, Other sport, Concert, Festival, Theatre /
comedy, Other) and its fields (home and away team and competition; artist and tour; lineup), the
**Title** (built from those fields until you type one; **Build from fields** turns that back on),
the **Venue** (search the team's venues by name, city or another spelling, or **+ New venue** right
there), the **Date** and **Time** in the venue's local time (no time = time TBA), the **Status**
(Scheduled, Postponed, Cancelled), its **viagogo links** and **StubHub links** (**+ Add another**),
the **original ticket link**, the **face-value currency** (a new lot's currency) and **notes**. Type,
title, date and venue are required: the venue's time zone makes the local time a real moment.
**Refused**: a link that isn't a viagogo or StubHub event page, a viagogo event already on another
event ("viagogo event 123 is already on #12 …"), and a second event at the same venue, day and time
(two with no time set count as the same; cancelled ones don't count). **Warned, saved anyway**: no
viagogo link (its listings, sales and scans won't be matched to it), no StubHub link, an event that is
over. The database checks the same, so a PC on an older version can't get round it.

**viagogo links pair exactly.** A listing, sale, last sale or stored scan whose viagogo event is in
an event's viagogo links belongs to that event, with no guessing; guessing (title and date) is left
for events with no viagogo link yet. An event can hold several viagogo events, a viagogo event only
one event. When Save would give an event a viagogo link it did not have, the form first says what
already carries it ("Moving onto #31 Albania vs Serbia: your 2 lots, 3 listings and 1 sale; 4 lots
and listings of teammates; 12 last sales and 3 saved scans. 2 of them were on #12 …"): **Link and
save** moves them all at once (through the database's `link_event_items`), **Back** saves nothing.
Taking a link away moves nothing back. On a database that has not run the phase 2 `schema.sql` yet,
Save just saves and nothing moves.

**Edit event** (the pencil on an event's page) is the same form, on both kinds and for anyone on the
team; a ticket-site event keeps the site's title. **Delete event** works only while nobody on the
team has an open request, a lot, a listing or a sale on it; otherwise it says what is there and who
has it, and **Archive for me** hides the event from your lists only.

An event with no ticket site has its own page: its type, venue, local day and time, status, its
links (a missing viagogo link is warned, with **Edit event**), the original ticket link and notes,
then **Buy**, **Sectors** (its venue's sections) and **Sold**. It has no Requests tab and no scans.

**Stage.** Every event has one, worked out from what you already see, never stored:
**Tracked** (it has a ticket site), else **Listed** (a team viagogo listing on it is live, or a StubHub
listing of yours, which only you see), else **Holding** (you have lots on it: yours only, the rest of the
team does not see it), else **Under review**. **Events** keeps **Coming up** and **No date** in that
order: tracked events first as before, then **Listed** and **Holding**, open, then **Under review**
folded ("Under review (4) · Passed (2) ▸"), with **Passed** at its end. **Past** and **Archived** stay
as they are, whatever the stage. Search opens the folds and finds a stage by its name.

An event's page shows its stage and, with no ticket site, **Passed** / **Undo passed**: for the whole
team, until what the whole team sees changes (the database drops it when a team viagogo listing on it
appears or goes, and a tracked event is never Passed). Your own Holding and StubHub listings show over
Passed, for you. Its **score chip** (the score stored with its
newest viagogo scan) opens its viagogo scans.

**Same as a tracked event…** (at the bottom of a hand-made event's page) makes it the eBileta,
Posttick or eFinity event it is, so it can have requests and seat scans. A phone can't load a ticket
site, so a PC adds that event first (the popup's **Add ticket-site link** does both in one go). The
sheet lists the ticket-site events, with the ones it looks like first ("looks like it: same venue and
day", or the same viagogo event); the page itself says so too ("Is #12 SHQIPERI - ITALI (eBileta) the
same event as #31 Albania vs Italy?"). Picking one asks first: "Make #31 Albania vs Italy the eBileta
event SHQIPERI - ITALI? Everything on it stays with it: 3 lots and 1 listing (the whole team's). It
keeps #31." **Merge** does it in one step on the database (`merge_into_site_event`): everyone's lots,
tickets, listings, sales, the price list, last sales and stored scans move to the site event, which
takes what it lacks (venue, type, day and time, status, links, notes) and keeps the #number people
know, unless it had requests, lots, listings or sales of its own. Then its page opens. **Back** merges
nothing. A PC's popup asks the same under **Same event?**, with **Keep apart** for two events that
only look alike.

An event's page starts with its date, time and venue (split from the site's title), a **viagogo
event** chip (the event's page on viagogo) and a **Sell on viagogo** chip (viagogo's own sell page
for the event), both from the event's first viagogo link, or else once a listing, sale or stored scan tells the app the viagogo event, when it was last scanned and by whom, and its
auto-check.

- **The stadium map**: the drawings come from the database (`venue_maps`), synced with the rest and kept
  for offline use, so a new venue's map shows here without an app update (how one is added: the
  extension's docs/maps.md). A drawing that can't be drawn says so in place of the map; the rest of the
  page works as usual. The maps (Air Albania, Pallati i Kongreseve, the Senidah arena, the Istanbul Congress Center,
  the Mitsubishi Electric Halle and the Tonhalle in Düsseldorf and the CCH - Congress Center Hamburg; the last four traced
  from posttick's own seat chart: Istanbul's blocks A–F and VIP A–C, Düsseldorf's floor A–J, blocks 2–5,
  11–16, 22–25, 31–36 and the two side benches, Sperrsitz links and rechts, each one section though
  posttick draws it in two pieces). Düsseldorf shares A–F with Istanbul; its other sections keep the two
  apart. Hamburg's hall has two floors, which posttick stacks; the map shows them side by side, each with
  the stage: **Parkett** on the left (Parkett and Hochparkett, each Links, Mitte, Rechts) and **Rang** on
  the right (Rang Links, Mitte, Rechts, and Seitenrang Links and Rechts down the sides). The **Tonhalle** is
  round (Max Amini, 5 January 2027): 1. Parkett A and G in front of the stage, 2. and 3. Parkett round them,
  the Rang round those and the two Podium blocks behind the stage, 36 blocks; a centre block posttick draws
  in two halves is one. Each is written short on the map ("2F rechts", "3C links", "Rang D"). The two
  Düsseldorf halls are told apart by the hall posttick's page names, as the title says only "Düsseldorf".
  **Wembley Stadium**
  is traced from StubHub's own map of it (England vs Norway, 30 March 2027): the lower tier's blocks 101–144,
  the club level's 201–252 and the upper tier's 501–552, each in its stand as StubHub zones them (Longside
  and Shortside Lower and Upper, Club Level), north at the top as StubHub draws it; StubHub's "Longside
  Lower 101" is block 101. Its venue names the drawing, so only the team's own events there show it.
  **Sphere at The Venetian Resort** (Las Vegas) is traced the same way from StubHub's map of it (Backstreet
  Boys, 26 December 2026): the four levels every show there has round the stage, 101–110, 201–211, 301–311
  and 403–409, each in its stand (Level 100 to 400), and Backstreet Boys' floor, GA ("Floor General
  Admission") with Riser A and B; StubHub's "Section 101" is 101. Only the floor changes from show to show;
  another show's floor is one more list in its drawing (the extension's `supabase/maps/sphere.json`). Wembley shares 101–110 and 201–211, but the
  two are never taken for each other. **The O2** (London) is traced the same way from StubHub's standing
  layout of it (Chase Atlantic, 13 May 2027), the stage on the left as StubHub draws it: the standing floor
  FS ("Floor Standing"), the lower tier 101–118 round it and the upper tier 401–422 behind, and 30
  hospitality sections under StubHub's names (Club, Deck, Lounge, Suite, Terrace, A101, The NinetyThird),
  each in its stand (Floor, Lower, Upper, Premium); StubHub's "Lower 101" is 101, as viagogo writes it. A
  seated show's floor blocks (A1–D2) are not drawn, so they are listed under the map. Labels on the thin
  hospitality strips are turned along them. Every section is coloured
  by its free seats, with your requests and listings on it; tap one for its sheet (blocks row by row,
  the site's price, your requests and listings there, and what teammates list there). **Together**
  fades the sections whose longest block is too short for the group. On Posttick, price chips recount
  the free seats for the prices you pick; when an open request here watches other prices,
  **Watch these prices** saves the picked ones to it, and **Request here** starts a new request with
  them (and the ticket count). The map has a second mode, **Sales**: viagogo's last sales,
  tickets sold per section; tap a section to see only its sales, with All / Today / 7 days. The third,
  **Market**: the event's newest stored viagogo and StubHub scans, each section coloured by its
  cheapest listing in dollars by quartile of the event's sections (cheap red → dear green, grey: no
  listing) and labelled with its listings count, with an **All / viagogo / StubHub** switch; tap a
  section for its listings (platform chip, dollars, row, rank on its platform, cheapest anywhere).
  Names with no sector are chips under the map.
- **viagogo listings** / **StubHub listings**: shown when the team has stored a scan of the event's
  viagogo or StubHub page. See [Market scans](#market-scans). A linked StubHub event also gives a
  **Sell on StubHub** chip (StubHub's own Sell page).
- **Automatic scans** (an event with a viagogo or StubHub link): **How often** its pages are scanned
  (the team's interval, Off, or every 1 to 24 hours) and **What they read** (Everything, Sectors with
  listings, Tribunes with listings, Picked sectors: **Sectors…** opens a checklist grouped by stand,
  with a search), for the whole team, the same settings as on a PC. Under them, what the scope comes
  to on each page right now, and each page's place: *on the schedule since …*, or *Not on the
  schedule yet: scan it once by hand in the extension to start*. Tribunes need the venue's stands
  ([Venues](#venues)). **Which PC scans** picks the PC that runs this event's scheduled scans, for the
  whole team (any PC seen in the last 30 days, or the team's PCs); the line under it says *Scans run
  on Home laptop*, or, when that PC can't, *Home laptop offline since 14:05 · team PCs scanning*.
- **Price watch** (an event with a viagogo link; yours only): Off, On at your setting, or every 10, 15,
  20 or 30 minutes for this event. Your price watch PC then compares each of your active viagogo
  listings here with the cheaper listings in its section and sends **Competitor ahead** when one moves
  ahead, with the price that wins your place back and its profit. The line under it says
  *Price watch · 3 listings in E106, N105 · on Home laptop · next 14:15*, or why it can't run. Below,
  each listing with how many are ahead and the latest comparison, *updating to $119…* or why an update
  failed, and **Update to $N** while its comparison is current. **Settings → Price watch (yours)**:
  the PC (one of yours, signed in to viagogo, left on), **Every** (15 min), **Gap** (2) and **Max drop
  per update** (10%, at most 25%). Update price is the one thing Seat Tracker ever changes on viagogo:
  that one listing's price, done by your PC, never a raise (see the extension's README, *Price watch*).
- **Requests**: your open requests with status chips to filter them, then the done ones.
- **Buy**: the stock card, your lots per account, and the price list. See [Buying](#buying).
- **Sectors**: on top, the event's **section names** (see below); then every sector with its free
  seats.
- **Sold**: what viagogo's "just sold" toast showed for this event (saved by the extension, for the
  whole team), grouped by day, with All / Today / 7 days and a small map that opens the map's Sales
  mode. Every sale is in dollars and shows once, however many PCs or sell pages read it (see the
  extension's README, *viagogo last sales*). Under the period, a row of sector chips (each with the
  tickets sold there in the period) narrows the map, the total and the list to the sectors you tap;
  several can be on, **All sectors** shows every sale again. **Get last sale now** (an event with a
  viagogo link), as the extension drawer's button: the phone cannot ask viagogo itself, so a PC does,
  on its next sync (every 30 s): the one doing the team's last-sales scan, else any PC taking part.
  The tab says what it is doing ("Office PC is asking viagogo…") and then viagogo's answer, in the
  drawer's words: a new sale (which joins the list), the same one already saved, none, or why not (the
  bot check, signed out). One no PC takes within 3 minutes says **No PC answered**: keep a PC on with
  Seat Tracker signed in and taking part in the last-sales scan. A teammate's ask of the last 10
  minutes shows too, and an event already being asked about is not asked twice.
  **List / Charts** (remembered on the phone) shows the same sales as three charts, every price per
  ticket in dollars: **Price per ticket** (a dot per sale over time, a line through each day's
  median; a sale far over the rest is drawn at the top and counted under the chart), **Tickets sold
  per day** (on the same days, every day shown, split by the event's 5 sectors with most tickets and
  Other; a sector keeps its colour whatever the period or the chips), and **Price per ticket by
  sector** (best-paying first: each sale a dot, the middle half a bar, the median a line; the top 10,
  **Show all** for the rest). Tap a dot, a bar or a sector for its figures. The period and the sector
  chips work on the charts too. An event with no sales shows them empty.

**A request and its listing are one sheet.** Tapping either opens the deal: the head shows who, where
to go (viagogo, the section on the ticket site, Tell team) and Seats / Listed / Profit, with four tabs:

- **Seats**: tickets wanted, **Prices** (Posttick: the sector's prices; tap to pick which ones the
  request watches, none picked = every price), side by side, block and options warn, and **Bought** (violet BOUGHT
  replaces the scan's status: no alerts, no badge; only "tickets wanted" stays).
- **Listing**: the viagogo listing, or **Link listing** when there is none yet. Under it, **Lots**:
  which lots its tickets come from (tap one to open it), how many of its sold and listed tickets no
  lot covers yet (still to buy), and **Add lot**.
- **Money**: spent, you'll get, profit per ticket with the win rate (**+ Buy price** in the head
  jumps here when there is none), one buy price (written to both
  the request and the listing), the calculator and the asks for x1.5 to x3.
- **Details**.

A listing nobody tracks gets **Track**, which makes a request for it.

**Section names.** viagogo (and, later, StubHub) names a section its own way: "Parkett Links",
"Shortside Lower 016", "Longside Lower". Each venue has the team's list of these names, saying what
each is on the map: **one sector**, **several** (a tribune: "Parkett" over Parkett Links, Mitte and
Rechts), **not mapped** yet, or **Not a section** (parking, a package). An event with no venue has
its own list; an event can have its own name over the venue's. The extension adds the names a stored
viagogo scan saw, matched when the rules are certain; a listing, sale or last sale takes its sector
from the list before any other rule.

- The top of the **Sectors** tab is the check: the names **not mapped** (**Accept** takes a suggestion,
  **Map…** opens the name's sheet), the **tribunes** and what each covers, the map sectors with their
  names (tap one to change it), the names marked **Not a section** (**Undo**) and the sectors no
  platform sells. Listings per name come from the newest stored viagogo scan, else the newest daily
  record.
- A name's sheet: tick the sector it is, several for a tribune; **Only for this event** keeps it off
  the venue's list; **Not a section**; the bin deletes it (a later scan brings it back, not mapped).
  Saving reads again, in the database, every saved listing, sale and last sale with that name on the
  venue's events, the whole team's.
- "**2 viagogo names not mapped**" shows on the event's page until they are (**Map them** opens the
  Sectors tab).
- On the map, listings on a tribune name are drawn on its group: its sections outlined together, the
  name and the tickets on them. The Sales mode does the same for sales on a tribune name, which are
  then no "not on the map" chip.
- An event with no sectors anywhere (a hand-made one at a venue with no sections) offers **Use these
  as the venue's sections**, after asking.

### Features per event

Each person ticks, per event, what they want from it: the **Features** chip on the event's page (next
to Sell on viagogo; **✓ Features** once you have one ticked). The same checklist as the extension's
popup and viagogo drawer. A tick turns a feature on for that event with no request needed; the work
runs for the whole team (a PC does it), the alerts come only to the people who ticked.

| Box | What it does |
|---|---|
| **Watch seats** | a PC sweeps every on-sale sector of the event, for everyone: the map, Sectors and badges fill in |
| **Sectors on sale** | pushes you when a sector that had no free seat has some |
| **Scan failing** | pushes you when the event's scans keep failing, and when they work again |
| **In my summary** | a line for the event in your daily summary |
| **Scan reminder** | lists each linked viagogo or StubHub event with no stored scan in 3 hours under **Not scanned lately** on Now (with **Open on viagogo** / **Open on StubHub**), and pushes you once when it turns stale |
| **Last sale** | pushes you each last sale read for the event (viagogo only) |
| **Estimated sales** (from N tickets) | pushes you when a newly stored scan shows that many tickets or more gone (on StubHub: "removed") |
| **Cheapest moved** (from N %) | pushes you when a section's cheapest listing moved that much, down or up |

The first four (**Seats on the ticket site**) need a ticket site. The last four are **Marketplace**
boxes: Scan reminder, Estimated sales and Cheapest moved need a viagogo or a StubHub link and work
on each one the event links, each push naming its platform; Last sale needs a viagogo link (the
extension's `docs/plans/stubhub.md` phase 5). Each box says whether it runs and
why not, with the fix: **Same as a tracked event…** (no ticket site), **Edit event** (no marketplace link),
**Sweep: Default** (the event's own sweep is Off), **Put it back** (left out of the last-sales scan).
It also says who else has each one on, and under Watch seats what the team's sweeping costs. The
event's page shows the event's `Features: Watch seats — you, Ana · Last sale — Aldo` line, and an event
with a box of yours ticked is one of your events on **Now**, with that line on its card. The plan: the
extension's `docs/plans/event-features.md`.

### Venues

**Settings → Team → Venues** lists the team's venues, each with its city and how many events are at
it. Tap one to edit it, **+** for a new one; anyone on the team can. A venue has a **name** and a
**time zone** (both required; Europe/Tirane unless changed), and optionally a city, country, type
(stadium, arena, theatre, club, other), capacity, **other spellings** (how sites write it, such as
"AIR ALBANIA STADIUM"), a **drawn map** (one of the team's drawings in the database), **sections** and notes.

- **Sections**: one a line, `N101` or `E206 · East upper`; `N101-N107` is all seven. A lot on an
  event with no ticket site picks its section from these; a venue with none has the section typed.
  With a drawn map picked, **Take the drawing's sections** fills them in, with each section's stand
  where the drawing knows it (Wembley's blocks, the Sphere's sections).
- **Stands** (under the sections): each section's stand, such as `N` or `Corners`; sections with the
  same stand form one **tribune**, which an event's automatic scans can read (Tribunes with listings).
  Type one per section, or set one on many at once (`N101-N107`, **Set**).
- **Fill from viagogo / StubHub**: the sections a PC has seen on the sites for this venue's events
  (their layouts: the extension's README, *Sector IDs and layouts*). Pick a layout to add
  the sections the venue lacks, by their **short names** (below), and give a stand to those without
  one from StubHub's zones; nothing is saved until **Save**. None seen yet: open one of the venue's
  events on either site on a PC.
- **Short names**: a platform's section name is used and shown short. A leading word such as
  Section, Sector, Block, Tribune, Stand, Zone or Area goes (`Section 101` → `101`, `Block A` → `A`),
  and the general-admission names become **GA** (`Floor General Admission`, `General Admission`),
  **FS** (`Floor Standing`, `Standing`) or **US** (`Unreserved Seating`); such a code gets the
  platform's name as its description. Stands and zones keep their names. The platform's full name
  is kept too: everywhere a section shows (scans, the market map, last sales, listings, sales, lots,
  handovers, transfers) the short one shows, the full one in the tooltip; a listing or lot with no
  sector shows its section's short name. **Last sales on viagogo** and **Just sold on viagogo** show
  only the short name, with no sector after it, and name the event `Max Amini · Sat 26 Sep` (no
  #number); where two names in one list read the same short, each says which, `GA (Floor General
  Admission)`. The extension's docs/plans/sector-short-names.md.
- **Shorten names**: on a venue whose saved codes are long (`Section 101`), shows what the short names
  would be, which codes merge (two that read the same short become one, the one that stays keeps its
  description, stand and price) and what moves with them on its hand-made events (lots, tickets,
  listings, sales, prices, requests). **Apply** changes it at once, for the whole team, through the
  database's `rename_venue_sections` alone; if the venue changed since the preview, nothing changes and
  the new preview shows. Save or undo your edits to the sections first.
- **Drawn map**: decides which drawing an event at the venue shows, exactly. Events with no venue are
  still matched to a drawing by their sectors, as before.
- The same name in the same city is refused; a look-alike name is warned about. The list warns about
  venues with no city or country, as the duplicate check reads the city.
- A venue can be deleted only while no event is at it.
- A ticket-site event gets its venue by itself, from the site's venue text (name or another spelling).
- **Show its section names** lists the venue's [section names](#events) and what each is on the map;
  they are mapped from an event's Sectors tab.

## Inventory

Only what you bought counts. A **lot** is one purchase: so many tickets for one event, with the
account, the price and the date. No lots means **0 tickets** and nothing at risk, whatever you have
listed or sold. You often sell first and buy after: those tickets are on **To buy**, not in stock.

A lot is one of two kinds:

- a **lot of tickets**: every ticket is its own record, so the app knows which seat is on which
  listing and which one sold. A lot made from the ticket PDF has one ticket per page, each with its own
  file. A lot bought **without its PDF** has its tickets from the start too (**Skip, no PDF yet**, Add
  lot from a listing or a sale, Add lot here, the extension's checkout drawer), each waiting for its
  PDF or its mobile transfer;
- a **counted lot**, with only a number of tickets: a **frozen** one, or one made without a PDF before
  tickets came that way (**Make tickets** turns it into a lot of tickets).

**Which event:** Add lot and New Lot pick from every event of the team still to come and not
archived, both kinds, with a search; **Show past** adds the ones gone by, and **+ New event** makes
one there and then (what you typed for the lot stays) and comes back with it picked. viagogo events
nobody made an event of are still listed, under "Not an event yet", each with **Make this an event**
(New event filled from it: the name to the title, or to home and away for "A vs B", the day and time,
its viagogo event; Save moves what it carries onto the new event, which comes back picked). On
Inventory, the lots of a viagogo event no event has are a group of their own with the same **Make this
an event**, which also takes your lots in the group. On an event with no ticket site,
the section is one of its venue's sections (typed when the venue has none). A new lot's currency is the
event's face-value currency when it has one.

**Sync listings** (top right): added or changed a listing on viagogo from the phone? Press it and your
**Listings sync PC** reads all your viagogo listings now, so you don't have to go to a PC. The PC is set in
**Settings → Sync listings (yours)**: one of your own PCs, left on with Chrome signed in to viagogo. None
set: your Price watch PC. The button shows **Waiting…** until the PC takes it (within 30 s) and **Reading…**
while it reads, and a line under the title says how it went. Then there are 2 minutes before the next
press. A PC not seen for 2 minutes fails a press at once, with a push and an Inbox row; it never waits.
You get a push when it starts (**Listing sync started**) and when it ends: **Listing sync done** says how
many listings were read and how many are new, changed or no longer on viagogo. **Listing sync failed**
says why, for example the PC isn't signed in to viagogo (checked when the PC runs it). They come through
mute and quiet hours, and done and failed are in Inbox too. viagogo only.

**Bought on:** where the lot was bought: Ticketmaster, Eventim, AXS, See Tickets, eBileta, eFinity,
Posttick, Official site (club, artist or venue), or Other with the seller's name typed. It starts at
the event's ticket site, else the seller of your last lot that names one, and shows on the lot. The
date the lot was bought is **Day bought**.

### New Lot, from the ticket PDF

- **New Lot** (top of the page, or on an empty Inventory) asks for the PDF the ticket site sent. It is
  read on the phone: every page is one ticket. eBileta's tickets (t-ticket) are read in full: the
  event and its date, the sector as printed (`TRIBUNA E206`), row, seat, ticket number (`ALB 100001`),
  the price with the bank fee (`LEK 2 500,00 + bank fee LEK 75,00` = **2 575 L**) and the day it was
  bought; the order number comes from the file's name (`tickets-xy12ab34cd.pdf` → `XY12AB34CD`).
  The holder's name printed on each ticket is never read into anything.
- **One PDF per ticket** (a site that sends each ticket as its own file): pick them all at once, no
  need to merge them first. Their pages are one list for the lot, the files in name order
  (`ticket-2.pdf` before `ticket-10.pdf`), each page saying which file it came from. **Add PDFs**
  under the pages adds more later (one that came in another email), the form as you left it. A file
  that is no PDF or cannot be read is left out, and the form says which.
- The form comes filled in and **everything stays editable**: the event and sector (picked for you
  when the name and the day match one, else you pick), request, account, bought on, order number,
  notes, and one row per page (sector, row, seat, ticket number, price). A page that is no ticket (a
  receipt) is left out; tick it to keep it. **View** opens a page.
- **Tickets bought** must match the pages kept: one ticket a page. When they differ, the form says so
  and offers to fix the number.
- A ticket number is saved **once per person**: the same ticket on two pages (the same PDF picked
  twice), or a ticket already in another lot of yours, is refused.
- **Skip, no PDF yet** opens the lot's form. **They come** says how its tickets come: **as a PDF**
  (the default) or **by mobile transfer**. Saving makes the lot with its tickets at once, one per ticket,
  each **Awaiting tickets**; the row and seats come from **Seats** when it names exactly that many
  (`row 5, 10-13`), else they stay blank to fill later. Upload the PDF into the lot when it comes.

### A lot of tickets

- **Opening it** lists its tickets, each with its [status](#ticket-statuses) and the listings it is
  on. **View** and **Share** (WhatsApp, mail…; where the phone cannot share a file it is saved
  instead) are on the row; tap the ticket for its details: its status (which you can set by hand),
  row, seat, number, price, sector (all editable), **Save PDF**, **Replace PDF** and delete.
- **Save all PDFs** (beside the Tickets heading) saves every ticket of the lot as one PDF file, a
  page per ticket in the lot's order, on a computer or a phone (it goes to the downloads, or the
  phone asks where to save it). Tickets with no PDF (a mobile transfer, not come yet, deleted after
  the event) are left out, and the message says how many.
- **Tick tickets** to **Put on listing** (this event's active listings, with the room each has left,
  or **a new StubHub listing**: see [StubHub](#stubhub-read-on-a-pc-or-typed-here)), **Take off** a listing, mark them
  **Sold in a sale** (this event's viagogo sales) or **Not sold**. **Add sale** records the ticked
  tickets as sold outside viagogo.
- **A ticket goes on one active listing per market**: on viagogo and on StubHub at once, never on two
  viagogo listings at once. **A listing takes no more unsold tickets than it lists.** The database
  refuses both, and the app says so first.
- **A listing that ended** keeps its tickets linked, as history; the unsold ones count as not listed.
  A listing that went down (6 to 4) holds only as many as it lists; the rest are not listed.
- **Which tickets a sale took**: once a PC has read the sale (viagogo's Seats, e.g. `1-4`), the PC
  and the app mark the tickets with those seats (in its row) as sold, by themselves (the same rule on
  both, so it does not wait for the app to be opened). When it cannot tell (no seats,
  seats that are not on the listing, a row with the same seat twice), the sale asks: **Which tickets
  sold?** on Inventory, **Pick the tickets** on the sale in Money, and the picker on the listing.
  Until then the first tickets on the listing count as sold, so the numbers stay right.
- **Double sale risk:** a ticket that sold (on viagogo, on StubHub or elsewhere) but is still on
  another active listing is the app's loudest alarm: see [Double sale risk](#double-sale-risk).
- **Cost:** each ticket at its own price, else the lot's. Its listing and its sale cost what their
  very tickets cost.
- **Tickets that have not come yet** can be listed, sold and put on sales like any other; they say
  **no PDF yet** (or **Came** for a mobile transfer) on their row. In the ticket's details, **Comes**
  switches between a PDF and a mobile transfer.
  - **A PDF:** the ticket comes with its page. **Upload PDF** on the lot (shown while tickets wait for
    theirs) reads the PDF (or several, one per ticket, as in New Lot) and puts each page on its
    ticket: by its ticket number, else its row and seat, else in order, each shown to confirm or
    change. Part of the PDF is fine: the tickets no page is on keep waiting. A page with no ticket left
    is a ticket more for the lot. **Add PDF** in a ticket's details does one ticket.
  - **A mobile transfer:** tap **Came** on the row (or **All came** on the lot); **Not yet, after all**
    takes it back.
- **Edit** can change how many tickets a lot of tickets has: more adds tickets waiting for theirs;
  fewer drops only tickets with nothing on them (no PDF, not come, on no listing, not sold), the last
  first.

### StubHub: read on a PC, or typed here

A PC with StubHub turned on reads your StubHub listings and sales when you open StubHub's **My
listings** or **My sales** page (the extension's README, "StubHub My listings and My sales"): status,
price, payout, tickets, section and row; order number, tickets, payout, status and date; nothing of
the buyer. They are saved with the same IDs as the ones typed here (`sh:<number>`), so a read takes
over a typed one: its tickets stay on it, and **Paid** ticked here stays. The listing and its sales
say **read on StubHub 5 min ago** or **typed in the app**. Typing here stays for when no PC has read
them yet. The same tickets can be on viagogo and on StubHub at once (never on two listings of one
market).

- **Add one:** in a lot, tick its tickets → **Put on listing** → **Or a new StubHub listing**: StubHub's
  listing number (needed: it is how the alarm names the listing to take down), and its price a ticket
  if you know it. The event, section and row come from the lot. It is listed as `sh:<number>`, marked
  **StubHub**, and shows with the event's listings; more tickets can go on it from **Put on listing**.
- **Sold on StubHub:** open the listing → **Sold on StubHub…**: StubHub's order number and which
  tickets sold (needed); what you get, its currency and the day (optional, fill them later). The
  tickets are sold, the listing lists that many fewer (none left: **Sold**), and the [double sale
  alarm](#double-sale-risk) starts at once for any of them still on viagogo.
- **Its money:** the sale goes through the same stages as a viagogo one (Sold → Awaiting payout →
  Paid out → Done). Tap **Paid** on the sale (on its listing) when StubHub's money came; put it in a
  deposit as any sale. In Money it shows as **StubHub order …**.
- **Changing it:** lower its tickets or set it **Off** on the listing's editor when you change it on
  StubHub, or **Taken down on StubHub: end it**. A sale typed by mistake: the bin on the sale puts
  its tickets back (unsold, and on the listing's count). On a read one, the next read writes
  StubHub's numbers over yours (never Paid); a listing StubHub's list no longer has is only reported
  on the PC: end it here.
- A read StubHub listing goes 120 days after a PC last saw it, like viagogo's. A typed one: an active
  one is never deleted on its own; an ended one goes 120 days after it ended.
- **Team prices:** a StubHub listing a PC read is one of the team's prices, with the **SH** chip
  beside the teammate's name; one only typed here is not (nobody reads it again).

### Double sale risk

A ticket **sold on one market and still listed on another** can sell twice. It is the highest alarm
Seat Tracker has:

- **When:** a ticket of a lot of tickets, before its event, still on an active listing it did not sell
  from, when a sale took it (viagogo's, or one you recorded on StubHub), a confirmed reservation holds
  it, or it sold outside viagogo. Also **maybe sold**: a sale of one of its listings that has not said
  which tickets it took puts every unsold ticket of that listing at risk; once it is known which sold
  (the seats matched, or picked by hand), the others drop out. A counted lot names no tickets, so it is
  not watched.
- **Phone push, every minute** from one of your PCs that is on (🚨‼️ **DOUBLE SALE RISK**, ntfy's top
  priority), one per listing to take down, through mute and quiet hours. It cannot be switched off.
  **Taken off** on the push (with your command topic set) does Done for you.
- **In the app:** a red strip on top of every screen and sheet, a red count on the **Inventory** tab,
  the list on top of Inventory and on the listing, and, while the app is open, a buzz and an alarm sound
  every minute (an iPhone has no buzz for web pages, and plays the sound only after your first tap).
- **On the PCs:** a pop-up that stays, a red badge and banner in the popup and on the site sidebar, and
  an alarm sound, on every PC where you are signed in.
- **It stops** when you take the tickets down on that market and tap **Done** (in the app or the popup:
  the tickets come off that listing in Seat Tracker), when a PC reads the viagogo listing as ended, or
  when the StubHub listing is ended or lowered (here, or by a PC reading StubHub's My listings) to no
  more than its tickets still unsold.
- **Shared tickets** ring for **every partner**: your own listing says *Take it off*, a partner's says
  *Call Aldo: … must come off Aldo's viagogo listing* (no link: it opens only on their account). Any
  partner can tap **Done** once it is down, and it stops for everyone.

### Shared tickets: bought with a teammate

Two (or more) of you buy together: one pays for, say, 4 tickets; 2 are theirs and 2 are yours. You
split the cost, the risk and the winnings.

- **Share them** (the buyer): on the lot, tick tickets and tap **Share…**, or **Share the whole lot**.
  Tick the teammates in on it and how many are each one's (equal to start; on an odd number the buyer
  takes the extra). The cost is split by those numbers. Until one of them sells you can **Change
  share** or **Stop sharing**; from the first sale on it stays as it is.
- **Everyone sees them.** The lot shows in each partner's Inventory (*shared · Ergi's lot*), with its
  tickets, their PDFs (view, save, share: you need them to deliver when it sells on your account),
  everyone's listings of them and the sales that took them. Only the buyer edits the lot and its
  tickets; a partner's lot never counts in your own Inventory or Money totals.
- **Each of you lists them** on your own viagogo and StubHub at once (a ticket may be on your viagogo
  and a partner's viagogo, never on two active listings of your own on one market). Put them on your
  listing from the lot as usual; record your StubHub sale (**Sold on StubHub**) or a cash sale
  (**Add sale** on the lot) as usual.
- **Sold: everyone hears at once.** Whoever sells, every partner gets a 🚨 **SOLD · 2 shared tickets ·
  by Aldo on viagogo** push at ntfy's top priority, through mute and quiet hours, one per sale (also
  *maybe sold*, when a sale has not said which tickets yet). It lists where they are still listed. A
  sale typed on the phone pushes at once; a viagogo sale as soon as a PC reads it. Then the
  double-sale alarm rings every minute until they are off everyone's listings.
- **Taking them down is anyone's.** The alarm names whose listing it is (*Call Alex: it must come off
  Alex's viagogo listing*); a partner's listing has no viagogo link, since it opens only for them. Once
  it is down, anyone in the share may press **Done** (or **Taken off** on the push) for anyone's
  listing, and it stops for everyone. Any partner's PC that is on sends every partner their alarm and
  the sale push, so nobody waits for their own PC; on a PC the sale is a pop-up that stays, with the
  alarm sound. In the extension's popup a listing holding shared tickets has a **Shared** pill.
- **Who gets which sold ticket:** in the order they sold, round the partners, the buyer first: the first
  sold is the buyer's, the second the next one's, and so on (skipping one whose share is full). What
  never sells is each one's loss, by share.
- **Who owes whom:** the lot's **share** card, and **Money → Sales → Shared**, show each one's cost,
  what their sold tickets earned and their result, and who pays whom (the buyer paid for all; the
  seller has the money). It is an **estimate** at today's rate until each sale's payout reaches its
  seller's bank; then **final**, at what the bank credited (the seller's deposit: you see only that
  sale's lek, never their bank or other sales).

### Selling for someone else

You sell tickets that are not yours: a teammate's, or someone's outside the team (typed by name; the
names typed before are offered). They stay on your lot, listing and sale; you mark whose they are, and
their money leaves your totals. The plan: the extension's `docs/plans/selling-for-others.md`.

- **Mark them:** **Whose tickets** on a lot, **Whose** on a ticket (*As its lot*, or *Mine* whatever
  the lot says), and on a listing only for the tickets no lot covers (the deal's **Lots**). A ticket's
  own mark comes first, then its lot's, then the sale's or the listing's. A shared lot or ticket cannot
  be marked (the share splits it its own way). A teammate you mark hears *which event*, never a price.
- **Your totals count your share only:** Listings, Sales, the pipeline, Inventory and Spent by seller.
  A listing or sale holding someone else's tickets says **for Ana** (`· 2 of 6` when part of it is
  yours); one all theirs is greyed. A sale all theirs that reached your bank is **To pass on**.
- **Money → Bank:** a deposit says `of which 18,000 L is Ana's · to pass on`, and **Selling for
  others** has one row per person: the tickets you hold, list and sold for them, their money (final
  once in your bank, else ≈ at today's rate), what you handed over and what you still owe. **Hand
  over** records the money you passed on: tick the sales it covers (all those not covered yet, to
  start), a **fee** you keep for the transfer, the day and notes. *Yours in the bank* leaves their part
  out. **Handed over** lists what you passed on; tap one to change or delete it.
- **The teammate (B)** sees it read-only: your listings and sales of their tickets in Money (*listed by
  Sam*, *sold by Sam*, their share), their tickets in Inventory under **Held for you**, counted in their
  totals. Its money is **With Sam** until handed over, then in their bank (**Received from
  teammates**). **Others selling for you** shows what you hold for them; **They gave it to me**
  records a handover you forgot.
- **Someone outside the team** sees nothing: their money is left out of your totals, owed by name.
- A sale that has not said which tickets it took is split by a guess (the listing's unsold tickets in page order, oldest lot first); B's view
  guesses from the tickets B can see, so it can differ until you pick the tickets.

### Handing tickets to a teammate (Transfer)

When a teammate should own tickets you bought (they sell them and keep the money), hand them over for
good: on the lot, **Transfer → to a teammate** (`routes/TransferSheet.svelte`; the rules in
`lib/transfers.js`, the same as the database's).

- **Pick who, and what:** the tickets (all the free ones ticked to start), or how many for a lot with
  no tickets yet. Only free tickets go: not sold, reserved, shared, sold elsewhere, nor on a listing
  that is up; never a frozen or shared lot. The sheet shows whether the whole lot moves or a new lot
  is made for the part, with the lot's face value, and the share of Spent and of the fees that goes with it (each × tickets ÷ the lot's size).
- **While it waits:** the lot says *waiting for Ana*; open it to change the offer or **Take back**.
  One offer per lot.
- **The teammate** gets a message (the event and how many tickets, never an amount) and a card at the
  top of the Inbox (counted in its badge): **Accept** with one of their own buying accounts, or
  **Decline** (you hear either). On Accept the lot, or a new one for the part, is theirs: its tickets,
  its share of Spent, the order number; your notes stay with you. It leaves your totals on the next sync.
- **The PDFs** follow: their app moves each into their own folder (download, save, point the ticket
  at it, delete the old copy), right after Accept and again after each sync until all are moved. Your
  daily sweep of files no ticket of yours points at asks the database (`file_in_use`) first, so it
  never deletes one a handed-over ticket still uses.

### Ticket statuses

Every ticket you bought has one status, worked out from what the app knows: its PDF, the listings it
is on, the sale that took it, viagogo's status for that sale, the event's time and the deposit that
paid it. You never have to move a ticket along by hand.

| Status | When |
|---|---|
| **Awaiting tickets** | Bought, but the ticket itself has not come yet: no PDF, or a mobile transfer not come. |
| **Ready to list** | It came, and it is on no listing. |
| **Listed** | On an active (or pending) listing. |
| **Reserved** | Held for a buyer viagogo is still checking: marked by hand on the listing (see [Reservations](#reservations)). Confirmed, it is **Sold**. |
| **Sold** | A sale took it: viagogo's, or one you recorded on StubHub. |
| **Awaiting payout** | Sold, and the event is over; it has not been paid yet. |
| **Paid out** | viagogo says the sale is **Complete** (a StubHub one: you tapped **Paid**): the money went to PayPal (or the like). |
| **Done** | Its sale is in a deposit: the money reached your bank in lek, at the bank's rate. |
| **Sold elsewhere** | Sold outside viagogo, with no price known yet. With a price (or **Received**), it is **Done**. |
| **Unsold** | The event is over and it never sold: its cost is lost. |

**Purchased** is the first two together (Awaiting tickets + Ready to list).

- **An event is over 3 hours after it starts**; one whose time is unknown (only its day) is over when
  that day ends. That is when Sold turns into Awaiting payout and unsold tickets into Unsold.
- **Badges** next to a status: **No PDF yet** (listed or sold, but the ticket has not come; **Not
  received** for a mobile transfer) and **Take it off** (sold, or maybe sold, still on another active
  listing: the [double sale alarm](#double-sale-risk)).
- **Setting a status by hand:** open the ticket in its lot and pick a status. It shows **set by hand**
  there (lists look the same) and holds while the facts stay what they were; once they change (the sale
  comes, the listing ends…) the ticket follows the facts again and the pin is cleared. Use it for odd
  cases, e.g. viagogo says Complete but nothing came: set it back to Awaiting payout.
- **A counted lot** knows how many tickets went where, not which: it shows counts. Its tickets not
  placed are Awaiting tickets; a frozen lot's are Ready to list.
- **Where:** each ticket in its lot; each lot on Inventory (counts); the Stock card of an event (counts:
  tap one); Inventory's summary (tap a count, or **All tickets**); and **Tickets**, a list of every
  ticket you bought, nearest event first, filtered by status or by Purchased (from an event: only its
  tickets). Tap a ticket there to open it in its lot. On a PC, the extension shows each sale's stage
  (Sold, Awaiting payout, Paid out, Done) on its viagogo sales sidebar and on the popup's listing
  cards, timed the same way.
- **Alerts about your tickets**, pushed by your PCs through ntfy even with this app closed (switch
  them in **Settings → Which alerts**; they show in your **Inbox** too):
  - **No tickets yet**, once: a ticket still has no PDF (or a mobile transfer is not received) 7 days,
    and again 2 days, before its event. It says **Listed** or **Sold, no tickets yet** when some of
    them are already on sale or sold.
  - **Reservation not confirmed**, once: one you marked is still not confirmed 48 hours later.
  - **Double sale risk**, every minute until it is done, always on: see
    [Double sale risk](#double-sale-risk).

  Your tickets are yours alone, so only a PC where you are signed in works these out (the first two
  every 10 minutes, the double sale risk every minute); with all your PCs off they wait. A PC goes by
  what is recorded: a sale that never said which tickets it took leaves them as they were, so where
  this app guesses "sold" (and asks you to pick), the PC may send the milder **No tickets yet**. Quiet
  hours and mute hold the first two until they end, never the double sale risk. The extension's
  NOTIFICATIONS.md has every detail.
- **Price watch alerts** (to you alone, through mute and quiet hours): **Competitor ahead** (in the
  Inbox with **Update to $N**, which asks your price watch PC through `request_price_update`), **Price
  updated**, **Price update failed** (with the reason) and **Price watch PC offline**.
- **Sync listings alerts** (to you alone, through mute and quiet hours; see [Inventory](#inventory)):
  **Listing sync started** (a push only), **Listing sync done** and **Listing sync failed** (with the
  reason; in Inbox too, never a pop-up on a PC).

### Reservations

viagogo sometimes writes "Congratulations! You have a buyer… Please reserve these tickets while we run
our final checks on the buyer", and a second email follows: the sale confirmed, or cancelled (then
viagogo puts the tickets back on the same listing). Nothing reads those emails: you mark it by hand.

- **Mark it:** open the listing (its sheet, **Listing** tab) and tap **A buyer reserved tickets**: how
  many, and the seats when viagogo gave them. On a PC, **Reserved…** on the listing's card in the popup
  does the same.
- **Which tickets:** until you pick, the listing's first unsold tickets stand for it (then its counted
  lots, oldest first); its card shows them ticked, to change and **Save**. When its seats name exactly
  its tickets on the listing, the app picks them by itself after a sync. Tickets no lot covers are still
  to buy.
- While it stands its tickets are **Reserved**: off the listing (viagogo lists them as gone), not sold,
  still yours.
- **Confirm** (viagogo said yes): its tickets are **Sold** at once. When a PC reads the sale on My
  Sales (the same listing, as many tickets), the tickets go onto it and the reservation goes, by
  itself, or at once if the sale was read already. When more than one sale could be it, the card (and
  **Which sale is it?** on top of Inventory) asks you to pick.
- **Cancel** (the sale fell through): the reservation is deleted, nothing of it kept, and its tickets
  are listed again.
- Reservations are yours alone, like your listings and sales.

### Ticket PDFs

- Each ticket's PDF is its own file in a **private** Supabase Storage bucket, under your own folder:
  **only you** can read it, like your lots. Links to a PDF last two minutes.
- **A PDF is deleted 7 days after its event** (the time printed on the ticket, else the event's), by
  the app, on a sync. The ticket stays, with **PDF deleted after the event**.
- Deleting a lot, a ticket or a buying account deletes their PDFs first. Once a day the app also
  removes files no ticket points at any more (a lot deleted with its event on a PC, say).

### PDF tools: merge and split

**PDF tools** (the button on Inventory, or Settings → Buying → PDF tools) works on any PDFs, not
only a lot's, on a computer or a phone. The files stay on the device: nothing is uploaded, and
nothing is kept once you leave the page.

- **Add PDFs** (one or several; on a computer you can also drop them on the page). Every page shows
  as a small picture, numbered 1, 2, 3… across all the files. Files are added in name order
  (ticket-2 before ticket-10); the arrows move a file up or down, the bin removes it.
- **Tick pages** by tapping them, or in one go: **All**, **None**, or **Page N of each file**. A seller
  who sends every ticket as a two-page PDF (the ticket on page 1, the second page useless): add
  all the files, then **Page 1 of each file**.
- **Merge** puts the ticked pages, in the order shown, into one PDF.
- **Split** makes several PDFs: **Every page** (one file per page), **Every N pages** (2 for pairs),
  or **My way**, typed with the numbers on the pages: `1-2, 3, 4-10` makes three files, `5-` runs
  to the last page, `1+3` joins pages that are not next to each other. Every page and Every N take
  the ticked pages, or every page when none is ticked.
- The files made are listed under **Ready**, each with **View**, **Share** and **Save**, plus **Save all**
  and **Share all**. The browser may ask once to allow saving several files. On an iPhone, **Share
  → Save to Files** keeps them all in one go.
- Up to 400 pages and 50 MB a file.

### Counted lots

- **Add lot** (Add lot here on an event, on "To buy", on an uploaded listing, a listing's Lots) makes
  a lot with its tickets, waiting for their PDF (see **Skip, no PDF yet** above), put where the form
  says they went. It asks for the event when it does not come with one: a tracked one, or a viagogo
  event you list or sold on that nobody tracks (then the section is typed).
- **Lots still counted** (made without a PDF before tickets came that way): **Make tickets** on the lot
  makes its tickets now, one per ticket, put where the lot said they went (sold, sold outside viagogo,
  listed) and with its seats when its Seats note names them, each waiting for its PDF or its mobile
  transfer. On top of Inventory, **Make their tickets** does every such lot whose event is not over, in
  one go.
- **Upload PDF** (on a counted lot) reads its PDF (or PDFs) the same way, with each page ticked with
  where the lot said its tickets went, in page order (sold first, then sold outside viagogo, then
  listed): check them and save. The lot becomes a lot of tickets and its counts go. More or fewer
  pages than the lot has tickets asks to fix the lot's number.
- **Frozen lots:** the lots there were when tickets came are frozen: they stay counted, read only,
  and can only be deleted, except for their **Spent**, which you can still correct.
- **Opening a lot** shows it read-only: the event (tap to open it), section and tickets, seats, a bar
  of sold / listed / not listed, the request (tap to open it), account, price, date and order number,
  Spent / From its sales / Covered or At risk, its listings (tap to open each), its sales with a seats
  box each (saves when you leave it), and what was sold outside viagogo (trash to remove one). Three
  separate actions:
  - **Add sale**: put a viagogo sale of the event that no lot covers on this lot in one tap, or record
    tickets sold outside viagogo. Tickets still on a listing come off it (take them off viagogo too).
  - **Change** (next to On viagogo): which listings the lot's tickets are on.
  - **Edit**: the lot's own data only (tickets, request, sector, seats, price, account, date, order
    number, notes). **Cancel** goes back. Delete is here.
  Add sale and Change open in place, scrolled into view with a short glow; a sale you just saved
  scrolls into view and glows the same way. A new lot opens on the form, with On viagogo under it.
- **Where the tickets went** (Change, or the new-lot form, under **On viagogo**): a stepper for each of the
  event's listings (your section first). A lot of 10 can sit on one listing or be split over several.
  When a listing sells, the tickets come off its lots by themselves, oldest lot first. A sale with no
  listing the app knows is put on a lot by hand (sales of other sections are behind a link).
- **Each lot** shows sold, listed (still on an active listing) and not listed (in your hands). A
  listing that ends unsold gives its tickets back to the lot.
- **Seats:** a lot has a Seats note (e.g. `row 5, 10-20`). Under **Sold from this lot** each sale that
  came off it is listed (Sale 1, 2… oldest first) with a box for the seats it took (e.g. `16-20`).
  The row on the Inventory page shows the lot's seats and the seats sold.
- **Sold outside viagogo** (cash, a friend, another site): add it on the lot with tickets, what you got
  a ticket (optional), where, seats and the date. Those tickets count as sold and the money counts in
  the lot's. **Received (L)** is what it brought in lek, all its tickets: left empty, it is the price at
  the rate of the day it sold; type what you really got (say, the euros you changed).
- **Once the event is over** (3 hours after it starts), a lot's tickets not counted as sold are
  **unsold**: no longer in hand or at risk, and their cost is **lost**. If you did sell them, open the lot and put them on their sale
  or under Sold outside viagogo.
- **On top:** a bar of sold, listed, not listed and unsold, then In hand, Spent, From their sales (with
  what is not paid yet) and Covered or **At risk** (with what each ticket left must bring; what finished
  events lost is shown apart, not spread over the tickets left). **Filters:** In hand (the default), Not
  listed, Unsold (only when there are), All lots. Open an event for its lots and **Add lot here**.
- **Uploaded on viagogo, no lot:** a listing whose tickets viagogo says are uploaded (`PreDelivered`,
  read by the extension's Scan all listings) with no lot behind it. **Add lot** opens the lot filled
  in from the listing (event, section, tickets, buy price, on that listing); check the account and
  price, then save. Nothing is made without you. × hides it on this phone.
- **To buy** (folded, at the bottom): the tickets you listed or sold with no lot, event by event, each
  with **Add lot**. An event drops off the list once it is over.

### A lot's money: face value, fees, paid, Spent

A lot keeps its money in separate pieces, so you can always see what the tickets cost, what the fees
added, and what the bank took:

| Box | What it is | You type it? |
|---|---|---|
| **Face value** | the price printed on one ticket, before fees, in the lot's currency. One for the whole lot | yes (filled from the PDF, else the sector's price) |
| **Paid** | what the order came to for all its tickets, fees in, in the lot's currency | yes (empty: no fees) |
| **Fees** | Paid − face value × tickets: booking, service, every fee of the order together | no, worked out |
| **Spent (L)** | what the bank took, in lek | yes (empty: Paid at the rate of the day it was bought) |
| **Cost a ticket** | Paid ÷ tickets (the fees shared evenly), and Spent ÷ tickets in lek | no, worked out |

Example: 2 tickets of €30 face value, €65 paid for the order, and the bank took 5,000 L. Type **30**,
**65** and **5000**. The lot shows fees €5.00, a ticket costs €32.50 and 2,500 L, and every profit
counts 2,500 L a ticket. A Paid under the face values (2 × €30 = €60) is refused: check both.

Every amount keeps 2 decimals. Lots from before the fees were kept apart keep their price as their face
value, with no fees: open the lot, **Edit**, and type **Paid** to add them. The New Lot sheet reads the
face value off the PDF; a PDF that prints a fee too (`LEK 2 500,00 + bank fee LEK 75,00`) fills Paid
with the face values and fees added up. A lot of tickets has one face value: its tickets take the
lot's. A lot's face value also fills the sector's empty price on the event's price list.

### Spent: what the bank charged

A lot bought in euros, dollars or dinars costs you what your bank charged in lek, not what today's
rate says. **Spent (L)** keeps that number on the lot, for good, and it always wins over any rate.

- **In the lot's form** (Add lot, Edit, New Lot): two boxes, **Per ticket** and **Total**. Type either
  and the other follows; the lot keeps the total. Example: 3 tickets at €70, the bank charged
  6,500 L each: type 6500 per ticket and the lot keeps 19,500 L, even when the euro later costs 97 L.
- **Until you type**, it is **auto**: the lot's **Paid** (face value × tickets + fees) at the rate of the
  day it was bought (the saved daily rate of that day, else the closest earlier one), shown in the
  boxes, and it follows the lot when you change its face value, Paid, tickets, currency or date. Once typed it says **as charged**, with the rate
  it comes to (`92.86 L per €`), and never changes on its own. **Auto again** hands it back to the rate.
- **On an open lot**, tap the **Spent** line to fix it in place (frozen lots too).
- **A lot of tickets** shares its Spent evenly over its tickets. Deleting a ticket takes its share off
  an auto Spent; a typed one stays (the bank charged what it charged).
- A lot with no Spent kept yet (one from before Spent) is worked out at the rate of the day it was
  bought and marked **estimate**, until you type it or save the lot again.

Everything that counts the lot's money uses its Spent: the lot's tiles, the Stock card, the Inventory
totals, and the cost of every listing and sale its tickets went to.

Needs `schema.sql` run again in Supabase (the `tickets` and `listing_tickets` tables, `purchases.frozen`,
`purchases.spent_all`, `purchases.fees`, `listings.market`, `sales.seats`, `sales.sold_at`, the `deposits` tables, the private `tickets`
bucket, `tickets.status_pin`, `tickets.delivery` and `received_at`, the `reservations` table, the
cleanup that keeps an alert about your tickets sent for 60 days) **before this version of the app is
published**; until then a new lot of tickets says so, and a typed Spent, a deposit, a status set by
hand, a mobile transfer or a reservation asks for it (and an alert about your tickets could come
again after 2 days).

## Money

- **Listings**: profit if all sell, tickets listed, and how many are priced below break-even; then
  every listing by event, with its profit and win rate. Deactivated and sold are hidden until **Show
  deactivated and sold**. A listing with no buy price says **+ buy price**: tap it to type one (any
  listing, also of an event nobody tracks), and its profit and multiplier show from then on.
- **Sales**: the same as the extension's sales sidebar. Four tiles (profit with the win rate, sold,
  spent, you get), then each event with its date right after its name (`Albania vs Finland · Tue 06
  Oct 20:45`, the year only when it is not this one; a long name is cut first, the date always shows),
  how far off it is and its last sale, with **By section** or **All sales**. Every sale shows when it
  sold, to the minute (`04 Oct 08:17`), its section, tickets, row and seats, its sale number with the
  listing it sold from and its request (`#656096343 · listing 14123898111 · request #42`), the buy
  price, what it sold for, and its profit with its own win rate (`+4,504 L (x1.6)`), then `spent +
  profit = you get`; tap it for the details. A sale read before the extension kept the time shows its
  day alone until a PC runs **Rescan all** on My Sales. Sales are numbered per
  event, oldest = 1, so the numbers stay put when new ones arrive. **Select** ticks sales (or a whole
  event or section) and a bar adds them up. A sale whose tickets came off a lot costs what the lot
  paid (see [Buy price from your lots](#buy-price-from-your-lots)). Buy prices for other sales without
  one are typed in the extension's sales sidebar. Each sale shows where its money stands: **Sold**,
  **Awaiting payout** (the event is over), **Paid out** (viagogo says Complete) or **Done** (in a
  deposit: it counts what the bank credited for it; the others count at today's rate). Above the
  sales, the four add up in lek, for the sales shown.
- **Return**: return on capital, how hard each lek worked. A sale's **return per day** is its profit
  ÷ what its tickets cost ÷ the days the money was out, so `1,000 L → 3,000 L` in 5 days (40%/day)
  beats `5,000 L → 8,000 L` in 11 days (5.5%/day), though the second made more. The days run from
  the day its lot was bought to the day it **sold** and the day its payout reached the **bank** (its
  deposit), and the slider says how much each counts (50/50 to start); until the deposit comes in the
  sale is **still out** and its days run to today. Calendar days, at least 1, and simple, never
  compounded. What it cost is its lots' **Spent** (bank fees included; **estimate** while a Spent is
  not typed); what it brought is as on Sales. Only your share counts (selling for others, shared
  lots); a lot's tickets left when its event is over show as **Not sold** (−100%); tickets sold
  outside viagogo count on their own day. A sale with no lot behind it is left out: the line at the
  bottom lists them, tap one to link a lot. On top: return per day (and per 30 days), return, profit,
  and **Money locked now** (your unsold tickets of events to come, and sales waiting for their
  payout). **This month**, **This year** or **All time** (by the day it sold); **Group by** each sale,
  lot, event, section, venue, buying site, buying account or month sold; **Rank by** return per day or
  profit. **Most efficient** marks the best return per day, **Most profit** the most profit; a sale
  costing under a third of what your sales usually cost in the period is a **small stake**, listed
  apart and never ranked. Each row says how it stands against your average (`×3.1 avg`); tap it for
  its days and money. **Compare** ticks two or more rows and sets them side by side, the best on each
  line marked, with a sentence (`A made ×3.5 more per lek per day than B. B made 1,000 L more
  profit.`). Yours only; the period, slider, grouping and ranking are kept on this device.
- **Review**: what pays across your finished lots (see [Lot review](#lot-review)).
- **Bank**: the viagogo payouts that reached your bank. On top, what is in the bank and what is on its
  way (paid by viagogo, no deposit yet, at today's rate). **It came** opens a deposit with those sales
  ticked: untick any it did not pay, type what came (it starts at what the sales paid out; less is a
  **fee**) and the lek the bank credited (it starts at the day's rate). Its rate is then the bank's own,
  and each sale in it counts its share of the lek, fee and all. One currency per deposit, a sale in one
  deposit at most; an optional **Bank** name (the last one is offered). Tap a deposit to change it;
  delete has 5 seconds to undo. Each sale to tick shows its event with the day beside it (`Albania vs
  Serbia · Sat 14 Nov`), section, row, seats, tickets, when it sold and its sale and listing numbers.
  Under it, **Spent by seller**: what your lots cost in lek per seller (their **Bought on**), this
  month, this year or all time, with how many lots and tickets; a lot with no price is counted apart.
- **Everywhere else a sale is listed** (a lot's sales and the sale to put its tickets in, Inventory's
  **Which tickets sold?** and **To buy**, a listing's reservations) shows the same: when it sold to the
  minute, its seats, and its sale, listing and request numbers; where it names its event, the date
  sits right after the name.

### Money in lek: three moments

Every amount is worth lek at one of three moments, and the app keeps them apart:

1. **Bought**: a lot's **Spent**, what the bank charged, kept on the lot.
2. **Live**: today's rate, for whatever is not settled yet: listings, sales not in the bank, and a buy
   price that only estimates (no lot behind it). These move with the rate.
3. **Deposited**: a **deposit**, what the bank credited for a payout, kept in both currencies with its
   rate.

The team's manual rates (set on a PC, Settings → Money) stand for **today's** rate only; a day gone by
keeps the rate saved for it. Daily rates are kept for good, so any day's rate can be found.

### Buy price from your lots

A lot is what you really paid, so for the tickets that came from a lot, the lot's price is the buy
price: on its listing, on that listing's request, and on every sale that took them, and what they cost
in lek is the lot's **Spent**, whatever the rate does since. It wins over a
price typed on the listing and over the site's price. Tickets no lot covers keep the old buy price
("your lot for 4, section price for 2"); with none, the lot's price stands for them too. Lots with
no paid price are left out. The extension does not know your lots, so its numbers keep the typed or
site price.
- **Calculator**: what the tickets cost and what you would ask, in any two currencies, give what
  **viagogo and StubHub** each pay you, side by side: the profit, the win rate, the lek and the
  break-even, with **pays more** on the one that leaves you more. Each market's share is learned from
  your own listings on it (with none: viagogo 90 %, StubHub 88 %) and can be typed over. A buy price
  alone gives the asks for x1.5, x2, x2.5 and x3, one row for each market, since each keeps a different
  cut; tap one to ask it. It uses the same code as the extension, so it always agrees with a real
  listing. On a computer the two prices sit side by side and the results fill the width.
  On a computer (a wide window and a mouse) a keypad sits beside it: click its keys or type on your
  keyboard from anywhere on the page, and the digits go into They cost or You ask, whichever is lit.
  **Next** (or Enter) moves to the other box, **C** (or Esc) empties it, and each digit rises into
  the keypad's display as it is typed.

Every box for a price or another number with decimals takes a dot or a comma: 12,5 is 12.5. The
iPhone's number pad shows a comma in many countries, and before, that left the box empty. Pasted
prices are read whole too, so 1.045,50 and 1,045.50 are both 1045.5.

The search box finds a section, a listing or sale number, or an event; the totals then count only
what matches.

### Lot review

**Expected payout** sits under Spent on a new lot (New Lot from the PDF, Add lot): what you would be
happy to get for the **whole lot**, after viagogo's fee, in the lot's currency. Example: 2 tickets for
50 €, type 100. The line under it says what that is in lek (at the rate of the day it was bought), the
profit against Spent, per ticket and the times its cost. It is optional; on an open lot tap its line to
add or change it. Once a ticket of the lot is sold it is **locked**, so the review stays honest (a value
typed with a lot made after the sale still counts). Only you see it; a lot handed to a teammate arrives
without one.

When the lot is **done** (every ticket sold, or its event over: unsold tickets pay 0), its sheet says
**How it went**:
- **Loss** (paid out less than Spent), **Small win** (a profit, under what you expected) or **Big win**
  (at or above it); with no expected payout, a 25% margin decides.
- **Listed dearer than the market?** Each day it was listed, its price against its section's cheapest
  and middle listing on viagogo, and what the section sold for meanwhile: **Too dear**, **Dear, and it
  paid**, **About right** or **Maybe too cheap** (sold within 2 days at the cheapest, the section later
  sold 15% dearer). A chart shows its price against the section's, day by day (a table on request).
- **Sell at once?** What selling in the 3 days after you bought would have paid, against what you got.
- **Price style**: Priced to sell, Cut along the way, Held high then cut late, or Held high to the end
  (above the section's middle price until 7 days before the event).

**Money → Review** adds up your finished lots of the last 30 days, 90 days (the default) or all time:
plain advice on top once 5 lots have finished (*Holding the price high didn't pay: 4 of 6 lots lost
money or missed the target*, *You make more at Air Albania*, *You keep missing your expected payout*),
your last 10 lots as L / s / B, the totals, then **Sell at once, or hold?** (your lots by days held, and
each event's sold price by days before it), **Venues**, **Cheap or dear tickets?** (four bands from your
own cost per ticket, with the market's sell-through in the same sections beside yours) and **Holding
the price high** (each style's losses, small and big wins). The search finds a lot by section, event or
venue. Yours only.

The market lines need the event scanned while the lot was listed. viagogo's page shows buyers a price
that is not the seller's: a PC that stores a scan keeps the ratio between the two from its own listings
(the extension's `core/market.js shownRatio`), and the review turns the section's prices back into
listing prices with it; with no ratio for the event, it says *no market data* rather than guess.
Needs `schema.sql` run again in Supabase (`purchases.expect_payout`, `expect_at`) before this version
of the app is published; until then typing an expected payout asks for it. The math is the shared
`core/reviews.js` (the extension's docs/plans/lot-review.md).

### Minimum profit

The least profit per ticket, in lek, you accept on a request or listing: in **New request** under
*Warnings, minimum profit…*, and on a deal's **Money** tab next to what a ticket cost. Empty uses
**x1.3** of the cost (shown greyed); clearing a typed one brings x1.3 back. On a request with its
listing linked, it saves on both; the listing's wins. Only you see it.

The deal sheet shows the **lowest price that keeps it**, counted over the whole listing: earlier sales
of it count, so the floor for the tickets left moves ("2 left, 24,000 L already in"). A listing priced
under it shows **Below minimum −3%** on its row and on its request's card. No notification. The
extension warns on viagogo's own price screens as you type a price (see its README). Once the whole
listing is sold or its event is over, the minimum is kept, shown, and locked.

## Market scans

Scans of a viagogo or StubHub event page are made **on a PC**, on the team's schedule in a background
tab or by hand in the drawer at the bottom of the event page, and **stored for the whole team** (`vg_scans`, its `market` says whose): neither can be read
from a phone. StubHub's drawer works once StubHub is turned on on that PC (the extension's popup →
Settings → On-site panels → **Turn on StubHub**); everything below holds for it too, with these
differences:

- **StubHub's scans are their own list**: **Events → Market scans** has an **All / viagogo / StubHub**
  switch once there is one, and an event's StubHub page (`#/vg/sh-<number>`) is never mixed with a
  viagogo event of the same number.
- StubHub's prices are **without estimated fees**, in the event's currency (everyone sees the same
  price; signed in only marks your own, "My Listing").
- A listing gone or with fewer tickets is **removed**, never sold: the daily records say **est.
  removed**. No Instant download filter.
- **Both**: an event with stored scans on both platforms gets a **Both** tab: the scan shown and the
  other platform's newest, one list by map sector, in dollars, with **vg** / **SH** chips, an **All /
  viagogo / StubHub** switch, each platform's cheapest and your rank on it, and the cheapest anywhere. A
  listing on both (same section and row, same quantities, within 2%) counts once. A scan older than 24
  hours is greyed.
- **Chips everywhere**: a StubHub listing or sale shows **SH** in Money, Inventory and its sheet; Money
  gets an **All / viagogo / StubHub** switch once there is one.

- **On a schedule.** Every upcoming event with a viagogo or StubHub page is scanned by one PC of the
  team in a background tab, every hour by default: **Settings → Team → Listing scans every** (Off, or
  every 1 to 24 hours, for the whole team; an event can have its own on its page, **Automatic
  scans**). A page joins the schedule once someone has scanned it by hand in the drawer; pages with
  scans from before extension 7.17.0 are in already. PCs take part with the extension's popup →
  Settings → On-site panels → **Take part in scheduled viagogo listing scans** (on by default;
  StubHub's has its own). An event can have a picked PC (**Which PC scans** on its page): that PC
  scans it while it can, and the team's PCs take over when it has been offline for 15 minutes or can't
  scan, with a **Scan PC offline** push to its owner. See the extension's README, *Scheduled listing
  scans*.
- **By hand**: **Scan** in the drawer, with what to read next to it (Everything, Sectors with
  listings, Tribunes with listings, Pick sectors…). Every complete scan is stored, whatever changed.
- **Some sectors only**: a scan of some sectors opens the page filtered on them, so only their
  listings load. In the list it carries its scope as a chip (`Sectors with listings (4)`). On StubHub such a scan also keeps StubHub's own figures for every other section, which
  the map's Market mode draws with a dashed outline (*StubHub figures (outside its scan)*).
- **Events → Market scans** lists every event with a stored scan or a daily record; an event's page
  links its own as **viagogo listings** (and **StubHub listings**). An event's page lists the team's stored scans of the last 7
  days, newest first (the newest 8, or **Show all**), with the PC that stored each. Only the scans
  shown or ticked are downloaded with their listings, once each.
- **Listings** shows the scan you tap in the list, with the drawer's filters: By section or By price,
  search, **My listings only**, **Instant download**, the sort, stand chips (N, E, S, V, W, Corners),
  and in By price the ticket chips (Any, Single, 1 to 10, 10+) and the sector price. Tap a section for
  every listing in it; on a tracked event it also shows eBileta's free seats there.
- **Changes**: tick two or more scans in the list (by default the newest two; **Newest two** goes back).
  Two are compared older → newer: new and removed listings, prices that went down or up, ticket
  counts that changed, per section and in total, with chips per kind and **Only sections that
  changed**. Three or more become a timeline, oldest on the left: per section, the cheapest price and
  how many listings in each scan (scroll sideways for more), a whole-event row and what changed since
  the scan before; tap a section for each listing's price in every scan. It warns when signed-in and
  signed-out scans are mixed (their prices are not comparable) or when one was only partly read. When
  a ticked scan read some sectors only, they are compared on the sections every one of them read,
  and it says so.
- **×** on every stored scan deletes it, for the whole team, after asking; the scan after it has its
  changes worked out again against the one before, so the daily records' estimated sales stay right.
  It does not stop the event's automatic scans (set them Off on its page for that). There is no
  Reset.
- **Scores against face value**, as in the drawer (the extension's README, "Scores against face
  value"): every listing's **multiplier** (what its seller gets over the section's face value), each
  section's **score** from 0 to 100, the event's score line (`Score 82 · best E106 91 · …`, how many
  sections are priced) and the margin line. Tap a score for how it is made. **Score** chips (Any / 50+
  / 80+ / 90+) filter, **Best score** sorts. A stored scan is scored as it stood: its margin from the
  scanner's own listings in it (the rows viagogo marked "Your listing"; a teammate's never counts),
  else its own snapshot, else the default (25%); demand from the stored scans of the 7 days before it.
  A listing's sell price is the shown price × (1 + margin) less viagogo's cut; after its multiplier
  comes what it is listed at (`$80 x1.8 ($100)`), and its tooltip says how the multiplier is made.
  A section is scored with the team's price for it (the drawer's **Save for team** on an event with a
  ticket site), else the dearest of the team's price list and the ticket site's price; a face-value
  code linked on a PC or prices kept with Use here are not seen here, so such a section shows the
  figures stored with the scan. A section with several prices shows its multipliers as a range
  (`x0.46–1.9`); an open section says its face value, where it comes from (`the team's`, `the
  dearest`) and its known prices as labels. On a linked event with sections unpriced, **Add prices**
  opens the event's price list.
- **Events → viagogo scans** shows each event's score (stored with its newest scan) and sorts by
  **Newest scan** or **Best score**.
- **Daily records** (`vg_scan_days`): once a day (UTC) is 7 days old, a PC rolls its stored scans up
  into one record per event and deletes them. The event's page shows them as a table, newest first
  (14, or **Show all**): day · listings · tickets · cheapest · **est. sold** (tickets that went
  between stored scans, with their average price). "Estimated": a listing taken down looks like a
  sale. A day with no stored scan has no record. Charts come later.

Stored scans are the team's: everyone sees them, including which listings were the scanner's own
(for 7 days). The drawer's Face value tab and its **Use here** prices are PC-only; **Save for team**
in its prices panel keeps the team's price per viagogo section on an event with a ticket site
(`events.extra.viagogo.faces`, scored here too), or puts prices on the team's price list of a
hand-made event, which the app shows.

**Settings → viagogo score** (whole team, also in the extension's popup): **Default margin %** (25, as shown × (1 + margin)),
**viagogo cut %** (10) and the most points **Profit**, **Demand** and **Competition** can move a score
(8, 8, 6; 0 to 20, 0 turns one off). Each field saves on its own.

## Buying

The **Buy** tab of an event:

- **Stock**: the event's lots (see [Inventory](#inventory)) and what happened to their tickets: a bar
  of sold, listed and not listed yet. Then the money, in lek: **Spent**, **From their sales** (with
  what is not paid yet), **Still holding**, and **Covered** or **At risk**, with the price to list the
  rest at to get your money back, and what you end at if the listed tickets sell at today's price.
  Tickets listed or sold here with no lot are counted apart, as still to buy. **Lots** lists them.
- **Lots per account**: tickets bought with each email against the site's limit per account (or
  the event's own), which account to use next, and **Add lot**. A lot linked to a request that
  covers its tickets marks it Bought.
- **Price list**: what a ticket costs in each sector, shared with the team. A price typed here beats
  the site's; Add lot fills its price from it.

**Settings → Buying** holds your buying accounts (email, names, birthday, notes: yours alone) and the
limit of tickets per account for each site (the whole team's). The extension's eBileta checkout drawer
fills the ticket holders from these accounts and adds the order as purchases.

## Notes

The round **Notes** button (bottom right, above the tabs; not on the map or over a sheet) is for
writing things down without leaving the page: a **Bug**, an **Issue**, an **Idea** or a **Personal**
note. Its number counts the open notes assigned to you.

- **Bugs, issues and ideas are the team's**: everyone sees them. **Personal** notes only you see (the
  database keeps it so), and they can't be assigned.
- Each note keeps who wrote it, when, the app's version and the page it was written on (**Written on
  #/…** goes back there).
- **Assign to** a teammate, when writing or later, by anyone. **Mark done** asks **Fixed in**: a
  released version of the app or the extension, or **Not yet released**; **Reopen** takes it back.
  Done notes fold under **Done**.
- Only the writer edits or deletes a note (**⋯**). The filters: **Mine** (open, assigned to you; the
  sheet opens there when there are any), **All**, **Bugs**, **Issues**, **Ideas**, **Personal**.

A shared note marked fixed in a version shows under that version in What's new, as **Fixed from
Notes**.

## What's new

**Settings → What's new**: every released version of the app and the extension, newest first, with
All / App / Extension. Each change says where it is (**Extension**, **App**, **Both** or **Database**)
and who made it. The list comes from the team's database (the `changelog` table; the first phone on a
new app version adds the app's own entry, `src/changelog.json`, through `changelog_add`) and from the
app's own changelog, so it shows offline too.

After the app updates, it says **App updated to 1.1.0** once, with **What's new**. The first time it
runs on a phone it says nothing.

## What the app writes, and what it never writes

It writes your requests, your settings and profile, mute, buy prices on your listings, team messages,
events (New event and Edit event; an event is deleted only through the database's `delete_event`, which
refuses while anyone has something on it; what carries a viagogo link new to an event moves onto it only
through `link_event_items`, after **Link and save**; a hand-made event goes into a ticket-site event only
through `merge_into_site_event`, after **Merge**; an event's automatic scans and its scan PC in its `extra`) and venues
(with their sections' stands; a venue's codes are shortened, with everything on them, only through
`rename_venue_sections`, after **Shorten names**),
your buying accounts and lots (purchases, with where their tickets went, their Spent and the payout you expect), your tickets,
the listings they are on and their PDFs (Storage: the private `tickets` bucket, nothing else), your
StubHub listings and sales (typed by hand: nothing reads StubHub), your
deposits and the sales they paid, the price list, buy limits and the listing scan interval (team
settings), notes (your own; on a shared note anyone may assign it or mark it done, and the database's
`check_note` holds the rest), the app's own changelog entry (only through `changelog_add`), your own Features row
per event (`event_features`, never deleted: it goes with its event) and its two fixes (an event's own
sweep setting back to the default; the team's last-sales scan list), the team's section names (only
through `map_section_name`, `drop_section_name` and `add_section_names`, which read again what a
name covers; `section_names` is never written straight), and it can delete any
stored viagogo or StubHub scan (through `delete_vg_scan` alone, which works the next scan's changes
out again) and Seat Tracker's copy of a listing (never the listing on viagogo). It **never** writes scans, leases, event health, the ticket sites' event lists (catalog), devices, exchange
rates, members, the team's stored viagogo scans and their daily records (`vg_scans`,
`vg_scan_days`: stored by a PC through `save_vg_scan` and rolled up through `compact_vg_day`), which
pages are on the scan schedule (`vg_scan_enrolled`), the venue drawings (`venue_maps`: a team admin adds
or redraws one by running its SQL file in Supabase), or the platforms' layouts (`platform_layouts`,
`platform_event_layouts`: sent by a PC through `put_layout`): those belong to the PCs that scan. The only write to `request_state` is the
extension's own reset of a request's baseline after you change it, so your own edit never alerts you.
Shared tickets go only through the database's own functions (`save_share`, `share_sell`,
`share_unlink`…); the one write to `handled_commands` is claiming a shared sale's alert, as a PC
claims it, so it goes out once. Whose a lot, ticket, listing or sale is (`for_user`, `for_name`) is
written in `lib/actions.js` alone (`setWhose`); handovers go only through `save_handover` and
`drop_handover`, and what a teammate sells for you (`held_*`) is never written. A lot handed to a
teammate moves only through `offer_transfer`, `cancel_transfer`, `decline_transfer` and
`accept_transfer`; `transfers` and `transfer_offers` are never written. Price watch writes only your
own settings, your Features row's Price watch box and minutes, and asks for an update only through
`request_price_update`; `price_comparisons` and `price_updates` belong to your price watch PC and are
never written here. Sync listings writes only your own settings (the Listings sync PC) and asks only
through `request_listing_sync`; `listing_syncs` belongs to your PCs, which move each job on, and is never
written here (a press that fails at once because the PC is offline writes its own Inbox row). Your minimum profit per request and listing (`min_profits`, yours alone) is
written in `lib/actions.js` alone (`setMinProfit`). `tests/boundary.test.js` holds the code to this (events, venues, tickets,
their links, listings, sales, deposits, Features rows and Storage only in `lib/actions.js`).

A request added from the phone is judged at the next scan any PC makes (its event's auto-check). Until
then its card shows a **preview** from the team's last scan of that sector.

After a change to the database (`supabase/schema.sql` in the extension), run that file again in
Supabase before publishing the app: a page whose table is missing stays empty until then.

## Shared code

`src/shared/sk/` holds copies of the extension's pure modules (`core/*.js`, `sites/*.js`): request
statuses, blocks, prices, profit and settings come from the same code as the extension. **Never edit
them here.** Change the extension, then run:

```
npm run sync-core          # copies from ../seat-tracker-extension (or SK_EXTENSION=/path)
```

`src/shared/maps/air-albania.json` is a copy of one drawing (the extension's `supabase/maps/`), for the
demo and the tests only: the app reads every drawing from the database.

`npm test` and every deploy fail if a copy was edited by hand, or if the extension next door has
changed since the last copy. Line ends don't count: a Windows checkout (CRLF) is not an edit.

## The 24-hour clock

Every time is on the 24-hour clock (2026-12-11), as in the extension, whatever language the phone is
set to: "20:45", never "8:45 PM". Times shown go through `clock()` in `src/lib/fmt.js` (the shared
`SK.util.fmtClock`) or `SK.util.CLOCK`, never a bare `toLocaleString`. What the app writes passes
`SK.util.to24h` (event titles, a typed StubHub listing or sale, a lot's event name, alerts), and the
database turns anything still in 12 hours on every write (`public.to_24h`, the `clock_24h` trigger in
the extension's `supabase/schema.sql`). Time boxes (quiet hours, an event's time) are
`src/ui/TimeField.svelte`: typed `HH:MM`, not the browser's picker, which shows AM/PM in some
languages; `2045` and `20.45` work too, since a phone's number keys have no colon.

## Develop

```
npm install
npm run dev                # http://localhost:5173
                           # http://localhost:5173/?demo  a made-up team, no sign-in, nothing sent
npm test                   # view model, sync, the write boundary, stock, market scans (viagogo and StubHub)
npm run build              # production build in dist/
npm run icons              # redraws public/icons (needs Chrome)
```

Demo mode exists only in `npm run dev`; the production build does not contain it.

## Releasing the app

The app has its own version (from 1.0.0), apart from the extension's. Branches never change it: every
change adds a note to `changes/` instead (`changes/<who>-<short-name>.md`: `type` feature or fix,
`where` app, both, extension or database, `by`, then one to three plain sentences about what someone
using Seat Tracker sees). `npm test` fails on a branch that changes the app without one; the rules are
in [CLAUDE.md](CLAUDE.md).

```
npm run release              # on main, with every branch merged
npm run release -- --major   # the same, raising the major number
```

It refuses on any other branch or with uncommitted changes outside `changes/`. The notes pick the
version (any feature: the next minor, only fixes: the next patch; the first release is 1.0.0), it goes
into `package.json` and `package-lock.json`, the version's entry goes on top of `src/changelog.json`
(never edit it by hand), the notes are deleted, and it commits **Release app X** and tags `app-vX`.
Push `main` and the tag: that publishes the site. The deploy runs `npm run release -- --check` first
and stops while notes are waiting, so a change never goes out without its version.

## Publish on GitHub Pages (free account: the repo must be public)

1. Create a **public** repository on GitHub, e.g. `seat-tracker-app`, and push this folder to `main`.
   Only this folder: never the extension, `supabase/schema.sql` (it lists the team's emails) or capture
   files. `.gitignore` already keeps `*.sql`, `*.zip` and `*capture*` out.
2. Repository **Settings → Pages → Source: GitHub Actions**.
3. Every push to `main` tests, builds and publishes to `https://<you>.github.io/<repo>/`.
4. In Supabase: **Authentication → URL Configuration → Site URL** = that address.
   "Allow new users to sign up" stays **off**.

The site is public; the data is not. Without a team member's login the page opens nothing. The
publishable key it ships is the extension's, public by design (see the extension's README).

## Install on the phone

- **iPhone (Safari):** open the address → Share → **Add to Home Screen**.
- **Android (Chrome):** open the address → ⋮ → **Install app**.

A new version shows "A new version of Seat Tracker is ready" with **Reload**. It never switches in the
middle of something you're doing.
