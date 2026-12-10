/*
================================================================================
 js/rules/plots.js : plots (buy, rent, renovate, Mint, Exchange, Casino)
--------------------------------------------------------------------------------
 Used by: rules/turn.js (land calls plot).

 FUNCTIONS
   plot(p, i)
     Takes:   p = the player who landed; i = the plot's space index.
     Returns: Promise, resolves when everything on this plot is done.
     Effect:  1. unowned: ask to buy it for its price.
              2. now p's own: renovate(p, i).
                 a rival's Mint or Exchange: p pays rent(i) to the owner,
                 then buyOut(p, i, owner).
              3. then the plot's action: mint / exchange / casino.

   renovate(p, i)        (private)
     Takes:   p = owner; i = space index.     Returns: Promise.
     Effect:  if below MAX_LEVEL: ask to pay half the price for level + 1
              (shows old -> new rent). Yes: pay, level + 1.

   buyOut(p, i, o)       (private)
     Takes:   p = the player on a rival's plot i; o = its owner.
     Returns: Promise.
     Effect:  if p can pay BUYOUT_MULT x plotValue(i): ask to buy the plot
              out. Yes: o gets the money, p owns the plot (level kept).

   mint(p, i)            (private)  type 'booth'
     Takes:   p, i.                           Returns: Promise.
     Effect:  ask how many tokens to buy (0..20, limited by cash).
              Price TOKEN_BUY, or TOKEN_BUY - BOOTH_CUT at your own Mint.
              At a rival's Mint the owner gets BOOTH_CUT per token.

   exchange(p, i)        (private)
     Takes:   p, i.                           Returns: Promise.
     Effect:  ask how many tokens to sell (0..all). Rate TOKEN_SELL at the
              bank's, TOKEN_SELL + 1 at your own, TOKEN_SELL - 1 at a rival's
              (who also gets EXCH_CUT per token).

   casino(p, i)          (private)
     Takes:   p, i.                           Returns: Promise.
     Effect:  own casino: nothing. Otherwise ask: play a hand (needs minBet(i)
              tokens), or pay the cover rent(i) to the owner (bank casino:
              walk on by instead). Playing: ask High (8-12) / Low (2-6) /
              Seven and the bet (minBet .. TABLE_MAX + 2 × level, at most
              all tokens), roll 2 dice. Win: High/Low pays 1:1, Seven 4:1,
              doubled once if p.lucky. The owner (the house) pays the win in
              tokens, and in cash at TOKEN_BUY per token if out of tokens
              (settle() if that makes them broke). Loss: the bet goes to the
              owner, or to the bank.
              At a rival's casino, if p owns a plot, a third choice: "Bet a
              deed" -> deedBet().

   deedBet(p, i, o)      (private)
     Takes:   p = the player; i = o's casino.
     Returns: Promise of true if the bet was played, false if p backed out
              (then casino() charges the cover).
     Effect:  ask which of p's plots to stake, roll 2 dice. DEED_WIN (8) or
              more: p takes casino i from o. Less: o takes the staked plot.
              Levels stay with the plots.
================================================================================
*/

import { G, log, ownerOf, owned, plotValue, rent, minBet } from '../state.js';
import { SPACES, KIND_NAME } from '../data/board.js';
import { TOKEN_BUY, TOKEN_SELL, BOOTH_CUT, EXCH_CUT, TABLE_MAX, MAX_LEVEL, BUYOUT_MULT, DEED_WIN } from '../config.js';
import { money } from '../format.js';
import { view } from '../view.js';
import { ask, say, roll, sleep } from '../io.js';
import { bots } from '../bots.js';
import { pay, settle } from './money.js';

// p landed on plot i.
export async function plot(p, i) {
  const s = SPACES[i];
  if (G.owner[i] === null) {
    const a = await ask(p, {
      title: s.name,
      text: `Unowned ${KIND_NAME[s.type]}. Buy the plot for $${s.price}?`,
      options: [
        { id: 'buy', label: `Buy for $${s.price}`, primary: 1, dis: p.cash < s.price },
        { id: 'skip', label: 'Not now' },
      ],
    }, () => bots.buyPlot(p, s.price));
    if (a.id === 'buy') {
      pay(p, s.price, null);
      G.owner[i] = p.id;
      log(p, `${p.name} buys ${s.name} for $${s.price}`);
      view.render();
    }
  }
  const o = ownerOf(i);
  if (o === p) await renovate(p, i);
  else if (o && s.type !== 'casino') {
    const r = rent(i);
    pay(p, r, o);
    log(p, `${p.name} pays ${o.name} $${r} rent at ${s.name}`);
    say(`Rent −$${r} to ${o.name}`);
    view.render();
    await sleep(300);
    if (p.out) return;
    await buyOut(p, i, o);
  }
  if (s.type === 'booth') return mint(p, i);
  if (s.type === 'exchange') return exchange(p, i);
  if (s.type === 'casino') return casino(p, i);
}

