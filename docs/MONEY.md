# The money pages (`/money`)

A visitor's Indian bank and holdings statements, read in their own browser. There is no
server, database or account behind them. Seven pages share one store:

| Page | What it answers |
| --- | --- |
| `/money` | What can I still spend this month? A plan of four numbers, payments added in one line, what needs a look, what is coming up, and how last month went. |
| `/money/portfolio` | What are my investments worth, and why? |
| `/money/spending` | Where did it go? Categories, repeats, every payment, an optional daily limit. |
| `/money/travel` | Where have I been, and what did each trip cost? A map of countries, trips found or typed in, a goal for the next one. |
| `/money/worth` | What does it all come to, and what is it for? Typed items, goals, a range ahead. |
| `/money/calculators` | What will saving become? Mutual funds, PPF, NPS, EPF, deposits and Sukanya Samriddhi, after tax. What does a home loan cost, and when could work stop? `?plan=fund`, `ppf`, `nps`, `epf`, `fd`, `ssy`, `loan` or `retire` opens one. |
| `/money/cards` | What do the cards pay back in rupees, and where can that go? |

## This month, without a statement

A statement only says what happened, weeks later, and many will not open. So the page also
works from the first minute, with nothing but four rough numbers.

- **The plan** (`month-plan.ts`): what comes in, bills, invested, everyday. Until the visitor
  sets one it is the median of their last six whole months. The overview's figure is the
  everyday money less what is gone, and that over the days left, today included. Limits by
  category are optional.
- **A payment in one line** (`quick-add.ts`): "450 lunch", "1.2k shoes yesterday", "+5000 refund",
  or a bank's text message pasted in. It shows what it understood before anything is added, and
  keeps the name, day, amount and category, not the message.
- **Counted once.** When a statement has a payment of the same amount within three days, the one
  typed in gives way to it. The limit of that: cash taken from a machine and then typed in as
  "200 chai" counts twice, as the statement only shows the cash.
- **Worth a look** (`attention.ts`): only what the visitor alone can settle, such as what a payee is, a missing
  month, or a subscription that went up. It empties, and says so.

## The way a statement travels

1. **Find** (`src/lib/money/mailboxes.ts`: `gmail.ts`, `outlook.ts`, and `mail.ts` for what they share). The visitor signs in on Google's own page and
   comes back to `/money#access_token=...`. A script that runs before anything else
   (`prepaint.ts`) moves that answer out of the address. The browser then asks Gmail's API
   for PDFs from known senders over the last 13 months (five years for NSDL and CDSL, whose
   statements each add a point to the value over time). Outlook is the same, with two
   differences: Microsoft comes back with a one-time code, which the browser swaps for the
   access itself; and the browser lists every email with a file (sender, subject, day) and
   picks out the banks, because Outlook's search is not documented to match a sender's
   domain. Or the visitor chooses PDFs, which is also the way for Yahoo and the rest.
2. **Unlock** (`passwords.ts`, `sources.ts`). Each bank publishes how it makes the password
   (say, four letters of the name and the birthday). The rule in the email itself comes
   first, then the bank's usual one. The page asks for the fewest details that fill in the
   rules it needs. It never guesses: when a rule does not fit, it shows the bank's own
   words and a box for the password. A bank's own CSV or text download has no password and is
   the way round a PDF that will not open: `table-file.ts` lays its cells out as a page and
   hands it to the same reader. Excel files are not read.
3. **Read** (`pdf.ts`, `lines.ts`, `statement.ts`, `holdings.ts`). pdf.js opens the file in
   a worker. The table is found by its column names, not by the bank, so one reader covers
   the usual layouts. Every row is checked against the balance printed beside it; the page
   says whether an account "adds up".
