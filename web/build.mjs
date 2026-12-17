import { build } from 'esbuild';
import { copyFile, mkdir, rm } from 'node:fs/promises';
import products from '../data/products.json' with { type: 'json' };

const hosted = process.argv[2] === '--hosted';
const outdir = hosted ? 'dist' : '.state/dist';
if (hosted) {
  if (process.versions.node.split('.')[0] !== '24') throw new Error('Select Node.js 24.x for the hosted project.');
  await rm(outdir, { recursive: true, force: true });
  await mkdir('dist/products', { recursive: true });
  for (const file of ['index.html', 'catalog.png', 'sample.json', 'hero-arc.png', 'hero-home.png', 'hero-run.png']) {
    await copyFile(`public/${file}`, `dist/${file}`);
  }
  for (const { thumbnail } of products) {
    if (!/^\/products\/\d{1,3}\.webp$/.test(thumbnail)) throw new Error('Invalid product photo path');
    await copyFile(`public${thumbnail}`, `dist${thumbnail}`);
  }
  await copyFile('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', 'dist/inter.woff2');
}
await build({
  entryPoints: [hosted ? 'web/main.jsx' : process.argv[2] || 'web/main.jsx'],
  define: { 'import.meta.hosted': String(hosted) },
  bundle: true, external: ['/inter.woff2', '/catalog.png'], format: 'esm', target: 'es2022',
  minify: true, outfile: `${outdir}/app.js`,
});
