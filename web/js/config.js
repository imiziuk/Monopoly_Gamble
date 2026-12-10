/*
================================================================================
 js/config.js : every game number in one place
--------------------------------------------------------------------------------
 Change balance here, never inside the rules. Nothing to call: only constants.
 If you change a number, also fix the "How to play" text in templates/game/play.html.
 Used by: state.js, rules/*, ui/panels.js, ui/screens.js, tools/sim.mjs.

 CONSTANTS (all numbers are dollars unless it says tokens / turns / rounds)
   START_CASH        800  cash each player starts with.
   START_TOKENS        5  tokens each player starts with.
   PAYDAY            100  paid when a player passes or lands on Payday Corner.

   TOKEN_BUY          10  price of one token at a Mint.
   TOKEN_SELL          8  what an Exchange pays per token; also the value of a
                          token in net worth. At a rival's Exchange the rate is
                          TOKEN_SELL - 1, at your own TOKEN_SELL + 1.
   BOOTH_CUT           3  Mint owner's cut per token a rival buys there. The
                          owner buys at TOKEN_BUY - BOOTH_CUT.
   EXCH_CUT            2  Exchange owner's cut per token a rival cashes there.
   DEBT_TOKEN_PRICE    7  price per token when a player in debt is forced to sell.

   TAX                60  Street Tax space; the money goes to the Fountain pot.
   BAIL              100  pay to leave the cells early (goes to the pot).
   BRIBE              60  pay the cop instead of rolling; 50% accepted,
                          otherwise straight to the cells (money is lost).
   TIPOFF             40  Police HQ: pay to send the cop to a rival (to the pot).
   JAIL_TURNS          3  turns spent in the cells.

   TABLE_MAX           5  casino maximum bet in tokens at level 0;
                          +2 tokens per renovation level.
   MAX_LEVEL           3  highest renovation level of a plot.
   LEVEL_MULT  [1,3,6,10] rent multiplier at level 0, 1, 2, 3.
   SET_SIZE            3  own this many plots of one kind -> their rent ×2.
   HEAT_EVERY         12  every this many rounds all rents rise...
   HEAT_STEP         0.5  ...by another ×0.5 (round 12: ×1.5, round 24: ×2 ...).

   BUYOUT_MULT         2  buying a rival's Mint/Exchange out costs this x its value.
   DEED_WIN            8  "Bet a deed": two dice must reach this (15 in 36 = 42%).

   MAX_PLAYERS         4  seats in the setup form (the board draws up to 4 pawns).
================================================================================
*/

export const START_CASH = 800;
export const START_TOKENS = 5;
export const PAYDAY = 100;

export const TOKEN_BUY = 10;
export const TOKEN_SELL = 8;
export const BOOTH_CUT = 3;
export const EXCH_CUT = 2;
export const DEBT_TOKEN_PRICE = 7;

export const TAX = 60;
export const BAIL = 100;
export const BRIBE = 60;
export const TIPOFF = 40;
export const JAIL_TURNS = 3;

export const TABLE_MAX = 5;
export const MAX_LEVEL = 3;
export const LEVEL_MULT = [1, 3, 6, 10];
export const SET_SIZE = 3;
export const HEAT_EVERY = 12;
export const HEAT_STEP = 0.5;

export const BUYOUT_MULT = 2;
export const DEED_WIN = 8;

export const MAX_PLAYERS = 4;
