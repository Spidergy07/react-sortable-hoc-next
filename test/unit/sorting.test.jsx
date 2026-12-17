import * as React from 'react';
import {act, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

import {
  installLayout,
  renderAsync,
  mouseDrag,
  fire,
  center,
  order,
  KEY,
  SortableApp,
  Item,
  ItemWithHandle,
  ITEM_SIZE,
  transformOf,
} from './helpers';
import {SortableContainer} from '../../src';

beforeAll(() => {
  installLayout();
});

// Sort payloads hold DOM nodes wired to React internals; comparing them with
// toMatchObject makes failure diffs enormous, so compare plain fields only.
function fields(payload, keys = ['oldIndex', 'newIndex', 'index', 'collection', 'isKeySorting']) {
  const out = {};
  for (const key of keys) {
    if (key in payload) {
      out[key] = payload[key];
    }
  }
  return out;
}

const ITEMS = ['A', 'B', 'C', 'D', 'E'];

describe('mouse sorting', () => {
  it('reorders a vertical list and reports {oldIndex, newIndex, collection}', async () => {
    const onSortStart = vi.fn();
    const onSortMove = vi.fn();
    const onSortOver = vi.fn();
    const onSortEnd = vi.fn();
    const {container} = await renderAsync(
      <SortableApp
        initial={ITEMS}
        onSortStart={onSortStart}
        onSortMove={onSortMove}
        onSortOver={onSortOver}
        onSortEnd={onSortEnd}
      />,
    );

    mouseDrag(screen.getByTestId('item-A'), {dy: ITEM_SIZE.y * 3});

    expect(onSortStart).toHaveBeenCalledTimes(1);
    expect(fields(onSortStart.mock.calls[0][0])).toEqual({
      index: 0,
      collection: 0,
      isKeySorting: false,
    });
    expect(onSortStart.mock.calls[0][0].node).toBe(screen.getByTestId('item-A'));
    expect(onSortMove).toHaveBeenCalled();
    expect(onSortOver).toHaveBeenCalled();
    expect(onSortEnd).toHaveBeenCalledTimes(1);

    const [sort, event] = onSortEnd.mock.calls[0];
    expect(fields(sort)).toEqual({oldIndex: 0, newIndex: 3, collection: 0, isKeySorting: false});
    expect(sort.nodes).toHaveLength(5);
    expect(event.type).toBe('mouseup');

    expect(order(container)).toEqual(['B', 'C', 'D', 'A', 'E']);
  });

  it('reorders upwards', async () => {
    const onSortEnd = vi.fn();
    const {container} = await renderAsync(<SortableApp initial={ITEMS} onSortEnd={onSortEnd} />);

    mouseDrag(screen.getByTestId('item-E'), {dy: -ITEM_SIZE.y * 4});

    expect(fields(onSortEnd.mock.calls[0][0])).toMatchObject({oldIndex: 4, newIndex: 0});
    expect(order(container)).toEqual(['E', 'A', 'B', 'C', 'D']);
  });

  it('reorders a horizontal list (axis="x")', async () => {
    const onSortEnd = vi.fn();
    const {container} = await renderAsync(
      <SortableApp initial={ITEMS} axis="x" onSortEnd={onSortEnd} />,
    );

    mouseDrag(screen.getByTestId('item-B'), {dx: ITEM_SIZE.x * 2});

    expect(fields(onSortEnd.mock.calls[0][0])).toMatchObject({oldIndex: 1, newIndex: 3, collection: 0});
    expect(order(container)).toEqual(['A', 'C', 'D', 'B', 'E']);
  });

  it('passes a custom collection through to onSortEnd', async () => {
    const onSortEnd = vi.fn();
    function Collection(props, ref) {
      return (
        <ul ref={ref} data-axis="y" data-testid="list">
          {ITEMS.map((value, index) => (
            <Item key={value} index={index} value={value} collection="letters" />
          ))}
        </ul>
      );
    }
    const CollectionList = SortableContainer(React.forwardRef(Collection));

    await renderAsync(<CollectionList onSortEnd={onSortEnd} />);
    mouseDrag(screen.getByTestId('item-A'), {dy: ITEM_SIZE.y});

    expect(fields(onSortEnd.mock.calls[0][0])).toMatchObject({
      oldIndex: 0,
      newIndex: 1,
      collection: 'letters',
    });
  });

  it('appends the helper with helperClass while sorting and removes it on drop', async () => {
    const helpers = [];
    await renderAsync(
      <SortableApp
        initial={ITEMS}
        helperClass="dragging is-helper"
        onSortStart={({helper}) => helpers.push(helper)}
      />,
    );

    const item = screen.getByTestId('item-C');
    const start = center(item);
    const before = document.body.childElementCount;

    fire(item, 'mousedown', start);

    const helper = helpers[0];
    expect(helper).toBeTruthy();
    expect(helper.parentNode).toBe(document.body);
    expect(document.body.childElementCount).toBe(before + 1);
    expect(helper.classList.contains('dragging')).toBe(true);
    expect(helper.classList.contains('is-helper')).toBe(true);
    expect(helper.textContent).toBe('C');
    expect(helper.style.position).toBe('fixed');
    expect(helper.style.pointerEvents).toBe('none');
    // The original node stays in place as an invisible ghost.
    expect(item.style.visibility).toBe('hidden');

    fire(document, 'mousemove', {x: start.x, y: start.y + 20});
    expect(transformOf(helper)).toBe('translate3d(0px,20px,0)');

    fire(document, 'mouseup', {x: start.x, y: start.y + 20});

    expect(helper.parentNode).toBe(null);
    expect(document.body.childElementCount).toBe(before);
    expect(screen.getByTestId('item-C').style.visibility).toBe('');
  });

  it('appends the helper to helperContainer when given', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const onSortStart = vi.fn();

    await renderAsync(
      <SortableApp initial={ITEMS} helperContainer={() => target} onSortStart={onSortStart} />,
    );

    const item = screen.getByTestId('item-A');
    fire(item, 'mousedown', center(item));
    expect(onSortStart.mock.calls[0][0].helper.parentNode).toBe(target);
    fire(document, 'mouseup', center(item));
    expect(target.childElementCount).toBe(0);
    target.remove();
  });

  it('ignores right clicks and interactive elements (shouldCancelStart)', async () => {
    const onSortStart = vi.fn();
    await renderAsync(<SortableApp initial={ITEMS} onSortStart={onSortStart} />);

    const item = screen.getByTestId('item-A');
    fire(item, 'mousedown', {...center(item), button: 2});
    expect(onSortStart).not.toHaveBeenCalled();

    const shouldCancelStart = vi.fn(() => true);
    await renderAsync(
      <SortableApp initial={['X']} onSortStart={onSortStart} shouldCancelStart={shouldCancelStart} />,
    );
    fire(screen.getByTestId('item-X'), 'mousedown', {x: 1, y: 1});
    expect(shouldCancelStart).toHaveBeenCalled();
    expect(onSortStart).not.toHaveBeenCalled();
  });

  it('honours distance before starting to sort', async () => {
    const onSortStart = vi.fn();
    const onSortEnd = vi.fn();
    await renderAsync(
      <SortableApp initial={ITEMS} distance={10} onSortStart={onSortStart} onSortEnd={onSortEnd} />,
    );

    const item = screen.getByTestId('item-A');
    const start = center(item);
    fire(item, 'mousedown', start);
    fire(item, 'mousemove', {x: start.x, y: start.y + 5});
    expect(onSortStart).not.toHaveBeenCalled();
    fire(item, 'mousemove', {x: start.x, y: start.y + 12});
    expect(onSortStart).toHaveBeenCalledTimes(1);
    fire(document, 'mousemove', {x: start.x, y: start.y + 60});
    fire(document, 'mouseup', {x: start.x, y: start.y + 60});
    expect(fields(onSortEnd.mock.calls[0][0])).toMatchObject({oldIndex: 0, newIndex: 1});
  });

  it('lockAxis keeps the helper on one axis', async () => {
    const helpers = [];
    await renderAsync(
      <SortableApp initial={ITEMS} lockAxis="y" onSortStart={({helper}) => helpers.push(helper)} />,
    );
    const item = screen.getByTestId('item-A');
    const start = center(item);
    fire(item, 'mousedown', start);
    fire(document, 'mousemove', {x: start.x + 40, y: start.y + 10});
    expect(transformOf(helpers[0])).toBe('translate3d(0px,10px,0)');
    fire(document, 'mouseup', start);
  });

  it('does not sort disabled items', async () => {
    const onSortStart = vi.fn();
    const Disabled = SortableContainer(
      React.forwardRef(function Disabled(props, ref) {
        return (
          <ul ref={ref} data-axis="y">
            <Item index={0} value="A" disabled />
          </ul>
        );
      }),
    );
    await renderAsync(<Disabled onSortStart={onSortStart} />);
    fire(screen.getByTestId('item-A'), 'mousedown', {x: 10, y: 10});
    expect(onSortStart).not.toHaveBeenCalled();
  });

  it('getHelperDimensions controls the helper size', async () => {
    const helpers = [];
    await renderAsync(
      <SortableApp
        initial={ITEMS}
        getHelperDimensions={() => ({width: 321, height: 12})}
        onSortStart={({helper}) => helpers.push(helper)}
      />,
    );
    const item = screen.getByTestId('item-A');
    fire(item, 'mousedown', center(item));
    expect(helpers[0].style.width).toBe('321px');
    expect(helpers[0].style.height).toBe('12px');
    fire(document, 'mouseup', center(item));
  });

  it('awaits updateBeforeSortStart before creating the helper', async () => {
    let resolve;
    const updateBeforeSortStart = vi.fn(() => new Promise((r) => (resolve = r)));
    const onSortStart = vi.fn();
    await renderAsync(
      <SortableApp
        initial={ITEMS}
        updateBeforeSortStart={updateBeforeSortStart}
        onSortStart={onSortStart}
      />,
    );
    const item = screen.getByTestId('item-B');
    fire(item, 'mousedown', center(item));
    expect(fields(updateBeforeSortStart.mock.calls[0][0])).toMatchObject({index: 1, collection: 0});
    expect(onSortStart).not.toHaveBeenCalled();
    await act(async () => {
      resolve();
    });
    expect(onSortStart).toHaveBeenCalledTimes(1);
    fire(document, 'mouseup', center(item));
  });
});

