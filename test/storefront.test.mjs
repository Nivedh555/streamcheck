import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { transformSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { catalog } from '../src/market.mjs';
import { localServer } from '../src/server.mjs';
import { filterProducts } from '../web/browse.mjs';

const ids = options => filterProducts(catalog, options).map(p => p.id);
const campaigns = [
  ['audio', '/hero-arc.png', ['arc', 'moss', '99', '100', '101', '103', '107']],
  ['sneakers', '/hero-run.png', ['88', '90', '91']],
  ['home', '/hero-home.png', catalog.filter(p => p.dept === 'Home').map(p => p.id)],
];

test('each of the 52 titles finds its listing within the five search suggestions', () => {
  assert.equal(catalog.length, 52);
  assert.equal(new Set(ids()).size, 52);
  for (const p of catalog) {
    assert.ok(ids({ query: p.name }).slice(0, 5).includes(p.id), p.name);
  }
});

test('department and seller facets return exactly their listings, including price endpoints', () => {
  for (const field of ['dept', 'seller']) {
    for (const value of new Set(catalog.map(p => p[field]))) {
      const expected = catalog.filter(p => p[field] === value);
      assert.deepEqual(filterProducts(catalog, { [field]: value }), expected, value);
    }
  }
  const shoes = { dept: 'Fashion', seller: 'Threadhouse', min: 3450, max: 4799, query: 'shoes' };
  assert.deepEqual(ids(shoes), ['90', '91']);
  assert.deepEqual(ids({ ...shoes, rating: 4.2 }), ['91']);
  assert.deepEqual(ids({ ...shoes, seller: 'Circuit Lane' }), []);
  assert.deepEqual(ids({ query: 'sneakers under ₹4,799' }), ['91']);
  assert.deepEqual(ids({ query: 'sneakers up to ₹4,799' }), ['90', '91']);
  assert.deepEqual(ids({ query: 'headphones under ₹10,000' }), ['arc']);
});

test('sorts preserve ties, featured order and all original product data', () => {
  const before = structuredClone(catalog);
  for (const [sort, compare] of [
    ['low', (a, b) => a.price - b.price],
    ['high', (a, b) => b.price - a.price],
    ['rating', (a, b) => b.rating - a.rating],
  ]) {
    assert.deepEqual(filterProducts(catalog, { sort }), before.toSorted(compare), sort);
    assert.deepEqual(catalog, before);
  }
  const featured = filterProducts(catalog, { sort: 'featured' });
  assert.notEqual(featured, catalog);
  assert.deepEqual(featured, before);
});

test('campaigns isolate audio, sneakers and the entire Home department', () => {
  for (const [collection, , expected] of campaigns) {
    assert.ok(expected.length > 0);
    assert.deepEqual(ids({ collection }), expected, collection);
  }
  assert.deepEqual(ids({ collection: 'sneakers', max: 5000, sort: 'low' }), ['91', '90']);
  assert.deepEqual(ids({ collection: 'audio', query: 'lamp' }), []);
});

test('the rendered storefront exposes shopping controls and one tabbable campaign action', async () => {
  // Compile JSX in memory for React server rendering; no browser or build output needed.
  const hooks = registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
      if (!url.endsWith('.jsx')) return nextLoad(url, context);
      const { code } = transformSync(readFileSync(new URL(url)), { loader: 'jsx' });
      return { format: 'module', source: code, shortCircuit: true };
    },
  });
  try {
    const { default: Shop } = await import('../web/Shop.jsx');
    const html = renderToStaticMarkup(createElement(Shop, { products: catalog, saved: [] }));
    for (const label of ['Search products', 'Departments', 'Filters', 'Sort products',
      'Wishlist, 0 items', 'Cart, 0 items', 'View Arc Headphones', 'Add Arc Headphones to cart',
      'Add to wishlist: Arc Headphones', 'Featured collections', 'Previous collection', 'Next collection']) {
      assert.ok(html.includes(`aria-label="${label}"`), label);
    }
    for (const text of ['Shop all', 'Ask Mira', 'Show more products', 'Featured',
      'Price low to high', 'Price high to low', 'Highest rated']) {
      assert.ok(html.includes(`>${text}<`) || html.includes(`>${text} <`), text);
    }
    for (const [id, path] of campaigns) {
      assert.ok(html.includes(`aria-label="Show ${id} collection"`), id);
      assert.ok(html.includes(`<img src="${path}"`), path);
      assert.ok(html.includes(`tabindex="${id === 'audio' ? 0 : -1}">Shop ${id} `), id);
    }
  } finally {
    hooks.deregister();
  }
});

test('loopback serves each campaign panorama as its own PNG', async t => {
  const server = localServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const [, path] of campaigns) {
    const response = await fetch(base + path, { redirect: 'error' });
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-type'), 'image/png', path);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], path);
    assert.ok(bytes.readUInt32BE(16) > bytes.readUInt32BE(20), path);
    assert.ok(bytes.equals(readFileSync(new URL('../public' + path, import.meta.url))), path);
  }
});
