'use strict';
const assert = require('node:assert/strict');
const AppleRun = require('../dist/assets/orchard.js');

const fruit = drops => drops.find(d => d.kind === 'apple' || d.kind === 'gold');
const catchFruit = drops => fruit(drops).x;
// Aim as far from the apple as possible. A bomb here must not also cost a miss.
const miss = drops => fruit(drops).x < 0.5 ? 0.95 : 0.05;
const missAt = (...numbers) => (drops, n) => numbers.includes(n) ? miss(drops) : catchFruit(drops);

let runs = 0;
function play(fps, controls, seed = 47, mode = controls.length === 2 ? 'duo' : 'solo') {
  const label = mode + ', ' + fps + ' fps, seed ' + seed;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const game = new AppleRun(mode, random);
  if (mode === 'hands') assert.equal(game.lanes.length, 3, label);
  const lives = () => game.players.map(p => p.hearts);
  assert.deepEqual(lives(), controls.map(() => 3), label);
  assert.equal(game.waves.length, 24, label);
  const history = [lives()];
  let frame = 0, targets;
  function step() {
    assert.ok(++frame < fps * (game.waves.at(-1).at + 5), 'Run never finished: ' + label);
    game.tick(1 / fps, targets);
    if (mode === 'hands') assert.equal(game.players[0].hearts, game.players[1].hearts, label);
  }
  for (const [index, wave] of game.waves.entries()) {
    if (game.status !== 'playing') break;
    const n = index + 1;
    assert.ok(wave.at > wave.spawn && wave.at > game.time, label);
    assert.equal(wave.drops.length, controls.length, label);
    targets = wave.drops.map((drops, i) => {
      const apples = drops.filter(d => d.kind !== 'bomb');
      assert.equal(apples.length, 1, label);
      assert.equal(apples[0].kind, n === 8 || n === 16 ? 'gold' : 'apple', label);
      assert.ok(drops.every(d => d.x >= 0 && d.x <= 1), label);
      return controls[i](drops, n, game.players[i]);
    });
    // Change target immediately after the previous apple reaches the rim.
    while (game.status === 'playing' && game.time < wave.at) step();
    const now = lives();
    now.forEach((hp, i) => {
      assert.ok(Number.isInteger(hp) && hp >= 0 && hp <= 3, label);
      assert.ok(history.at(-1)[i] - hp <= 1, 'Double damage at wave ' + n + ': ' + label);
      if (mode === 'hands') assert.ok(hp - history.at(-1)[i] <= 1, 'Double heal at wave ' + n + ': ' + label);
    });
    history.push(now);
  }
  while (game.status === 'playing') step();
  assert.equal(game.status, lives().some(Boolean) ? 'won' : 'lost', label);
  const result = game.result();
  assert.equal(result.mode, mode, label);
  if (game.status === 'won') assert.equal(result.waves, 24, label);
  assert.equal(result.score, game.players.reduce((s, p) => s + p.score, 0), label);
  assert.equal(result.hearts, mode === 'hands' ? lives()[0] : lives().reduce((a, b) => a + b, 0), label);
  assert.deepEqual(result.players.map(p => [p.hearts, p.score, p.bestStreak]),
                   game.players.map(p => [p.hearts, p.score, p.bestStreak]), label);
  runs++;
  return { game, history, label };
}

