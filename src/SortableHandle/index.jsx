import * as React from 'react';
import invariant from 'invariant';

import {provideDisplayName} from '../utils';
import {canReceiveRef, isDOMElement, reportMissingNode} from '../refs';

export default function sortableHandle(
  WrappedComponent,
  config = {withRef: false},
) {
  const passRef = canReceiveRef(WrappedComponent);

  return class WithSortableHandle extends React.Component {
    static displayName = provideDisplayName('sortableHandle', WrappedComponent);

    wrappedInstance = React.createRef();

    node = null;

    componentDidMount() {
      if (!this.node) {
        reportMissingNode(
          'sortableHandle',
          WrappedComponent,
          this.wrappedInstance.current,
        );
      }
    }

    // Callback ref attached to the wrapped component (replaces findDOMNode).
    setRef = (value) => {
      this.wrappedInstance.current = value;

      const node = isDOMElement(value) ? value : null;

      if (node) {
        node.sortableHandle = true;
      }

      this.node = node;
    };

    getWrappedInstance() {
      invariant(
        config.withRef,
        'To access the wrapped instance, you need to pass in {withRef: true} as the second argument of the SortableHandle() call',
      );
      return this.wrappedInstance.current;
    }

    render() {
      return (
        <WrappedComponent
          ref={passRef ? this.setRef : undefined}
          {...this.props}
        />
      );
    }
  };
}

export function isSortableHandle(node) {
  return node.sortableHandle != null;
}
