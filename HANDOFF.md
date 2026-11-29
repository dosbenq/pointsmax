# PointsMax handoff (29 Nov 2026)

State of the project when work stopped, so the next session can pick up
without the earlier conversation. Next step: restart with the Seats.aero MCP
connected and check what it covers before building anything on it.

## Live site (pointsmax-delta.vercel.app)

- **Data and sign-in:**
  - Postgres on Neon (Drizzle), with Google sign-in through Better Auth.
  - The one-off copy from Supabase finished, and the owner's sign-in linked to their old profile and balances.
  - Supabase has been removed from the code.
- **Search (`/us`, `/in`):**
  - Takes your points and a trip, and lists the airline programs you can reach.
  - Shows the exact transfer ratio, any verified bonus, the transfer time and the miles that would arrive, with a link to each airline's own award search.
  - Shows no estimated prices or cents-per-point.
  - Seat availability is not checked yet.
- **Airport search:** 4,008 airports from OurAirports (public domain), with city groups: NYC = JFK, EWR, LGA; LON = six airports; TYO; PAR; and others. Code is in `src/lib/airports.ts` and `src/data/airports.json`.
- **Removed pages:** Cards, Programs, Calculator, Hotels, How it works and Onboarding were removed earlier and now redirect. Pricing and Pro checkout are paused (`PRO_CHECKOUT_ENABLED`).
- **Health checks:** `/api/health` and `/api/setup/status` (settings present, Google credentials accepted, schema applied).

## Waiting on the owner

- Delete `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` from Vercel. That's safe now.
- Keep the Supabase project for about two weeks as a backup, then pause or delete it.
- In the Google OAuth client, the old `supabase.co` redirect URI can be removed.

## Decisions made

- **Design: direction C, "Boarding passes."**
  - Editorial paper-and-ink style. It asks one question at a time, results are a deck of boarding passes, and a tear-off stub holds live seats.
  - Code: branch `claude/design-lab`, `src/app/lab/pass/`. The draft PR, dosbenq/pointsmax#79, is preview only and will not be merged.
  - Directions A (board) and B (flow) were rejected; delete them along with `/lab` when C moves onto the real routes.
- **Flow:** results should lead with live seats for the chosen date. Transfer details become a supporting line, and airlines we can't check get no pass.
- **Landing page:** the first question is the landing page, plus one line on what PointsMax does, an honest list of what's supported, and how the live check works. No sample results, counts or testimonials.
- **Scope:** India first, Air India first, plus 4–5 big banks whose points really transfer to Air India. Everything else is hidden, not deleted; the US comes later.
- **Facts only:** never show invented prices, seat counts or bonuses. Bonuses count only when `is_verified = true`.
- **Merging:** the owner allows merging PRs after CI and Vercel pass.

## Seats.aero (the owner's new direction)

- Official MCP server: `https://seats.aero/mcp`, built for AI assistants.
  - Cached search works without an account.
  - A Seats.aero Pro account (OAuth) adds live search and alerts.
  - In cloud sessions, connect it as a claude.ai connector or add it to `.mcp.json`. `claude mcp add` on a laptop doesn't carry over.
- The API terms forbid commercial use without written permission, and Live Search needs a commercial agreement (https://docs.seats.aero/article/68-do-you-have-an-api).
- To show seats on PointsMax there are two options:
  - email support@seats.aero for a commercial agreement;
  - use "Login with Seats.aero", where each user connects their own Pro account ($9.99/month).
- **Unknown:** whether Seats.aero covers Air India Maharaja Club. Check this first with the MCP. If it doesn't, consider the programs it does cover that Indian bank points transfer to.

## Fallback: browser extension (`extension/`)

- A Manifest V3 capture build for www.airindia.com, merged in dosbenq/pointsmax#80.
- It records the award-search JSON the page receives and strips personal data (tested in `extension/test/redact.test.js`). Nothing is sent anywhere.
- The owner hasn't done a capture run yet.
- Air India's website refuses server and datacenter requests, so any Air India check has to run in the user's own browser.
- `src/lib/live-seats.ts` (on `claude/design-lab`) defines the seat states a check returns.

## India bank research (stopped before it finished; nothing verified)

Leads only, gathered from blogs. **Confirm each one on the bank's own page before using it.**

| Bank | What the blogs say about transfers to Air India |
|---|---|
| HDFC | Infinia and Diners Black 2:1, Regalia Gold 3:1, via SmartBuy. HDFC's own Infinia T&C does confirm a 1,50,000 reward points per month cap on SmartBuy flights, hotels and airmiles transfers. |
| Axis (EDGE Miles/Rewards) | Atlas 1:2, Magnus and Reserve 5:2, Select and Privilege 10:1, via Travel EDGE. Air India may have moved to "Group A", which has a lower annual cap. |
| SBI Card | The Air India co-brand cards convert by phone, minimum 5,000 points, only after a first Air India flight. Status of the SBI Card Miles cards is unclear. |
| Kotak | Air 3:1, Air+ 2:1, Solitaire 1:1. |
| ICICI | Unclear. The owner believes ICICI doesn't transfer. |
| Amex India | Most sources say it doesn't transfer to Air India. |

- Transfer rules in India seem to depend on the specific card, not the bank, so the wallet unit may need to be the card.
- The current catalog (`src/data/catalog/transfer-partners.json`) has wrong India entries; for example, it lists HDFC Millennia → Air India 1:1. Don't trust it until it's re-verified.
- The session's network allowlist now includes Air India and the banks' official sites (`www.*.bank.in`, `www.sbicard.com`, `images.kotak.bank.in` and others) for this research.

## Working notes

- **Stack:** Next.js 16 on Vercel (Hobby), Node 26, Vitest, Drizzle, Better Auth. The catalog is JSON in `src/data/catalog/`.
- **Migrations:** they live in `db/migrations` and the app applies them itself. Never edit one that has shipped; `npm run quality:migrations` enforces this. Use `npm run db:generate` to create new ones.
- **CI quality gates** (see `.github/workflows/ci.yml`):
  - `no-hardcoded`: URLs in `src` must live under `src/config`. It only checks committed changes, so run it after committing.
  - `test-policy`: every source change needs a test change.
  - `pm-dossier`: run `npm run pm:dossier:sync` before committing.
  - `smoke:http`: expects the literal text "What can your points book?" on `/us` and `/in`.
- **Dropped:** AI features and card affiliate links. The privacy page says there are no affiliate links.
