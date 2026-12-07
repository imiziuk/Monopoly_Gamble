/*
================================================================================
 js/data/board.js : the street (all spaces, in order)
--------------------------------------------------------------------------------
 Pure data. Rename, reprice or reorder spaces here; the rules find the special
 spaces by their type, so moving them is safe. Keep exactly one go, jail, hq
 and alley space.
 Used by: state.js, rules/*, ui/*, tools/sim.mjs.

 Space types:
   go        Payday Corner: passing or landing pays PAYDAY.
   booth     a Mint: sells tokens. Plot (can be owned).
   exchange  buys tokens back. Plot.
   casino    bet tokens on dice. Plot.
   wish      draws a card from one deck.
   jail      the cells (just visiting when you land there).
   hq        Police HQ: pay to tip off the cop. The cop starts here.
   tax       pay TAX into the Fountain pot.
   fountain  take the whole Fountain pot.
   alley     Back Alley: the cop cannot inspect anyone here.

 PRIVATE HELPERS (only make the list below shorter to write)
   plot(type, name, price, cover)
     Returns: {type, name, price, cover}. price = cost to buy;
              cover = casino cover charge at level 0 (casinos only).
   spot(type, name)
     Returns: {type, name} for a space that can't be owned.
   wish(name, deck)
     Returns: {type: 'wish', name, deck}; deck = index into DECKS (data/cards.js).
   find(type)
     Returns: index of the first space of that type (-1 if none).

 CONSTANTS
   SPACES     array of the 24 spaces, clockwise from Payday Corner (index 0).
   N          number of spaces (24).
   GO         index of the go space (0).
   JAIL       index of the cells (6).
   HQ         index of Police HQ (12).
   ALLEY      index of the Back Alley (18).
   KIND_NAME  {booth, exchange, casino} -> words used in "Unowned ..." questions.
================================================================================
*/

const plot = (type, name, price, cover) => ({ type, name, price, cover });
const spot = (type, name) => ({ type, name });
const wish = (name, deck) => ({ type: 'wish', name, deck });

export const SPACES = [
  spot('go', 'Payday Corner'),
  plot('booth', 'Lucky Mint', 100),
  plot('casino', 'Snake Eyes Den', 160, 25),
  wish('Wishing Well', 0),
  plot('exchange', 'Velvet Exchange', 120),
  plot('casino', 'Golden Rat', 170, 25),
  spot('jail', 'Precinct Cells'),
  plot('booth', 'Penny Arcade Mint', 120),
  spot('fountain', 'Old Fountain'),
  plot('casino', 'Neon Pharaoh', 190, 30),
  plot('exchange', 'Pawn & Prosper', 140),
  spot('tax', 'Street Tax'),
  spot('hq', 'Police HQ'),
  plot('booth', 'Midnight Mint', 140),
  plot('casino', 'Velvet Rope', 210, 35),
  wish('Lucky Lantern', 1),
  plot('exchange', 'Bluebird Bank', 160),
  plot('casino', 'High Roller Hall', 230, 35),
  spot('alley', 'Back Alley'),
  plot('booth', 'Last Call Mint', 160),
  plot('casino', 'Diamond Dog', 250, 40),
  plot('exchange', 'Gold Teeth Exchange', 180),
  plot('casino', 'The Big Wheel', 280, 45),
  plot('casino', 'Last Chance Saloon', 300, 50),
];

export const N = SPACES.length;
const find = type => SPACES.findIndex(s => s.type === type);
export const GO = find('go');
export const JAIL = find('jail');
export const HQ = find('hq');       // the cop starts here
export const ALLEY = find('alley'); // the cop can't inspect anyone here

export const KIND_NAME = {
  booth: 'Mint (sells tokens)',
  exchange: 'Exchange (buys tokens)',
  casino: 'Casino',
};
