import assert from 'node:assert/strict';
import test from 'node:test';
import { products, reply } from '../src/shop.mjs';

const ask = (message, context) => reply({ message, context });

test('catalog order, numeric INR prices and exact name lookups', () => {
  assert.deepEqual(products.map(p => [p.id, p.price]), [
    ['arc', 8990], ['halo', 3290], ['type', 5490], ['moss', 3990], ['frame', 12990], ['tick', 1490],
  ]);
  for (const product of products) {
    assert.deepEqual(Object.keys(product), ['id', 'name', 'category', 'price', 'description', 'features', 'color']);
    assert.ok(product.features.length && product.features.every(f => typeof f === 'string'));
    const answer = ask(`How much is the ${product.name}?`);
    assert.deepEqual(answer.ids, [product.id]);
    assert.ok(answer.text.includes(`₹${product.price.toLocaleString('en-IN')}`));
    assert.ok(ask('What color is it?', answer.context).text.toLowerCase().includes(product.color));
  }
});

test('aliases, categories and gift filters', () => {
  for (const [term, id] of Object.entries({ headphone: 'arc', headset: 'arc', light: 'halo', lamp: 'halo',
    keyboard: 'type', speaker: 'moss', camera: 'frame', clock: 'tick' })) {
    assert.deepEqual(ask(`Tell me about the ${term}`).ids, [id]);
  }
  assert.deepEqual(ask('Audio products').ids, ['arc', 'moss']);
  assert.deepEqual(ask('Ivory gifts').ids, ['arc', 'tick']);
  assert.deepEqual(ask('What is cheapest?').ids, ['tick']);
  assert.deepEqual(ask('Cheapest audio?').ids, ['moss']);
});

test('budget accepts currency variants, filters matches and respects strict boundaries', () => {
  for (const amount of ['₹4,000', 'Rs. 4000', 'Rs 4,000', 'INR 4,000', '4k']) {
    assert.deepEqual(ask(`Gift ideas under ${amount}`).ids, ['halo', 'moss', 'tick']);
  }
  assert.deepEqual(ask('under ₹3,290').ids, ['tick']);
  assert.deepEqual(ask('up to INR 3290').ids, ['halo', 'tick']);
  assert.deepEqual(ask('audio below ₹5,000').ids, ['moss']);
  assert.deepEqual(ask('camera under 10000').ids, []);
  assert.deepEqual(ask('under 500').ids, []);
});

test('comparison order drives ordinal and wishlist follow-ups', () => {
  const pair = ask('Compare Moss Speaker and Arc Headphones');
  assert.deepEqual(pair.context, ['moss', 'arc']);
  assert.match(pair.text, /portable/i);
  assert.match(pair.text, /over-ear/i);
  assert.match(pair.text, /₹5,000 less/);
  assert.deepEqual(ask('Which is cheaper?', pair.context).ids, ['moss']);
  const second = ask('What about the second one?', pair.context);
  assert.deepEqual(second.ids, ['arc']);
  assert.deepEqual(ask('add it to my wishlist', second.context), {
    action: 'save', ids: ['arc'], context: ['arc'], text: 'Saved Arc Headphones to your wishlist.',
  });
});

test('policy is factual and preserves prior products', () => {
  const answer = ask('Shipping and returns? Warranty?', ['halo']);
  assert.match(answer.text, /free.*₹3,000.*₹150/i);
  assert.match(answer.text, /unused.*14 days/);
  assert.match(answer.text, /1-year/);
  assert.deepEqual(answer.context, ['halo']);
  assert.deepEqual(answer.ids, []);
});

test('explicit single-product commands only, with no mutation', () => {
  const snapshot = structuredClone(products);
  const context = Object.freeze(['frame', 'halo']);
  for (const message of ['save the lamp', 'Please add Halo Lamp to my wish list!', 'save the second one']) {
    const answer = ask(message, context);
    assert.equal(answer.action, 'save');
    assert.deepEqual(answer.ids, ['halo']);
  }
  for (const message of ['save it', 'add it to my wishlist', 'save both', 'save the lamp and clock',
    'save the lamp or keyboard', 'Can you save the lamp?', 'save the lamp?', 'do not save the lamp',
    "don't add it to my wishlist", 'never save the lamp', 'save the lamp if it is cheap',
    'add the lamp to cart', 'show my wishlist', 'save money on a lamp', 'save the third one',
    'save the lamps', 'write a poem', '']) {
    assert.equal(ask(message, context).action, 'answer', message);
  }
  assert.equal(ask('save it').action, 'answer');
  assert.equal(ask('save it', ['bogus']).action, 'answer');
  assert.deepEqual(products, snapshot);
});
