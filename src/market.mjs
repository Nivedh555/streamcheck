import extras from '../data/products.json' with { type: 'json' };
import { products, reply } from './shop.mjs';

const home = new Set(['halo', 'tick']);
const featured = products.map((p, i) => ({
  ...p, brand: p.name.split(' ')[0], rating: [4.6, 4.4, 4.7, 4.5, 4.3, 4.2][i],
  dept: home.has(p.id) ? 'Home' : 'Electronics',
  seller: home.has(p.id) ? 'Room & Co.' : 'Circuit Lane',
}));
export const catalog = [...featured, ...extras.map(p => ({ ...p, dept: p.category }))];

const money = amount => '₹' + amount.toLocaleString('en-IN');
const clean = value => value.toLowerCase().replaceAll(/['’]/g, '').replaceAll('&', ' and ')
  .replaceAll(/[^a-z0-9]+/g, ' ').trim();
const names = new Map(catalog.map(p => [clean(p.name), p]));
const stores = [...new Set(catalog.map(p => p.seller))];
const byId = new Map(catalog.map(p => [p.id, p]));
const aliases = {
  arc: 'headset', halo: 'light', 1: 'makeup', 3: 'makeup', 4: 'makeup',
  47: 'light lighting', 88: 'sneaker trainer', 90: 'sneaker', 91: 'trainer',
  99: 'audio speaker', 100: 'audio wireless earbuds earphones',
  101: 'audio headphones headset over ear', 103: 'audio speaker', 106: 'smartwatch',
  107: 'audio earbuds', 123: 'phone', 147: 'soccer', 160: 'android',
};
const synonyms = new Map(Object.entries({
  perfume: 'fragrance', footwear: 'shoe', mobile: 'phone', smartphone: 'phone',
  decor: 'decoration', couch: 'sofa', grocerie: 'grocery', grey: 'gray',
  men: 'man', women: 'woman', handbag: 'bag', apparel: 'fashion',
}));
const stop = new Set(['', 'and', 'one', 'the', 'a', 'an', 'of', 'in', 'on', 'is', 'it']);
function words(value) {
  return clean(value).split(' ').filter(w => !stop.has(w))
    .map(w => w.replace(/s$/, '')).map(w => synonyms.get(w) ?? w);
}
const index = catalog.map(p => {
  const fields = [p.name, p.brand, p.dept, p.category, p.seller, p.color, ...p.features.filter(f => f !== 'mobile'), aliases[p.id]];
  return { item: p, terms: new Set(words(fields.join(' '))) };
});
const vocabulary = new Set(index.flatMap(row => [...row.terms]));
const departments = new Map(catalog.map(p => [words(p.dept)[0], p.dept]));
const matching = terms => index.filter(row => terms.every(w => row.terms.has(w))).map(row => row.item);
const ordinals = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
const position = /\b(first|second|third|fourth|fifth|sixth|last|[1-6](?:st|nd|rd|th))\b/;

function ordinal(word, previous) {
  if (word === 'last') return previous.slice(-1);
  const i = ordinals.includes(word) ? ordinals.indexOf(word) : Number(word[0]) - 1;
  return previous.slice(i, i + 1);
}

function result(text, items, action = 'answer', remember = items) {
  return { text, ids: items.map(p => p.id), action, context: remember.map(p => p.id) };
}

// Only a complete imperative can request a write. Search ranking never picks a save target.
function saveTarget(raw, previous) {
  const command = raw.trim().toLowerCase().replace(/^please,? /, '').replace(/[.!]$/, '').replace(/,? please$/, '');
  const match = /^(save|add|wishlist) (.+)$/.exec(command);
  if (!match) return;
  const target = match[2].replace(/ to (?:my |the )?wish ?list$/, '').replace(/^the /, '');
  if (match[1] === 'add' && !/ to (?:my |the )?wish ?list$/.test(match[2])) return;
  if (/^(it|that|this|this one|that one)$/.test(target)) return previous.length === 1 ? previous[0] : undefined;
  const word = target.replace(/ (one|item|product)$/, '');
  if (position.exec(word)?.[0] === word) return ordinal(word, previous)[0];
  if (/[^a-z0-9 &'’-]/.test(target)) return;
  const key = clean(target);
  if (names.has(key) || byId.has(key)) return names.get(key) ?? byId.get(key);
  if (key.split(' ').some(word => stop.has(word)) || /^\d+$/.test(key)) return;
  const options = matching(words(key));
  return options.length === 1 ? options[0] : undefined;
}

function budget(raw) {
  const query = raw.toLowerCase().replaceAll(',', '').replaceAll(/\b(?:inr|rs)\b\.?/g, '₹')
    .replaceAll(/\s+/g, ' ').replaceAll('₹ ', '₹')
    .replaceAll(/\b(\d+(?:\.\d+)?) ?(k|lakhs?)\b/g, (_, n, unit) => String(Number(n) * (unit === 'k' ? 1000 : 100000)));
  const range = /\b(?:between|from) ₹?(\d+) (?:and|to) ₹?(\d+)\b/.exec(query);
  if (range) return { text: clean(query.replace(range[0], ' ')), accepts: p => p.price >= +range[1] && p.price <= +range[2] };
  const cap = /(?:\b(under|below|less than|within|up to|at most|budget(?: of)?|max|over|above|at least) ₹?|₹)(\d+)\b/.exec(query);
  if (!cap) return { text: clean(query) };
  const price = Number(cap[2]);
  const tests = { under: n => n < price, above: n => n > price, minimum: n => n >= price, maximum: n => n <= price };
  const op = { under: 'under', below: 'under', 'less than': 'under', over: 'above', above: 'above', 'at least': 'minimum' };
  const test = tests[op[cap[1]] ?? 'maximum'];
  return { text: clean(query.replace(cap[0], ' ')), accepts: p => test(p.price) };
}

const followUp = /\b(it|its|this|that|these|those|both|them|their|ones?|which|compare|cheaper|seller|sells|price|costs?|color|colour|how much)\b/;
const browse = /\b(items?|products?|gifts?|options?|recommend|catalogue|catalog|everything|cheapest|affordable|expensive|rated|best)\b/;
const general = new Set('show find give me i have my budget something what can you get buy for please'.split(' '));
function find(text, previous, hasBudget) {
  const order = position.exec(text);
  if (order) return ordinal(order[0], previous);
  if (byId.has(text)) return [byId.get(text)];
  const terms = words(text).filter(w => vocabulary.has(w));
  if (terms.length === 1 && departments.has(terms[0])) {
    return catalog.filter(p => p.dept === departments.get(terms[0]));
  }
  if (terms.length) {
    const items = matching(terms);
    const exact = items.find(p => (' ' + text + ' ').includes(' ' + clean(p.name) + ' '));
    return exact ? [exact] : items;
  }
  if (previous.length && followUp.test(text)) return previous;
  return browse.test(text) || (hasBudget && words(text).every(word => general.has(word))) ? catalog : [];
}

function select(text, previous, accepts, compare) {
  const parts = compare ? text.split(/ (?:vs|versus|or|with) /) : [text];
  if (compare && parts.length === 1) parts.splice(0, 1, ...text.split(' and '));
  const options = parts.map(part => find(part, previous, accepts).filter(p => !accepts || accepts(p)));
  const matches = parts.length === 1 ? options[0] : options.flatMap(items => items.slice(0, 1));
  return [...new Set(matches)];
}

function shortlist(items, text, compare) {
  if (/\b(cheapest|cheaper|lowest price|least expensive|less expensive|costs? less|most affordable)\b/.test(text)) {
    return items.toSorted((a, b) => a.price - b.price).slice(0, 1);
  }
  if (/\b(most expensive|more expensive|costs? more|priciest)\b/.test(text)) return items.toSorted((a, b) => b.price - a.price).slice(0, 1);
  if (/\b(best|top rated|highest rated)\b/.test(text)) return items.toSorted((a, b) => b.rating - a.rating).slice(0, 1);
  return items.slice(0, compare ? 2 : 6);
}

function describe(items, compare, seller) {
  const lines = items.map(p => {
    const headline = p.name + ' · ' + money(p.price) + ' · ' + p.rating + '/5';
    const store = seller || items.length <= 2 ? ' · Sold by ' + p.seller : '';
    return headline + store + (items.length === 1 && !seller ? '\n' + p.description : '');
  });
  if (compare && items.length === 2) {
    const [low, high] = items.toSorted((a, b) => a.price - b.price);
    lines.push(low.price === high.price ? 'Both cost the same.' : low.name + ' costs ' + money(high.price - low.price) + ' less.');
  }
  return lines.join('\n');
}

export function answer({ message, context = [] }) {
  const previous = [...new Set(context)].map(id => byId.get(id)).filter(Boolean);
  const saved = saveTarget(message, previous);
  if (saved) return result('Saved ' + saved.name + ' to your wishlist.', [saved], 'save');
  const { text, accepts } = budget(message);
  const policies = text.match(/\b(shipping|ship|delivery|deliver|postage|returns?|refunds?|warrant(?:y|ies))\b/g);
  if (policies) return result(reply({ message: policies.join(' ') }).text, [], 'answer', previous);
  const compare = /\b(compare|versus|vs|cheaper|difference|comparison|between)\b/.test(text);
  const seller = /\b(sells?|sellers?|sold by|merchants?|vendors?|stores?)\b/.test(text);
  const matches = select(text, previous, accepts, compare);
  const items = shortlist(matches, text, compare);
  if (/^(?:please )?(?:save|add|wishlist)\b/.test(text)) {
    return result('Nothing was saved. Name one product or choose its position in the list.', items, 'answer', items.length ? items : previous);
  }
  if (!items.length) {
    if (seller && !accepts) return result('Our sellers include ' + stores.join(', ') + '.', [], 'answer', previous);
    const hint = accepts ? 'No matches for that budget.' : 'Try a product name, department or price range.';
    return result(hint, [], 'answer', previous);
  }
  const show = /^(?:please |can you |could you )?(?:show|open|highlight|view|take me to)\b/.test(text);
  return result(describe(items, compare, seller), items, show && items.length === 1 ? 'show' : 'answer');
}
