/*
================================================================================
 js/rules/money.js : paying, debt, going broke
--------------------------------------------------------------------------------
 Every payment in the game goes through pay(), so debt is always handled the
 same way.
 Used by: rules/turn.js, plots.js, police.js, cards.js.

 FUNCTIONS
   pay(p, amt, to)
     Takes:   p = the player who pays; amt = dollars;
              to = 'pot' (the Fountain pot), another player object, or
                   null (the bank: the money just disappears).
     Returns: nothing.
     Effect:  p.cash - amt; the receiver gets amt; then settle(p) in case p
              is now below $0.

   settle(p)
     Takes:   p = a player.
     Returns: nothing.
     Effect:  only if p.cash < 0 and p is not out yet:
              1. sells just enough tokens at DEBT_TOKEN_PRICE each,
              2. then sells plots back to the bank at half their plotValue
                 (ownership and level reset), one by one until cash >= 0,
              3. if still below $0: p.out = true, cash = 0 (broke, out of the game).
              Each step adds a log line.
================================================================================
*/

import { G, log, owned, plotValue } from '../state.js';
import { SPACES } from '../data/board.js';
import { DEBT_TOKEN_PRICE } from '../config.js';
import { money } from '../format.js';

// Player p pays amt. to = 'pot' (Fountain pot), another player, or null (the bank).
export function pay(p, amt, to) {
  p.cash -= amt;
  if (to === 'pot') G.pot += amt;
  else if (to && typeof to === 'object') to.cash += amt;
  settle(p);
}

// If p is in debt: dump tokens, then sell plots to the bank at half value. Still short = out.
export function settle(p) {
  if (p.out || p.cash >= 0) return;
  if (p.tokens > 0) {
    const k = Math.min(p.tokens, Math.ceil(-p.cash / DEBT_TOKEN_PRICE));
    p.tokens -= k;
    p.cash += k * DEBT_TOKEN_PRICE;
    log(p, `${p.name} dumps ${k} tokens at $${DEBT_TOKEN_PRICE} to cover debts`);
  }
  for (const i of owned(p)) {
    if (p.cash >= 0) break;
    const v = plotValue(i) / 2;
    G.owner[i] = null;
    G.level[i] = 0;
    p.cash += v;
    log(p, `${p.name} sells ${SPACES[i].name} to the bank for ${money(v)}`);
  }
  if (p.cash < 0) {
    p.out = true;
    p.cash = 0;
    log(p, `${p.name} goes broke and leaves the street`);
  }
}
