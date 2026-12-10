/*
================================================================================
 js/ui/panels.js : the side panel (players table, action box, space box, log)
--------------------------------------------------------------------------------
 Reads G and draws it as plain HTML. The ONLY way this file affects the game is
 answer() from io.js, called when a human clicks an answer button.
 Used by: js/main.js (hooks render / ask / log / focus), ui/screens.js.

 FUNCTIONS
   drawPlayers()
     Takes:   nothing (reads G.players, G.turn).
     Returns: nothing.
     Effect:  rewrites the players table: one row per player with ▶ for the
              current turn, number, name, cash, tokens, plots owned, net worth,
              and a status list (bot, cells N, lawyer ×N, lucky, broke).
              Row classes: "now" = current player, "out" = broke (see style.css).

   drawAct()
     Takes:   nothing (reads G.ui = the open question, see io.js ask()).
     Returns: nothing.
     Effect:  no question -> "Action" + a waiting line ("The cop is on the
              move…" during the police turn). Bot question -> the question plus
              "<name> is deciding…". Human question -> title, text, an optional
              number stepper (− value + with cost and max), and one button per
              option ("label (sub)", the primary one in bold, disabled ones
              greyed by the browser). Clicking a button calls
              answer(optionId, currentNumber). The primary button gets focus so
              Enter answers it. Buttons use Bootstrap classes (btn-dark for the
              primary one, btn-outline-dark for the rest).
              Online (net.on): another human's question -> "Waiting for <name>…"
              (the host also gets "Hand to a bot", net.handToBot(id)); after
              this browser answered -> "Sent, waiting for the server…".

   drawLog()
     Takes:   nothing (reads G.log, newest first).
     Returns: nothing.
     Effect:  rewrites the log box: one line "R<round> · <text>" per entry.

   drawInfo()
     Takes:   nothing (reads ui.sel and G).
     Returns: nothing.
     Effect:  if a space is selected, shows its number, name, what it does
              (numbers taken from config.js), and for plots: price, owner,
              level, current rent or cover, minimum bet, and whether the cop is
              standing there.
================================================================================
*/

import { SPACES } from '../data/board.js';
import { G, owned, worth, ownerOf, rent, minBet } from '../state.js';
import {
  PAYDAY, TIPOFF, TAX, BAIL, JAIL_TURNS, TOKEN_BUY, TOKEN_SELL, BOOTH_CUT, EXCH_CUT, TABLE_MAX, MAX_LEVEL, DEED_WIN,
} from '../config.js';
import { esc, money } from '../format.js';
import { answer, net } from '../io.js';
import { $, ui } from './dom.js';

export function drawPlayers() {
  const head = '<tr><th></th><th>#</th><th>Player</th><th>Cash</th><th>Tokens</th><th>Plots</th><th>Worth</th><th>Status</th></tr>';
  const rows = G.players.map((p, i) => {
    const status = [
      p.bot && 'bot', p.jail && `cells ${p.jail}`, p.lawyer && `lawyer ×${p.lawyer}`, p.lucky && 'lucky', p.out && 'broke',
    ].filter(Boolean).join(', ');
    const cls = [i === G.turn && 'now', p.out && 'out'].filter(Boolean).join(' ');
    return `<tr class="${cls}"><td>${i === G.turn ? '▶' : ''}</td><td>${p.id + 1}</td><td>${esc(p.name)}</td>
      <td>${money(p.cash)}</td><td>${p.tokens}</td><td>${owned(p).length}</td><td>${money(worth(p))}</td><td>${status}</td></tr>`;
  });
  $('players').innerHTML = head + rows.join('');
}