4. **Keep** (`money-state.ts`, `money-store.ts`). Local storage, key `pm.money`: rows,
   balances, the last four digits of each account, holdings, and the visitor's choices.
   Every holdings statement is kept in full, so months can be compared. Also kept: trades,
   targets, goals and what the visitor types in. A save from before this (`v: 1`) had only
   totals for past months, so it asks for depository statements to be read once more.
   `backup.ts` writes a copy locked with a password of the visitor's own.
   Never kept: PDFs, passwords, the details typed, mailbox access, full account numbers.
5. **Show** (`model.ts`, `payees.ts`, `src/components/money/`).

What counts as what: **everyday** spending (food, shops, cabs) is what the daily limit is
about; **planned** spending (rent, bills, trips) is not; **invested** money is still
yours, so it is part of what was kept; a transfer between two of the visitor's own accounts
is neither in nor out.

## How the portfolio is worked out

`portfolio.ts` lays the monthly statements side by side. Between two of them:

- **growth** = change in price × units held before; **added** = new units × the new price.
  The two always sum to the change in value, and no purchase price is needed.
- A purchase inside a month counts at that month's closing price, so returns are estimates.
- **Return a year** is money-weighted (XIRR) and not shown under a year. The **biggest fall**
  comes from chained monthly growth, so money added in a fall does not hide it.
- Units up and price down by the same factor is a **split or bonus**, not a purchase. A share
  whose code changes keeps its history when the issuer part of the code is the same.
- NSDL and CDSL each list everything a person holds, so they are never added together: the
  one with more statements is used, and the other fills its missing months.

