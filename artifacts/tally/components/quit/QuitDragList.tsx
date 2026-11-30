import React from 'react';
import DraggableFlatList from 'react-native-draggable-flatlist';
import type { QuitDragListProps } from './QuitDragList.types';

export type { QuitDragListProps } from './QuitDragList.types';

/** Native: forwards to react-native-draggable-flatlist (200ms long-press on the grip). */
export function QuitDragList<T>({ canStartDrag: _unused, ...p }: QuitDragListProps<T>) {
  void _unused;
  return <DraggableFlatList<T> {...p} />;
}
