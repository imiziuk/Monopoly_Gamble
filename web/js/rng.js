/*
================================================================================
 js/rng.js : all game randomness (dice, card shuffles, bot moods, bribes)
--------------------------------------------------------------------------------
 Every random choice in the rules and bots goes through random() below. In the
 browser that is Math.random. Tests (tools/sim.mjs) and a future server can
 swap in a seeded generator, so the same seed always plays the same game.
 (The dice animation in ui/board.js uses Math.random directly on purpose: it is
 looks only and must not use up numbers from this sequence.)
 Used by: state.js, io.js, bots.js, rules/police.js, rules/cards.js, tools/sim.mjs.

 VARIABLES
   random   (let, exported)
     The current generator: a function with no arguments that returns a number
     in [0, 1). Starts as Math.random. Other files always see the current one.

 FUNCTIONS
   setRandom(fn)
     Takes:   fn = a generator like Math.random or seeded(42).
     Returns: nothing.
     Effect:  random becomes fn for every file.

   rand6()
     Takes:   nothing.
     Returns: a whole number 1..6 (one die).

   chance(p)
     Takes:   p = probability 0..1.
     Returns: true with probability p (e.g. chance(0.5) = coin flip).

   shuffle(list)
     Takes:   list = any array (not changed).
     Returns: a NEW array with the same items in random order (Fisher-Yates).

   seeded(seed)
     Takes:   seed = any integer.
     Returns: a generator function (same use as Math.random) that always gives
              the same sequence for the same seed (mulberry32 algorithm).
================================================================================
*/

export let random = Math.random;
export function setRandom(fn) { random = fn; }

export const rand6 = () => 1 + Math.floor(random() * 6);
export const chance = p => random() < p;

export function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function seeded(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
