// Builds the e2e fixture once per React version with Vite, against the built
// package in dist/, then serves e2e/.build over HTTP for Playwright.
import {createServer} from 'node:http';
import {existsSync, readFileSync, statSync} from 'node:fs';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'e2e/.build');
const port = Number(process.env.E2E_PORT || 4179);

const VERSIONS = {
  react19: join(root, 'node_modules'),
  react18: join(root, 'test/react18/node_modules'),
  // Smoke coverage for the low end of the peer range (no Testing Library).
  react17: join(root, 'test/react17/node_modules'),
  react16: join(root, 'test/react16/node_modules'),
};

const legacyClient = join(root, 'e2e/fixture/legacy-client.js');

const bundle = join(root, 'dist/react-sortable-hoc.esm.js');
if (!existsSync(bundle)) {
  throw new Error('dist/ is missing: run `npm run build` first.');
}

for (const [name, modules] of Object.entries(VERSIONS)) {
  if (!existsSync(join(modules, 'react'))) {
    console.warn(`[e2e] skipping ${name}: ${modules}/react is not installed`);
    continue;
  }
  await build({
    root: join(root, 'e2e/fixture'),
    base: `/${name}/`,
    logLevel: 'warn',
    configFile: false,
    // Development builds keep React's dev warnings, which the tests treat
    // as failures.
    mode: 'development',
    define: {'process.env.NODE_ENV': '"development"'},
    resolve: {
      alias: [
        {find: /^react-sortable-hoc$/, replacement: bundle},
        ...(name === 'react17' || name === 'react16'
          ? [{find: /^react-dom\/client$/, replacement: legacyClient}]
          : []),
        {find: /^react-dom(\/.*)?$/, replacement: `${modules}/react-dom$1`},
        {find: /^react(\/.*)?$/, replacement: `${modules}/react$1`},
      ],
    },
    build: {outDir: join(out, name), emptyOutDir: true, minify: false},
  });
}

const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css'};

createServer((req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (path.endsWith('/')) {
    path += 'index.html';
  }
  const file = join(out, path);
  if (!file.startsWith(out) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, {'content-type': types[extname(file)] || 'application/octet-stream'});
  res.end(readFileSync(file));
}).listen(port, '127.0.0.1', () => {
  console.log(`[e2e] serving ${out} on http://127.0.0.1:${port}`);
});
