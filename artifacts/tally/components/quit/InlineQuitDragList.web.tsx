import React from 'react';
import { View } from 'react-native';
import { QuitDragList } from './QuitDragList.web';
import type { InlineQuitDragListProps } from './InlineQuitDragList.types';

export type { InlineQuitDragListProps } from './InlineQuitDragList.types';

export function InlineQuitDragList<T>({ data, keyExtractor, renderItem, onDragEnd, onDragStateChange, canStartDrag, gap = 10 }: InlineQuitDragListProps<T>) {
  return (
    <QuitDragList embedded data={data} keyExtractor={keyExtractor} onDragEnd={onDragEnd} onDragStateChange={onDragStateChange} canStartDrag={canStartDrag}
      renderItem={({ item, isActive }) => <View style={{ paddingBottom: gap }}>{renderItem({ item, handle: data.length > 1 ? {} : undefined, isActive })}</View>} />
  );
}
