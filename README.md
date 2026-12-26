# Card Decoder solver

A web tool for the Card Decoder event in Yu-Gi-Oh! Master Duel. You enter what the game told you, and it says which card to guess next and when to spend a hint.

It is a static single page app built with Preact, Tailwind and daisyUI. There is no backend. The session is stored in the browser.

## Setup

```sh
npm install
# set VITE_PUBLIC_ASSET_URL
npm run dev
```

**Important Commands**

|                       |                                                      |
| --------------------- | ---------------------------------------------------- |
| `npm run sync`        | Updates the card CSV                                 |
| `npm run sync:images` | Updates the CSV, then uploads missing card images    |
| `npm run tune`        | Recalculates the hint strategy, takes about a minute |

## Card data

`resources/monsters.csv` is the source of truth. The app downloads a gzipped copy. It's created using the [YGOPRODeck API](https://ygoprodeck.com/api-guide/).

```sh
python -m venv scripts/.venv
source scripts/.venv/bin/activate
pip install -r scripts/requirements.txt
npm run sync
```

The script asks the API for its database version first and downloads the card dump only if that version is new. It prints added, removed and changed cards before it writes anything.

The CSV has every monster. The `md` column marks the ones that are released in Masterduel.

`npm run sync:images` needs the R2 credentials from `scripts/.env.example` in `scripts/.env`. It lists the bucket and only processes cards that are missing there. A card without an image gets a plain placeholder in the app.

## How the solver works

A guess tells you which of the six properties match, so it sorts the remaining candidates into up to 64 buckets. The solver tries every card in the game as the next guess and picks the one with the lowest expected cost over those buckets. Sometimes that is a card that cannot be the target but splits the candidates better. The app labels it "probe".

Cards that share all six properties count as one target, because the event accepts any of them. That turns 9169 cards into 8103 targets.

### When to use a hint

A hint reveals a random property that you do not know yet. Attempts and hints both carry over, so a hint you save now can help with a later card. The solver gives a hint a price, measured in attempts, and uses one only if it saves more than that. If a hint is the better move but you have none left, the solver tells you to wait for the next daily login.

`scripts/tune.ts` works out what each price leads to. It plays every possible target and records the average attempts and hints per card. The app then picks the price that decodes the most cards with the attempts, hints and logins you have left.

For a 9 day event with 4 attempts and 3 hints at the start (+4 attempts and +1 hint per daily login), and one free starting clue per card:

| Hint price      | Attempts per card | Hints per card | Estimated cards |
| --------------- | ----------------- | -------------- | --------------- |
| 0.5             | 1.2               | 3.2            | 10.3            |
| 1.0             | 2.5               | 1.5            | 11.2            |
| 1.2             | 3.0               | 1.0            | 11.7            |
| 1.5             | 3.7               | 0.5            | 9.7             |
| Never use hints | 4.6               | 0              | 7.7             |

The estimate assumes any attempts left after hints run out continue decoding cards without hints, and counts the unfinished last card as a fraction. In simulated events the solver decodes about 11.2 cards on average.

`npm run tune` needs to be run after a large card update.

## Code layout

- `src/domain` has the card model, CSV parser and the rules of the event. It has no UI code.
- `src/solver` has the scoring and strategy. It runs in a web worker, and `scripts/tune.ts` uses the same code.
- `src/state.ts` has the signals that connect the two to the UI.
- `src/components` has the UI. The landing page at `/` is in `src/components/landing`, and the decoder at `/main` starts in `MainView.tsx`.

The build writes the same page to `dist/index.html` and `dist/main/index.html`, so a static host can serve `/main` without a rewrite rule.

## Credits

- Attribute icons and level star by [Falzar FZ](https://yugipedia.com/wiki/User:Falzar_FZ) on Yugipedia, CC BY-SA 3.0.
- Card data from [YGOPRODeck](https://ygoprodeck.com/).
