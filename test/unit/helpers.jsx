import * as React from 'react';
import {act, render} from '@testing-library/react';

import {
  SortableContainer,
  SortableElement,
  SortableHandle,
  arrayMove,
} from '../../src';

export const REACT_MAJOR = parseInt(React.version, 10);

/*
 * jsdom has no layout engine, so offsetTop/offsetWidth/getBoundingClientRect
 * are all 0. This shim gives every element inside a [data-axis] container a
 * fixed-size slot, laid out in DOM order along that axis, which is all the
 * sorting maths needs. Real-browser geometry is covered by the e2e suite.
 */
export const ITEM_SIZE = {x: 100, y: 50};

function containerOf(el) {
  const parent = el.parentElement;
  return parent && parent.dataset && parent.dataset.axis ? parent : null;
}

function box(el) {
  if (el.dataset && el.dataset.axis) {
    const axis = el.dataset.axis;
    const count = el.children.length;
    return {
      left: 0,
      top: 0,
      width: axis === 'x' ? ITEM_SIZE.x * count : ITEM_SIZE.x,
      height: axis === 'y' ? ITEM_SIZE.y * count : ITEM_SIZE.y,
    };
  }

  const container = containerOf(el);

  if (container) {
    const axis = container.dataset.axis;
    const i = Array.prototype.indexOf.call(container.children, el);
    return {
      left: axis === 'x' ? i * ITEM_SIZE.x : 0,
      top: axis === 'y' ? i * ITEM_SIZE.y : 0,
      width: ITEM_SIZE.x,
      height: ITEM_SIZE.y,
    };
  }

  return null;
}

// getBoundingClientRect: descendants of an item (e.g. a drag handle) report
// the item's rect so their center is inside the item.
function rect(el) {
  const own = box(el);
  if (own) {
    return own;
  }
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (containerOf(node)) {
      return box(node);
    }
  }
  return null;
}

let installed = false;

export function installLayout() {
  if (installed) {
    return;
  }
  installed = true;

  const proto = window.HTMLElement.prototype;
  const original = {
    offsetTop: Object.getOwnPropertyDescriptor(proto, 'offsetTop'),
    offsetLeft: Object.getOwnPropertyDescriptor(proto, 'offsetLeft'),
    offsetWidth: Object.getOwnPropertyDescriptor(proto, 'offsetWidth'),
    offsetHeight: Object.getOwnPropertyDescriptor(proto, 'offsetHeight'),
  };

  const define = (name, pick) => {
    Object.defineProperty(proto, name, {
      configurable: true,
      get() {
        const b = box(this);
        return b ? pick(b) : original[name].get.call(this);
      },
    });
  };

  define('offsetTop', (b) => b.top);
  define('offsetLeft', (b) => b.left);
  define('offsetWidth', (b) => b.width);
  define('offsetHeight', (b) => b.height);

  const originalRect = window.Element.prototype.getBoundingClientRect;
  window.Element.prototype.getBoundingClientRect = function () {
    const b = rect(this);

    if (!b) {
      return originalRect.call(this);
    }

    const {left, top} = b;

    return {
      left,
      top,
      right: left + b.width,
      bottom: top + b.height,
      width: b.width,
      height: b.height,
      x: left,
      y: top,
    };
  };
}

export function transformOf(el) {
  return el.style.transform;
}

export function center(el) {
  const r = el.getBoundingClientRect();
  return {x: r.left + r.width / 2, y: r.top + r.height / 2};
}

/** Dispatches a native event with the given extra properties, inside act(). */
export function fire(target, type, props = {}) {
  let event;

  if (type.startsWith('mouse')) {
    event = new window.MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      button: props.button || 0,
      clientX: props.x || 0,
      clientY: props.y || 0,
    });
  } else if (type.startsWith('key')) {
    event = new window.KeyboardEvent(type, {bubbles: true, cancelable: true});
    Object.defineProperty(event, 'keyCode', {value: props.keyCode});
  } else {
    event = new window.Event(type, {bubbles: true, cancelable: true});
  }

  if (type.startsWith('touch')) {
    const touch = {pageX: props.x, pageY: props.y, clientX: props.x, clientY: props.y, target};
    const list = type === 'touchend' || type === 'touchcancel' ? [] : [touch];
    Object.defineProperty(event, 'touches', {value: list});
    Object.defineProperty(event, 'changedTouches', {value: [touch]});
  }

  act(() => {
    target.dispatchEvent(event);
  });

  return event;
}

/** mousedown on `el`, a few mousemoves by (dx, dy), then mouseup. */
export function mouseDrag(el, {dx = 0, dy = 0, steps = 4} = {}) {
  const start = center(el);

  fire(el, 'mousedown', start);

  for (let i = 1; i <= steps; i++) {
    fire(document, 'mousemove', {
      x: start.x + (dx * i) / steps,
      y: start.y + (dy * i) / steps,
    });
  }

  fire(document, 'mouseup', {x: start.x + dx, y: start.y + dy});
}

export const KEY = {SPACE: 32, ESC: 27, UP: 38, DOWN: 40, LEFT: 37, RIGHT: 39};

// forwardRef works on every React version we support (16.8+).
export const Item = SortableElement(
  React.forwardRef(function Item({value, ...rest}, ref) {
    return (
      <li ref={ref} tabIndex={0} data-testid={`item-${value}`} {...rest}>
        {value}
      </li>
    );
  }),
);

export const List = SortableContainer(
  React.forwardRef(function List({items, layout = 'y', itemComponent: ItemComponent = Item}, ref) {
    return (
      <ul ref={ref} data-axis={layout} data-testid="list">
        {items.map((value, index) => (
          <ItemComponent key={value} index={index} value={value} />
        ))}
      </ul>
    );
  }),
);

export const Handle = SortableHandle(
  React.forwardRef(function Handle(props, ref) {
    return (
      <span ref={ref} data-testid="handle" {...props}>
        ::
      </span>
    );
  }),
);

export const ItemWithHandle = SortableElement(
  React.forwardRef(function ItemWithHandle({value}, ref) {
    return (
      <li ref={ref} data-testid={`item-${value}`}>
        <Handle data-testid={`handle-${value}`} />
        <span data-testid={`label-${value}`}>{value}</span>
      </li>
    );
  }),
);

/** A stateful list that applies onSortEnd, like a real app would. */
export function SortableApp({initial, onSortEnd, ...props}) {
  const [items, setItems] = React.useState(initial);

  return (
    <List
      items={items}
      layout={props.axis === 'x' ? 'x' : 'y'}
      onSortEnd={(sort, event) => {
        if (onSortEnd) {
          onSortEnd(sort, event);
        }
        setItems((current) => move(current, sort.oldIndex, sort.newIndex));
      }}
      {...props}
    />
  );
}

function move(array, from, to) {
  const copy = array.slice();
  copy.splice(to, 0, copy.splice(from, 1)[0]);
  return copy;
}

export function order(container) {
  return Array.from(container.querySelectorAll('[data-testid="list"] > li')).map(
    (li) => li.textContent.replace('::', ''),
  );
}

/** Renders and waits for the container to attach its listeners (async). */
export async function renderAsync(ui, options) {
  const result = render(ui, options);
  await act(async () => {
    await Promise.resolve();
  });
  return result;
}

export {arrayMove};
