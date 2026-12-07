/*
================================================================================
 js/ui/board.js : draws the round street, pawns, the cop, dice and status lines
--------------------------------------------------------------------------------
 Black and white only. Reads the game state G and draws it; never changes G.
 Used by: js/main.js (hooks render / msg / dice), ui/screens.js (drawDice).

 CONSTANTS
   GLYPH        {type: text} the symbol drawn inside each kind of space:
                go 'GO', booth '$→T' (Mint: money to tokens), exchange 'T→$',
                casino '♠', wish '?', jail '▥', hq 'HQ', tax 'TAX',
                fountain '≈', alley '◐'.
   FACES        ['⚀'..'⚅'] Unicode dice faces; FACES[v - 1] is the face for v.
   CX, CY       centre of the board in SVG units (the SVG is 600 x 600).
   R            radius of the circle the spaces sit on (240).
   PAWN_R       radius where pawns stand: just inside their space (R - 58).
   COP_R        radius where the cop stands: further in (R - 105).
   PAWN_OFFSET  [[dx, dy] x 4] small shifts so up to 4 pawns on one space
                do not cover each other. Index = player id.

 PRIVATE HELPERS
   ang(i)
     Takes:   i = space index 0..N-1.
     Returns: the angle of that space in radians (space 0 at the top, clockwise).
   pt(i, r = R)
     Takes:   i = space index, r = distance from the centre (default R).
     Returns: [x, y] SVG coordinates of that point.

 FUNCTIONS
   buildBoard(onPick)
     Takes:   onPick(i) = function called with the space index when a space is
              clicked (or Enter / Space pressed on it).
     Returns: nothing.
     Effect:  fills <svg id="svg"> once: two road edge circles, one circle per
              space with its glyph and price, an empty pawn layer, the cop.
              Element ids made here: tile<i>, own<i>, pr<i>, pawns, cop.

   drawBoard()
     Takes:   nothing (reads G and ui.sel).
     Returns: nothing.
     Effect:  updates the board to match G: owned plots get an outer ring and
              show "#<owner number>" + one ★ per renovation level instead of
              the price; the selected space gets a thick outline; pawns move
              (pawn = circle with the player number, drawn just inside its
              space, hidden when broke); the cop (black circle "COP") moves;
              the "Round ..." and "Turn: ..." lines are rewritten.

   drawMsg()
     Takes:   nothing (reads G.msg = {text, chip?, tone?}).
     Returns: nothing.
     Effect:  writes the message line under the dice. chip (e.g. "COP CALLS 4")
              is shown first in bold brackets; tone true/false adds
              "(good luck)" / "(bad luck)". All text is HTML-escaped.

   drawDice(vals, police = false)
     Takes:   vals = array of dice values 1..6; police = true for the cop's die.
     Returns: nothing.
     Effect:  shows the dice faces in the "dice" line ("police die" label first
              when police is true).

   animateDice(vals, {police} = {})
     Takes:   vals = the final values (already chosen by the rules), police flag.
     Returns: a Promise that resolves when the animation is done (~0.6 s at
              normal speed).
     Effect:  shows 7 random faces quickly, then the real values. The random
              faces use Math.random on purpose: they are looks only and must not
              change the game's random sequence (rng.js).
================================================================================
*/

import { SPACES, N } from '../data/board.js';
import { G, heat } from '../state.js';
import { esc, money } from '../format.js';
import { sleep } from '../io.js';
import { $, ui } from './dom.js';

const GLYPH = { booth: '$→T', exchange: 'T→$', casino: '♠', wish: '?', go: 'GO', jail: '▥', hq: 'HQ', tax: 'TAX', fountain: '≈', alley: '◐' };
const FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

const CX = 300, CY = 300, R = 240;
const ang = i => ((-90 + (i * 360) / N) * Math.PI) / 180;
const pt = (i, r = R) => [CX + r * Math.cos(ang(i)), CY + r * Math.sin(ang(i))];
const PAWN_R = R - 58, COP_R = R - 105;
const PAWN_OFFSET = [[-10, -10], [10, -10], [-10, 10], [10, 10]];

