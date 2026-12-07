/*
================================================================================
 js/rules/cards.js : what card effects do + drawing a card
--------------------------------------------------------------------------------
 Card texts live in data/cards.js; this file holds what each `effect` name
 actually does.
 Used by: rules/turn.js (land on a wish space), tools/sim.mjs (checks names).

 CONSTANTS
   EFFECTS   {name: async (p, card) => resultText}
     Each effect takes p = the player who drew, card = the card object (uses
     card.amount where needed), changes the state, and returns a short text for
     the log ('' = nothing to add).
       gainCash              p gets $amount.
       fineToPot             p pays $amount into the Fountain pot.
       gainTokens            p gets amount tokens.
       loseTokens            p loses up to amount tokens.
       payEachRival          p pays $amount to every other player still in.
       collectFromEachRival  every other player still in pays p $amount.
       feePerPlot            p pays $amount × plots owned into the pot.
       walkToPayday          p walks to Payday Corner (collects PAYDAY).
       copComes              the cop jumps to p and inspects (not in the Back Alley).
       lawyerCard            p gets a Lawyer card.
       copSkips              the cop skips its next move.
       goToCells             straight to the cells, unless p uses a Lawyer card.
       luckyNight            p's next casino win pays double.
       nearestCasino         p walks to the next casino ahead and lands there.
       walkToAlley           p walks to the Back Alley.

 FUNCTIONS
   drawCard(p, deck)
     Takes:   p = the player on the wish space; deck = deck index.
     Returns: Promise, resolves after the effect.
     Effect:  reshuffles the deck if it is empty, takes the top card, shows
              it (say + ask "Flip it"), runs its effect, logs
              "<name> · <card text> (<result>)". An unknown effect name only
              prints a console warning.
================================================================================
*/

import { G, log, alive, owned } from '../state.js';
import { SPACES, N, GO, ALLEY } from '../data/board.js';
import { DECKS } from '../data/cards.js';
import { view } from '../view.js';
import { ask, say, sleep } from '../io.js';
import { shuffle } from '../rng.js';
import { pay } from './money.js';
import { walkTo, toJail } from './moves.js';
import { inspect } from './police.js';
import { land } from './turn.js';

// Each effect gets (player, card) and returns a short result for the log ('' = nothing to add).
export const EFFECTS = {
  gainCash: async (p, c) => { p.cash += c.amount; return `+$${c.amount}`; },
  fineToPot: async (p, c) => { pay(p, c.amount, 'pot'); return `−$${c.amount} to the Fountain`; },
  gainTokens: async (p, c) => { p.tokens += c.amount; return `+${c.amount} tokens`; },
  loseTokens: async (p, c) => {
    const l = Math.min(c.amount, p.tokens);
    p.tokens -= l;
    return `−${l} tokens`;
  },
  payEachRival: async (p, c) => {
    let n = 0;
    for (const q of alive()) if (q !== p) { pay(p, c.amount, q); n++; }
    return `paid $${c.amount} × ${n}`;
  },
  collectFromEachRival: async (p, c) => {
    let n = 0;
    for (const q of alive()) if (q !== p) { pay(q, c.amount, p); n++; }
    return `+$${c.amount} × ${n}`;
  },
  feePerPlot: async (p, c) => {
    const k = owned(p).length;
    if (k) pay(p, c.amount * k, 'pot');
    return k ? `−$${c.amount * k} (${k} plots)` : 'you own nothing, phew';
  },
  walkToPayday: async p => { await walkTo(p, GO); return 'collected payday'; },
  copComes: async p => {
    G.police = p.pos;
    view.render();
    await sleep(300);
    if (p.pos !== ALLEY) await inspect(p);
    return 'inspection';
  },
  lawyerCard: async p => { p.lawyer++; return 'Lawyer card (cancels one inspection)'; },
  copSkips: async () => { G.policeSkip = true; return 'police skips its next move'; },
  goToCells: async p => {
    if (p.lawyer) { p.lawyer--; return 'your lawyer got you off'; }
    await toJail(p);
    return 'straight to the cells';
  },
  luckyNight: async p => { p.lucky = true; return 'next win ×2'; },
  nearestCasino: async p => {
    let i = p.pos;
    do i = (i + 1) % N; while (SPACES[i].type !== 'casino');
    await walkTo(p, i);
    await land(p);
    return '';
  },
  walkToAlley: async p => { await walkTo(p, ALLEY); return 'safe from the cop here'; },
};

export async function drawCard(p, deck) {
  if (!G.decks[deck].length) G.decks[deck] = shuffle(DECKS[deck].cards);
  const c = G.decks[deck].pop();
  say(c.text, { tone: c.good });
  await ask(p, {
    title: DECKS[deck].name, text: c.text, tone: c.good,
    options: [{ id: 'ok', label: 'Flip it', primary: 1 }],
  }, () => ({ id: 'ok' }));
  const effect = EFFECTS[c.effect];
  if (!effect) console.warn(`Card "${c.text}" has unknown effect "${c.effect}"`);
  const r = effect ? await effect(p, c) : '';
  log(p, `${p.name} · ${c.text}${r ? ` (${r})` : ''}`);
  view.render();
}
