import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it, vi} from 'vitest';

import * as api from '../../src';
import {
  closest,
  getLockPixelOffsets,
  getPosition,
  getTargetIndex,
  isTouchEvent,
  limit,
  omit,
  provideDisplayName,
} from '../../src/utils';
import Manager from '../../src/Manager';
import defaultShouldCancelStart from '../../src/SortableContainer/defaultShouldCancelStart';

describe('public API', () => {
  it('keeps the upstream exports', () => {
    expect(Object.keys(api).sort()).toEqual(
      [
        'SortableContainer',
        'SortableElement',
        'SortableHandle',
        'arrayMove',
        'sortableContainer',
        'sortableElement',
        'sortableHandle',
      ].sort(),
    );
    expect(api.sortableContainer).toBe(api.SortableContainer);
    expect(api.sortableElement).toBe(api.SortableElement);
    expect(api.sortableHandle).toBe(api.SortableHandle);
  });

  it('keeps the upstream display names', () => {
    function Thing() {
      return null;
    }
    expect(api.SortableContainer(Thing).displayName).toBe('sortableList(Thing)');
    expect(api.SortableElement(Thing).displayName).toBe('sortableElement(Thing)');
    expect(api.SortableHandle(Thing).displayName).toBe('sortableHandle(Thing)');
  });
});

describe('arrayMove', () => {
  it('moves items without mutating and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const input = [1, 2, 3, 4];

    expect(api.arrayMove(input, 0, 2)).toEqual([2, 3, 1, 4]);
    expect(api.arrayMove(input, 3, 0)).toEqual([4, 1, 2, 3]);
    expect(api.arrayMove(input, 0, -1)).toEqual([2, 3, 4, 1]);
    expect(input).toEqual([1, 2, 3, 4]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('array-move');
  });
});

describe('utils', () => {
  it('omit', () => {
    expect(omit({a: 1, b: 2, c: 3}, ['b'])).toEqual({a: 1, c: 3});
  });

  it('limit', () => {
    expect(limit(0, 10, -5)).toBe(0);
    expect(limit(0, 10, 50)).toBe(10);
    expect(limit(0, 10, 5)).toBe(5);
  });

  it('getTargetIndex', () => {
    // (newIndex, prevIndex, oldIndex)
    expect(getTargetIndex(2, 1, 0)).toBe(2);
    expect(getTargetIndex(2, 3, 0)).toBe(3);
    expect(getTargetIndex(1, 0, 4)).toBe(0);
    expect(getTargetIndex(2, 2, 2)).toBe(2);
  });

  it('getLockPixelOffsets', () => {
    expect(getLockPixelOffsets({width: 200, height: 100, lockOffset: '50%'})).toEqual([
      {x: 100, y: 50},
      {x: 100, y: 50},
    ]);
    expect(getLockPixelOffsets({width: 200, height: 100, lockOffset: [10, '20px']})).toEqual([
      {x: 10, y: 10},
      {x: 20, y: 20},
    ]);
    expect(() => getLockPixelOffsets({width: 1, height: 1, lockOffset: '5em'})).toThrow(
      /lockOffset value should be a number/,
    );
    expect(() => getLockPixelOffsets({width: 1, height: 1, lockOffset: [1, 2, 3]})).toThrow(
      /exactly two values/,
    );
  });

  it('getPosition and isTouchEvent', () => {
    expect(getPosition({pageX: 1, pageY: 2})).toEqual({x: 1, y: 2});
    expect(getPosition({touches: [{pageX: 3, pageY: 4}]})).toEqual({x: 3, y: 4});
    expect(getPosition({touches: [], changedTouches: [{pageX: 5, pageY: 6}]})).toEqual({
      x: 5,
      y: 6,
    });
    expect(Boolean(isTouchEvent({touches: [{}]}))).toBe(true);
    expect(Boolean(isTouchEvent({pageX: 0}))).toBe(false);
  });

  it('closest and provideDisplayName', () => {
    const outer = document.createElement('div');
    const inner = document.createElement('span');
    outer.appendChild(inner);
    outer.marker = true;
    expect(closest(inner, (el) => el.marker)).toBe(outer);
    expect(closest(inner, () => false)).toBe(null);
    expect(provideDisplayName('x', {displayName: 'Y'})).toBe('x(Y)');
    expect(provideDisplayName('x', {})).toBe('x');
  });

  it('defaultShouldCancelStart cancels on form controls and contenteditable', () => {
    for (const tag of ['input', 'textarea', 'select', 'option', 'button']) {
      expect(defaultShouldCancelStart({target: document.createElement(tag)})).toBe(true);
    }
    const editable = document.createElement('div');
    editable.contentEditable = 'true';
    const child = document.createElement('b');
    editable.appendChild(child);
    expect(defaultShouldCancelStart({target: child})).toBe(true);
    expect(defaultShouldCancelStart({target: document.createElement('li')})).toBe(false);
  });

  it('Manager keeps refs per collection and ignores unknown removals', () => {
    const manager = new Manager();
    const a = {node: {sortableInfo: {index: 1}}};
    const b = {node: {sortableInfo: {index: 0}}};
    manager.add('c', a);
    manager.add('c', b);
    manager.active = {collection: 'c', index: 1};
    expect(manager.getActive()).toBe(a);
    expect(manager.getOrderedRefs()).toEqual([b, a]);
    manager.remove('c', a);
    expect(manager.refs.c).toEqual([b]);
    expect(() => manager.remove('missing', a)).not.toThrow();
  });
});

describe('React 19 removed APIs', () => {
  const root = join(__dirname, '../../src');
  const files = [];
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        walk(path);
      } else if (/\.jsx?$/.test(name)) {
        files.push(path);
      }
    }
  })(root);

  const code = files
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n')
    .replace(/\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  // Error messages may mention findDOMNode by name, so drop string literals
  // before looking for identifiers.
  const identifiers = code.replace(/'[^'\n]*'|`[^`]*`/g, "''");

  it.each([
    ['findDOMNode', identifiers, /findDOMNode/],
    ['legacy contextTypes', identifiers, /contextTypes/],
    ['legacy childContextTypes', identifiers, /childContextTypes/],
    ['legacy getChildContext', identifiers, /getChildContext/],
    ['UNSAFE_/componentWill* lifecycles', identifiers, /UNSAFE_|componentWill(Mount|ReceiveProps|Update)\b/],
    ['string refs', code, /\bref=("|'|\{\s*["'`])/],
    ['react-dom (only react is needed)', code, /from\s+'react-dom|require\('react-dom/],
  ])('source does not use %s', (_name, text, pattern) => {
    expect(files.length).toBeGreaterThan(5);
    expect(text).not.toMatch(pattern);
  });
});
