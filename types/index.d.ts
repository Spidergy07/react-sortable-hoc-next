import * as React from 'react';

export type Axis = 'x' | 'y' | 'xy';

export type Offset = number | string;

export interface SortStart {
  node: Element;
  index: number;
  collection: Offset;
  isKeySorting: boolean;
  nodes: HTMLElement[];
  helper: HTMLElement;
}

export interface SortOver {
  index: number;
  oldIndex: number;
  newIndex: number;
  collection: Offset;
  isKeySorting: boolean;
  nodes: HTMLElement[];
  helper: HTMLElement;
}

export interface SortEnd {
  oldIndex: number;
  newIndex: number;
  collection: Offset;
  isKeySorting: boolean;
  nodes: HTMLElement[];
}

export type SortEvent = React.MouseEvent<any> | React.TouchEvent<any>;

export type SortEventWithTag = SortEvent & {
  target: {
    tagName: string;
  };
};

export type SortStartHandler = (sort: SortStart, event: SortEvent) => void;

export type SortMoveHandler = (event: SortEvent) => void;

export type SortEndHandler = (sort: SortEnd, event: SortEvent) => void;

export type SortOverHandler = (sort: SortOver, event: SortEvent) => void;

/**
 * Receives the wrapped component instance when the HOC was created with
 * `{withRef: true}`, otherwise `undefined`.
 */
export type ContainerGetter = (
  wrappedInstance?: any,
) => HTMLElement | Promise<HTMLElement>;

export type HelperContainerGetter = () => HTMLElement;

export interface Dimensions {
  width: number;
  height: number;
}

export interface SortableContainerProps {
  axis?: Axis;
  lockAxis?: Axis;
  helperClass?: string;
  transitionDuration?: number;
  keyboardSortingTransitionDuration?: number;
  keyCodes?: {
    lift?: number[];
    drop?: number[];
    cancel?: number[];
    up?: number[];
    down?: number[];
  };
  pressDelay?: number;
  pressThreshold?: number;
  distance?: number;
  shouldCancelStart?: (event: SortEvent | SortEventWithTag) => boolean;
  updateBeforeSortStart?: SortStartHandler;
  onSortStart?: SortStartHandler;
  onSortMove?: SortMoveHandler;
  onSortEnd?: SortEndHandler;
  onSortOver?: SortOverHandler;
  useDragHandle?: boolean;
  useWindowAsScrollContainer?: boolean;
  hideSortableGhost?: boolean;
  lockToContainerEdges?: boolean;
  lockOffset?: Offset | [Offset, Offset];
  getContainer?: ContainerGetter;
  getHelperDimensions?: (sort: SortStart) => Dimensions;
  helperContainer?: HTMLElement | HelperContainerGetter;
  disableAutoscroll?: boolean;
}

export interface SortableElementProps {
  index: number;
  collection?: Offset;
  disabled?: boolean;
}

export interface Config {
  withRef?: boolean;
}

export type WrappedComponentFactory<P> = (
  props: P,
) => React.ReactElement | null;

/**
 * The component you wrap must attach the ref it receives to its root DOM
 * element (findDOMNode no longer exists in React 19):
 * - React 19: read `ref` from props, or spread props onto the element.
 * - React 16.8 to 18: use React.forwardRef.
 * Host elements ('li', 'ul', ...) work as is.
 */
export type WrappedComponent<P> =
  | React.ComponentClass<P>
  | React.FunctionComponent<P>
  | React.ExoticComponent<P>
  | WrappedComponentFactory<P>;

/** Props of a host element ('ul', 'li', ...) passed directly to a HOC. */
export type HostElementProps = React.HTMLAttributes<HTMLElement> & {
  children?: React.ReactNode;
};

export function SortableContainer(
  wrappedComponent: string,
  config?: Config,
): React.ComponentClass<HostElementProps & SortableContainerProps>;
export function SortableContainer<P>(
  wrappedComponent: WrappedComponent<P>,
  config?: Config,
): React.ComponentClass<P & SortableContainerProps>;

export function SortableElement(
  wrappedComponent: string,
  config?: Config,
): React.ComponentClass<HostElementProps & SortableElementProps>;
export function SortableElement<P>(
  wrappedComponent: WrappedComponent<P>,
  config?: Config,
): React.ComponentClass<P & SortableElementProps>;

export function SortableHandle(
  wrappedComponent: string,
  config?: Config,
): React.ComponentClass<HostElementProps>;
export function SortableHandle<P>(
  wrappedComponent: WrappedComponent<P>,
  config?: Config,
): React.ComponentClass<P>;

/**
 * @deprecated Kept for backwards compatibility with react-sortable-hoc.
 * Use the `array-move` package instead.
 */
export function arrayMove<T>(
  collection: T[],
  previousIndex: number,
  newIndex: number,
): T[];

export const sortableContainer: typeof SortableContainer;
export const sortableElement: typeof SortableElement;
export const sortableHandle: typeof SortableHandle;
