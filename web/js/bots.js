/*
================================================================================
 js/bots.js : how bots decide
--------------------------------------------------------------------------------
 Each function gets the facts a human would see on screen and returns the same
 kind of answer a button click gives: {id} or {id, n}. The rules pass these as
 the `bot` argument of ask() (io.js). Make bots smarter here without touching
 the rules. Random choices use random() from rng.js, so seeded games repeat.
 Used by: rules/turn.js, rules/plots.js, rules/police.js.

 CONSTANTS
   bots   object with one decision function per question:

   jail(p)                    In the cells.
     Returns: {id: 'bail'} if p has more than $500, else {id: 'wait'}.

   buyPlot(p, price)          Unowned plot for sale.
     Returns: {id: 'buy'} if $150 or more stays after paying, else {id: 'skip'}.

   renovate(p, cost)          Landed on own plot.
     Returns: {id: 'up'} if $200 or more stays after paying, else {id: 'no'}.

   buyTokens(p, price)        At a Mint; price = $ per token for p.
     Returns: {id: 'buy', n} to top up to 8 tokens while keeping $300
              (only when cash > $350 and tokens < 8), else {id: 'skip', n: 0}.

   sellTokens(p, rate)        At an Exchange; rate = $ per token for p.
     Returns: {id: 'sell', n} with enough tokens to get back to $200 when cash
              is under $200, or down to 8 tokens when holding more than 12;
              else {id: 'skip', n: 0}.

   casino(p, minBet, owner)   At a casino; owner = player or null (bank).
     Returns: not enough tokens -> 'cover' (rival's casino) or 'walk' (bank's);
              otherwise always 'play' at a rival's, 50% 'play' / 'walk' at the bank's.

   bet(p, minBet, max)        Placing a bet.
     Returns: {id: 'seven'} 10% of the time, else 'high' or 'low' 50/50;
              n = minBet or minBet + 1 (never above max).

   tipOff(p, rivals)          At Police HQ; rivals = players that can be reported.
     Returns: {id: 'no'} if p has under $300 or on a 50% coin flip; otherwise
              {id: 't<id>'} reporting the rival with the highest net worth.

   inspection(p)              Stopped by the cop.
     Returns: 'law' if p has a Lawyer card; else 'bribe' 35% of the time when
              cash > $450; else 'roll'.
================================================================================
*/

import { random } from './rng.js';
import { worth, plotValue } from './state.js';

export const bots = {
  // In the cells: pay bail only when rich.
  jail: p => ({ id: p.cash > 500 ? 'bail' : 'wait' }),

  // Unowned plot: buy if $150 stays in the pocket.
  buyPlot: (p, price) => ({ id: p.cash - price >= 150 ? 'buy' : 'skip' }),

  // Own plot: renovate if $200 stays in the pocket.
  renovate: (p, cost) => ({ id: p.cash - cost >= 200 ? 'up' : 'no' }),

  // Mint: top up to 8 tokens while keeping $300.
  buyTokens: (p, price) => {
    const want = p.cash > 350 && p.tokens < 8 ? Math.min(8 - p.tokens, Math.floor((p.cash - 300) / price)) : 0;
    return { id: want > 0 ? 'buy' : 'skip', n: want };
  },

  // Exchange: sell to get back to $200, or trim a big token pile down to 8.
  sellTokens: (p, rate) => {
    let k = 0;
    if (p.cash < 200) k = Math.min(p.tokens, Math.ceil((200 - p.cash) / rate));
    else if (p.tokens > 12) k = p.tokens - 8;
    return { id: k ? 'sell' : 'skip', n: k };
  },

  // Casino: at a rival's house sometimes bet a deed (12%), else play if possible;
  // coin flip at the bank's.
  casino: (p, minBet, owner, canDeed) => {
    if (canDeed && random() < 0.12) return { id: 'deed' };
    return { id: p.tokens < minBet ? (owner ? 'cover' : 'walk') : (owner || random() < 0.5) ? 'play' : 'walk' };
  },

  // Deed bet: stake the cheapest plot.
  deedStake: (p, mine) => ({ id: 'd' + mine.slice().sort((a, b) => plotValue(a) - plotValue(b))[0] }),

  // Buy out a rival's plot only if $400 stays in the pocket.
  buyOut: (p, cost) => ({ id: p.cash - cost >= 400 ? 'buyout' : 'no' }),

  // Bet: 10% Seven, else High/Low; the minimum or one more token.
  bet: (p, minBet, max) => ({
    id: random() < 0.1 ? 'seven' : random() < 0.5 ? 'high' : 'low',
    n: Math.min(max, minBet + Math.floor(random() * 2)),
  }),

  // Police HQ: half the time (when rich) report the richest rival.
  tipOff: (p, rivals) => {
    if (p.cash < 300 || random() < 0.5) return { id: 'no' };
    const target = rivals.slice().sort((x, y) => worth(y) - worth(x))[0];
    return { id: 't' + target.id };
  },

  // Inspection: lawyer first, sometimes a bribe when rich, else roll.
  inspection: p => ({ id: p.lawyer ? 'law' : p.cash > 450 && random() < 0.35 ? 'bribe' : 'roll' }),
};
