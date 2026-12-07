/*
================================================================================
 js/rules/police.js : the cop (patrol, inspections, bribes, Police HQ)
--------------------------------------------------------------------------------
 Used by: rules/turn.js, rules/cards.js.

 FUNCTIONS
   inspect(p)
     Takes:   p = the player being stopped (skipped if out or already jailed).
     Returns: Promise, resolves when the inspection is over.
     Effect:  the cop calls a number 1..6 (G.call). p chooses:
                law    use a Lawyer card: inspection ends.
                bribe  pay BRIBE to the bank; 50% accepted (ends), else
                       straight to the cells.
                roll   roll one die twice; if the called number shows up,
                       toJail(p) ("weighted die").
              Disabled choices: bribe without BRIBE cash, law without a card.

   policeTurn()
     Takes:   nothing.
     Returns: Promise, resolves when the cop is done.
     Effect:  G.turn = -1 (shown as "Police"). If G.policeSkip: skip once
              (coffee break). Else roll the police die, walk that many spaces
              counter-clockwise, then inspect() every player standing there
              who is not in the cells (none at the Back Alley).

   policeHQ(p)
     Takes:   p = the player on Police HQ.
     Returns: Promise.
     Effect:  if p has TIPOFF cash and some rival is free and not in the Back
              Alley: ask whom to report (or keep quiet). Report: pay TIPOFF
              to the pot, the cop jumps to that rival, inspect(rival).
================================================================================
*/

import { G, log, alive } from '../state.js';
import { SPACES, N, ALLEY } from '../data/board.js';
import { BRIBE, TIPOFF, JAIL_TURNS } from '../config.js';
import { view } from '../view.js';
import { ask, say, roll, sleep } from '../io.js';
import { rand6, chance } from '../rng.js';
import { bots } from '../bots.js';
import { pay } from './money.js';
import { toJail } from './moves.js';

// The cop calls a number; p rolls one die twice. The number shows up = cells.
export async function inspect(p) {
  if (p.out || p.jail) return;
  const call = rand6();
  G.call = call;
  view.render();
  say('', { chip: `COP CALLS ${call}` });
  log(null, `Police stops ${p.name} and calls ${call}`);
  const a = await ask(p, {
    title: 'Police inspection',
    text: `The officer calls ${call}. Roll your die twice. If a ${call} shows up, your die is "weighted" and you spend ${JAIL_TURNS} turns in the cells.`,
    options: [
      { id: 'roll', label: 'Roll for the cop', primary: 1 },
      { id: 'bribe', label: `Bribe $${BRIBE}`, sub: '50% they take it', dis: p.cash < BRIBE },
      { id: 'law', label: 'Call your lawyer', sub: `${p.lawyer} card${p.lawyer === 1 ? '' : 's'}`, dis: !p.lawyer },
    ],
  }, () => bots.inspection(p));
  G.call = null;
  if (a.id === 'law') {
    p.lawyer--;
    log(p, `${p.name}'s lawyer ends the inspection`);
    say('Lawyer handled it');
    view.render();
    return;
  }
  if (a.id === 'bribe') {
    pay(p, BRIBE, null);
    if (chance(0.5)) {
      log(p, `${p.name} slips the cop $${BRIBE}. Accepted.`);
      say('Bribe accepted');
      view.render();
      return;
    }
    log(p, `${p.name} tries to bribe the cop. Refused!`);
    say('Bribe refused!');
    await sleep(500);
    await toJail(p);
    return;
  }
  const [r1] = await roll(1);
  say(`first roll ${r1}`, { chip: `CALL ${call}` });
  await sleep(350);
  const [r2] = await roll(1);
  const hit = r1 === call || r2 === call;
  log(p, `${p.name} rolls ${r1} and ${r2} for the cop: ${hit ? 'weighted die!' : 'clean'}`);
  say(hit ? `${r1}, ${r2}. Weighted die! To the cells.` : `${r1}, ${r2}. Clean. Move along.`);
  view.render();
  await sleep(500);
  if (hit) await toJail(p);
}

// End of each round: the cop rolls one die and walks against traffic.
export async function policeTurn() {
  G.turn = -1;
  view.render();
  if (G.policeSkip) {
    G.policeSkip = false;
    say('The cop is on a coffee break');
    log(null, 'Police skips its move (tip-off)');
    await sleep(700);
    return;
  }
  say('The cop walks the beat');
  const [d] = await roll(1, { police: true });
  log(null, `Police rolls ${d} and walks against traffic`);
  for (let k = 0; k < d; k++) {
    G.police = (G.police - 1 + N) % N;
    view.render();
    await sleep(200);
  }
  if (G.police === ALLEY) return;
  for (const p of alive().filter(q => q.pos === G.police && !q.jail)) await inspect(p);
}

// Police HQ space: pay to send the cop to a rival.
export async function policeHQ(p) {
  const rivals = alive().filter(q => q !== p && !q.jail && q.pos !== ALLEY);
  if (!rivals.length || p.cash < TIPOFF) { say('Police HQ. Nothing to report.'); return; }
  const a = await ask(p, {
    title: 'Police HQ',
    text: `Pay $${TIPOFF} to tip off the cop. They go straight to a rival and inspect them.`,
    options: [
      ...rivals.map(q => ({ id: 't' + q.id, label: `Report ${q.name}`, sub: `at ${SPACES[q.pos].name}` })),
      { id: 'no', label: 'Keep quiet', primary: 1 },
    ],
  }, () => bots.tipOff(p, rivals));
  if (a.id === 'no') return;
  const t = G.players[+a.id.slice(1)];
  pay(p, TIPOFF, 'pot');
  log(p, `${p.name} tips off the cop about ${t.name}`);
  G.police = t.pos;
  view.render();
  await sleep(400);
  await inspect(t);
}
