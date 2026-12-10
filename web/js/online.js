/*
================================================================================
 js/online.js : entry point of an online room (templates/game/room.html)
--------------------------------------------------------------------------------
 The room page loads only this file. It opens the room's WebSocket
 (game/consumers.py) and, once the game has started, runs the same rules as
 pass-and-play with the room's seed, feeding them the moves from the server.

 Page data (read once): <script id="game-data" type="application/json"> made by
 Django's json_script, or missing while the room is waiting:
   {code, status: 'playing'|'done', seed, rounds, players: [{name, bot, seat}],
    me: my player index or null (watching), host: true/false, humans,
    resultUrl, csrf}

 VARIABLES (private)
   data       the page data above, or null in the waiting room
   ws         the open WebSocket, or null while reconnecting
   count      how many moves this tab has received (= next expected seq)
   started    true once the first "moves" answer started the game
   catching   true while replaying old moves at full speed with the drawing
              turned off (after a refresh); ends when a human question has
              to wait for a new move (net.onIdle) or the game ends
   mySpeed    the speed picked with the speed button (used after catching)
   unsent     my last move until it comes back from the server (or null):
              {type, player, id, n, seq}. seq = the number it should get.
              If the socket drops before the echo, it is sent again after
              the reconnect; the server ignores a copy it already has.

 FUNCTIONS (private)
   connect()        opens the socket; on open sends {"type": "hello", since:
                    count}; on close shows "Reconnecting…" and tries again in
                    1.5 s (Cloud Run closes long sockets, the game goes on).
   onMessage(msg)   moves -> start the game the first time, then feed new ones,
                    then resend `unsent` if it is still missing;
                    move -> feed it if it is the next seq, ask again if one was
                    missed (every fed move of mine clears `unsent`);
                    error "stale" -> ask for the moves again (hello); room -> reload the page (someone joined / left / the
                    host started); presence -> "Online: ..." line;
                    results -> rating changes under the final standings;
                    error -> show the server's message.
   start(moves)     seeded random + startGame + queue the old moves, catching
                    on, then runGame().
   caughtUp()       catching off, speed back, draw everything once.
   report()         at the end: POST {order: [{player, worth}]} (best first)
                    to resultUrl; shows the results it gets back.
   showRatings(rs)  writes "username: place, rating change" lines.
   status(text)     the connection line under the room header.
   got(seq, m)      feeds move m (number seq) and clears `unsent` if it is mine.
   resend()         sends `unsent` again, renumbered to the next seq.
================================================================================
*/

import { view } from './view.js';
import { $, ui, INFO_HINT } from './ui/dom.js';
import { buildBoard, drawBoard, drawMsg, animateDice, drawDice } from './ui/board.js';
import { drawPlayers, drawAct, drawLog, drawInfo } from './ui/panels.js';
import { showEnd } from './ui/screens.js';
import { G, standings, worth } from './state.js';
import { startGame, runGame } from './rules/turn.js';
import { net, feed, setSpeed } from './io.js';
import { setRandom, seeded } from './rng.js';
import { esc } from './format.js';

const el = $('game-data');
const data = el ? JSON.parse(el.textContent) : null;
const CODE = data ? data.code : document.body.dataset.room;

let ws = null, count = 0, started = false, catching = false, mySpeed = 1, unsent = null;

const status = text => { const s = $('netStatus'); if (s) s.textContent = text; };

// ---------------------------------------------------------------- drawing hooks
Object.assign(view, {
  render() { if (!catching) { drawBoard(); drawPlayers(); drawInfo(); } },
  log() { if (!catching) drawLog(); },
  msg() { if (!catching) drawMsg(); },
  ask() { if (!catching) drawAct(); },
  dice(vals, opts) { return catching ? Promise.resolve() : animateDice(vals, opts); },
  over() {
    if (catching) caughtUp();
    showEnd();
    if (data.status === 'playing' && data.me !== null) report();
  },
  focus(i) { ui.sel = i; view.render(); },
});

