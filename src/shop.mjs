export const products = [
  { id: 'arc', name: 'Arc Headphones', category: 'Audio', price: 8990,
    description: 'Ivory over-ear headphones.', features: ['Over-ear', 'Ivory'], color: 'ivory' },
  { id: 'halo', name: 'Halo Lamp', category: 'Lighting', price: 3290,
    description: 'A vermilion orange dome lamp.', features: ['Dome shade', 'Vermilion orange'], color: 'vermilion' },
  { id: 'type', name: 'Type 65 Keyboard', category: 'Workspace', price: 5490,
    description: 'A compact graphite mechanical keyboard.', features: ['Compact', 'Mechanical'], color: 'graphite' },
  { id: 'moss', name: 'Moss Speaker', category: 'Audio', price: 3990,
    description: 'A portable olive speaker.', features: ['Portable', 'Olive'], color: 'olive' },
  { id: 'frame', name: 'Frame Camera', category: 'Imaging', price: 12990,
    description: 'A silver digital camera.', features: ['Digital', 'Silver'], color: 'silver' },
  { id: 'tick', name: 'Tick Clock', category: 'Workspace', price: 1490,
    description: 'An ivory analog desk clock.', features: ['Analog', 'Desk clock'], color: 'ivory' },
];

const aliases = {
  arc: ['headphone', 'headphones', 'headset', 'headsets', 'over ear headphones'],
  halo: ['lamp', 'lamps', 'light', 'lights', 'dome lamp'],
  type: ['type 65', 'keyboard', 'keyboards', 'mechanical keyboard'],
  moss: ['speaker', 'speakers', 'portable speaker'],
  frame: ['camera', 'cameras', 'digital camera'],
  tick: ['clock', 'clocks', 'desk clock'],
};
const ordinals = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
const money = amount => `₹${amount.toLocaleString('en-IN')}`;
const normalize = text => text.toLowerCase().trim().replace(/[-\s]+/g, ' ');
const names = item => [item.id, normalize(item.name), ...aliases[item.id]];

function result(text, items, remembered = items, action = 'answer') {
  return { text, ids: items.map(p => p.id), action, context: remembered.map(p => p.id) };
}

function reference(target, previous) {
  if (/^(?:it|this|that|this one|that one|one)$/.test(target)) return previous;
  if (/^last(?: one)?$/.test(target)) return previous.slice(-1);
  const index = ordinals.indexOf(target.replace(/ one$/, ''));
  return index < 0 ? [] : previous.slice(index, index + 1);
}

// Match the entire imperative, not a save keyword embedded in a question or clause.
function wishlist(text, previous) {
  const command = text.replace(/^please,? /, '').replace(/[!.]+$/, '').replace(/,? please$/, '');
  const match = /^(save|add|wishlist) (.+?)( to (?:my |the )?wish ?list)?$/.exec(command);
  if (!match || (match[1] === 'add' && !match[3])) return null;
  const target = match[2].replace(/^the /, '');
  if (/^(?:headsets|lamps|lights|keyboards|speakers|cameras|clocks)$/.test(target)) return null;
  const named = products.filter(item => names(item).includes(target));
  const items = named.length ? named : reference(target, previous);
  if (items.length !== 1) return null;
  return result(`Saved ${items[0].name} to your wishlist.`, items, items, 'save');
}

function policy(text) {
  const facts = [];
  if (/\b(shipping|ship|delivery|deliver|postage)\b/.test(text)) {
    facts.push('Shipping is free on orders of ₹3,000 or more, otherwise ₹150.');
  }
  if (/\b(returns?|refunds?)\b/.test(text)) facts.push('Return unused items within 14 days.');
  if (/\b(warranty|warranties)\b/.test(text)) facts.push('Products have a 1-year warranty.');
  return facts.join(' ');
}

