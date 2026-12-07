/*
================================================================================
 js/main.js : entry point in the browser
--------------------------------------------------------------------------------
 templates/game/play.html loads only this file; it imports everything else. It connects the
 rules to the page by filling in the view hooks (see view.js), then builds the
 board and the setup form. The game area stays hidden until a game starts.

 What each hook does in the browser:
   view.render()   drawBoard() + drawPlayers() + drawInfo(): board, status lines,
                   players table, and the selected space's box (owner/rent stay current).
   view.log()      drawLog(): rewrites the street log.
   view.msg()      drawMsg(): rewrites the message line under the dice.
   view.ask()      drawAct(): shows the open question (or clears it).
   view.dice(v,o)  animateDice(): short dice animation ending on v.
   view.over()     showEnd(): shows the final standings.
   view.focus(i)   selects space i (ui.sel), then view.render().

 Startup steps (run once when the page loads):
   1. Object.assign(view, ...)   plug in the hooks above.
   2. buildBoard(onPick)         draw the street; clicking a space = view.focus(i).
   3. buildSetup()               fill the setup form and handle "Hit the street".
   4. wireHeader()               connect the header buttons.
================================================================================
*/

import { view } from './view.js';
import { ui } from './ui/dom.js';
import { buildBoard, drawBoard, drawMsg, animateDice } from './ui/board.js';
import { drawPlayers, drawAct, drawLog, drawInfo } from './ui/panels.js';
import { buildSetup, showEnd, wireHeader } from './ui/screens.js';

Object.assign(view, {
  render() { drawBoard(); drawPlayers(); drawInfo(); },
  log: drawLog,
  msg: drawMsg,
  ask: drawAct,
  dice: animateDice,
  over: showEnd,
  focus(i) { ui.sel = i; view.render(); },
});

buildBoard(i => view.focus(i));
buildSetup();
wireHeader();
