/* global process */
import * as React from 'react';
import PropTypes from 'prop-types';
import invariant from 'invariant';
import {SortableContext} from '../SortableContainer';

import {provideDisplayName, omit} from '../utils';
import {canReceiveRef, isDOMElement, reportMissingNode} from '../refs';

const propTypes = {
  index: PropTypes.number.isRequired,
  collection: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  disabled: PropTypes.bool,
};

const omittedProps = Object.keys(propTypes);

export default function sortableElement(
  WrappedComponent,
  config = {withRef: false},
) {
  const passRef = canReceiveRef(WrappedComponent);

  return class WithSortableElement extends React.Component {
    static displayName = provideDisplayName(
      'sortableElement',
      WrappedComponent,
    );

    static contextType = SortableContext;

    static propTypes = propTypes;

    static defaultProps = {
      collection: 0,
    };

    wrappedInstance = React.createRef();

    node = null;

    ref = null;

    componentDidMount() {
      this.mounted = true;

      if (this.node) {
        this.register();
      } else {
        reportMissingNode(
          'sortableElement',
          WrappedComponent,
          this.wrappedInstance.current,
        );
      }
    }

    componentDidUpdate(prevProps) {
      if (this.node && this.node.sortableInfo) {
        if (prevProps.index !== this.props.index) {
          this.node.sortableInfo.index = this.props.index;
        }

        if (prevProps.disabled !== this.props.disabled) {
          this.node.sortableInfo.disabled = this.props.disabled;
        }
      }

      if (prevProps.collection !== this.props.collection) {
        this.unregister();
        this.register();
      }
    }

    componentWillUnmount() {
      this.mounted = false;
      this.unregister();
    }

    // Callback ref attached to the wrapped component. It replaces findDOMNode
    // and keeps the manager in sync if the wrapped component swaps its root.
    setRef = (value) => {
      this.wrappedInstance.current = value;

      const node = isDOMElement(value) ? value : null;

      if (node === this.node) {
        return;
      }

      this.unregister();
      this.node = node;

      if (this.mounted && node) {
        this.register();
      }
    };

    register() {
      const {manager} = this.context;
      const node = this.node;

      if (!node || this.ref) {
        return;
      }

      if (!manager || typeof manager.add !== 'function') {
        if (process.env.NODE_ENV !== 'production') {
          // eslint-disable-next-line no-console
          console.error(
            `react-sortable-hoc: ${WithSortableElement.displayName} must be rendered inside a component wrapped with SortableContainer.`,
          );
        }
        return;
      }

      const {collection, disabled, index} = this.props;

      node.sortableInfo = {
        collection,
        disabled,
        index,
        manager,
      };

      this.ref = {node};
      this.registeredCollection = collection;

      manager.add(collection, this.ref);
    }

    unregister() {
      if (!this.ref) {
        return;
      }

      this.context.manager.remove(this.registeredCollection, this.ref);
      this.ref = null;
    }

    getWrappedInstance() {
      invariant(
        config.withRef,
        'To access the wrapped instance, you need to pass in {withRef: true} as the second argument of the SortableElement() call',
      );
      return this.wrappedInstance.current;
    }

    render() {
      return (
        <WrappedComponent
          ref={passRef ? this.setRef : undefined}
          {...omit(this.props, omittedProps)}
        />
      );
    }
  };
}
