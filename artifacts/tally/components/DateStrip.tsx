import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, NativeScrollEvent, NativeSyntheticEvent, View } from 'react-native';
import { addDays, daysBetween, parseDate } from '@/lib/calculations';
import { useColors } from '@/hooks/useColors';
import { T, Tap } from '@/components/ui';

const WD = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const ITEM = 58;
const PAD = 16;
const BATCH = 45;
const maxDays = (today: string) => daysBetween('0100-01-01', today) + 1;

export type ScrollTarget = { date: string; n: number } | null;

export function DateStrip({ today, selected, onSelect, target }: {
  today: string; selected: string; onSelect: (d: string) => void; target: ScrollTarget;
}) {
  const c = useColors();
  const [count, setCount] = useState(60);
  const listRef = useRef<FlatList<string>>(null);
  const countRef = useRef(count);
  const requestedAt = useRef(0);
  const revealed = useRef(0);
  countRef.current = count;
  const loadOlder = useCallback(() => {
    if (requestedAt.current === countRef.current) return;
    requestedAt.current = countRef.current;
    setCount(n => Math.min(maxDays(today), n + BATCH));
  }, [today]);
  const nearEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    // Some horizontal/inverted implementations miss onEndReached. Also check
    // the logical offset, but ignore a stale content-size event after append.
    if (contentSize.width + ITEM < countRef.current * ITEM) return;
    if (Math.abs(contentOffset.x) + layoutMeasurement.width >= contentSize.width - ITEM * 12) loadOlder();
  }, [loadOlder]);
  const data = useMemo(() => Array.from({ length: count }, (_, i) => addDays(today, -i)), [today, count]);
  useEffect(() => { setCount(n => Math.min(n, maxDays(today))); }, [today]);

  useEffect(() => {
    if (!target || revealed.current === target.n) return;
    const idx = daysBetween(target.date, today);
    if (idx < 0) return;
    if (idx + 1 > count) {
      setCount(Math.min(maxDays(today), idx + 30));
      return; // Wait for FlatList to receive the expanded data before scrolling.
    }
    const t = setTimeout(() => {
      try {
        if (listRef.current) {
          listRef.current.scrollToIndex({ index: idx, animated: true, viewPosition: 0.5 });
          revealed.current = target.n;
        }
      } catch {}
    }, 80);
    return () => clearTimeout(t);
  }, [target, count, today]);

  const renderItem = useCallback(({ item: d }: { item: string }) => {
    const on = d === selected; const dt = parseDate(d);
    return (
      <Tap onPress={() => onSelect(d)} testID={`day-${d}`} accessibilityLabel={d}
        style={{ width: 50, marginHorizontal: 4, paddingVertical: 10, borderRadius: 18, alignItems: 'center', backgroundColor: on ? c.primary : c.card, borderWidth: 1, borderColor: on ? c.primary : c.border }}>
        <T v="label" color={on ? c.primaryForeground : c.mutedForeground} style={{ fontSize: 11 }}>{WD[dt.getDay()]}</T>
        <T v="h3" color={on ? c.primaryForeground : c.foreground}>{dt.getDate()}</T>
        <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 3, backgroundColor: d === today ? (on ? c.primaryForeground : c.primary) : 'transparent' }} />
      </Tap>
    );
  }, [selected, today, c, onSelect]);

  return (
    <FlatList ref={listRef} horizontal inverted data={data} extraData={selected} renderItem={renderItem}
      keyExtractor={d => d} getItemLayout={(_, i) => ({ length: ITEM, offset: PAD - 4 + ITEM * i, index: i })}
      initialNumToRender={12} windowSize={9} showsHorizontalScrollIndicator={false}
      onEndReached={loadOlder} onEndReachedThreshold={1.5}
      onScroll={nearEnd} onMomentumScrollEnd={nearEnd} scrollEventThrottle={32}
      keyboardShouldPersistTaps="handled" testID="date-strip"
      contentContainerStyle={{ paddingHorizontal: PAD - 4, paddingVertical: 14 }} />
  );
}
