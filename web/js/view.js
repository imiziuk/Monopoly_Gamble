/*
================================================================================
 js/view.js : the only way the rules talk to a screen
--------------------------------------------------------------------------------
 The rules never touch the page. When something changes they call one of these
 hooks. Here every hook does nothing; whoever runs the game fills them in:
   - the browser: js/main.js plugs in the drawing functions from js/ui/
   - tools/sim.mjs: plugs in checks (no drawing at all)
   - a future server: would send the new state to the players instead
 Used by: state.js (log), io.js (msg, ask, dice), rules/* (render, focus, over).

 CONSTANTS
   view   an object with these hooks (all optional, all return nothing unless noted):
     render()          The state changed: redraw board, status lines and players.
     log()             G.log got a new line (newest is G.log[0]).
     msg()             G.msg changed: the big message of the moment.
     focus(i)          A player landed on space i: show what that space does.
     ask()             G.ui changed: show the open question, or clear it (G.ui null).
     dice(vals, opts)  Animate a roll that ends on vals (array of 1..6);
                       opts.police = true for the cop's die.
                       Returns a Promise; the rules wait for it.
     over()            The game ended: show the standings.
================================================================================
*/

export const view = {
  render() {},
  log() {},
  msg() {},
  focus(i) {},
  ask() {},
  async dice(vals, opts) {},
  over() {},
};
