import type React from 'react';
import type { PanResponder, ScrollView } from 'react-native';

export type InlineHandle = ReturnType<typeof PanResponder.create>['panHandlers'];
export type InlineQuitDragListProps<T> = {
  data: T[];
  keyExtractor: (item: T) => string;
  renderItem: (p: { item: T; handle: InlineHandle | undefined; isActive: boolean }) => React.ReactElement;
  onDragEnd: (e: { data: T[]; from: number; to: number }) => void;
  onDragStateChange?: (dragging: boolean) => void;
  canStartDrag?: () => boolean;
  /** Native only: the parent ScrollView and its latest content offset, for edge autoscroll. */
  scrollRef?: React.RefObject<ScrollView | null>;
  scrollOffsetRef?: React.RefObject<number>;
  scrollMaxRef?: React.RefObject<number>;
  gap?: number;
};
