// Compile-only checks for types/index.d.ts against @types/react 19 and 18.
import * as React from 'react';
import {
  SortableContainer,
  SortableElement,
  SortableHandle,
  sortableContainer,
  arrayMove,
  SortEnd,
  SortStart,
  SortableContainerProps,
} from 'react-sortable-hoc-next';

const Handle = SortableHandle(
  React.forwardRef<HTMLSpanElement, {}>(function Handle(_props, ref) {
    return <span ref={ref}>::</span>;
  }),
);

const Item = SortableElement(
  React.forwardRef<HTMLLIElement, {value: string}>(function Item({value}, ref) {
    return (
      <li ref={ref}>
        <Handle />
        {value}
      </li>
    );
  }),
);

const List = SortableContainer(
  React.forwardRef<HTMLUListElement, {items: string[]}>(function List({items}, ref) {
    return (
      <ul ref={ref}>
        {items.map((value, index) => (
          <Item key={value} index={index} value={value} collection="a" disabled={false} />
        ))}
      </ul>
    );
  }),
);

const PlainItem = SortableElement(({value}: {value: number}) => <li>{value}</li>);
const HostList = SortableContainer('ul');
const Lower = sortableContainer(({children}: {children?: React.ReactNode}) => <div>{children}</div>);

const onSortEnd = ({oldIndex, newIndex, collection, isKeySorting, nodes}: SortEnd) => {
  const n: number = oldIndex + newIndex;
  const c: string | number = collection;
  const k: boolean = isKeySorting;
  const len: number = nodes.length;
  return [n, c, k, len];
};

const props: SortableContainerProps = {
  axis: 'xy',
  lockAxis: 'y',
  helperClass: 'dragging',
  transitionDuration: 200,
  keyboardSortingTransitionDuration: 100,
  pressDelay: 100,
  pressThreshold: 5,
  distance: 0,
  useDragHandle: true,
  useWindowAsScrollContainer: false,
  hideSortableGhost: true,
  lockToContainerEdges: true,
  lockOffset: ['10%', 20],
  disableAutoscroll: true,
  keyCodes: {lift: [32], drop: [32], cancel: [27], up: [38], down: [40]},
  shouldCancelStart: (event) => event.target instanceof HTMLInputElement,
  getHelperDimensions: ({node}: SortStart) => ({width: node.clientWidth, height: 10}),
  helperContainer: () => document.body,
  getContainer: () => document.body,
  onSortStart: (sort, event) => void [sort.index, sort.helper, event],
  onSortMove: (event) => void event,
  onSortOver: ({index, oldIndex, newIndex}) => void [index, oldIndex, newIndex],
  onSortEnd,
  updateBeforeSortStart: () => Promise.resolve() as unknown as void,
};

export const app = (
  <>
    <List items={['a']} {...props} />
    <HostList>
      <PlainItem index={0} value={1} />
    </HostList>
    <Lower />
  </>
);

export const moved: string[] = arrayMove(['a', 'b'], 0, 1);

// @ts-expect-error `index` is required on sortable elements
export const missingIndex = <Item value="x" />;

// @ts-expect-error axis only accepts 'x' | 'y' | 'xy'
export const badAxis = <List items={[]} axis="z" />;