function caughtUp() {
  catching = false;
  setSpeed(mySpeed);
  $('game').hidden = false;
  $('loading').hidden = true;
  drawBoard(); drawPlayers(); drawInfo(); drawLog(); drawMsg(); drawAct();
  drawDice(G.dice, G.policeDie);
}

function start(moves) {
  started = true;
  net.on = true;
  net.me = p => data.me !== null && p.id === data.me;
  net.host = data.host;
  net.send = m => {
    unsent = { type: 'move', ...m, seq: count };
    if (ws) ws.send(JSON.stringify(unsent));
  };
  net.handToBot = i => {
    if (confirm(`Hand player #${i + 1} to a bot for the rest of the game?`) && ws) ws.send(JSON.stringify({ type: 'bot', player: i }));
  };
  net.onIdle = () => { if (catching) caughtUp(); };

  setRandom(seeded(data.seed));
  catching = true;
  setSpeed(0);
  startGame({ players: data.players, rounds: data.rounds });
  for (const m of moves) net.queue.push(m);
  count = moves.length;
  runGame();
}

function onMessage(msg) {
  switch (msg.type) {
    case 'moves':
      if (!data) return;
      if (!started) { start(msg.moves); return; }
      msg.moves.forEach((m, j) => { if (msg.from + j === count) got(count, m); });
      resend();
      return;
    case 'move':
      if (!started) return;
      if (msg.seq === count) got(count, msg.move);
      else if (msg.seq > count && ws) ws.send(JSON.stringify({ type: 'hello', since: count }));
      return;
    case 'room':
      location.reload();
      return;
    case 'presence': {
      const o = $('online');
      if (o) o.textContent = msg.online.length ? msg.online.join(', ') : 'nobody';
      return;
    }
    case 'results':
      showRatings(msg.results);
      return;
    case 'error':
      if (msg.message === 'stale') { if (ws) ws.send(JSON.stringify({ type: 'hello', since: count })); return; }
      status('Server: ' + msg.message);
      return;
  }
}

function got(seq, m) {
  if (unsent && m.player === unsent.player && seq >= unsent.seq) unsent = null;
  feed(m);
  count++;
}

function resend() {
  if (!unsent || !ws) return;
  unsent.seq = count;
  ws.send(JSON.stringify(unsent));
}

function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const sock = new WebSocket(`${proto}://${location.host}/ws/room/${CODE}/`);
  sock.onopen = () => {
    ws = sock;
    status('Connected');
    sock.send(JSON.stringify({ type: 'hello', since: count }));
  };
  sock.onmessage = e => onMessage(JSON.parse(e.data));
  sock.onclose = () => {
    ws = null;
    status('Connection lost, reconnecting…');
    setTimeout(connect, 1500);
  };
}

async function report() {
  const order = standings().map(p => ({ player: p.id, worth: Math.round(worth(p)) }));
  try {
    const r = await fetch(data.resultUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': data.csrf },
      body: JSON.stringify({ order }),
    });
    const j = await r.json();
    if (j.results) showRatings(j.results);
    else status('Result not saved: ' + (j.error || r.status));
  } catch (e) {
    status('Result not saved (network). Reload the page to try again.');
  }
}

function showRatings(results) {
  const box = $('ratings');
  if (!box || !results.length) return;
  box.innerHTML = '<h3 class="h6">Rating changes</h3><ul>' + results.map(r =>
    `<li>${esc(r.username)}: place ${r.place}, ${r.rating_change >= 0 ? '+' : ''}${r.rating_change} (now ${r.rating})</li>`).join('') + '</ul>';
  box.hidden = false;
}

// ---------------------------------------------------------------- startup
if (data) {
  buildBoard(i => view.focus(i));
  $('info').innerHTML = INFO_HINT;
  const sb = $('speedBtn');
  sb.onclick = () => {
    mySpeed = mySpeed === 1 ? 0.35 : mySpeed === 0.35 ? 2 : 1;
    if (!catching) setSpeed(mySpeed);
    sb.textContent = 'Speed: ' + (mySpeed === 1 ? 'normal' : mySpeed < 1 ? 'fast' : 'slow');
  };
}
connect();
