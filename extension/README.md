# PointsMax browser extension

Live award-seat checks run in the traveller's own browser, on the airline's own
site. This folder holds the extension. **Current build: capture test for Air India
(0.1.0).** It only records what Air India's award search returns, so the seat
reader can be written against real data. It sends nothing anywhere.

## What the capture build does

- Runs only on `https://www.airindia.com/*`.
- Copies the JSON responses the Air India page receives (it makes no requests of its own,
  and never reads cookies or headers).
- Removes personal data before storing anything (names, emails, phone numbers,
  membership numbers, tokens; see `src/redact.js` and its tests).
- Keeps the last 150 responses in this browser's extension storage until you press **Clear**.
- **Save capture file** writes a JSON file to your Downloads folder. Read it before you share it.

## Install (Chrome, Edge or Brave on a computer)

1. Download and unzip the `extension` folder.
2. Open `chrome://extensions` (Edge: `edge://extensions`) and switch on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped `extension` folder.
4. Pin **PointsMax capture (test)** from the puzzle-piece menu.

## Capture one award search

1. Go to airindia.com and sign in to Maharaja Club.
2. Start a booking with **points** (redeem) for one route and date, and wait for the results to show.
3. Click the extension icon: the counter shows how many responses were captured.
4. Click **Add this page's text**, then **Save capture file**.
5. Share the file from your Downloads folder.

## Development

- Tests: `npx vitest run extension`.
- Plain JavaScript, Manifest V3, no build step.
