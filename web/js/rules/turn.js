/*
================================================================================
 js/rules/turn.js : the game loop (rounds, turns, landing on a space)
--------------------------------------------------------------------------------
 Order of play: each round every player who is not out takes a turn, then the
 cop moves. The game ends when one player is left, when the round limit is
 reached, or when stopGame() is called.
 Used by: ui/screens.js (start / run / stop), rules/cards.js (land),
 tools/sim.mjs.

 FUNCTIONS
   startGame(cfg)
     Takes:   cfg = {players: [{name, bot, seat}], rounds} (rounds 0 = until
              one player is left).
     Returns: nothing.
     Effect:  new game number (old game code stops), G = createGame(cfg),
              first log line. Call runGame() next.

   stopGame()
     Takes:   nothing.
     Returns: nothing.
     Effect:  "Count up & end": new game number (the running game stops),
              G.over = true, clears the open question, view.over().

   runGame()
     Takes:   nothing (plays G).
     Returns: Promise, resolves when the game ends (or never, if a newer game
              replaced it).
     Effect:  loops rounds: takeTurn() for each player who is not out, ends at
              one player left; then policeTurn(); ends at maxRounds; else
              round + 1. At the end calls view.over().

   takeTurn(p)            (private)
     Takes:   p = the player whose turn it is.
     Returns: Promise, resolves when the turn is over.
     Effect:  in the cells: ask wait (jail - 1, turn over) or pay BAIL and go on.
              Then ask to roll, roll 2 dice, step that many spaces. If the cop
              stands there (and it is not the Back Alley): inspect(p); if that
              jails p, the turn ends. Otherwise land(p). Then endTurn(p).

   endTurn(p)             (private)
     Takes:   p.          Returns: Promise.
     Effect:  asks "End turn" (bots answer at once) so humans can look first.

   land(p)
     Takes:   p = the player; uses the space under p (p.pos).
     Returns: Promise, resolves when the space is done.
     Effect:  view.focus(space), then by type:
                go / jail / alley  message only
                tax                pay TAX to the pot
                fountain           take the whole pot
                wish               drawCard(p, deck)   (rules/cards.js)
                hq                 policeHQ(p)          (rules/police.js)
                plots              plot(p, i)           (rules/plots.js)
================================================================================
*/

import { G, setGame, createGame, alive, log } from '../state.js';
import { SPACES, ALLEY } from '../data/board.js';
import { BAIL, TAX } from '../config.js';
import { money } from '../format.js';
import { view } from '../view.js';
import { ask, say, roll, sleep, gameId, newGameId } from '../io.js';
import { bots } from '../bots.js';
import { pay } from './money.js';
import { step } from './moves.js';
import { plot } from './plots.js';
import { inspect, policeTurn, policeHQ } from './police.js';
import { drawCard } from './cards.js';

// cfg = {players: [{name, bot, seat}], rounds}. Makes the new state; call runGame() next.
export function startGame(cfg) {
  newGameId();
  setGame(createGame(cfg));
  log(null, 'The street opens. The cop is at Police HQ.');
}

// "Count up & end": stop now, highest net worth wins.
export function stopGame() {
  newGameId();
  G.over = true;
  G.ui = null;
  view.ask();
  view.over();
}

// Plays rounds until the game is over. Resolves when it ends (or a newer game replaces it).
export async function runGame() {
  const my = gameId;
  while (my === gameId && !G.over) {
    for (let i = 0; i < G.players.length; i++) {
      if (my !== gameId) return;
      const p = G.players[i];
      if (p.out) continue;
      G.turn = i;
      view.render();
      await takeTurn(p);
      if (my !== gameId) return;
      if (alive().length <= 1) { G.over = true; break; }
    }
    if (G.over || my !== gameId) break;
    await policeTurn();
    if (my !== gameId) return;
    if (G.maxRounds && G.round >= G.maxRounds) { G.over = true; break; }
    G.round++;
    view.render();
  }
  if (my === gameId) view.over();
}

async function takeTurn(p) {
  say(`${p.name}'s turn`);
  if (p.jail > 0) {
    const a = await ask(p, {
      title: 'In the cells',
      text: `${p.jail} turn${p.jail > 1 ? 's' : ''} left in the Precinct Cells.`,
      options: [
        { id: 'wait', label: 'Wait it out', sub: 'skip this turn' },
        { id: 'bail', label: `Pay bail $${BAIL}`, sub: 'walk out and roll', dis: p.cash < BAIL },
      ],
    }, () => bots.jail(p));
    if (a.id === 'wait') {
      p.jail--;
      log(p, `${p.name} waits in the cells (${p.jail} left)`);
      view.render();
      await sleep(300);
      return;
    }
    pay(p, BAIL, 'pot');
    p.jail = 0;
    log(p, `${p.name} posts $${BAIL} bail`);
    view.render();
  }
  await ask(p, {
    title: 'Your move', text: 'Roll two dice and walk clockwise.',
    options: [{ id: 'roll', label: 'Roll dice', primary: 1 }],
  }, () => ({ id: 'roll' }));
  const [a, b] = await roll(2);
  say(`${p.name} rolled ${a + b}`);
  log(p, `${p.name} rolls ${a}+${b}`);
  for (let k = 0; k < a + b; k++) await step(p, 1);
  if (p.out) return;
  if (G.police === p.pos && p.pos !== ALLEY) {
    await inspect(p);
    if (p.jail || p.out) { await endTurn(p); return; }
  }
  await land(p);
  await endTurn(p);
}

async function endTurn(p) {
  if (p.out) return;
  view.render();
  await ask(p, {
    title: 'Done?', text: 'Pass the dice to the next player.',
    options: [{ id: 'end', label: 'End turn', primary: 1 }],
  }, () => ({ id: 'end' }));
}

// What the space under p does.
export async function land(p) {
  const i = p.pos, s = SPACES[i];
  view.focus(i);
  switch (s.type) {
    case 'go': say('Payday Corner'); return;
    case 'jail': say('Just visiting the cells'); return;
    case 'alley': say("Back Alley: out of the cop's sight"); return;
    case 'tax':
      pay(p, TAX, 'pot');
      log(p, `${p.name} pays $${TAX} Street Tax (Fountain pot ${money(G.pot)})`);
      say(`Street Tax −$${TAX}`);
      return;
    case 'fountain': {
      const g = G.pot;
      G.pot = 0;
      p.cash += g;
      log(p, g ? `${p.name} scoops the Fountain pot: +${money(g)}` : `${p.name} finds the Fountain empty`);
      say(g ? `Fountain pot +${money(g)}` : 'The Fountain is dry');
      return;
    }
    case 'wish': return drawCard(p, s.deck);
    case 'hq': return policeHQ(p);
    default: return plot(p, i); // booth (Mint) / exchange / casino
  }
}
