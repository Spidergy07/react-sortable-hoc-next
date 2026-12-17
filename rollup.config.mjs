import {readFileSync} from 'node:fs';
import babel from '@rollup/plugin-babel';
import commonjs from '@rollup/plugin-commonjs';
import resolve from '@rollup/plugin-node-resolve';
import replace from '@rollup/plugin-replace';
import terser from '@rollup/plugin-terser';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));

// A 2020-era baseline: native async/await, no regenerator runtime needed.
const targets = 'chrome >= 80, edge >= 80, firefox >= 78, safari >= 13, ios >= 13';

const babelPlugin = () =>
  babel({
    babelHelpers: 'bundled',
    babelrc: false,
    configFile: false,
    comments: false,
    exclude: 'node_modules/**',
    extensions: ['.js', '.jsx'],
    presets: [
      ['@babel/preset-env', {targets, bugfixes: true}],
      ['@babel/preset-react', {runtime: 'classic'}],
    ],
  });

const external = (id) => !id.startsWith('.') && !id.startsWith('/') && !id.startsWith('\0');

const banner = `/*! ${pkg.name} v${pkg.version} | MIT License | (c) 2016 Claudéric Demers, (c) 2026 Spidergy07 */`;

const umd = ({minify}) => ({
  input: pkg.source,
  external: ['react', 'prop-types'],
  output: {
    name: 'SortableHOC',
    file: minify ? pkg['umd:main'].replace('.js', '.min.js') : pkg['umd:main'],
    format: 'umd',
    banner,
    globals: {react: 'React', 'prop-types': 'PropTypes'},
  },
  plugins: [
    babelPlugin(),
    resolve({extensions: ['.js', '.jsx']}),
    commonjs(),
    replace({
      preventAssignment: true,
      values: {'process.env.NODE_ENV': JSON.stringify(minify ? 'production' : 'development')},
    }),
    minify && terser({format: {comments: /^!/}}),
  ],
});

export default [
  umd({minify: false}),
  umd({minify: true}),
  {
    input: pkg.source,
    external,
    output: [
      {file: pkg.main, format: 'cjs', exports: 'named', banner},
      {file: pkg.module, format: 'esm', banner},
    ],
    plugins: [babelPlugin(), resolve({extensions: ['.js', '.jsx']})],
  },
];
