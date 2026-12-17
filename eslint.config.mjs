import js from '@eslint/js';
import globals from 'globals';

export default [
  {ignores: ['dist/', 'coverage/', '**/node_modules/', 'e2e/.build/', 'test-results/', 'playwright-report/']},
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx,mjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {ecmaFeatures: {jsx: true}},
      globals: {...globals.browser},
    },
    rules: {
      'no-console': 'error',
    },
  },
  {
    files: ['test/**', 'e2e/**', '*.config.{js,mjs}', 'rollup.config.mjs', 'scripts/**'],
    languageOptions: {globals: {...globals.browser, ...globals.node}},
    rules: {'no-console': 'off'},
  },
];
