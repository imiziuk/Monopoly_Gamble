/*
================================================================================
 js/data/cards.js : the card decks drawn on wish spaces
--------------------------------------------------------------------------------
 Pure data: what each card says and which effect it runs.
 To add a card, copy a line and change the text and amount. `effect` must be a
 name from EFFECTS in js/rules/cards.js (tools/sim.mjs checks this). Keep the
 number in the text equal to `amount`. A brand-new kind of effect needs a new
 function in rules/cards.js.
 Used by: state.js (shuffles the decks), rules/cards.js, tools/sim.mjs.

 CONSTANTS
   DECKS   array of decks; a wish space's `deck` is an index into it.
             [0] Wishing Well  (money and tokens)
             [1] Lucky Lantern (movement, police, lucky effects)
           Each deck: {name, cards: [card, ...]}. Each card:
             text    what the player reads
             good    true = good luck, false = bad luck (shown after the text)
             effect  name of the effect function to run
             amount  the number the effect uses ($ or tokens), if any

 Effects in use (full list and details in rules/cards.js):
   gainCash, fineToPot, gainTokens, loseTokens, payEachRival,
   collectFromEachRival, feePerPlot, walkToPayday, copComes, lawyerCard,
   copSkips, goToCells, luckyNight, nearestCasino, walkToAlley
================================================================================
*/

export const DECKS = [
  {
    name: 'Wishing Well',
    cards: [
      { text: 'Found a winning ticket in the gutter.', good: true, effect: 'gainCash', amount: 80 },
      { text: 'Street sweeper fine.', good: false, effect: 'fineToPot', amount: 40 },
      { text: 'A stranger slips you a stack of chips.', good: true, effect: 'gainTokens', amount: 3 },
      { text: 'Pickpocket on the corner.', good: false, effect: 'loseTokens', amount: 2 },
      { text: 'You buy a round for the whole street.', good: false, effect: 'payEachRival', amount: 20 },
      { text: 'Block party! Everyone chips in.', good: true, effect: 'collectFromEachRival', amount: 20 },
      { text: 'The landlord raises the rent.', good: false, effect: 'feePerPlot', amount: 15 },
      { text: 'An investor likes your style.', good: true, effect: 'gainCash', amount: 150 },
    ],
  },
  {
    name: 'Lucky Lantern',
    cards: [
      { text: 'Payday came early. Walk to Payday Corner.', good: true, effect: 'walkToPayday' },
      { text: 'Sirens! The cop heads straight for you.', good: false, effect: 'copComes' },
      { text: 'A lawyer owes you a favor.', good: true, effect: 'lawyerCard' },
      { text: 'Tip-off: the cop takes a coffee break.', good: true, effect: 'copSkips' },
      { text: 'Wrong place, wrong time.', good: false, effect: 'goToCells' },
      { text: 'Lucky night. Your next casino win pays double.', good: true, effect: 'luckyNight' },
      { text: 'Free spin! Walk to the nearest casino.', good: true, effect: 'nearestCasino' },
      { text: 'Shortcut through the Back Alley.', good: true, effect: 'walkToAlley' },
    ],
  },
];
