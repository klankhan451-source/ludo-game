# 🎲 Ludo — Play with Friends

A complete, bright and friendly Ludo game in a single page. Same
"Tactile Toybox" family style as Arrow Escape: cream background, chunky
pressable buttons, Fredoka/Nunito type, lots of colour.

**Coins are just for fun — they have no cash value.** There is no entry
fee, no staking and no betting: nobody can lose coins to another
player. You only ever *earn* coins from the game for finishing well.

## How to run

Open `index.html` in a browser (or serve the folder, e.g.
`python3 -m http.server`). Pass & Play and Vs Computer work fully
offline. Online mode needs internet access to Firebase.

## Modes

| Mode | What it is |
|---|---|
| 👨‍👩‍👧‍👦 **Pass & Play** | 2–4 humans on one device. Name each seat, pass the device on your turn. |
| 🤖 **Vs Computer** | You + 1–3 AI opponents with sensible heuristics (leaves base on a 6, captures when it can, races tokens home, avoids danger). Pick your colour. |
| 🌐 **Online** | Create a private room → get a 6-letter code → friends open the game, tap Play Online, enter the code and join (2–4 players). The host starts the game. Send 👍😂😮👏 reactions during the game. |

Online play is guest-first: pick a display name and play — no sign-in
is ever forced.

## Rules

Standard Ludo on a 15×15 board: 52-cell main track, 4 tokens each.

- Roll a **6** to bring a token out of base; a 6 also grants an extra turn.
- **Three consecutive 6s forfeit the turn** (the third 6 is void).
- Land on an opponent's token to **capture** it back to base — unless
  it sits on a **safe cell** (the 4 start cells and 4 ★ star cells).
- Race up your coloured home column; an **exact roll** is needed to
  bring a token home (pos 56).
- First to get all 4 tokens home wins; play continues until every
  player but one has finished, so full 1st–4th rankings are recorded.
- Simplification vs. some rule sets: there is **no blockade rule** —
  stacked tokens don't block the track, and landing on a cell with
  several opponent tokens captures all of them.

## Coins 🪙 (points only)

- 🥇 Win **+50** · 🥈 2nd **+20** · 🥉 3rd **+10** · plus **+10** for
  your first game each day.
- Coins are stored on your device and shown on the home screen and in
  **My Stats** (games, wins, top-3 finishes, coins earned).
- Coins cannot be bought, sold, traded, transferred or cashed out.
  There is no shop and there are no purchases.

## Files

| File | Purpose |
|---|---|
| `index.html` | The whole game: UI, board renderer, sounds, modes, online sync. |
| `ludo-logic.js` | Pure game logic (no DOM) — shared by the page and the tests. |
| `firebase-config.js` | Firebase config (same project as Arrow Escape). |
| `test-logic.js` | Node tests for the logic incl. 200 simulated AI games. |
| `test-smoke.js` | jsdom smoke test: board renders, games start, dice rolls. |
| `BUILD-NOTES.md` | Architecture, Firestore schema, rules snippet, test results. |

## Online / Firebase

Online rooms live in Firestore at `ludoRooms/{code}` in the shared
project `arrow-escape-game-e8a2f`. **Production Firestore rules for
`ludoRooms` still need to be added in the Firebase console** — see
`BUILD-NOTES.md` for a suggested rules snippet. Until then, online
mode may be unavailable (the game shows a clear message and the
offline modes keep working).

## Tests

```bash
node test-logic.js                                   # logic + 200 AI-vs-AI games
NODE_PATH=/tmp/ae-test/node_modules node test-smoke.js   # jsdom UI smoke test
```
