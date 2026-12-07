/*
================================================================================
 js/io.js : waiting and deciding (pauses, dice rolls, questions to players)
--------------------------------------------------------------------------------
 Everything in the rules that waits goes through this file. ask() is the seam
 for online play: today a human answers by clicking (the UI calls answer()) and
 a bot answers with a function from bots.js. Online, answer() would be called
 when that player's message arrives at the server.
 Used by: rules/*, ui/board.js (sleep), ui/panels.js (answer), ui/screens.js
 (speed), tools/sim.mjs.

 VARIABLES
   speed    (let, exported)  pause multiplier: 1 normal, 0.35 fast, 2 slow,
                             0 = no pauses at all (tests).
   gameId   (let, exported)  number of the current game. Every new or stopped
                             game gets a new number; code still running for an
                             older number stops at its next pause.
   pending  (private)        {res} = the human answer we are waiting for, or null.

 FUNCTIONS
   setSpeed(s)
     Takes:   s = new speed.   Returns: nothing.

   newGameId()
     Takes:   nothing.
     Returns: the new game number.
     Effect:  forgets any human answer we were waiting for, gameId + 1.

   sleep(ms)
     Takes:   ms = milliseconds at normal speed.
     Returns: a Promise that resolves after ms × speed. If the game is stopped
              or replaced meanwhile it NEVER resolves, so the old game's code
              simply ends there. With speed 0 it resolves at once.

   say(text, opts = {})
     Takes:   text = the message; opts.chip = short tag shown first
              (e.g. "COP CALLS 4"); opts.tone = true (good) / false (bad).
     Returns: nothing.
     Effect:  G.msg = {text, ...opts}, then view.msg().

   roll(n, {police} = {})
     Takes:   n = number of dice; police = true for the cop's die.
     Returns: Promise of an array of n values 1..6 (from rng.js).
     Effect:  waits for view.dice() to animate them, then G.dice = values,
              G.policeDie = police.

   ask(p, q, bot)
     Takes:   p = the player who must answer.
              q = the question: {
                    title, text,
                    options: [{id, label, sub?, primary?, dis?, useN?}],
                             dis = disabled (can't be picked),
                             primary = the default button,
                             useN = the option uses the number below
                    number?: {min, max, value, label, unit?}  a number to pick
                             (tokens to buy, bet size...); unit = $ per 1
                    tone?:   true / false = good / bad card }
              bot = function returning the bot's answer {id, n?}.
     Returns: Promise of the answer {id, n}.
     Effect:  G.ui = {...q, who: p, bot: p.bot, n: number.value}, view.ask().
              Bot: answers after 0.7 s × speed (or at once at speed 0).
              Human: waits until answer() is called.

   answer(id, n)
     Takes:   id = chosen option id; n = chosen number (only for questions
              with a number; missing or invalid -> the current value).
     Returns: true if accepted, false if refused (no open human question, an id
              that was not offered, or a disabled option).
     Effect:  n is clamped to number.min..max, G.ui = null, view.ask(), and
              the waiting ask() resolves with {id, n}.
================================================================================
*/

import { G } from './state.js';
import { view } from './view.js';
import { rand6 } from './rng.js';

export let speed = 1;
export function setSpeed(s) { speed = s; }

export let gameId = 0;
let pending = null;
export function newGameId() { pending = null; return ++gameId; }

export function sleep(ms) {
  if (!speed) return Promise.resolve();
  const my = gameId;
  return new Promise(r => setTimeout(() => { if (my === gameId) r(); }, ms * speed));
}

export function say(text, opts = {}) {
  G.msg = { text, ...opts };
  view.msg();
}

export async function roll(n, { police = false } = {}) {
  const vals = Array.from({ length: n }, rand6);
  await view.dice(vals, { police });
  G.dice = vals;
  G.policeDie = police;
  return vals;
}

export function ask(p, q, bot) {
  const my = gameId;
  return new Promise(res => {
    G.ui = { ...q, who: p, bot: p.bot };
    if (q.number) G.ui.n = q.number.value;
    view.ask();
    if (p.bot) {
      const go = () => { if (my !== gameId) return; G.ui = null; res(bot()); };
      if (speed) setTimeout(go, 700 * speed); else go();
    } else pending = { res };
  });
}

export function answer(id, n) {
  const u = G && G.ui;
  if (!pending || !u) return false;
  const opt = u.options.find(o => o.id === id);
  if (!opt || opt.dis) return false;
  if (u.number) {
    const v = n == null ? NaN : +n;
    n = Math.max(u.number.min, Math.min(u.number.max, Number.isFinite(v) ? Math.round(v) : u.n));
  }
  const r = pending.res;
  pending = null; G.ui = null;
  view.ask();
  r({ id, n });
  return true;
}
