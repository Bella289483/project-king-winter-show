# Project King · A Christmas Letter

[Play the Winter Show edition](https://project-king-christmas-gift-exchange.gl3034.chatgpt.site/)

Choose Mori, Lumen or Elio and write him a letter in English or Chinese. Catch apples and dodge bombs through 24 waves to bring his reply home. Open the envelope to read the letter and save a Christmas card. If you run out of hearts, you can try again with the same letter.

![Mori, Lumen and Elio inside a snow globe](dist/assets/snowglobe-scene.webp)

## How to play

| Mode | Baskets | Hearts | Controls |
| --- | --- | --- | --- |
| Solo | One | Three | WASD or arrow keys |
| Two hands | Two, both controlled by one player | Three shared | WASD on the left, arrow keys on the right |
| Two players | Two, one per player on the same screen | Three each | Player 1 uses WASD. Player 2 uses the arrow keys. |

- **Move** with A and D or ← and →. Jump with W or ↑ to catch an apple early.
- **Shield** with S, ↓ or the Shield button, even during the countdown. The shield stays active until a bomb or missed apple would cost a heart. It covers both baskets for the rest of that wave. Each basket gets one charge at the start of waves 1, 9 and 17.
- **Golden apples** appear on waves 8 and 16. They can restore a heart or bring a teammate back. In co-op, one survivor earns the letter for both players.
- **Pause** with P or the pause button. On a touchscreen, drag on each side and tap Jump or Shield. The mouse never steers a basket.

## Run locally

From the repository root, start a static server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [localhost:8000](http://localhost:8000/). The playable site is in `dist/` and needs no build step. Serving it over HTTP lets the browser load the letter and card modules.

## Code and checks

- [Game logic and controls](dist/assets/orchard.js) handle the falling objects, lives, jumps, shields and co-op rescues.
- [Letter exchange](dist/assets/apple-exchange.js) connects the game result to the selected character. [Reply selection](dist/assets/letters/reply.js) uses local topic and voice classifiers to select prepared bilingual writing. Drafts and letters stay in the browser tab.
- [Training notes](training/README.md) explain the classifiers, examples and retraining process. The trained model is included.

Run the gameplay simulations and letter checks with Node.js 24.

```sh
node tests/orchard.cjs
node training/check.mjs
```
