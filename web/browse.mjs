const audio = new Set(['arc', 'moss', '99', '100', '101', '103', '107']);
const sneakers = new Set(['88', '90', '91']);
const aliases = new Map(Object.entries({
  halo: 'lighting', 1: 'makeup', 3: 'makeup', 4: 'makeup', 47: 'lighting',
  99: 'speaker alexa', 100: 'wireless earbuds', 101: 'wireless headphones over ear',
  103: 'speaker', 106: 'smartwatch', 107: 'earbuds', 123: 'phone',
  147: 'soccer', 160: 'android',
}));

const synonyms = new Map(Object.entries({
  earphone: 'earbud', headset: 'headphone', earpiece: 'earbud',
  cellphone: 'phone', mobile: 'phone', smartphone: 'phone', notebook: 'laptop',
  footwear: 'sneaker', trainer: 'sneaker', shoe: 'sneaker',
  shades: 'sunglass', perfume: 'fragrance', decor: 'decoration', grey: 'gray',
  couch: 'sofa', light: 'lamp', apparel: 'fashion', handbag: 'bag',
  man: 'men', woman: 'women',
}));
const filler = new Set('a an and the please show me find for in by from with some all products items price priced'.split(' '));
const fold = text => text.normalize('NFKD').toLowerCase().replaceAll(/[\p{M}’']/gu, '');

function singular(word) {
  if (word === 'lens' || /(?:ss|us|is)$/.test(word)) return word;
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (/(?:sses|ches|toes)$/.test(word)) return word.slice(0, -2);
  return word.length > 2 ? word.replace(/s$/, '') : word;
}

function tokens(text) {
  const normalized = fold(text).replaceAll(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .replaceAll(/\bmobile accessor(?:y|ies)\b/g, 'mobileaccessory')
    .replaceAll(/\b(air pod|mac book|i phone|i pad|ear bud|ear phone|head phone|smart phone|smart watch|sun glass)/g,
      match => match.replace(' ', ''));
  return normalized.split(' ').filter(word => word && !filler.has(word))
    .map(word => synonyms.get(word) ?? singular(word)).map(word => synonyms.get(word) ?? word);
}

// Index identifying fields only. An iPhone description that mentions a camera is not a camera.
function productTerms(product) {
  const { name, brand, category, dept, color, seller, features = [] } = product;
  const id = String(product.id);
  const fields = [name, brand, category, dept, color, seller, aliases.get(id),
    ...features.map(f => f === 'mobile' ? 'mobileaccessory' : f)];
  if (audio.has(id)) fields.push('audio');
  if (sneakers.has(id)) fields.push('sneakers');
  return tokens(fields.join(' '));
}

function matchQuery(products, words) {
  if (!words.length) return () => true;
  const departments = new Map(products.filter(p => p.dept).map(p => [tokens(p.dept).join(' '), p.dept]));
  const department = departments.get(words.join(' '));
  if (department) return p => p.dept === department;
  const rows = new Map(products.map(p => [p, productTerms(p)]));
  // Prefer an exact catalog word when available so "table" doesn't retrieve tablets.
  const exact = new Set([...rows.values()].flat());
  const matches = (word, term) => word === term || (!exact.has(word) && term.startsWith(word));
  return p => words.every(word => rows.get(p).some(term => matches(word, term)));
}

// Keep model numbers such as "iPhone 13 Pro" unless a price operator or currency marks an amount.
function parseQuery(query) {
  const limits = [];
  const text = fold(query).replaceAll(/(\d),(?=\d)/g, '$1').replaceAll(/\s+/g, ' ')
    .replaceAll(/\b(?:inr|rs)\b\.?/g, '₹').replaceAll('₹ ', '₹')
    .replaceAll(/\b(\d+(?:\.\d+)?) ?(k|lakhs?)\b/g, (_, n, unit) => '₹' + Number(n) * (unit === 'k' ? 1000 : 100000))
    .replaceAll('₹₹', '₹')
    .replaceAll(/\b(?:between|from) ₹?(\d+) (?:and|to) ₹?(\d+)\b/g, (_, low, high) => {
      limits.push(n => n >= Number(low) && n <= Number(high));
      return ' ';
    })
    .replaceAll(/(?:\b(under|below|less than|above|over|more than|at least|up to|at most|within|max|budget(?: of)?) ₹?|₹)(\d+(?:\.\d+)?)\b/g,
      (_, op, amount) => {
        const price = Number(amount);
        if (['under', 'below', 'less than'].includes(op)) limits.push(n => n < price);
        else if (['over', 'above', 'more than'].includes(op)) limits.push(n => n > price);
        else if (op === 'at least') limits.push(n => n >= price);
        else limits.push(n => n <= price);
        return ' ';
      });
  return { words: tokens(text), inBudget: price => limits.every(check => check(price)) };
}

function inCollection(product, collection) {
  if (collection === 'home') return product.dept === 'Home';
  if (collection === 'audio') return audio.has(String(product.id));
  if (collection === 'sneakers') return sneakers.has(String(product.id));
  return true;
}

export function filterProducts(products, {
  dept = '', query = '', sort = 'featured', min = 0, max = Infinity, rating = 0, seller = '', collection = '',
} = {}) {
  const { words, inBudget } = parseQuery(query);
  const matchesWords = matchQuery(products, words);
  const matches = products.filter(p =>
    (!dept || p.dept === dept) && (!seller || p.seller === seller) && inCollection(p, collection) &&
    p.price >= min && p.price <= max && (p.rating ?? 0) >= rating && inBudget(p.price) && matchesWords(p));
  if (sort === 'low') matches.sort((a, b) => a.price - b.price);
  if (sort === 'high') matches.sort((a, b) => b.price - a.price);
  if (sort === 'rating') matches.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  return matches;
}
