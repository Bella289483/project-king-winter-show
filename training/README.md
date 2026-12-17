# Project King · Christmas letters

The visitor writes to a character and plays 24 waves. Solo has one basket and three hearts. Two hands gives one player two baskets and three shared hearts. Even if both baskets miss, at most one heart is lost per wave. Co-op gives two players three hearts each. Golden apples on waves 8 and 16 can revive a partner. One survivor earns a reply for both. The game runs without camera access. Messages stay in the browser.

Use A and D to move, W to jump for an early catch, and S to shield. The matching arrow keys control the right basket. Either set works in Solo. Press S or the down arrow or select Shield from the countdown onward. Protection lasts until a missed apple or bomb would cost a heart, then covers the rest of that wave for both baskets. Each basket gets one charge per eight-wave stage. Use P to pause. Touchscreens support dragging on each side. Mouse and trackpad movements, clicks, and drags never steer a basket.

## What learns from what

- **Topic classifier.** The rows of `intents.json` are illustrative English and Chinese messages labeled by subject. A multinomial logistic regression model learns to distinguish 48 topics. Training uses sparse word features, English word pairs and letter fragments, and short sequences of Chinese characters.
- **Voice classifier.** The source dialogue in `dialogue.json` comes from the three supplied Project King character profiles, with some Chinese translations. The three `*-lines.json` files contain new bilingual writing samples based on those profiles. A separate logistic regression model learns to distinguish Mori, Lumen and Elio from vocabulary, sentence length, punctuation and phrasing. Both models are trained by stochastic gradient descent with a fixed seed.
- **Reply selection.** The reader scores the incoming message and its clauses. The app limits replies to the chosen character and subject. It ranks eligible passages by the voice model’s score margin over the two other speakers and avoids recent repeats. A short second passage may address another topic. Explicit boundaries and certain story facts take priority. The model does not generate arbitrary prose or learn from visitors. Its job is to select and combine prepared writing in character. Obscure or ambiguous questions can still be misclassified. For weak matches the character can ask for clarification.
- **Continuity.** Each character has a separate thread and can refer to an explicitly introduced name. The latest 20 exchanges per character are kept in tab-scoped session storage. Drafts also stay in the current tab when switching characters or retrying a round.

## Edit and retrain

Each response row is an English and Simplified Chinese pair. Keep at least two pairs per character and topic, plus a `default` response. Add new examples in the same language as the input you expect. Never use real private letters as training examples without consent. Edit the Christmas wishes and postscripts in `dist/assets/apple-exchange.js` and the explicit canon rules in `dist/assets/letters/reply.js`.

From the site root, using Node.js 24, run

```sh
node training/train.mjs
node training/check.mjs
```

The first command writes the browser bundle at `dist/assets/letters/model.js`. The second checks English and Chinese messages, role separation, fixed relationships, and short follow-ups. The 46 topic cases differ from the training strings and were used during development. Passing this regression suite does not estimate performance on unseen visitors. The style ranker scores known passages, so its choices are a writing preference, not a claim of human-level personality recognition.

The source examples were written for this project with AI assistance using the creator’s profiles of Mori, Lumen and Elio. No language model API or fine-tuned generative model is required.

## Gameplay checks

Run `node tests/orchard.cjs` from the project root to exercise all three modes, including jumps, shields, gold, shared hearts, revivals, one-heart wins, and losses at different frame rates.