export function buildBoard(onPick) {
  let h = `<circle cx="${CX}" cy="${CY}" r="${R + 37}" fill="none" stroke="#000"/>
  <circle cx="${CX}" cy="${CY}" r="${R - 37}" fill="none" stroke="#000"/>`;
  SPACES.forEach((s, i) => {
    const [x, y] = pt(i);
    h += `<g class="space" data-i="${i}" tabindex="0" role="button" aria-label="${esc(s.name)}">
      <circle id="own${i}" cx="${x}" cy="${y}" r="31" fill="none" stroke="none" stroke-width="2"/>
      <circle id="tile${i}" cx="${x}" cy="${y}" r="25" fill="#fff" stroke="#000" stroke-width="1.5"/>
      <text x="${x}" y="${y + (s.price ? -2 : 4)}" text-anchor="middle" font-size="${GLYPH[s.type].length > 2 ? 10 : 14}">${GLYPH[s.type]}</text>
      ${s.price ? `<text id="pr${i}" x="${x}" y="${y + 12}" text-anchor="middle" font-size="9">$${s.price}</text>` : ''}
    </g>`;
  });
  h += `<g id="pawns"></g>
  <g id="cop"><circle r="14" fill="#000"/><text y="4" text-anchor="middle" font-size="9" fill="#fff">COP</text></g>`;
  const svg = $('svg');
  svg.innerHTML = h;
  svg.querySelectorAll('.space').forEach(g => {
    const pick = () => onPick(+g.dataset.i);
    g.addEventListener('click', pick);
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  });
}

export function drawBoard() {
  if (!G) return;
  SPACES.forEach((s, i) => {
    const o = G.owner[i];
    $('own' + i).setAttribute('stroke', o === null ? 'none' : '#000');
    $('tile' + i).setAttribute('stroke-width', i === ui.sel ? 4 : 1.5);
    const t = $('pr' + i);
    if (t) t.textContent = o === null ? '$' + s.price : `#${o + 1}${'★'.repeat(G.level[i])}`;
  });

  const pg = $('pawns');
  if (pg.childElementCount !== G.players.length) {
    pg.innerHTML = G.players.map(p => `<g id="pawn${p.id}"><circle r="9" fill="#fff" stroke="#000" stroke-width="1.5"/><text y="4" text-anchor="middle" font-size="11">${p.id + 1}</text></g>`).join('');
  }
  G.players.forEach(p => {
    const el = $('pawn' + p.id);
    el.style.display = p.out ? 'none' : '';
    const [x, y] = pt(p.pos, PAWN_R), [dx, dy] = PAWN_OFFSET[p.id];
    el.setAttribute('transform', `translate(${x + dx},${y + dy})`);
  });
  const [px, py] = pt(G.police, COP_R);
  $('cop').setAttribute('transform', `translate(${px},${py})`);

  const cur = G.turn >= 0 ? G.players[G.turn] : null;
  $('hubRound').textContent = `Round ${G.round}${G.maxRounds ? ' / ' + G.maxRounds : ''} · Fountain pot ${money(G.pot)}${heat() > 1 ? ` · rent heat ×${heat()}` : ''}`;
  $('hubWho').textContent = 'Turn: ' + (cur ? `#${cur.id + 1} ${cur.name}` : 'Police');
}

export function drawMsg() {
  const m = (G && G.msg) || {};
  const chip = m.chip ? `<b>[${esc(m.chip)}]</b> ` : '';
  const tone = m.tone === undefined ? '' : m.tone ? ' (good luck)' : ' (bad luck)';
  $('hubMsg').innerHTML = chip + esc((m.text || '') + tone);
}

export function drawDice(vals, police = false) {
  $('dice').innerHTML = (police ? '<small>police die</small> ' : '') + vals.map(v => FACES[v - 1]).join(' ');
}

export async function animateDice(vals, { police = false } = {}) {
  const face = () => 1 + Math.floor(Math.random() * 6);
  for (let f = 0; f < 7; f++) { drawDice(vals.map(face), police); await sleep(55); }
  drawDice(vals, police);
  await sleep(250);
}