for (const fps of [20, 60, 120]) {
  for (let seed = 1; seed <= 32; seed++) {
    for (const mode of ['solo', 'duo', 'hands']) {
      const controls = mode === 'solo' ? [catchFruit] : [catchFruit, catchFruit];
      const { game, label } = play(fps, controls, seed, mode);
      assert.equal(game.status, 'won', label);
      assert.equal(game.result().score, mode === 'solo' ? 24 : 48, label);
      for (const player of game.players) {
        assert.equal(player.score, 24, label);
        assert.equal(player.bestStreak, 24, label);
        assert.equal(player.hearts, 3, label);
      }
    }
  }
  const stay = (drops, n, player) => player.x;
  assert.equal(play(fps, [stay]).game.status, 'lost');
  assert.equal(play(fps, [stay, stay]).game.status, 'lost');
  assert.equal(play(fps, [miss, miss]).game.status, 'lost');
  const last = play(fps, [missAt(23, 24)]);
  assert.equal(last.game.status, 'won');
  assert.equal(last.game.result().hearts, 1);
  const out = play(fps, [missAt(22, 23, 24)]);
  assert.equal(out.game.status, 'lost');
  assert.deepEqual(out.history.slice(-3), [[2], [1], [0]]);
  const healing = play(fps, [missAt(2, 3)]);
  assert.deepEqual(healing.history[7], [1]);
  assert.deepEqual(healing.history[8], [2]);
  assert.deepEqual(healing.history[16], [3]);

  // The first bomb and the missed fruit are one mistake, even if the bomb lands early.
  let bombWave;
  const bombRun = play(fps, [(drops, n) => {
    const bomb = drops.find(d => d.kind === 'bomb' && d.at < fruit(drops).at) || drops.find(d => d.kind === 'bomb');
    if (!bombWave && bomb) { bombWave = n; return bomb.x; }
    return catchFruit(drops);
  }]);
  assert.ok(bombWave, 'Test needs a wave with a bomb');
  assert.deepEqual(bombRun.history[bombWave], [2]);

  // One person controls both baskets. A perfect hand cannot carry an idle one.
  const hands = (left, right) => play(fps, [left, right], 47, 'hands');
  assert.equal(hands(stay, catchFruit).game.status, 'lost');
  assert.equal(hands(catchFruit, stay).game.status, 'lost');
  const bothMiss = hands(miss, miss);
  assert.deepEqual(bothMiss.history, [[3, 3], [2, 2], [1, 1], [0, 0]]);
  assert.equal(bothMiss.game.status, 'lost');
  const shared = hands(missAt(2), missAt(3));
  assert.deepEqual(shared.history[7], [1, 1]);
  assert.deepEqual(shared.history[8], [2, 2]);
  assert.deepEqual(shared.history[16], [3, 3]);
  const noGold = hands(missAt(8, 16), missAt(8, 16));
  assert.deepEqual(noGold.history[8], [2, 2]);
  assert.deepEqual(noGold.history[16], [1, 1]);
  // With one heart left, either hand can catch gold to offset the other's miss.
  const splitGold = hands(missAt(2, 8), missAt(3, 16));
  assert.equal(splitGold.game.status, 'won');
  assert.deepEqual(splitGold.history[8], [1, 1]);
  assert.deepEqual(splitGold.history[16], [1, 1]);
  assert.equal(splitGold.game.result().score, 44);
  assert.equal(splitGold.game.result().hearts, 1);
  // An early bomb and the other hand's later miss still cost just one shared heart.
  const early = hands((drops, n) => {
    if (n !== 17) return catchFruit(drops);
    const bomb = drops.find(d => d.kind === 'bomb' && d.at < fruit(drops).at);
    assert.ok(bomb, 'Test needs an early bomb at wave 17');
    return bomb.x;
  }, (drops, n) => n === 17 ? fruit(drops).start : missAt(24)(drops, n));
  assert.equal(early.game.players[0].results[16], 'bomb');
  assert.equal(early.game.players[1].results[16], 'miss');
  assert.deepEqual(early.history[17], [2, 2]);
  assert.equal(early.game.status, 'won');
  assert.equal(early.game.result().hearts, 1);
  assert.equal(early.game.result().score, 45);

  // Either player can revive the other. The team can win with just one survivor.
  for (const i of [0, 1]) {
    const controls = [catchFruit, catchFruit];
    controls[i] = missAt(1, 2, 3);
    const rescue = play(fps, controls);
    assert.equal(rescue.history[7][i], 0);
    assert.equal(rescue.history[8][i], 1);
    assert.equal(rescue.history[8][1 - i], 3);
    assert.equal(rescue.game.status, 'won');
    controls[i] = missAt(22, 23, 24);
    const survivor = play(fps, controls);
    assert.equal(survivor.game.status, 'won');
    assert.equal(survivor.game.result().players[i].hearts, 0);
    assert.equal(survivor.game.result().hearts, 3);
  }
}
for (const mode of ['solo', 'hands', 'duo']) {
  for (const fps of [20, 60, 120]) {
    const game = new AppleRun(mode, () => .24);
    const tickUntil = (time, targets) => {
      while (game.time < time && game.status === 'playing') game.tick(1 / fps, targets);
    };
    // Practice jumps finish during the count-in, with the wave clock stopped.
    assert.ok(game.jump(0));
    game.move(.2, []);
    assert.ok(game.lift(game.players[0]) > 0);
    assert.equal(game.jump(0), false);
    game.move(.31, []);
    assert.equal(game.time, 0);
    assert.equal(game.lift(game.players[0]), 0);

    for (let i = 0; i < 24; i++) {
      const wave = game.waves[i];
      const side = i % game.players.length;
      if (i % 8 < game.players.length) {
        // Charges are independent, cover both sides and reset between stages.
        assert.ok(game.shield(side));
        assert.equal(game.shield(0), false);
        if (mode !== 'solo') assert.equal(game.shield(1), false);
        tickUntil(wave.at, wave.drops.map(miss));
        for (const p of game.players) {
          assert.equal(p.results[i], 'saved');
          assert.equal(p.hearts, 3);
        }
        assert.equal(game.shieldReady(side), false);
      } else {
        const target = wave.drops.map(catchFruit);
        tickUntil(wave.at - .29, target);
        assert.ok(game.jump(side));
        tickUntil(wave.at - .08, target);
        assert.ok(game.time < wave.at);
        assert.equal(game.players[side].results[i], fruit(wave.drops[side]).kind);
        const score = game.players[side].score;
        tickUntil(wave.at, target);
        assert.equal(game.players[side].score, score);
      }
    }
    assert.equal(game.status, 'won');
    assert.equal(game.shield(0), false);
    assert.equal(game.jump(0), false);
    runs++;

    // Arm before the first drop of each stage. Clean waves do not waste a
    // charge, and a second key press cannot silently spend a partner's turn.
    const team = new AppleRun(mode, () => .24);
    const split = mode !== 'solo';
    const advance = (until, targets) => {
      while (team.time < until && team.status === 'playing') team.tick(1 / fps, targets);
    };
    for (const [i, wave] of team.waves.entries()) {
      const slot = i % 8;
      if (!slot) {
        assert.ok(team.shieldReady(0));
        assert.ok(team.shield(0));
        if (split) assert.equal(team.shield(1), false);
      }
      const protectedMiss = slot === 2 || (slot === 3 && split);
      const targets = wave.drops.map(protectedMiss || slot === 4 ? miss : catchFruit);
      if (slot === 2 && split) assert.equal(team.shield(1), false);
      if (slot === 2 && i >= 8) {
        // One early bomb, then a clean miss on the other side at the rim.
        const bomb = wave.drops[0].find(d => d.kind === 'bomb' && d.at < wave.at);
        targets[0] = bomb.x;
        if (split) targets[1] = fruit(wave.drops[1]).start;
        advance(bomb.at, targets);
        assert.equal(team.players[0].results[i], 'saved');
        if (split) assert.equal(team.players[1].results[i], undefined);
      }
      if (slot === 3 && split) {
        assert.ok(team.shieldReady(1));
        assert.ok(team.shield(1));
      }
      advance(wave.at, targets);
      if (protectedMiss) {
        assert.equal(team.shieldReady(0), false);
        for (const p of team.players) {
          assert.equal(p.hearts, 3);
          assert.equal(p.results[i], 'saved');
        }
      }
      if (slot === 4) for (const p of team.players) assert.equal(p.hearts, 2);
    }
    assert.equal(team.status, 'won');
    runs++;
  }
}
console.log('Passed ' + runs + ' solo, two-hand and co-op runs at 20, 60 and 120 fps, including jumps, shields, shared hearts, last-heart wins, losses, bomb damage and revivals.');
