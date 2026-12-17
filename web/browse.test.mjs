import test from 'node:test';
import assert from 'node:assert/strict';
import { filterProducts } from './browse.mjs';

function product(id, name, price, options = {}) {
  return Object.freeze({ id, name, price, dept: 'Electronics', rating: 4.5, seller: 'Circuit Lane', ...options });
}
const shoes = { dept: 'Fashion', seller: 'Threadhouse', features: ['mens', 'shoes'] };
const phoneAccessory = { features: ['mobile', 'accessories'] };
const stock = Object.freeze([
  product('arc', 'Arc Headphones', 8990, { color: 'ivory', rating: 4.6 }),
  product('moss', 'Moss Speaker', 3990, { color: 'olive', features: ['portable'] }),
  product('halo', 'Halo Lamp', 3290, { dept: 'Home', seller: 'Room & Co.' }),
  product('34', 'Nescafé Coffee', 425, { dept: 'Groceries', seller: 'Daily Pantry' }),
  product('78', 'Apple MacBook Pro 14 Inch Space Grey', 129990, { features: ['laptops'] }),
  product('88', 'Nike Air Jordan', 9899, shoes),
  product('90', 'Puma Future Rider Trainers', 4799, shoes),
  product('91', 'Sports Sneakers', 3450, shoes),
  product('99', 'Amazon Echo Plus', 8299, phoneAccessory),
  product('100', 'Apple Airpods', 10900, phoneAccessory),
  product('101', 'Apple AirPods Max Silver', 42990, phoneAccessory),
  product('103', 'Apple HomePod Mini', 8900, phoneAccessory),
  product('107', 'Beats Flex Wireless Earphones', 3590, { ...phoneAccessory, rating: 4.9 }),
  product('123', 'iPhone 13 Pro', 59990, { features: ['smartphones'], brand: 'Apple', description: 'An excellent camera.' }),
  product('155', 'Classic Sun Glasses', 1199, { dept: 'Fashion' }),
  product('47', 'Table Lamp', 2199, { dept: 'Home' }),
  product('160', 'Galaxy Tab S8 Plus', 43999, { features: ['tablets'] }),
]);
const ids = options => filterProducts(stock, options).map(p => p.id);
const search = query => ids({ query });

test('featured returns a fresh array of the original objects and preserves curated order', () => {
  const result = filterProducts(stock);
  assert.notEqual(result, stock);
  assert.ok(result.every((item, i) => item === stock[i]));
  assert.deepEqual(filterProducts(stock, { collection: 'everything' }), stock);
  assert.deepEqual(filterProducts([], { query: 'coffee' }), []);
});

test('exact facets combine with each other, range boundaries, and free text', () => {
  assert.deepEqual(ids({ dept: 'Fashion', seller: 'Threadhouse', query: 'shoes', min: 3450, max: 4799 }), ['90', '91']);
  assert.deepEqual(ids({ dept: 'fashion' }), []);
  assert.deepEqual(ids({ seller: 'Circuit' }), []);
  assert.deepEqual(ids({ query: 'circuit', rating: 4.6 }), ['arc', '107']);
  assert.deepEqual(ids({ min: 9000, max: 1000 }), []);
});

test('collection membership and sorting preserve ties and the source order', () => {
  assert.deepEqual(ids({ collection: 'audio' }), ['arc', 'moss', '99', '100', '101', '103', '107']);
  assert.deepEqual(ids({ collection: 'home' }), ['halo', '47']);
  const collection = 'sneakers';
  assert.deepEqual(ids({ collection, sort: 'low' }), ['91', '90', '88']);
  assert.deepEqual(ids({ collection, sort: 'high' }), ['88', '90', '91']);
  assert.deepEqual(ids({ collection, sort: 'rating' }), ['88', '90', '91']);
  assert.deepEqual(ids({ collection: 'audio', sort: 'rating', min: 3500 }).slice(0, 3), ['107', 'arc', 'moss']);
  assert.deepEqual(ids({ collection }), ['88', '90', '91']);
});

test('accent folding, compound names, partial terms and plurals work across fields', () => {
  assert.deepEqual(search('  NESCafe   COF '), ['34']);
  assert.deepEqual(search('Air    pods MAX'), ['101']);
  assert.deepEqual(search('Ivory headph'), ['arc']);
  assert.deepEqual(search('portable speakers'), ['moss']);
  assert.deepEqual(search('Room & Co.'), ['halo']);
  assert.deepEqual(search('gray notebooks'), ['78']);
  assert.deepEqual(search('Apple mobile'), ['123']);
  assert.deepEqual(search('earbuds'), ['100', '107']);
  assert.deepEqual(search('earphones'), ['100', '107']);
  assert.deepEqual(search('trainers'), ['88', '90', '91']);
  assert.deepEqual(search('sunglasses'), ['155']);
  assert.deepEqual(search('Mac book Pro 14'), ['78']);
});

test('prices recognize rupee and shorthand amounts, retain strictness and intersect filters', () => {
  assert.deepEqual(search('headphones under ₹10,000'), ['arc']);
  assert.deepEqual(search('earphones below 5k'), ['107']);
  assert.deepEqual(search('trainers under Rs. 4,799'), ['91']);
  assert.deepEqual(search('trainers up to INR 4,799'), ['90', '91']);
  assert.deepEqual(search('shoes above 4799'), ['88']);
  assert.deepEqual(search('shoes at least ₹4,799'), ['88', '90']);
  assert.deepEqual(search('shoes over 4K and below 9.5k'), ['90']);
  assert.deepEqual(search('sneakers between ₹3,450 and 5K'), ['90', '91']);
  assert.deepEqual(search('laptop above 1 lakh'), ['78']);
  assert.deepEqual(ids({ query: 'below 5K', min: 4000 }), ['90']);
  assert.deepEqual(search('iPhone 13 Pro'), ['123']);
});

test('unknown words and incidental description matches do not broaden results', () => {
  assert.deepEqual(search('camera'), []);
  assert.deepEqual(search('unlisted headphones below ₹10,000'), []);
  assert.deepEqual(search('table'), ['47']);
  assert.deepEqual(search('Home'), ['halo', '47']);
  assert.deepEqual(search('mobile'), ['123']);
  assert.deepEqual(search('drones'), []);
});
