/*
================================================================================
 js/state.js : the game state G and read-only questions about it
--------------------------------------------------------------------------------
 G is plain data (no page elements, no functions), so a server can save it as
 JSON in the database or send it to players over a socket.
 Used by: everything in rules/, io.js, bots.js, ui/*, tools/sim.mjs.

 VARIABLES
   G   (let, exported)
     The current game, or null before the first game. Other files always see the
     newest value after setGame(). Fields:
       players[]   one per seat, in turn order:
                     id      0..3, index in players (shown as #id+1)
                     seat    setup row it came from
                     name    text typed in setup
                     bot     true = a bot answers its questions
                     cash    dollars
                     tokens  casino tokens
                     pos     space index 0..23
                     jail    turns left in the cells (0 = free)
                     lawyer  Lawyer cards held (each cancels one inspection)
                     lucky   true = next casino win pays double
                     out     true = broke, skipped from now on
       owner[i]    player id that owns space i, or null (bank)
       level[i]    renovation level 0..3 of space i
       police      space index of the cop
       policeSkip  true = the cop skips its next move
       pot         Fountain pot (taxes, fines, bail, tip-offs)
       round       current round, starts at 1
       maxRounds   0 = play until one player is left, else the round limit
       turn        index of the player moving now; -1 = police turn
       log[]       {r: round, txt} newest first, at most 80
       decks[]     remaining cards of each deck (see data/cards.js)
       over        true once the game has ended
       dice        last roll, e.g. [3, 4];  policeDie: was it the cop's die
       ui          the open question (see io.js ask()) or null
       call        number the cop called in the current inspection, or null
       msg         {text, chip?, tone?} the big message of the moment, or null

 FUNCTIONS
   setGame(game)
     Takes:   game = a state object (from createGame).   Returns: nothing.
     Effect:  G becomes game.

   createGame({players, rounds})
     Takes:   players = [{name, bot, seat}] in turn order; rounds = 0 or a limit.
     Returns: a fresh state object (see fields above): everyone on Payday Corner
              with START_CASH and START_TOKENS, cop at Police HQ, decks shuffled.
     Effect:  none (call setGame with the result).

   alive()          Returns: array of players who are not out.
   owned(p)         Takes: a player. Returns: array of space indexes p owns.
   ownerOf(i)       Takes: space index. Returns: the owning player object, or null.
   plotValue(i)     Takes: space index. Returns: price × (1 + level / 2).
   worth(p)         Takes: a player. Returns: net worth =
                    cash + tokens × TOKEN_SELL + plotValue of every owned plot.
   heat()           Returns: the rent multiplier from time:
                    1 + floor(round / HEAT_EVERY) × HEAT_STEP.
   rent(i, lv)      Takes: space index, level (default = its current level).
                    Returns: rent of a Mint/Exchange (20% of price) or cover of a
                    casino (its cover), × LEVEL_MULT[lv], × 2 if the owner has a
                    set (SET_SIZE plots of that kind), × heat(), rounded to $5.
   minBet(i)        Takes: space index. Returns: casino minimum bet in tokens:
                    1 at a bank casino, else 2 + 2 × level.
   standings()      Returns: players sorted: still in first, then by worth.
   log(p, txt)      Takes: p = player or null (police / system), txt = the line.
                    Returns: nothing. Effect: adds {r, txt} to the front of
                    G.log (keeps 80) and calls view.log().
                    (p is kept in the signature so callers read naturally.)
================================================================================
*/

import { SPACES, N, GO, HQ } from './data/board.js';
import { DECKS } from './data/cards.js';
import { START_CASH, START_TOKENS, TOKEN_SELL, LEVEL_MULT, SET_SIZE, HEAT_EVERY, HEAT_STEP } from './config.js';
import { shuffle } from './rng.js';
import { view } from './view.js';

export let G = null;
export function setGame(game) { G = game; }

export function createGame({ players, rounds }) {
  return {
    players: players.map((p, i) => ({
      ...p, id: i,
      cash: START_CASH, tokens: START_TOKENS, pos: GO,
      jail: 0, lawyer: 0, lucky: false, out: false,
    })),
    owner: Array(N).fill(null),
    level: Array(N).fill(0),
    police: HQ, policeSkip: false,
    pot: 0,
    round: 1, maxRounds: rounds,
    turn: 0,
    log: [],
    decks: DECKS.map(d => shuffle(d.cards)),
    over: false,
    dice: [3, 4], policeDie: false,
    ui: null,
    call: null,
    msg: null,
  };
}

export const alive = () => G.players.filter(p => !p.out);
export const owned = p => G.owner.map((o, i) => (o === p.id ? i : -1)).filter(i => i >= 0);
export const ownerOf = i => (G.owner[i] === null ? null : G.players[G.owner[i]]);
export const plotValue = i => SPACES[i].price * (1 + G.level[i] / 2);
export const worth = p => p.cash + p.tokens * TOKEN_SELL + owned(p).reduce((s, i) => s + plotValue(i), 0);

export const heat = () => 1 + Math.floor(((G && G.round) || 1) / HEAT_EVERY) * HEAT_STEP;

export function rent(i, lv = G.level[i]) {
  const s = SPACES[i], o = G.owner[i];
  const base = s.type === 'casino' ? s.cover : s.price * 0.2;
  const ownsSet = o !== null && G.owner.filter((x, j) => x === o && SPACES[j].type === s.type).length >= SET_SIZE;
  return Math.round((base * LEVEL_MULT[lv] * (ownsSet ? 2 : 1) * heat()) / 5) * 5;
}

export const minBet = i => (G.owner[i] === null ? 1 : 2 + 2 * G.level[i]);

export const standings = () => G.players.slice().sort((a, b) => a.out - b.out || worth(b) - worth(a));

export function log(p, txt) {
  G.log.unshift({ r: G.round, txt });
  if (G.log.length > 80) G.log.pop();
  view.log();
}
