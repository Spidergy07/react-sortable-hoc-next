import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vitest/config';

const react18 = fileURLToPath(new URL('./test/react18/node_modules/', import.meta.url));

// The react19 project uses the root node_modules (React 19.3). The react18
// project points every React import, including the ones made by Testing
// Library, at test/react18/node_modules (React 18.3). Install it with
// `npm run deps:react18`.
const react18Alias = [
  {find: /^react-dom(\/.*)?$/, replacement: `${react18}react-dom$1`},
  {find: /^react(\/.*)?$/, replacement: `${react18}react$1`},
  {find: /^@testing-library\/react$/, replacement: `${react18}@testing-library/react`},
  {find: /^@testing-library\/dom$/, replacement: `${react18}@testing-library/dom`},
];

const shared = {
  environment: 'jsdom',
  include: ['test/unit/**/*.test.{js,jsx}'],
  setupFiles: ['test/setup.js'],
  restoreMocks: true,
};

export default defineConfig({
  test: {
    projects: [
      {extends: true, test: {...shared, name: 'react19'}},
      {
        extends: true,
        resolve: {alias: react18Alias},
        test: {...shared, name: 'react18'},
      },
    ],
  },
});
