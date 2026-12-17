import * as React from 'react';
import {act, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

import {SortableContainer, SortableElement, SortableHandle} from '../../src';
import {takeConsoleErrors} from '../setup';
import {
  installLayout,
  renderAsync,
  mouseDrag,
  order,
  Item,
  ITEM_SIZE,
  REACT_MAJOR,
} from './helpers';

beforeAll(() => {
  installLayout();
});

const ITEMS = ['A', 'B', 'C'];

function makeList(ItemComponent, ContainerComponent) {
  const Inner =
    ContainerComponent ||
    React.forwardRef(function Inner({items}, ref) {
      return (
        <ul ref={ref} data-axis="y" data-testid="list">
          {items.map((value, index) => (
            <ItemComponent key={value} index={index} value={value} />
          ))}
        </ul>
      );
    });
  return SortableContainer(Inner);
}

function StatefulList({List, onSortEnd = () => {}, ...props}) {
  const [items, setItems] = React.useState(ITEMS);
  return (
    <List
      items={items}
      onSortEnd={(sort) => {
        onSortEnd(sort);
        const next = items.slice();
        next.splice(sort.newIndex, 0, next.splice(sort.oldIndex, 1)[0]);
        setItems(next);
      }}
      {...props}
    />
  );
}

async function expectSortable(List) {
  const onSortEnd = vi.fn();
  const {container} = await renderAsync(<StatefulList List={List} onSortEnd={onSortEnd} />);
  mouseDrag(screen.getByTestId('item-A'), {dy: ITEM_SIZE.y * 2});
  expect(onSortEnd).toHaveBeenCalledTimes(1);
  expect(onSortEnd.mock.calls[0][0].newIndex).toBe(2);
  expect(order(container)).toEqual(['B', 'C', 'A']);
}

describe('locating DOM nodes without findDOMNode', () => {
  it('works with host components passed directly', async () => {
    const HostItem = SortableElement('li');
    const HostList = SortableContainer('ul');
    const onSortEnd = vi.fn();

    await renderAsync(
      <HostList data-axis="y" onSortEnd={onSortEnd}>
        {ITEMS.map((value, index) => (
          <HostItem key={value} index={index} data-testid={`item-${value}`}>
            {value}
          </HostItem>
        ))}
      </HostList>,
    );

    mouseDrag(screen.getByTestId('item-A'), {dy: ITEM_SIZE.y});
    expect(onSortEnd.mock.calls[0][0].oldIndex).toBe(0);
    expect(onSortEnd.mock.calls[0][0].newIndex).toBe(1);
  });

  it('works with forwardRef components', async () => {
    await expectSortable(makeList(Item));
  });

  it('works with memo(forwardRef) components', async () => {
    const MemoItem = SortableElement(
      React.memo(
        React.forwardRef(function MemoItem({value}, ref) {
          return (
            <li ref={ref} data-testid={`item-${value}`}>
              {value}
            </li>
          );
        }),
      ),
    );
    await expectSortable(makeList(MemoItem));
  });

  it.runIf(REACT_MAJOR >= 19)('React 19: works with `ref` as a regular prop', async () => {
    const RefPropItem = SortableElement(function RefPropItem({ref, value}) {
      return (
        <li ref={ref} data-testid={`item-${value}`}>
          {value}
        </li>
      );
    });
    const RefPropList = SortableContainer(function RefPropList({ref, items}) {
      return (
        <ul ref={ref} data-axis="y" data-testid="list">
          {items.map((value, index) => (
            <RefPropItem key={value} index={index} value={value} />
          ))}
        </ul>
      );
    });
    await expectSortable(RefPropList);
  });

  it.runIf(REACT_MAJOR >= 19)('React 19: works when props (including ref) are spread', async () => {
    const SpreadItem = SortableElement(function SpreadItem({value, ...rest}) {
      return (
        <li data-testid={`item-${value}`} {...rest}>
          {value}
        </li>
      );
    });
    await expectSortable(makeList(SpreadItem));
  });

  it('follows the wrapped component when it swaps its root element', async () => {
    const Swapping = SortableElement(
      React.forwardRef(function Swapping({value, asDiv}, ref) {
        return asDiv ? (
          <div ref={ref} data-testid={`item-${value}`}>
            {value}
          </div>
        ) : (
          <li ref={ref} data-testid={`item-${value}`}>
            {value}
          </li>
        );
      }),
    );
    const List = SortableContainer(
      React.forwardRef(function List({asDiv}, ref) {
        return (
          <ul ref={ref} data-axis="y">
            {ITEMS.map((value, index) => (
              <Swapping key={value} index={index} value={value} asDiv={asDiv} />
            ))}
          </ul>
        );
      }),
    );
    const onSortEnd = vi.fn();
    const {rerender} = await renderAsync(<List onSortEnd={onSortEnd} />);
    rerender(<List onSortEnd={onSortEnd} asDiv />);

    const node = screen.getByTestId('item-A');
    expect(node.tagName).toBe('DIV');
    expect(node.sortableInfo.index).toBe(0);
    mouseDrag(node, {dy: ITEM_SIZE.y * 2});
    expect(onSortEnd.mock.calls[0][0].newIndex).toBe(2);
  });

  it('updates index, disabled and collection on re-render', async () => {
    const onSortStart = vi.fn();
    const List = SortableContainer(
      React.forwardRef(function List({index, disabled, collection}, ref) {
        return (
          <ul ref={ref} data-axis="y">
            <Item index={index} disabled={disabled} collection={collection} value="A" />
          </ul>
        );
      }),
    );
    const {rerender} = await renderAsync(
      <List index={0} collection={0} onSortStart={onSortStart} />,
    );
    const node = screen.getByTestId('item-A');

    rerender(<List index={4} disabled collection="x" onSortStart={onSortStart} />);
    expect(node.sortableInfo).toMatchObject({index: 4, disabled: true, collection: 'x'});

    rerender(<List index={4} disabled={false} collection="x" onSortStart={onSortStart} />);
    mouseDrag(node, {dy: 5});
    expect(onSortStart.mock.calls[0][0].collection).toBe('x');
    expect(onSortStart.mock.calls[0][0].index).toBe(4);
  });

  it('withRef exposes the wrapped instance', async () => {
    const RefItem = SortableElement(
      React.forwardRef(function RefItem({value}, ref) {
        return <li ref={ref}>{value}</li>;
      }),
      {withRef: true},
    );
    const elementRef = React.createRef();
    const List = SortableContainer(
      React.forwardRef(function List(props, ref) {
        return (
          <ul ref={ref} data-axis="y">
            <RefItem ref={elementRef} index={0} value="A" />
          </ul>
        );
      }),
    );
    await renderAsync(<List />);
    expect(elementRef.current.getWrappedInstance()).toBe(screen.getByText('A'));

    const handleRef = React.createRef();
    const PlainHandle = SortableHandle(
      React.forwardRef(function PlainHandle(props, ref) {
        return <span ref={ref}>h</span>;
      }),
    );
    render(<PlainHandle ref={handleRef} />);
    expect(() => handleRef.current.getWrappedInstance()).toThrow(/withRef: true/);
  });

  it('class containers work through withRef + getContainer', async () => {
    class ClassList extends React.Component {
      listRef = React.createRef();
      render() {
        return (
          <ul ref={this.listRef} data-axis="y">
            {this.props.items.map((value, index) => (
              <Item key={value} index={index} value={value} />
            ))}
          </ul>
        );
      }
    }
    const List = SortableContainer(ClassList, {withRef: true});
    const containerRef = React.createRef();
    const onSortEnd = vi.fn();

    await renderAsync(
      <List
        ref={containerRef}
        items={ITEMS}
        onSortEnd={onSortEnd}
        getContainer={(instance) => instance.listRef.current}
      />,
    );

    expect(containerRef.current.getWrappedInstance()).toBeInstanceOf(ClassList);
    mouseDrag(screen.getByTestId('item-C'), {dy: -ITEM_SIZE.y * 2});
    expect(onSortEnd.mock.calls[0][0].newIndex).toBe(0);
  });

  it('getContainer may return a promise', async () => {
    const List = makeList(Item, function Plain({items}) {
      return (
        <ul data-axis="y" id="async-list">
          {items.map((value, index) => (
            <Item key={value} index={index} value={value} />
          ))}
        </ul>
      );
    });
    const onSortEnd = vi.fn();
    await renderAsync(
      <StatefulList
        List={List}
        onSortEnd={onSortEnd}
        getContainer={() => Promise.resolve(document.getElementById('async-list'))}
      />,
    );
    await act(async () => {
      await Promise.resolve();
    });
    mouseDrag(screen.getByTestId('item-A'), {dy: ITEM_SIZE.y});
    expect(onSortEnd.mock.calls[0][0].newIndex).toBe(1);
  });
});

describe('dev errors for components that drop the ref', () => {
  it('explains how to fix a function component that ignores the ref', async () => {
    const Dropping = SortableElement(function DroppingItem({value}) {
      return <li data-testid={`item-${value}`}>{value}</li>;
    });
    const onSortStart = vi.fn();

    await renderAsync(<StatefulList List={makeList(Dropping)} onSortStart={onSortStart} />);

    const errors = takeConsoleErrors();
    // One message per wrapped component type, not one per item.
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('sortableElement(DroppingItem) could not find its DOM node');
    expect(errors[0]).toContain('findDOMNode was removed in React 19');
    expect(errors[0]).toContain('<li ref={ref}>');
    expect(errors[0]).toContain('React.forwardRef');
    if (REACT_MAJOR < 19) {
      // React 16.8-18 would warn "Function components cannot be given refs";
      // the HOC does not pass a ref there, so only our message is printed.
      expect(errors[0]).toContain('only passes refs to forwardRef components');
    }

    // Nothing crashes, the item just is not sortable.
    mouseDrag(screen.getByTestId('item-A'), {dy: ITEM_SIZE.y});
    expect(onSortStart).not.toHaveBeenCalled();
  });

  it('explains the class-component case', async () => {
    class ClassItem extends React.Component {
      render() {
        return <li>{this.props.value}</li>;
      }
    }
    await renderAsync(<StatefulList List={makeList(SortableElement(ClassItem))} />);
    const errors = takeConsoleErrors();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('component instance instead of a DOM element');
    expect(errors[0]).toContain('ClassItem is a class component');
  });

  it('explains the container case and mentions getContainer', async () => {
    const List = SortableContainer(function DroppingList() {
      return <ul />;
    });
    await renderAsync(<List />);
    const errors = takeConsoleErrors();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('sortableContainer(DroppingList) could not find its DOM node');
    expect(errors[0]).toContain('getContainer');
  });

  it('reports a getContainer that does not return an element', async () => {
    const List = makeList(Item);
    await renderAsync(<StatefulList List={List} getContainer={() => null} />);
    expect(takeConsoleErrors()).toEqual([
      expect.stringContaining('getContainer prop of sortableList(Inner) must return a DOM element'),
    ]);
  });

  it('explains a handle that drops the ref', async () => {
    const Handle = SortableHandle(function DroppingHandle() {
      return <span>::</span>;
    });
    render(<Handle />);
    const errors = takeConsoleErrors();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('sortableHandle(DroppingHandle) could not find its DOM node');
  });

  it('reports a SortableElement rendered outside a SortableContainer', () => {
    render(
      <ul>
        <Item index={0} value="lonely" />
      </ul>,
    );
    expect(takeConsoleErrors()).toEqual([
      expect.stringContaining('must be rendered inside a component wrapped with SortableContainer'),
    ]);
  });
});