describe('drag handle', () => {
  it('only starts sorting from the handle when useDragHandle is set', async () => {
    const onSortStart = vi.fn();
    const onSortEnd = vi.fn();
    const {container} = await renderAsync(
      <SortableApp
        initial={ITEMS}
        useDragHandle
        itemComponent={ItemWithHandle}
        onSortStart={onSortStart}
        onSortEnd={onSortEnd}
      />,
    );

    // Dragging the item body does nothing.
    mouseDrag(screen.getByTestId('label-A'), {dy: ITEM_SIZE.y * 2});
    expect(onSortStart).not.toHaveBeenCalled();
    expect(onSortEnd).not.toHaveBeenCalled();
    expect(order(container)).toEqual(ITEMS);

    // Dragging the handle sorts.
    mouseDrag(screen.getByTestId('handle-A'), {dy: ITEM_SIZE.y * 2});
    expect(onSortStart).toHaveBeenCalledTimes(1);
    expect(fields(onSortEnd.mock.calls[0][0])).toMatchObject({oldIndex: 0, newIndex: 2});
    expect(order(container)).toEqual(['B', 'C', 'A', 'D', 'E']);
  });

  it('marks the handle DOM node', async () => {
    await renderAsync(<SortableApp initial={['A']} itemComponent={ItemWithHandle} />);
    expect(screen.getByTestId('handle-A').sortableHandle).toBe(true);
  });
});