export function drawAct() {
  const el = $('act'), u = G && G.ui;
  if (!u) {
    el.innerHTML = `<h2>Action</h2><p>${G && G.turn < 0 ? 'The cop is on the move…' : '…'}</p>`;
    return;
  }
  const tone = u.tone === undefined ? '' : u.tone ? ' (good luck)' : ' (bad luck)';
  let h = `<h2>Action: #${u.who.id + 1} ${esc(u.who.name)}</h2><h3>${esc(u.title)}</h3><p>${esc(u.text + tone)}</p>`;
  if (u.bot) { el.innerHTML = h + `<p><i>${esc(u.who.name)} is deciding…</i></p>`; return; }
  if (net.on && !net.me(u.who)) {
    el.innerHTML = h + `<p><i>Waiting for #${u.who.id + 1} ${esc(u.who.name)}…</i></p>` + (net.host
      ? '<p><button type="button" id="toBot" class="btn btn-sm btn-outline-dark">Player left? Hand to a bot</button></p>' : '');
    if (net.host) $('toBot').onclick = () => net.handToBot(u.who.id);
    return;
  }
  if (u.sent) { el.innerHTML = h + '<p><i>Sent, waiting for the server…</i></p>'; return; }
  const btn = 'btn btn-sm btn-outline-dark';
  if (u.number) {
    const nb = u.number;
    h += `<p><button type="button" class="${btn}" id="nMinus" aria-label="fewer">−</button> <output id="nVal">${u.n}</output>
      <button type="button" class="${btn}" id="nPlus" aria-label="more">+</button> ${esc(nb.label)}${nb.unit ? ` · <span id="nCost">${money(u.n * nb.unit)}</span>` : ''} · max ${nb.max}</p>`;
  }
  h += '<p>' + u.options.map(o => {
    const label = esc(o.label) + (o.sub ? ` (${esc(o.sub)})` : '');
    const cls = `btn btn-sm ${o.primary ? 'btn-dark' : 'btn-outline-dark'} me-1 mb-1`;
    return `<button type="button" class="${cls}" data-id="${esc(o.id)}"${o.primary ? ' data-primary="1"' : ''}${o.dis ? ' disabled' : ''}>${o.primary ? `<b>${label}</b>` : label}</button>`;
  }).join(' ') + '</p>';
  el.innerHTML = h;
  el.querySelectorAll('button[data-id]').forEach(b => b.addEventListener('click', () => answer(b.dataset.id, u.n)));
  if (u.number) {
    const upd = d => {
      u.n = Math.max(u.number.min, Math.min(u.number.max, u.n + d));
      $('nVal').textContent = u.n;
      if (u.number.unit) $('nCost').textContent = money(u.n * u.number.unit);
    };
    $('nMinus').onclick = () => upd(-1);
    $('nPlus').onclick = () => upd(1);
  }
  const prim = el.querySelector('button[data-primary]:not(:disabled)');
  if (prim && document.activeElement && document.activeElement.closest && !document.activeElement.closest('input,select')) prim.focus({ preventScroll: true });
}

export function drawLog() {
  $('log').innerHTML = G.log.map(l => `<div>R${l.r} · ${esc(l.txt)}</div>`).join('');
}

export function drawInfo() {
  if (ui.sel === null) return;
  const i = ui.sel, s = SPACES[i], o = G ? ownerOf(i) : null;
  const desc = {
    go: `Passing or landing pays $${PAYDAY}.`,
    jail: `Precinct Cells. Jailed players skip ${JAIL_TURNS} turns or pay $${BAIL} bail. Otherwise just visiting.`,
    hq: `Pay $${TIPOFF} to send the cop to a rival for an inspection. The cop starts here.`,
    tax: `Pay $${TAX} into the Fountain pot.`,
    fountain: 'Land here to take everything in the Fountain pot (taxes, fines, bail, tip-offs).',
    alley: 'The cop cannot inspect anyone standing here.',
    wish: 'Draw a card: good luck or bad.',
    booth: `Mint. Sells tokens for $${TOKEN_BUY}. Owner takes $${BOOTH_CUT} per token sold; owner buys at $${TOKEN_BUY - BOOTH_CUT}.`,
    exchange: `Buys tokens for $${TOKEN_SELL} from the bank. At a rival's: $${TOKEN_SELL - 1}, owner takes $${EXCH_CUT}. Owner sells at $${TOKEN_SELL + 1}.`,
    casino: `High/Low pays 1:1, Seven pays 4:1, max ${TABLE_MAX} tokens. Owner is the house. Rivals can bet one of their plots for the deed (${DEED_WIN}+ on two dice wins).`,
  }[s.type];
  $('info').innerHTML = `<h2>Space ${i}: ${esc(s.name)}</h2><dl>
    <dt>What</dt><dd>${desc}</dd>
    ${s.price ? `<dt>Price</dt><dd>$${s.price}</dd><dt>Owner</dt><dd>${o ? `#${o.id + 1} ${esc(o.name)}` : 'bank (for sale)'}</dd>` : ''}
    ${o ? `<dt>Level</dt><dd>${G.level[i]} / ${MAX_LEVEL}</dd><dt>${s.type === 'casino' ? 'Cover' : 'Rent'}</dt><dd>$${rent(i)}${s.type === 'casino' ? ` · min bet ${minBet(i)}` : ''}</dd>` : ''}
    ${G && G.police === i ? '<dt>Police</dt><dd>the cop is here</dd>' : ''}
  </dl>`;
}
