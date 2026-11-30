import type React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type QuitDragListProps<T> = {
  data: T[];
  keyExtractor: (item: T) => string;
  onDragEnd: (e: { data: T[]; from: number; to: number }) => void;
  renderItem: (p: { item: T; drag: () => void; isActive: boolean; getIndex: () => number | undefined }) => React.ReactElement;
  activationDistance?: number;
  autoscrollThreshold?: number;
  autoscrollSpeed?: number;
  containerStyle?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  ListHeaderComponent?: React.ReactElement | null;
  ListFooterComponent?: React.ReactElement | null;
  canStartDrag?: () => boolean;
  /** Web only: use the nearest scrolling ancestor instead of an own scroller. */
  embedded?: boolean;
  onDragStateChange?: (dragging: boolean) => void;
};
