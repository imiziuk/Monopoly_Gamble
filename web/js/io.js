/*
================================================================================
 js/io.js : waiting and deciding (pauses, dice rolls, questions to players)
--------------------------------------------------------------------------------
 Everything in the rules that waits goes through this file. ask() is the seam
 for online play: on one screen a human answers by clicking (the UI calls
 answer()) and a bot answers with a function from bots.js. Online (net.on),
 a click is SENT to the server instead, and ask() resolves only when the server
 sends the move back, so every browser in the room uses the same answers in the
 same order (see game/consumers.py).
 Used by: rules/*, ui/board.js (sleep), ui/panels.js (answer), ui/screens.js
 (speed), online.js (net), tools/sim.mjs.

 VARIABLES
   speed    (let, exported)  pause multiplier: 1 normal, 0.35 fast, 2 slow,
                             0 = no pauses at all (tests).
   gameId   (let, exported)  number of the current game. Every new or stopped
                             game gets a new number; code still running for an
                             older number stops at its next pause.
   pending  (private)        {res} = the human answer we are waiting for, or null.
   net      (const, exported) online play; online.js fills it in:
              on       true in an online room
              me(p)    true if this browser plays player p
              send(m)  sends {player, id, n} to the server
              queue    moves from the server not used yet, oldest first
              waiter   the open human question's take() while it waits for a
                       move, else null
              onIdle   called when a human question has no move yet (the
                       game has caught up with the server)

   Online moves are used in queue order. A move for another player is skipped,
   a move {player, id: '__bot'} turns that player into a bot from then on, and
   an answer that was not offered is replaced by the default option, the same
   way in every browser (so a bad message cannot split the room).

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

              Online human: uses the next queued move for p if there is one,
              else shows the question and waits for net.feed().

   answer(id, n)
     Takes:   id = chosen option id; n = chosen number (only for questions
              with a number; missing or invalid -> the current value).
     Returns: true if accepted, false if refused (no open human question, an id
              that was not offered, or a disabled option; online also: not
              this browser's player, or already sent).
     Effect:  n is clamped to number.min..max, G.ui = null, view.ask(), and
              the waiting ask() resolves with {id, n}.
              Online: marks G.ui.sent, net.send({player, id, n}) and waits
              for the server to echo it back.

   feed(move)
     Takes:   move = {player, id, n} from the server, in seq order.
     Returns: nothing.   Effect: queues it and wakes the waiting question.

   pick(q, move)   (private)
     Takes:   the question and a move. Returns: a safe {id, n}: the move's id if
              it was offered and enabled, else the primary / first enabled
              option; n clamped like answer().
================================================================================
*/

import { G } from './state.js';
import { view } from './view.js';
import { rand6 } from './rng.js';

export let speed = 1;
export function setSpeed(s) { speed = s; }

export let gameId = 0;
let pending = null;
export const net = { on: false, me: () => false, send: null, queue: [], waiter: null, onIdle: null };
export function newGameId() { pending = null; net.waiter = null; return ++gameId; }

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

function clampN(q, n, fallback) {
  if (!q.number) return undefined;
  const v = n == null ? NaN : +n;
  return Math.max(q.number.min, Math.min(q.number.max, Number.isFinite(v) ? Math.round(v) : fallback));
}

function pick(q, mv) {
  const ok = q.options.filter(o => !o.dis);
  const opt = ok.find(o => o.id === mv.id) || ok.find(o => o.primary) || ok[0] || q.options[0];
  return { id: opt.id, n: clampN(q, mv.n, q.number && q.number.value) };
}

// Online: the answer for p from the queue, or undefined if it has not arrived yet.
function nextMove(p, q, bot) {
  while (net.queue.length) {
    const mv = net.queue.shift();
    if (mv.id === '__bot') {
      const who = G.players[mv.player];
      if (who) who.bot = true;
      if (who === p) return bot();
      continue;
    }
    if (mv.player === p.id) return pick(q, mv);
  }
  return undefined;
}

export function ask(p, q, bot) {
  const my = gameId;
  return new Promise(res => {
    if (net.on && !p.bot) {
      const take = () => {
        if (my !== gameId) return true;
        const a = nextMove(p, q, bot);
        if (a === undefined) return false;
        net.waiter = null;
        if (G.ui) { G.ui = null; view.ask(); }
        res(a);
        return true;
      };
      if (take()) return;
      G.ui = { ...q, who: p, bot: false };
      if (q.number) G.ui.n = q.number.value;
      net.waiter = take;
      view.ask();
      if (net.onIdle) net.onIdle();
      return;
    }
    G.ui = { ...q, who: p, bot: p.bot };
    if (q.number) G.ui.n = q.number.value;
    view.ask();
    if (p.bot) {
      const go = () => { if (my !== gameId) return; G.ui = null; res(bot()); };
      if (speed) setTimeout(go, 700 * speed); else go();
    } else pending = { res };
  });
}

export function feed(mv) {
  net.queue.push(mv);
  if (net.waiter) net.waiter();
}

export function answer(id, n) {
  const u = G && G.ui;
  if (!u || u.bot) return false;
  const opt = u.options.find(o => o.id === id);
  if (!opt || opt.dis) return false;
  n = clampN(u, n, u.n);
  if (net.on) {
    if (u.sent || !net.waiter || !net.me(u.who)) return false;
    u.sent = true;
    view.ask();
    net.send({ player: u.who.id, id, n: n === undefined ? null : n });
    return true;
  }
  if (!pending) return false;
  const r = pending.res;
  pending = null; G.ui = null;
  view.ask();
  r({ id, n });
  return true;
}
