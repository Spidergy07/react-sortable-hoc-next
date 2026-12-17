# react-sortable-hoc-next

A maintained React 19 fork of [react-sortable-hoc](https://github.com/clauderic/react-sortable-hoc) 2.0.0 by [Claudéric Demers](https://github.com/clauderic). Same API, same behaviour, no `findDOMNode`.

[![CI](https://github.com/Spidergy07/react-sortable-hoc-next/actions/workflows/ci.yml/badge.svg)](https://github.com/Spidergy07/react-sortable-hoc-next/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/react-sortable-hoc-next.svg)](https://www.npmjs.com/package/react-sortable-hoc-next)
[![license](https://img.shields.io/npm/l/react-sortable-hoc-next.svg)](LICENSE)

## Why this fork exists

react-sortable-hoc located DOM nodes with `ReactDOM.findDOMNode`, which React 19 [removed](https://react.dev/blog/2024/04/25/react-19-upgrade-guide#removed-reactdom-finddomnode). On React 19 every app that uses it crashes with `findDOMNode is not a function` ([clauderic/react-sortable-hoc#886](https://github.com/clauderic/react-sortable-hoc/issues/886), see also [#883](https://github.com/clauderic/react-sortable-hoc/issues/883)). Upstream is no longer maintained and its author recommends [@dnd-kit](https://github.com/clauderic/dnd-kit), which is the better choice for new code. This fork is for the many existing apps that want to upgrade React without rewriting their sortable lists first.

All credit for the library goes to Claudéric Demers and the upstream contributors. This fork keeps the original MIT license.

## What changed from 2.0.0

- `findDOMNode` is gone. `SortableContainer`, `SortableElement` and `SortableHandle` attach a ref to the component they wrap. If that ref never reaches a DOM element you get a development error that names the component and shows the fix (see [Migrating wrapped components](#migrating-wrapped-components)).
- No legacy React APIs: upstream 2.0.0 already used `createContext`/`contextType` and object refs. This fork has no `contextTypes`, `childContextTypes`, `getChildContext`, string refs or `UNSAFE_` lifecycles, and a test fails if any come back. It no longer imports `react-dom` at all.
- Cleaner unmounts: unmounting mid-drag now also removes the window listeners and pending timers (upstream left them attached, so `onSortMove` kept firing), and container setup that resolves after an unmount is skipped. Tested under StrictMode on React 16.14 to 19.3.
- `onSortStart`, `updateBeforeSortStart` and `getHelperDimensions` now receive the real `collection` (upstream passed `undefined`), and `isKeySorting` is always a boolean.
- Transforms use the unprefixed `transform` and `transitionDuration` properties.
- `arrayMove` still works but warns once (instead of on every call). Use [array-move](https://www.npmjs.com/package/array-move) in new code.
- TypeScript types ship with the package and compile against `@types/react` 18 and 19 (upstream used `React.SFC` and the global `JSX` namespace, both gone from `@types/react` 19).
- Peer dependencies: `react` and `react-dom` `>=16.8 <20`.

## Install and migrate

### Option 1: drop-in alias (recommended)

Install the fork under the old name, so every `import ... from 'react-sortable-hoc'` keeps working:

```sh
npm i react-sortable-hoc@npm:react-sortable-hoc-next
# yarn add react-sortable-hoc@npm:react-sortable-hoc-next
# pnpm add react-sortable-hoc@npm:react-sortable-hoc-next
```

Your `package.json` then contains:

```json
"dependencies": {
  "react-sortable-hoc": "npm:react-sortable-hoc-next@^2.1.0"
}
```

### Option 2: overrides, when another package depends on react-sortable-hoc

If react-sortable-hoc comes in through a dependency you don't control, force the fork everywhere:

```json
// npm
"overrides": {
  "react-sortable-hoc": "npm:react-sortable-hoc-next@^2.1.0"
}

// yarn
"resolutions": {
  "react-sortable-hoc": "npm:react-sortable-hoc-next@^2.1.0"
}

// pnpm
"pnpm": {
  "overrides": {
    "react-sortable-hoc": "npm:react-sortable-hoc-next@^2.1.0"
  }
}
```

With npm, if you also list `react-sortable-hoc` as a direct dependency, change that entry to the alias from option 1 as well (npm rejects an override that conflicts with a direct dependency). Then reinstall and check with `npm ls react-sortable-hoc`.

### Option 3: use the new name

```sh
npm i react-sortable-hoc-next
```

```js
import {SortableContainer, SortableElement, SortableHandle} from 'react-sortable-hoc-next';
```

### Migrating wrapped components

React 19 has no `findDOMNode`, so the component you pass to a HOC has to put the ref it receives on its root DOM element. Components that already do this (host elements, `forwardRef` components, components that spread their props onto a DOM element in React 19) need no change. Components that drop the ref print a development error like this:

```
react-sortable-hoc: sortableElement(Item) could not find its DOM node: Item did not attach the ref it received to a DOM element (or rendered nothing).
```

Fix it in one of these ways:

```jsx
// Before (react-sortable-hoc 2.0.0)
const Item = SortableElement(({value}) => <li>{value}</li>);
const Handle = SortableHandle(() => <span className="handle">::</span>);
const List = SortableContainer(({items}) => <ul>{/* ... */}</ul>);

// React 19: `ref` is a regular prop
const Item = SortableElement(({ref, value}) => <li ref={ref}>{value}</li>);
const Handle = SortableHandle(({ref}) => <span ref={ref} className="handle">::</span>);
const List = SortableContainer(({ref, items}) => <ul ref={ref}>{/* ... */}</ul>);

// React 16.8 to 19: forwardRef works everywhere
const Item = SortableElement(
  React.forwardRef(({value}, ref) => <li ref={ref}>{value}</li>),
);
```

Class components can't forward a ref (a ref on a class points at the instance). Wrap the class in a `forwardRef` function component that renders the DOM element, or, for containers, keep the class and pass `getContainer`:

```jsx
class ClassList extends React.Component {
  listRef = React.createRef();
  render() {
    return <ul ref={this.listRef}>{/* ... */}</ul>;
  }
}

const List = SortableContainer(ClassList, {withRef: true});

<List getContainer={(instance) => instance.listRef.current} onSortEnd={onSortEnd} />;
```

On React 16.8 to 18 the HOCs don't pass a ref to plain function components (React would warn), so those components also need `forwardRef` there.

## Usage

```jsx
import {useState} from 'react';
import {SortableContainer, SortableElement, SortableHandle} from 'react-sortable-hoc';
import {arrayMoveImmutable} from 'array-move';

const DragHandle = SortableHandle(({ref}) => <span ref={ref} className="handle">::</span>);

const SortableItem = SortableElement(({ref, value}) => (
  <li ref={ref} tabIndex={0}>
    <DragHandle />
    {value}
  </li>
));

const SortableList = SortableContainer(({ref, items}) => (
  <ul ref={ref}>
    {items.map((value, index) => (
      <SortableItem key={value} index={index} value={value} />
    ))}
  </ul>
));

export function App() {
  const [items, setItems] = useState(['Item 1', 'Item 2', 'Item 3']);

  return (
    <SortableList
      items={items}
      useDragHandle
      onSortEnd={({oldIndex, newIndex}) =>
        setItems((current) => arrayMoveImmutable(current, oldIndex, newIndex))
      }
    />
  );
}
```

On React 16.8 to 18, wrap these components in `React.forwardRef` instead of reading `ref` from props. The library ships no styles. A UMD build is available at `dist/react-sortable-hoc.umd.js` (global `SortableHOC`, expects `React` and `PropTypes` globals).

## API

The API is unchanged from react-sortable-hoc 2.0.0. `sortableContainer`, `sortableElement` and `sortableHandle` are lowercase aliases. All three HOCs accept `{withRef: true}` as a second argument, which enables `getWrappedInstance()`.

### SortableContainer props

| Property                          | Type                                                      | Default                                                                                                                                                                  | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| :-------------------------------- | :-------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| axis                              | String                                                    | `y`                                                                                                                                                                      | Items can be sorted horizontally, vertically or in a grid. Possible values: `x`, `y` or `xy`                                                                                                                                                                                                                                                                                                                                                                           |
| lockAxis                          | String                                                    |                                                                                                                                                                          | If you'd like, you can lock movement to an axis while sorting. This is not something that is possible with HTML5 Drag & Drop. Possible values: `x` or `y`.                                                                                                                                                                                                                                                                                                             |
| helperClass                       | String                                                    |                                                                                                                                                                          | You can provide a class you'd like to add to the sortable helper to add some styles to it                                                                                                                                                                                                                                                                                                                                                                              |
| transitionDuration                | Number                                                    | `300`                                                                                                                                                                    | The duration of the transition when elements shift positions. Set this to `0` if you'd like to disable transitions                                                                                                                                                                                                                                                                                                                                                     |
| keyboardSortingTransitionDuration | Number                                                    | `transitionDuration`                                                                                                                                                     | The duration of the transition when the helper is shifted during keyboard sorting. Set this to `0` if you'd like to disable transitions for the keyboard sorting helper. Defaults to the value set for `transitionDuration` if undefined                                                                                                                                                                                                                               |
| keyCodes                          | Array<Number>                                             | `{`<br/>&nbsp;&nbsp;`lift: [32],`<br/>&nbsp;&nbsp;`drop: [32],`<br/>&nbsp;&nbsp;`cancel: [27],`<br/>&nbsp;&nbsp;`up: [38, 37],`<br/>&nbsp;&nbsp;`down: [40, 39]`<br/>`}` | An object containing an array of keycodes for each keyboard-accessible action.                                                                                                                                                                                                                                                                                                                                                                                         |
| pressDelay                        | Number                                                    | `0`                                                                                                                                                                      | If you'd like elements to only become sortable after being pressed for a certain time, change this property. A good sensible default value for mobile is `200`. Cannot be used in conjunction with the `distance` prop.                                                                                                                                                                                                                                                |
| pressThreshold                    | Number                                                    | `5`                                                                                                                                                                      | Number of pixels of movement to tolerate before ignoring a press event.                                                                                                                                                                                                                                                                                                                                                                                                |
| distance                          | Number                                                    | `0`                                                                                                                                                                      | If you'd like elements to only become sortable after being dragged a certain number of pixels. Cannot be used in conjunction with the `pressDelay` prop.                                                                                                                                                                                                                                                                                                               |
| shouldCancelStart                 | Function                                                  | [Function](src/SortableContainer/defaultShouldCancelStart.js)                                                               | This function is invoked before sorting begins, and can be used to programatically cancel sorting before it begins. By default, it will cancel sorting if the event target is either an `input`, `textarea`, `select`, `option`, or `button`.                                                                                                                                                                                                                          |
| updateBeforeSortStart             | Function                                                  |                                                                                                                                                                          | This function is invoked before sorting begins. It can return a promise, allowing you to run asynchronous updates (such as `setState`) before sorting begins. `function({node, index, collection, isKeySorting}, event)`                                                                                                                                                                                                                                               |
| onSortStart                       | Function                                                  |                                                                                                                                                                          | Callback that is invoked when sorting begins. `function({node, index, collection, isKeySorting}, event)`                                                                                                                                                                                                                                                                                                                                                               |
| onSortMove                        | Function                                                  |                                                                                                                                                                          | Callback that is invoked during sorting as the cursor moves. `function(event)`                                                                                                                                                                                                                                                                                                                                                                                         |
| onSortOver                        | Function                                                  |                                                                                                                                                                          | Callback that is invoked when moving over an item. `function({index, oldIndex, newIndex, collection, isKeySorting}, e)`                                                                                                                                                                                                                                                                                                                                                |
| onSortEnd                         | Function                                                  |                                                                                                                                                                          | Callback that is invoked when sorting ends. `function({oldIndex, newIndex, collection, isKeySorting}, e)`                                                                                                                                                                                                                                                                                                                                                              |
| useDragHandle                     | Boolean                                                   | `false`                                                                                                                                                                  | If you're using the `SortableHandle` HOC, set this to `true`                                                                                                                                                                                                                                                                                                                                                                                                           |
| useWindowAsScrollContainer        | Boolean                                                   | `false`                                                                                                                                                                  | If you want, you can set the `window` as the scrolling container                                                                                                                                                                                                                                                                                                                                                                                                       |
| hideSortableGhost                 | Boolean                                                   | `true`                                                                                                                                                                   | Whether to auto-hide the ghost element. By default, as a convenience, React Sortable List will automatically hide the element that is currently being sorted. Set this to false if you would like to apply your own styling.                                                                                                                                                                                                                                           |
| lockToContainerEdges              | Boolean                                                   | `false`                                                                                                                                                                  | You can lock movement of the sortable element to it's parent `SortableContainer`                                                                                                                                                                                                                                                                                                                                                                                       |
| lockOffset                        | `OffsetValue`\* &#124; [`OffsetValue`\*, `OffsetValue`\*] | `"50%"`                                                                                                                                                                  | When`lockToContainerEdges`is set to`true`, this controls the offset distance between the sortable helper and the top/bottom edges of it's parent`SortableContainer`. Percentage values are relative to the height of the item currently being sorted. If you wish to specify different behaviours for locking to the _top_ of the container vs the _bottom_, you may also pass in an`array`(For example:`["0%", "100%"]`).                                             |
| getContainer                      | Function                                                  |                                                                                                                                                                          | Optional function to return the scrollable container element. This property defaults to the `SortableContainer` element itself or (if `useWindowAsScrollContainer` is true) the window. Use this function to specify a custom container object (eg this is useful for integrating with certain 3rd party components such as `FlexTable`). It receives the wrapped component instance when the HOC was created with `{withRef: true}` and must return a DOM element (or a promise for one). |
| getHelperDimensions               | Function                                                  | [Function](src/SortableContainer/defaultGetHelperDimensions.js)                                                           | Optional `function({node, index, collection})` that should return the computed dimensions of the SortableHelper. See [default implementation](src/SortableContainer/defaultGetHelperDimensions.js) for more details                                                                                                                                                                                        |
| helperContainer                   | HTMLElement &#124; Function                               | `document.body`                                                                                                                                                          | By default, the cloned sortable helper is appended to the document body. Use this prop to specify a different container for the sortable clone to be appended to. Accepts an `HTMLElement` or a function returning an `HTMLElement` that will be invoked before right before sorting begins                                                                                                                                                                            |
| disableAutoscroll                 | Boolean                                                   | `false`                                                                                                                                                                  | Disables autoscrolling while dragging                                                                                                                                                                                                                                                                                                                                                                                                                                  |

\* `OffsetValue` can either be a finite `Number` or a `String` made up of a number and a unit (`px` or `%`).
Examples: `10` (which is the same as `"10px"`), `"50%"`

### SortableElement props

| Property   | Type             | Default | Required? | Description                                                                                                                                                                                                                               |
| :--------- | :--------------- | :------ | :-------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| index      | Number           |         |     ✓     | This is the element's sortableIndex within it's collection. This prop is required.                                                                                                                                                        |
| collection | Number or String | `0`     |           | The collection the element is part of. This is useful if you have multiple groups of sortable elements within the same `SortableContainer`. [Example](http://clauderic.github.io/react-sortable-hoc/#/basic-configuration/multiple-lists) |
| disabled   | Boolean          | `false` |           | Whether the element should be sortable or not                                                                                                                                                                                             |

## Notes

#### Accessibility

The library supports keyboard sorting out of the box. To enable it, make sure your `SortableElement` or `SortableHandle` is focusable. This can be done by setting `tabIndex={0}` on the outermost HTML node rendered by the component you're enhancing with `SortableElement` or `SortableHandle`.

Once an item is focused/tabbed to, pressing `SPACE` picks it up, `ArrowUp` or `ArrowLeft` moves it one place backward in the list, `ArrowDown` or `ArrowRight` moves items one place forward in the list, pressing `SPACE` again drops the item in its new position. Pressing `ESC` before the item is dropped will cancel the sort operations.

#### Grid support

Set the `axis` prop to `xy`. Grid support is currently limited to a setup where all the cells in the grid have the same width and height, (an upstream limitation that this fork keeps).

#### Item disappearing when sorting / CSS issues

Upon sorting, the library creates a clone of the element you are sorting (the _sortable-helper_) and appends it to the end of the `<body>` tag. The original element will still be in-place to preserve its position in the DOM until the end of the drag (with inline-styling to make it invisible). If the _sortable-helper_ gets messed up from a CSS standpoint, consider that maybe your selectors to the draggable item are dependent on a parent element which isn't present anymore (again, since the _sortable-helper_ is at the end of the `<body>`). This can also be a `z-index` issue, for example, when using it inside a Bootstrap modal, you'll need to increase the `z-index` of the SortableHelper so it is displayed on top of the modal (see [#87](https://github.com/clauderic/react-sortable-hoc/issues/87) for more details).

#### Click events being swallowed

By default, sorting starts immediately on `mousedown`. If you'd like to prevent this behaviour, there are a number of strategies readily available. You can use the `distance` prop to set a minimum distance (in pixels) to be dragged before sorting is enabled. You can also use the `pressDelay` prop to add a delay before sorting is enabled. Alternatively, you can also use the `SortableHandle` HOC.

#### Wrapper props not passed down to wrapped Component

All props for `SortableContainer` and `SortableElement` listed above are intentionally consumed by the wrapper component and are **not** passed down to the wrapped component. To make them available pass down the desired prop again with a different name. E.g.:

```js
const SortableItem = SortableElement(({ref, value, sortIndex}) => (
  <li ref={ref}>
    {value} - #{sortIndex}
  </li>
));

const SortableList = SortableContainer(({ref, items}) => {
  return (
    <ul ref={ref}>
      {items.map((value, index) => (
        <SortableItem
          key={`item-${index}`}
          index={index}
          sortIndex={index}
          value={value}
        />
      ))}
    </ul>
  );
});
```

## Compatibility and tests

| | Tested |
| :-- | :-- |
| React 19.3, 18.3 | unit tests in jsdom (Vitest + Testing Library) and browser tests in headless Chromium (Playwright), including StrictMode |
| React 17.0, 16.14 | browser smoke tests in headless Chromium |
| Node (tooling) | 20, 22, 24, 26 in CI |

The browser tests drive real mouse, touch (with `pressDelay`) and keyboard input against the built bundle, and every test fails on any `console.error`.

```sh
npm ci
npm run deps:react18   # React 18.3 copies for the react18 test project
npm run check          # lint, typecheck, build, unit + browser tests, npm pack --dry-run
```

Browser tests use Playwright's Chromium (`npx playwright install chromium --only-shell`). If it isn't installed they fall back to `PW_CHROMIUM_EXECUTABLE`, or to a Chrome for Testing build from `~/.agent-browser/browsers`. They always run headless.

## Known limitations

- Components that drop the ref can't be sorted. This is the one behaviour change from 2.0.0 and it can't be avoided without `findDOMNode`. The development error tells you which component to fix.
- Same layout limitations as upstream: grid sorting assumes equal-size cells, and virtualized lists need `getContainer`.
- No new features are planned. The goal is to keep existing apps working on current React.

## License

MIT. Copyright (c) 2016 Claudéric Demers, (c) 2026 Spidergy07. See [LICENSE](LICENSE).