function budget(text) {
  const match = /(?:\b(under|below|less than|up to|within|at most|budget(?: of)?|max)\s*[:=]?\s*(?:₹|rs\.?|inr)?|₹|\b(?:rs\.?|inr))\s*(\d[\d,]*\d|\d)(\.\d+)?(k\b)?/i.exec(text);
  if (!match) return null;
  const limit = Number(match[2].replaceAll(',', '') + (match[3] ?? '')) * (match[4] ? 1000 : 1);
  const strict = ['under', 'below', 'less than'].includes(match[1]);
  return { limit, strict };
}

function mentioned(text) {
  const matches = [];
  for (const item of products) {
    const index = text.search(new RegExp(`\\b(?:${names(item).join('|')})\\b`));
    if (index >= 0) matches.push({ item, index });
  }
  return matches.sort((a, b) => a.index - b.index).map(match => match.item);
}

function attributes(text) {
  const terms = new Set(text.match(/[a-z]+/g));
  const matches = item => [item.category, item.color, ...item.features]
    .flatMap(value => normalize(value).split(' ')).some(word => terms.has(word));
  return products.filter(matches);
}

function describe(items, compare, details) {
  const lines = items.map(p => `${p.name} — ${money(p.price)}${details || items.length <= 2 ? `. ${p.description}` : ''}`);
  if (compare && items.length === 2) {
    const [low, high] = [...items].sort((a, b) => a.price - b.price);
    lines.push(`${low.name} costs ${money(high.price - low.price)} less.`);
  }
  return lines.join('\n');
}

const ordinal = new RegExp(`\\b(${ordinals.join('|')}|last)(?: one)?\\b`);
const browse = /\b(products?|items?|catalog(?:ue)?|collection|gifts?|presents?|recommendations?|recommend|options|sell|show me everything)\b/;
const followUp = /\b(it|that|this|those|these|them|both|its|their|ones?|prices?|costs?|how much|colou?rs?|features?)\b/;

function select(text, previous, general) {
  const named = mentioned(text.replace(/\btype of\b/g, ''));
  if (named.length) return named;
  const position = text.match(ordinal);
  if (position) return reference(position[0], previous);
  const filtered = attributes(text);
  if (filtered.length) return filtered;
  if (general || browse.test(text)) return products;
  if (previous.length && followUp.test(text)) return previous;
  if (/\b(prices?|colou?rs?|how much)\b/.test(text)) return products;
  return [];
}

export function reply({ message, context = [] }) {
  const text = normalize(message);
  const previous = [...new Set(context)].map(id => products.find(p => p.id === id)).filter(Boolean);
  const save = wishlist(text, previous);
  if (save) return save;
  const facts = policy(text);
  if (facts) return result(facts, [], previous);

  const cap = budget(text);
  const cheapest = /\b(cheapest|least expensive|lowest price|most affordable|cheaper)\b/.test(text);
  const compare = /\b(compare|comparison|vs|versus|difference|cheaper)\b/.test(text);
  const scoped = previous.length && (compare || /\b(these|those|them|both)\b/.test(text));
  let items = select(text, previous, cap || (cheapest && !scoped));
  if (compare && !items.length && !ordinal.test(text)) items = previous;
  if (cap) {
    items = items.filter(p => cap.strict ? p.price < cap.limit : p.price <= cap.limit);
    if (!items.length) return result(`No matches for that budget (${money(cap.limit)}).`, [], previous);
  }
  if (cheapest && items.length) items = [items.reduce((a, b) => a.price < b.price ? a : b)];
  if (!items.length) return result('Which product would you like to explore?', [], previous);
  if (compare && !cheapest && items.length < 2) {
    return result(`What should I compare with ${items[0].name}?`, items);
  }
  const intro = /\b(gifts?|presents?)\b/.test(text) ? 'Gift ideas:\n' : '';
  const details = compare || /\b(colou?rs?|features?)\b/.test(text);
  return result(intro + describe(items, compare, details), items);
}
