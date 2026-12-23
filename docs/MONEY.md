# The money page (`/money`)

A visitor's Indian bank statements, read in their own browser and shown as one page: what
came in, what went out, what they kept, a day-by-day limit, what repeats, trips and
investments. There is no server, database or account behind it.

## The way a statement travels

1. **Find** (`src/lib/money/gmail.ts`). The visitor signs in on Google's own page and
   comes back to `/money#access_token=...`. A script that runs before anything else
   (`prepaint.ts`) moves that answer out of the address. The browser then asks Gmail's API
   for PDFs from known senders over the last 13 months (five years for NSDL and CDSL, whose
   statements each add a point to the value over time). Or the visitor chooses PDFs.
2. **Unlock** (`passwords.ts`, `sources.ts`). Each bank publishes how it makes the password
   (say, four letters of the name and the birthday). The rule in the email itself comes
   first, then the bank's usual one. The page asks for the fewest details that fill in the
   rules it needs. It never guesses: when a rule does not fit, it shows the bank's own
   words and a box for the password.
3. **Read** (`pdf.ts`, `lines.ts`, `statement.ts`, `holdings.ts`). pdf.js opens the file in
   a worker. The table is found by its column names, not by the bank, so one reader covers
   the usual layouts. Every row is checked against the balance printed beside it; the page
   says whether an account "adds up".
4. **Keep** (`money-state.ts`, `money-store.ts`). Local storage, key `pm.money`: rows,
   balances, the last four digits of each account, holdings, and the visitor's choices.
   Never kept: PDFs, passwords, the details typed, Google access, full account numbers.
5. **Show** (`model.ts`, `payees.ts`, `src/components/money/`).

What counts as what: **everyday** spending (food, shops, cabs) is what the daily limit is
about; **planned** spending (rent, bills, trips) is not; **invested** money is still
yours, so it is part of what was kept; a transfer between two of the visitor's own accounts
is neither in nor out.

## Turning Gmail on

Without `NEXT_PUBLIC_GOOGLE_CLIENT_ID` the page offers PDFs only. To add Gmail:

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
(pictures have no text to read), loans, and NPS.
