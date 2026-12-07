/*
================================================================================
 js/format.js : small text helpers
--------------------------------------------------------------------------------
 Used by: rules (log lines), ui/* (drawing).

 FUNCTIONS
   money(n)
     Takes:   n = a number of dollars (may be negative or have decimals).
     Returns: a string like "$120" or "-$40" (rounded to whole dollars).

   esc(s)
     Takes:   s = any value (turned into a string).
     Returns: the same text with & < > " ' replaced by HTML entities, so it is
              safe to put inside innerHTML. Use it on anything a user typed
              (player names) before drawing it.
================================================================================
*/

export const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n));

export const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
