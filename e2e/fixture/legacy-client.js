// React 16/17 have no react-dom/client: map createRoot onto ReactDOM.render.
import * as ReactDOM from 'react-dom';

export function createRoot(container) {
  return {render: (element) => ReactDOM.render(element, container)};
}