`trades.ts` adds real cost, from a detailed CAMS and KFintech statement or a broker's CSV
(Zerodha's tradebook, or any with ISIN, date, type, quantity and price). A holding counts
only when its trades add up to the units held. **Tax if sold today** covers shares, equity
funds and business trusts only, at the rates in `TAX` (Income-tax Act 2025, sections 196 and
198). Check those after every Budget.

`insight.ts` says how each holding behaves, from month ends alone. The **market** is the
visitor's own index fund when they have held one throughout, else all their equity together.

- **Swing** is the spread of its monthly moves; **pull** is how far it has gone when the market
  goes 1; **part of the swings** is its share of the variance of today's mix. None is shown for
  fewer than eight months. A holding bought lately borrows its kind's earlier months for the last one.
- **Groups** join holdings whose moves agree by more than 0.5 on average, closest first.
- **Purchases** come from trade files where all are on file, else from the change in units at that
  month's price. What was held at the first statement has no known day, so it is left out.
- `findings` picks what is shown under "Worth a look".

`payday.ts` sets bank and holdings statements side by side: the market's month in days of pay,
and where the pay went, down to what the invested part bought.

What a share did between two month ends, before it was bought, or why, is not in any statement.
For real shares, a holding's biggest months link to a news search for that month. The link holds
the company's name and the dates and is only followed when clicked.

`inside.ts` looks through funds to companies. It needs each fund's published portfolio, which
is not wired up yet: only the example has it, and the section stays off without it.

Not yet tried on a real NSDL statement. The month's transaction list in it is not read.

## How trips are found

`trips.ts`. A card payment made in a shop often ends with the city's name. Two or more in one
place, at most ten days apart, are a stay; stays within three days of each other are one trip.

- UPI, transfers, standing instructions and online shops are ignored: they name places the payer
  never went to. A trip paid by UPI is typed in, with its days.
- A city paid in during five months, or without a break for over three weeks (45 days abroad), is
  home, not a trip. A country lived in like this still counts as been to. Trips within India need
  three months of statements, or home would look like one.
- **Booked before** is every travel payment in the 90 days before a trip, given to the next trip.
  **Paid on the trip** is everyday spending on its days, except payees paid every month. Both are
  guesses, so each payment can be left out.
- `MoneyState.travel` keeps what the visitor typed and corrected. A typed trip replaces a found one
  on the same days. India is home and never counted as a country been to.
- `geo/world.ts` lists the countries and the cities known. The boundary drawn is India's own
  (`countries.test.ts` checks it).

## The calculators and the cards page

Both work with nothing added. With statements in the browser, `plan/own-figures.ts` fills them
in: what a usual month invests, funds held, EPF, PPF and NPS typed on Net worth, usual spending.
A result can be kept as a goal.

- `plan/rules.ts` holds every rate, limit and tax rule and the day it was checked; the pages behind them
  are in `src/config/money-sources.ts`. NPS by credit card is 0.75% and GST on it (CardExpress, 2026).
  **Check it each quarter** (small savings rates), after each Budget, and when EPFO names a rate.
- `plan/plans.ts` works each place out the way it credits interest: PPF monthly on what is there by
  the 5th, added yearly; deposits quarterly and taxed yearly; a fund at one steady rate the visitor
  guesses. EPF interest on your own payments above Rs 2.5 lakh a year is taxed. At least 20% of an
  NPS account above Rs 8 lakh buys a pension, and side by side that part is not counted as money in hand.
- "In today's money" puts each payment in the prices of the day it is made, so a deposit can show a loss.
- `plan/cards.ts` gives a card's points only the rupee values its own bank prints, less the yearly
  fee unless the spending waives it. A mile has no rupee value here, as on the rest of the site, so
  cards whose bank prints none are left out. "Add it to your plan" passes the card and the monthly
  spending to the fund calculator in the address (`card`, `spend`).
- `plan/together.ts` adds every place up year by year in today's money, beside what a usual month costs.
  "Enough" is when 3.5% a year of the total (`TAKE`, a rule of thumb) pays for that month.
- A PPF or Sukanya account that is already open counts in April-to-March years from the year it was
  opened: this year's payment is taken as made, and PPF comes free 15 years after the first 31 March.
- `plan/loan.ts` pays a home loan off month by month. "Pay it off early, or invest?" compares the same
  extra rupees on the day the loan was first due to end: into the loan and then the whole payment into
  a fund, or into a fund all along. The growth at which the two are even is found by trying. Under the
  old tax rules, what the interest takes off a year's tax goes into the fund as well, both ways.
- `plan/retire.ts` finds the first age savings last from: built up until work stops, then paying for
  each month at the prices of that year. What is sold is taxed as if all of it were in share funds.
  Growth is even every year, which real years are not; the page says so.
- `plan/spending.ts` splits a month on a card by kind. `plan/card-limits.ts` holds what each card pays
  nothing on and where its points stop, taken from the words in `card-facts.json`; a test holds the two
  together. Fuel, and rent where a page prints no list, are left out for every card. HDFC Bank's notice
  to all its card holders (`hdfcCards` in the sources) is in there too: no points on rent, and groceries
  stop at 1,000 or 2,000 points a month. Moving one kind changes the month's total, never the card
  being looked at. Only spending
  that earns counts towards waiving the fee. Until the visitor sets the split it is a guess, and says so.
- Left out: tax on gains a fund had made before today, a card's higher rates and yearly targets.
- "Hide amounts" blurs the figures here by CSS alone (end of `plan.css`), since they sit inside
  sentences and boxes. A new figure outside the classes listed there needs `mk-hide`.

Look (`components/money/plan/plan.css`, prefix `mk-`): one dark block holds the answer and its
picture. Each place to save has its own colour, the same on the block, its sliders and its bars.
A pale tint is what was put in, the full colour is growth, stripes are tax or a pension.

## Turning Gmail on

Without `NEXT_PUBLIC_GOOGLE_CLIENT_ID` the page has no Gmail button. To add it:

1. In [Google Cloud](https://console.cloud.google.com/), make a project and enable the
   **Gmail API**.
2. Google Auth Platform: set the app's name and contact, audience **External**, leave it in
   **Testing**, and add each person who will use it as a test user. Add the scope
   `https://www.googleapis.com/auth/gmail.readonly`.
3. Clients: create one of type **Web application**. Authorised redirect URIs:
   `https://<the site>/money`, and `http://localhost:3000/money` for development.
4. Put the client ID in `NEXT_PUBLIC_GOOGLE_CLIENT_ID` on Vercel and deploy again. It is
   public by design; no client secret is used anywhere.

Limits to know (Google's rules, checked December 2026):

- In **Testing**, up to 100 named people, each of whom sees an "unverified app" screen and
  gives permission again every seven days.
- Reading Gmail is a **restricted scope**. Opening it to everyone needs Google's
  verification and a security assessment every year.
- The sign-in returns its answer in the address ("implicit" flow). It needs no server and no
  Google script on the page. Google calls it legacy and prefers its own library, which our
  Content-Security-Policy would have to let in. If Google retires it, `connectGmail` and
  `readSignIn` are the only two functions to replace.

## Turning Outlook on

Without `NEXT_PUBLIC_MICROSOFT_CLIENT_ID` the page has no Outlook button. To add it:

1. Sign in to the [Microsoft Entra admin center](https://entra.microsoft.com). New apps must
   live in a "directory". An account without one gets it by signing up for
   [Azure](https://aka.ms/signUpForAzure); people report that it asks for a payment card.
2. **Entra ID > App registrations > New registration**. Name it, and under "Supported account
   types" choose **Personal accounts only**. The sign-in address in `src/config/microsoft.ts`
   is the one for personal accounts, so another choice needs a change there.
3. In the app: **Authentication > Add Redirect URI > Single-page application**. Add
   `https://<the site>/money`, and `http://localhost:3000/money` for development. The kind
   matters: with "Web" the last step of the sign-in is refused.
4. Copy the **Application (client) ID** from the app's Overview page into
   `NEXT_PUBLIC_MICROSOFT_CLIENT_ID` on Vercel and deploy again. It is public by design. Do
   not make a client secret.

The permission, `Mail.Read`, is asked for at sign-in, so nothing has to be added for it.

Limits to know (Microsoft's documentation, checked December 2026):

- Personal accounts only: Outlook.com, Hotmail, Live. Work mailboxes in general refuse an app
  whose publisher is not verified, and that needs a company in Microsoft's partner programme.
- An app registered with a personal Microsoft account cannot be publisher verified.
- Emails whose only attachment is marked "inline" are not listed by Microsoft as having a file.
- Built against the documentation and a stand-in; not yet tried on a real mailbox.

## The American pages (`/us/money`)

The same seven pages and components in dollars, with their own saved data (`pm.money.us`).
`RegionProvider` (`src/components/money/region.tsx`) says which country a page is for, and
`useWords()` writes its money and dates. `src/lib/money/region.ts` holds what differs; the amounts
named `paise` are cents there. What only America has is in `src/lib/money/us` and
`src/components/money/us`.

- Files come from the visitor: CSV from banks, cards and brokers, and QFX, QBO or OFX
  (`us/files.ts`). There is no Gmail or Outlook there, because American banks do not email statements.
  The layouts have only been tried with made-up files.
- `us/rules.ts` holds the limits, brackets and mortgage rates, `us/cards.ts` the cards, each with its
  source. **Check them each November**, when the IRS names the next year's, and the mortgage rate monthly.
- Tax is federal only. Cards are cash back only.
- `/us/money` is left out of the old `/us/*` redirects in `src/config/redirects.ts`.

## Privacy rules for code on this page

- Everything renders inside `ph-no-capture`, so PostHog's autocapture ignores it.
- `keepBreadcrumb` (`src/lib/monitoring/sentry-sdk.ts`) drops every breadcrumb from it.
- Never log a row, a detail or a token, and never put one in a URL.
- No real statement in the repository, in a test or in an issue. `scripts/money/make-pdf.mjs`
  draws made-up ones, locked the way banks lock theirs.

## Adding a bank

Add it to `SOURCES`: name, sender domains, IFSC prefix, password templates. If its table
does not read, add a made-up statement with that layout to `read.test.ts` and teach
`statement.ts` the column names.

Not covered yet: credit card statements (recognised and left out), scanned statements
(pictures have no text to read), loans, and NPS statements.
