import * as React from 'react';
import {createRoot} from 'react-dom/client';
// Resolved to the built bundle (dist/) by e2e/serve.mjs, so the e2e suite
// exercises the files that get published.
import {SortableContainer, SortableElement, SortableHandle} from 'react-sortable-hoc';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

window.__sortEnds = {};
window.__sortStarts = {};

function record(bucket, name, payload) {
  const {oldIndex, newIndex, index, collection, isKeySorting} = payload;
  (bucket[name] = bucket[name] || []).push({oldIndex, newIndex, index, collection, isKeySorting});
}

const Handle = SortableHandle(
  React.forwardRef(function Handle(props, ref) {
    return <span ref={ref} className="handle" data-testid="handle" />;
  }),
);

const Item = SortableElement(
  React.forwardRef(function Item({value, name, withHandle, className = ''}, ref) {
    return (
      <li ref={ref} className={`item ${className}`} tabIndex={0} data-testid={`${name}-${value}`}>
        {withHandle ? <Handle /> : null}
        <span>{value}</span>
      </li>
    );
  }),
);

const List = SortableContainer(
  React.forwardRef(function List({items, name, horizontal, withHandle}, ref) {
    return (
      <ul ref={ref} className={`list${horizontal ? ' horizontal' : ''}`} data-testid={name}>
        {items.map((value, index) => (
          <Item key={value} index={index} value={value} name={name} withHandle={withHandle} />
        ))}
      </ul>
    );
  }),
);

function Section({name, ...props}) {
  const [items, setItems] = React.useState(LETTERS);

  return (
    <section>
      <h2>{name}</h2>
      <List
        name={name}
        items={items}
        helperClass="helper"
        onSortStart={(sort) => record(window.__sortStarts, name, sort)}
        onSortEnd={(sort) => {
          record(window.__sortEnds, name, sort);
          setItems((current) => {
            const next = current.slice();
            next.splice(sort.newIndex, 0, next.splice(sort.oldIndex, 1)[0]);
            return next;
          });
        }}
        {...props}
      />
    </section>
  );
}

function App() {
  return (
    <>
      <p data-testid="react-version">{React.version}</p>
      <Section name="vertical" />
      <Section name="horizontal" axis="x" horizontal />
      <Section name="handle" useDragHandle withHandle />
      <Section name="touch" pressDelay={200} />
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
