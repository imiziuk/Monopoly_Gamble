/*
================================================================================
 js/rules/moves.js : moving pawns around the ring
--------------------------------------------------------------------------------
 Used by: rules/turn.js, police.js, cards.js.

 FUNCTIONS
   step(p, dir)
     Takes:   p = a player; dir = 1 (clockwise) or -1 (back).
     Returns: Promise, resolves after a 0.17 s pause.
     Effect:  moves p one space (wraps around). Moving forward onto Payday
              Corner pays PAYDAY (and logs it). Calls view.render().

   walkTo(p, idx)
     Takes:   p = a player; idx = target space index.
     Returns: Promise, resolves when p stands on idx.
     Effect:  step(p, 1) until there, so passing Payday Corner pays as usual.
              Does NOT run what the target space does (call land() for that).

   toJail(p)
     Takes:   p = a player.
     Returns: Promise, resolves after a 0.4 s pause.
     Effect:  p goes straight to the cells (no Payday), p.jail = JAIL_TURNS,
              log line, view.render().
================================================================================
*/

import { log } from '../state.js';
import { N, GO, JAIL } from '../data/board.js';
import { PAYDAY, JAIL_TURNS } from '../config.js';
import { view } from '../view.js';
import { sleep } from '../io.js';

// One space forward (dir = 1) or back (dir = -1). Passing Payday Corner pays.
export async function step(p, dir) {
  p.pos = (p.pos + dir + N) % N;
  if (dir > 0 && p.pos === GO) {
    p.cash += PAYDAY;
    log(p, `${p.name} passes Payday Corner: +$${PAYDAY}`);
  }
  view.render();
  await sleep(170);
}

export async function walkTo(p, idx) {
  while (p.pos !== idx) await step(p, 1);
}

export async function toJail(p) {
  p.pos = JAIL;
  p.jail = JAIL_TURNS;
  view.render();
  log(p, `${p.name} is locked in the Precinct Cells for ${JAIL_TURNS} turns`);
  await sleep(400);
}
