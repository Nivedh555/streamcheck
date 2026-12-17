import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, catalog } from '../src/market.mjs';
import { products } from '../src/shop.mjs';

const ask = (message, context) => answer({ message, context });

test('the six featured items stay intact and every product is addressable by name', () => {
  assert.deepEqual(catalog.slice(0, 6).map(p => p.id), products.map(p => p.id));
  assert.equal(catalog.length, 52);
  assert.equal(new Set(catalog.map(p => p.id)).size, catalog.length);
  for (const p of catalog) {
    assert.ok(p.brand && p.seller && Number.isFinite(p.rating) && p.rating > 0 && p.rating <= 5);
    assert.ok(Number.isFinite(p.price) && p.price > 0);
    const selected = ask('Show me ' + p.name);
    assert.equal(selected.action, 'show');
    assert.deepEqual(selected.ids, [p.id]);
    assert.ok(selected.text.includes('₹' + p.price.toLocaleString('en-IN')));
    assert.ok(ask('Who sells it?', selected.context).text.includes(p.seller));
    assert.equal(ask('Save ' + p.name).action, 'save');
  }
});

test('departments, product attributes and INR bounds apply together', () => {
  for (const dept of ['Electronics', 'Fashion', 'Home', 'Beauty', 'Sports', 'Groceries']) {
    const { ids } = ask('Find ' + dept + ' products');
    assert.deepEqual(ids, catalog.filter(p => p.dept === dept).slice(0, 6).map(p => p.id));
  }
  assert.deepEqual(ask('Show me shoes under ₹5,000').ids, ['90', '91']);
  assert.deepEqual(ask('Shoes under 4,799').ids, ['91']);
  assert.deepEqual(ask('Puma shoes up to Rs. 4,799').ids, ['90']);
  assert.deepEqual(ask('Laptops between INR 70,000 and ₹1 lakh').ids, ['79']);
  assert.deepEqual(ask('Perfumes below 3.5k').ids, ['6']);
  assert.deepEqual(ask('Sports under ₹500').ids, []);
  assert.deepEqual(ask('Show me drones under ₹2000').ids, []);
  assert.deepEqual(ask('Show me something under ₹99').ids, ['35']);
  assert.deepEqual(ask('Cheapest smartphone').ids, ['123']);
  assert.deepEqual(ask('Highest rated laptop').ids, ['79']);
});

test('show one match, then answer about the item or seller without writing', () => {
  const chosen = ask('Show me the cheapest headphones');
  assert.deepEqual(chosen.ids, ['arc']);
  assert.equal(chosen.action, 'show');
  assert.equal(ask('Show me headphones').action, 'answer');
  const seller = ask('Who sells the Apple AirPods Max?');
  assert.deepEqual(seller.ids, ['101']);
  assert.match(seller.text, /Circuit Lane/);
  assert.match(ask('Which sellers are available?').text, /Threadhouse/);
  const shipping = ask('Shipping and returns?', seller.context);
  assert.match(shipping.text, /₹3,000.*14 days/);
  assert.deepEqual(shipping.context, ['101']);
  assert.deepEqual(ask('Show me that one', shipping.context).ids, ['101']);
  assert.deepEqual(ask('Show me the Apple MacBook Pro 14').ids, ['78']);
});

test('comparison order drives pronouns, ordinals and single-item wishlist commands', () => {
  const pair = ask('Compare Puma Future Rider and Nike Air Jordan');
  assert.deepEqual(pair.ids, ['90', '88']);
  assert.match(pair.text, /₹5,100 less/);
  assert.deepEqual(ask('Which is cheaper?', pair.context).ids, ['90']);
  assert.deepEqual(ask('Which one costs more?', pair.context).ids, ['88']);
  assert.deepEqual(ask('Compare the second and first', pair.context).ids, ['88', '90']);
  const last = ask('Show me the last one', pair.context);
  assert.deepEqual(last.ids, ['88']);
  assert.equal(last.action, 'show');
  const saved = ask('Please add it to my wish list!', last.context);
  assert.equal(saved.action, 'save');
  assert.deepEqual(saved.ids, ['88']);
  assert.deepEqual(ask('save the first one', pair.context).ids, ['90']);
  assert.deepEqual(ask('save the AirPods Max').ids, ['101']);
});

test('ambiguous, conditional and negative requests never save', () => {
  const before = structuredClone(catalog);
  const context = Object.freeze(['90', '101']);
  for (const message of ['Save both', 'save it', 'save my wishlist', 'save headphones', 'save Apple',
    'save the lamp', 'add the AirPods Max to cart', 'add it to my wishlist', 'save the third one',
    'save the Puma shoes if the price drops', 'do not save it', 'save the first one?',
    'save the Puma and Nike', 'save one', 'can you save the Puma shoes?', 'save money']) {
    assert.equal(ask(message, context).action, 'answer', message);
  }
  assert.equal(ask('save it', ['unknown']).action, 'answer');
  assert.deepEqual(catalog, before);
});
