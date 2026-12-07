/*
================================================================================
 js/ui/dom.js : tiny page helpers + state that only the screen cares about
--------------------------------------------------------------------------------
 Used by: every file in js/ui/ and js/main.js. The rules never import this.

 CONSTANTS
   $(id)
     Takes:   id (string) = an element id from templates/game/play.html, e.g. 'players'.
     Returns: that element (or null if there is no such id).
     Short for document.getElementById.

   ui
     An object for screen-only state, so it never mixes with the game state G:
       ui.sel = index (0..23) of the space shown in the "Space" box, or null
                when nothing is selected. Set by main.js view.focus(); read by
                ui/board.js (thick outline) and ui/panels.js drawInfo().

   INFO_HINT
     HTML string put in the "Space" box when no space is selected.
================================================================================
*/

export const $ = id => document.getElementById(id);

export const ui = {
  sel: null,
};

export const INFO_HINT = '<h2>Space</h2><p>Click a space on the street to see what it does.</p>';