describe('touch with pressDelay', () => {
  it('starts sorting only after pressDelay and reorders on touchend', async () => {
    try {
      const onSortStart = vi.fn();
      const onSortEnd = vi.fn();
      const {container} = await renderAsync(
        <SortableApp
          initial={ITEMS}
          pressDelay={200}
          onSortStart={onSortStart}
          onSortEnd={onSortEnd}
        />,
      );
      // Fake timers only after mounting: act() waits on real timers.
      vi.useFakeTimers();

      const item = screen.getByTestId('item-A');
      const start = center(item);

      fire(item, 'touchstart', start);
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(onSortStart).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(60);
      });
      expect(onSortStart).toHaveBeenCalledTimes(1);

      // Touch listeners are attached to the touch target (upstream #586).
      for (let i = 1; i <= 4; i++) {
        fire(item, 'touchmove', {x: start.x, y: start.y + (ITEM_SIZE.y * 2 * i) / 4});
      }
      fire(item, 'touchend', {x: start.x, y: start.y + ITEM_SIZE.y * 2});

      expect(onSortEnd).toHaveBeenCalledTimes(1);
      expect(fields(onSortEnd.mock.calls[0][0])).toMatchObject({oldIndex: 0, newIndex: 2, collection: 0});
      expect(order(container)).toEqual(['B', 'C', 'A', 'D', 'E']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancels when the finger moves past pressThreshold before pressDelay', async () => {
    try {
      const onSortStart = vi.fn();
      await renderAsync(
        <SortableApp initial={ITEMS} pressDelay={200} onSortStart={onSortStart} />,
      );
      // Fake timers only after mounting: act() waits on real timers.
      vi.useFakeTimers();

      const item = screen.getByTestId('item-A');
      const start = center(item);

      fire(item, 'touchstart', start);
      fire(item, 'touchmove', {x: start.x, y: start.y + 30});
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(onSortStart).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('keyboard sorting', () => {
  it('lifts with space, moves with arrow keys and drops with space', async () => {
    const onSortStart = vi.fn();
    const onSortEnd = vi.fn();
    const {container} = await renderAsync(
      <SortableApp initial={ITEMS} onSortStart={onSortStart} onSortEnd={onSortEnd} />,
    );

    const item = screen.getByTestId('item-B');
    act(() => item.focus());

    fire(item, 'keydown', {keyCode: KEY.SPACE});
    expect(onSortStart).toHaveBeenCalledTimes(1);
    expect(fields(onSortStart.mock.calls[0][0])).toMatchObject({index: 1, isKeySorting: true});

    const helper = onSortStart.mock.calls[0][0].helper;
    expect(document.activeElement).toBe(helper);

    fire(document.activeElement, 'keydown', {keyCode: KEY.DOWN});
    fire(document.activeElement, 'keydown', {keyCode: KEY.DOWN});
    fire(document.activeElement, 'keydown', {keyCode: KEY.UP});
    fire(document.activeElement, 'keydown', {keyCode: KEY.DOWN});
    fire(document.activeElement, 'keydown', {keyCode: KEY.SPACE});

    expect(onSortEnd).toHaveBeenCalledTimes(1);
    expect(fields(onSortEnd.mock.calls[0][0])).toMatchObject({
      oldIndex: 1,
      newIndex: 3,
      collection: 0,
      isKeySorting: true,
    });
    expect(helper.parentNode).toBe(null);
    expect(order(container)).toEqual(['A', 'C', 'D', 'B', 'E']);
    // Focus returns to the item that was lifted.
    expect(document.activeElement).toBe(screen.getByTestId('item-B'));
  });

  it('escape cancels and keeps the original index', async () => {
    const onSortEnd = vi.fn();
    const {container} = await renderAsync(<SortableApp initial={ITEMS} onSortEnd={onSortEnd} />);

    const item = screen.getByTestId('item-A');
    act(() => item.focus());
    fire(item, 'keydown', {keyCode: KEY.SPACE});
    fire(document.activeElement, 'keydown', {keyCode: KEY.DOWN});
    fire(document.activeElement, 'keydown', {keyCode: KEY.ESC});

    expect(fields(onSortEnd.mock.calls[0][0])).toMatchObject({oldIndex: 0, newIndex: 0});
    expect(order(container)).toEqual(ITEMS);
  });

  it('supports custom keyCodes', async () => {
    const onSortEnd = vi.fn();
    await renderAsync(
      <SortableApp
        initial={ITEMS}
        keyCodes={{lift: [13], drop: [13], down: [74], up: [75]}}
        onSortEnd={onSortEnd}
      />,
    );
    const item = screen.getByTestId('item-A');
    act(() => item.focus());
    fire(item, 'keydown', {keyCode: 13});
    fire(document.activeElement, 'keydown', {keyCode: 74});
    fire(document.activeElement, 'keydown', {keyCode: 13});
    expect(fields(onSortEnd.mock.calls[0][0])).toMatchObject({oldIndex: 0, newIndex: 1});
  });
});

describe('lifecycle', () => {
  it('attaches listeners once under StrictMode', async () => {
    const onSortStart = vi.fn();
    const onSortEnd = vi.fn();
    const {container} = await renderAsync(
      <React.StrictMode>
        <SortableApp initial={ITEMS} onSortStart={onSortStart} onSortEnd={onSortEnd} />
      </React.StrictMode>,
    );

    mouseDrag(screen.getByTestId('item-A'), {dy: ITEM_SIZE.y});

    expect(onSortStart).toHaveBeenCalledTimes(1);
    expect(onSortEnd).toHaveBeenCalledTimes(1);
    expect(fields(onSortEnd.mock.calls[0][0])).toMatchObject({oldIndex: 0, newIndex: 1});
    expect(order(container)).toEqual(['B', 'A', 'C', 'D', 'E']);
  });

  it('does not attach listeners when unmounted before async setup finishes', async () => {
    const onSortStart = vi.fn();
    const {unmount} = render(<SortableApp initial={ITEMS} onSortStart={onSortStart} />);
    const item = screen.getByTestId('item-A');

    // Unmount synchronously, before the container's setup promise resolves.
    unmount();
    await act(async () => {
      await Promise.resolve();
    });

    const bodyChildren = document.body.childElementCount;
    fire(item, 'mousedown', center(item));
    expect(onSortStart).not.toHaveBeenCalled();
    expect(document.body.childElementCount).toBe(bodyChildren);
  });

  it('cleans up the helper and window listeners when unmounted mid-drag', async () => {
    const onSortMove = vi.fn();
    const onSortStart = vi.fn();
    const {unmount} = await renderAsync(
      <SortableApp initial={ITEMS} onSortStart={onSortStart} onSortMove={onSortMove} />,
    );

    const item = screen.getByTestId('item-A');
    const start = center(item);
    fire(item, 'mousedown', start);
    const helper = onSortStart.mock.calls[0][0].helper;
    expect(helper.parentNode).toBe(document.body);

    unmount();
    expect(helper.parentNode).toBe(null);

    fire(document, 'mousemove', {x: start.x, y: start.y + 50});
    fire(document, 'mouseup', {x: start.x, y: start.y + 50});
    expect(onSortMove).not.toHaveBeenCalled();
  });

  it('keeps sorting after items re-render with new indexes', async () => {
    const onSortEnd = vi.fn();
    const {container} = await renderAsync(<SortableApp initial={ITEMS} onSortEnd={onSortEnd} />);

    mouseDrag(screen.getByTestId('item-A'), {dy: ITEM_SIZE.y * 4});
    expect(order(container)).toEqual(['B', 'C', 'D', 'E', 'A']);

    mouseDrag(screen.getByTestId('item-A'), {dy: -ITEM_SIZE.y * 4});
    expect(fields(onSortEnd.mock.calls[1][0])).toMatchObject({oldIndex: 4, newIndex: 0});
    expect(order(container)).toEqual(ITEMS);
  });
});