async function renovate(p, i) {
  const s = SPACES[i], lv = G.level[i];
  if (lv >= MAX_LEVEL) return;
  const cost = s.price / 2;
  const a = await ask(p, {
    title: s.name,
    text: `Your plot. Renovate to level ${lv + 1}? ${s.type === 'casino' ? 'Cover and minimum bet go up' : 'Rent goes up'}: $${rent(i)} → $${rent(i, lv + 1)}.`,
    options: [
      { id: 'up', label: `Renovate $${cost}`, primary: 1, dis: p.cash < cost },
      { id: 'no', label: 'Not now' },
    ],
  }, () => bots.renovate(p, cost));
  if (a.id !== 'up') return;
  pay(p, cost, null);
  G.level[i]++;
  log(p, `${p.name} renovates ${s.name} to level ${G.level[i]}`);
  view.render();
}

// On a rival's Mint/Exchange: pay the owner BUYOUT_MULT x its value and take it over.
async function buyOut(p, i, o) {
  const s = SPACES[i], cost = BUYOUT_MULT * plotValue(i);
  if (p.cash < cost) return;
  const a = await ask(p, {
    title: `Buy out ${s.name}?`,
    text: `Pay ${o.name} ${money(cost)} (${BUYOUT_MULT}× its value) and ${s.name} is yours, renovations included.`,
    options: [{ id: 'no', label: 'No thanks', primary: 1 }, { id: 'buyout', label: `Buy out ${money(cost)}` }],
  }, () => bots.buyOut(p, cost));
  if (a.id !== 'buyout') return;
  pay(p, cost, o);
  G.owner[i] = p.id;
  log(p, `${p.name} buys ${s.name} out from ${o.name} for ${money(cost)}`);
  say(`${s.name} bought out`, { tone: true });
  view.render();
}

// Mint (type 'booth'): buy tokens. The owner buys at cost and takes a cut from rivals.
async function mint(p, i) {
  const o = ownerOf(i), mine = o === p, price = mine ? TOKEN_BUY - BOOTH_CUT : TOKEN_BUY;
  const max = Math.max(0, Math.min(20, Math.floor(p.cash / price)));
  if (max === 0) { say('Too broke for tokens'); return; }
  const a = await ask(p, {
    title: SPACES[i].name,
    text: mine ? `Your Mint: tokens at cost, $${price} each.` : `Tokens $${price} each.${o ? ` ${o.name} takes $${BOOTH_CUT} per token.` : ''}`,
    number: { min: 0, max, value: Math.min(3, max), label: 'tokens', unit: price },
    options: [{ id: 'buy', label: 'Buy tokens', primary: 1, useN: 1 }, { id: 'skip', label: 'Skip' }],
  }, () => bots.buyTokens(p, price));
  if (a.id !== 'buy' || !a.n) return;
  p.cash -= a.n * price;
  p.tokens += a.n;
  if (o && !mine) o.cash += a.n * BOOTH_CUT;
  log(p, `${p.name} buys ${a.n} tokens for ${money(a.n * price)}${o && !mine ? ` (${o.name} +${money(a.n * BOOTH_CUT)})` : ''}`);
  view.render();
}

// Exchange: sell tokens back for cash. Better rate at your own, worse at a rival's.
async function exchange(p, i) {
  const o = ownerOf(i), mine = o === p, rate = mine ? TOKEN_SELL + 1 : o ? TOKEN_SELL - 1 : TOKEN_SELL;
  if (p.tokens === 0) { say('Nothing to cash out'); return; }
  const a = await ask(p, {
    title: SPACES[i].name,
    text: mine ? `Your Exchange: $${rate} per token.` : `Cash out at $${rate} per token.${o ? ` ${o.name} takes $${EXCH_CUT} per token.` : ''}`,
    number: { min: 0, max: p.tokens, value: Math.min(p.tokens, 3), label: 'tokens', unit: rate },
    options: [{ id: 'sell', label: 'Sell tokens', primary: 1, useN: 1 }, { id: 'skip', label: 'Keep them' }],
  }, () => bots.sellTokens(p, rate));
  if (a.id !== 'sell' || !a.n) return;
  p.tokens -= a.n;
  p.cash += a.n * rate;
  if (o && !mine) o.cash += a.n * EXCH_CUT;
  log(p, `${p.name} cashes ${a.n} tokens for ${money(a.n * rate)}${o && !mine ? ` (${o.name} +${money(a.n * EXCH_CUT)})` : ''}`);
  view.render();
}

