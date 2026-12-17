import {afterEach, beforeEach, expect} from 'vitest';
import {cleanup} from '@testing-library/react';

// Every test fails if anything calls console.error, unless the test takes the
// message with takeConsoleErrors() and asserts on it.
let errors = [];
let original;

beforeEach(() => {
  errors = [];
  original = console.error;
  console.error = (...args) => {
    errors.push(args.map(String).join(' '));
  };
});

afterEach(() => {
  cleanup();
  console.error = original;
  const unexpected = errors;
  errors = [];
  expect(unexpected, 'unexpected console.error calls').toEqual([]);
});

export function takeConsoleErrors() {
  const taken = errors;
  errors = [];
  return taken;
}

