/* global process */
import * as React from 'react';

import {getComponentName} from './utils';

// React 19 passes `ref` to function components as a regular prop. Older
// versions only let host components, class components and forwardRef/memo
// wrappers receive a ref, and warn for plain function components.
const REACT_MAJOR = parseInt(React.version, 10);
const REF_IS_PROP = REACT_MAJOR >= 19;

const FORWARD_REF_TYPE = Symbol.for('react.forward_ref');
const MEMO_TYPE = Symbol.for('react.memo');

export function canReceiveRef(type) {
  if (REF_IS_PROP || typeof type === 'string') {
    return true;
  }

  if (type && type.$$typeof === MEMO_TYPE) {
    return canReceiveRef(type.type);
  }

  if (type && type.$$typeof === FORWARD_REF_TYPE) {
    return true;
  }

  if (typeof type === 'function') {
    return Boolean(type.prototype && type.prototype.isReactComponent);
  }

  return true;
}

export function isDOMElement(value) {
  return (
    value != null && typeof value === 'object' && value.nodeType === 1
  );
}

function isClassComponent(type) {
  return (
    typeof type === 'function' &&
    Boolean(type.prototype && type.prototype.isReactComponent)
  );
}

const reported = new WeakSet();

/*
 * findDOMNode was removed in React 19, so every HOC now attaches a ref to the
 * component it wraps. When that ref never reaches a DOM element we can't make
 * the item sortable, so we explain why and how to fix it (once per type).
 */
export function reportMissingNode(hocName, WrappedComponent, received) {
  if (process.env.NODE_ENV === 'production') {
    return;
  }

  const key =
    WrappedComponent !== null &&
    (typeof WrappedComponent === 'object' ||
      typeof WrappedComponent === 'function')
      ? WrappedComponent
      : null;

  if (key) {
    if (reported.has(key)) {
      return;
    }
    reported.add(key);
  }

  const name = getComponentName(WrappedComponent) || 'Component';
  let reason;

  if (received != null && !isDOMElement(received)) {
    reason = `the ref resolved to a component instance instead of a DOM element`;
  } else if (!canReceiveRef(WrappedComponent)) {
    reason = `${name} is a function component, and React ${React.version} only passes refs to forwardRef components`;
  } else {
    reason = `${name} did not attach the ref it received to a DOM element (or rendered nothing)`;
  }

  const lines = [
    `react-sortable-hoc: ${hocName}(${name}) could not find its DOM node: ${reason}.`,
    '',
    'findDOMNode was removed in React 19, so react-sortable-hoc-next locates DOM nodes with a ref.',
    `Fix: pass that ref to the root DOM element rendered by ${name}.`,
    '',
    '  // React 19: `ref` is a regular prop',
    `  const ${safeIdentifier(name)} = ({ref, value}) => <li ref={ref}>{value}</li>;`,
    '',
    '  // React 16.8 to 18: use forwardRef',
    `  const ${safeIdentifier(name)} = React.forwardRef(({value}, ref) => <li ref={ref}>{value}</li>);`,
  ];

  if (isClassComponent(WrappedComponent)) {
    lines.push(
      '',
      `${name} is a class component, and a ref on a class points at the instance, not at the DOM.`,
      'Wrap it in a forwardRef function component that puts the ref on a DOM element, or render the DOM element directly.',
    );
  }

  if (hocName === 'sortableContainer') {
    lines.push(
      '',
      'Containers can also keep their wrapped component unchanged and pass `getContainer`, a function that returns the scrollable DOM node (use `{withRef: true}` to receive the wrapped instance).',
    );
  }

  lines.push(
    '',
    'See https://github.com/Spidergy07/react-sortable-hoc-next#migrating-wrapped-components',
  );

  // eslint-disable-next-line no-console
  console.error(lines.join('\n'));
}

function safeIdentifier(name) {
  return /^[A-Z][A-Za-z0-9_$]*$/.test(name) ? name : 'Item';
}
