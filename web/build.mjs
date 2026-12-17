import { build } from 'esbuild';
await build({entryPoints:[process.argv[2] || 'web/main.jsx'],bundle:true,external:['/inter.woff2','/catalog.png'],format:'esm',target:'es2022',minify:true,outfile:'.state/dist/app.js'});
