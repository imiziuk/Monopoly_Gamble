/*
================================================================================
 js/ui/screens.js : setup form, end screen, header buttons, starting a game
--------------------------------------------------------------------------------
 Used by: js/main.js (buildSetup, wireHeader, showEnd as the view.over hook).

 CONSTANTS
   DEFAULT_SEATS  [[name, type] x 4] what the setup form shows at first:
                  You (human), Mira (bot), Dex (bot), Lou (empty seat).
                  type is 'human', 'bot' or 'off'.

 FUNCTIONS
   buildSetup()
     Takes:   nothing.
     Returns: nothing.
     Effect:  fills the setup form with one row per seat (name box pn<i> +
              type select pt<i>) and handles submit: collects the seats that
              are not 'off' as {name, bot, seat}, shows the error if fewer
              than 2, otherwise calls play().

   play(cfg)
     Takes:   cfg = {players: [{name, bot, seat}], rounds} (rounds 0 = until
              one player is left).
     Returns: nothing (the game keeps running in the background).
     Effect:  startGame(cfg) from the rules, clears the pawns and the space
              box, hides setup and end sections, shows the game area, draws
              everything once, then runGame() starts the turn loop.

   showEnd()
     Takes:   nothing (reads G).
     Returns: nothing.
     Effect:  fills the end section with the standings (players still in
              first, then by net worth; broke players marked) and shows it.
              Used as the view.over hook, so the rules call it when a game ends.

   wireHeader()
     Takes:   nothing.
     Returns: nothing.
     Effect:  connects the header buttons:
                stopBtn  "Count up & end": stopGame() if a game is running and
                         the setup form is not open.
                newBtn   shows the setup form (the current game keeps going
                         until a new one starts).
                againBtn hides the end section, shows the setup form.
                speedBtn cycles speed normal (1) -> fast (0.35) -> slow (2).
================================================================================
*/

import { MAX_PLAYERS } from '../config.js';
import { G, standings, worth } from '../state.js';
import { startGame, runGame, stopGame } from '../rules/turn.js';
import { speed, setSpeed } from '../io.js';
import { view } from '../view.js';
import { esc, money } from '../format.js';
import { $, ui, INFO_HINT } from './dom.js';
import { drawDice } from './board.js';
import { drawAct } from './panels.js';

const DEFAULT_SEATS = [['You', 'human'], ['Mira', 'bot'], ['Dex', 'bot'], ['Lou', 'off']];

export function buildSetup() {
  $('prows').innerHTML = DEFAULT_SEATS.slice(0, MAX_PLAYERS).map((d, i) => `<p>Seat ${i + 1}:
    <input id="pn${i}" class="form-control form-control-sm d-inline-block w-auto" value="${esc(d[0])}" maxlength="12" aria-label="Player ${i + 1} name">
    <select id="pt${i}" class="form-select form-select-sm d-inline-block w-auto" aria-label="Player ${i + 1} type">
      <option value="human"${d[1] === 'human' ? ' selected' : ''}>Human</option>
      <option value="bot"${d[1] === 'bot' ? ' selected' : ''}>Bot</option>
      <option value="off"${d[1] === 'off' ? ' selected' : ''}>Empty seat</option>
    </select></p>`).join('');

  $('setupForm').addEventListener('submit', e => {
    e.preventDefault();
    const players = [];
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const t = $('pt' + i).value;
      if (t === 'off') continue;
      players.push({ name: $('pn' + i).value.trim() || `Player ${i + 1}`, bot: t === 'bot', seat: i });
    }
    if (players.length < 2) { $('setupErr').hidden = false; return; }
    $('setupErr').hidden = true;
    play({ players, rounds: +$('rounds').value });
  });
}

export function play(cfg) {
  startGame(cfg);
  $('pawns').innerHTML = '';
  ui.sel = null;
  $('info').innerHTML = INFO_HINT;
  $('endOv').hidden = true;
  $('setup').hidden = true;
  $('game').hidden = false;
  view.render();
  drawDice(G.dice);
  drawAct();
  runGame();
}

export function showEnd() {
  $('endTitle').textContent = `${standings()[0].name} owns the street`;
  $('rank').innerHTML = standings().map(p => `<li>#${p.id + 1} ${esc(p.name)}: ${p.out ? 'broke' : money(worth(p))}</li>`).join('');
  $('endOv').hidden = false;
}

export function wireHeader() {
  $('stopBtn').onclick = () => { if (!G || G.over || !$('setup').hidden) return; stopGame(); };
  $('newBtn').onclick = () => { $('setup').hidden = false; };
  if ($('againBtn')) $('againBtn').onclick = () => { $('endOv').hidden = true; $('setup').hidden = false; };
  $('speedBtn').onclick = () => {
    setSpeed(speed === 1 ? 0.35 : speed === 0.35 ? 2 : 1);
    $('speedBtn').textContent = 'Bot speed: ' + (speed === 1 ? 'normal' : speed < 1 ? 'fast' : 'slow');
  };
}