// Casino: play a hand (the owner is the house) or pay the cover charge.
async function casino(p, i) {
  const s = SPACES[i], o = ownerOf(i);
  if (o === p) { say('Your casino. The house salutes you.'); return; }
  const mb = minBet(i), cover = o ? rent(i) : 0;
  const opts = [{ id: 'play', label: 'Play a hand', sub: `min bet ${mb} token${mb > 1 ? 's' : ''}`, primary: 1, dis: p.tokens < mb }];
  opts.push(o ? { id: 'cover', label: `Pay cover $${cover}`, sub: `to ${o.name}` } : { id: 'walk', label: 'Walk on by' });
  const canDeed = !!o && owned(p).length > 0;
  if (canDeed) opts.push({ id: 'deed', label: 'Bet a deed', sub: `win ${s.name} or lose a plot` });
  const a = await ask(p, {
    title: s.name,
    text: o
      ? `${o.name} runs this house (level ${G.level[i]}). Play a hand or pay the cover charge.${p.tokens < mb ? ` You need ${mb} tokens to play.` : ''}`
      : 'The bank runs the tables here. Feel lucky?',
    options: opts,
  }, () => bots.casino(p, mb, o, canDeed));
  if (a.id === 'deed' && await deedBet(p, i, o)) return;
  if (a.id === 'cover' || a.id === 'deed') {
    pay(p, cover, o);
    log(p, `${p.name} pays ${o.name} $${cover} cover at ${s.name}`);
    view.render();
    return;
  }
  if (a.id !== 'play') return;

  const max = Math.min(TABLE_MAX + 2 * G.level[i], p.tokens);
  const b = await ask(p, {
    title: 'Place your bet',
    text: 'Two dice. High = 8–12 pays 1:1. Low = 2–6 pays 1:1. Seven pays 4:1.' + (p.lucky ? ' Lucky night: a win pays double.' : ''),
    number: { min: mb, max, value: Math.min(Math.max(mb, 2), max), label: 'tokens' },
    options: [
      { id: 'high', label: 'High 8–12', useN: 1 },
      { id: 'low', label: 'Low 2–6', useN: 1 },
      { id: 'seven', label: 'Seven', sub: '4:1', useN: 1 },
    ],
  }, () => bots.bet(p, mb, max));
  const bet = Math.max(mb, Math.min(max, b.n || mb));
  say(`${p.name} bets ${bet} on ${b.id}`);
  const [d1, d2] = await roll(2);
  const sum = d1 + d2;
  const win = (b.id === 'high' && sum >= 8) || (b.id === 'low' && sum <= 6) || (b.id === 'seven' && sum === 7);
  if (win) {
    let won = bet * (b.id === 'seven' ? 4 : 1);
    if (p.lucky) { won *= 2; p.lucky = false; }
    p.tokens += won;
    if (o) { // the house pays in tokens; if it runs out, it pays the rest in cash
      const t = Math.min(o.tokens, won);
      o.tokens -= t;
      const rest = won - t;
      if (rest) { o.cash -= rest * TOKEN_BUY; settle(o); }
    }
    say(`${sum}! ${p.name} wins ${won} tokens`);
    log(p, `${p.name} rolls ${sum} on ${b.id} and wins ${won} tokens${o ? ` from ${o.name}` : ''}`);
  } else {
    p.tokens -= bet;
    if (o) o.tokens += bet;
    say(`${sum}. The house takes ${bet}`);
    log(p, `${p.name} rolls ${sum} on ${b.id} and loses ${bet} tokens${o ? ` to ${o.name}` : ''}`);
  }
  view.render();
  await sleep(500);
}

// High stakes: stake one of your plots against the owner's casino.
async function deedBet(p, i, o) {
  const s = SPACES[i], mine = owned(p);
  const a = await ask(p, {
    title: 'Bet a deed',
    text: `Stake one of your plots against ${s.name}. Two dice: ${DEED_WIN} or more and ${s.name} is yours. Less, and ${o.name} takes your plot.`,
    options: mine.map(j => ({ id: 'd' + j, label: SPACES[j].name, sub: money(plotValue(j)) }))
      .concat([{ id: 'back', label: 'Never mind', sub: `pay the $${rent(i)} cover` }]),
  }, () => bots.deedStake(p, mine));
  if (a.id === 'back') return false;
  const j = +a.id.slice(1);
  say(`${p.name} stakes ${SPACES[j].name} on ${s.name}`);
  const [d1, d2] = await roll(2);
  const sum = d1 + d2;
  if (sum >= DEED_WIN) {
    G.owner[i] = p.id;
    say(`${sum}! ${p.name} takes ${s.name}`, { tone: true });
    log(p, `${p.name} rolls ${sum} and wins the deed to ${s.name} from ${o.name}`);
  } else {
    G.owner[j] = o.id;
    say(`${sum}. ${o.name} takes ${SPACES[j].name}`, { tone: false });
    log(p, `${p.name} rolls ${sum} and loses ${SPACES[j].name} to ${o.name}`);
  }
  view.render();
  await sleep(500);
  return true;
}
