import React, { useEffect, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { quitDragDestination } from '@/lib/quitPresentation';
import type { InlineHandle, InlineQuitDragListProps } from './InlineQuitDragList.types';

export type { InlineQuitDragListProps } from './InlineQuitDragList.types';

type DS = { id: string; dy: number; to: number };
type Sess = { id: string; src: number; startY: number; startScroll: number; lastY: number; pointer0: number | null; vpTop: number; vpBottom: number; timer: ReturnType<typeof setInterval>; last: number };
type Measurable = { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void };
const EDGE = 90; const SPEED = 600;

function Row({ id, shift, active, listActive, dragY, canStart, begin, move, end, onLayout, children }: {
  id: string; shift: number; active: boolean; listActive: boolean; dragY: SharedValue<number>; canStart: () => boolean;
  begin: (id: string, y: number) => void; move: (y: number) => void; end: (cancel: boolean) => void;
  onLayout: (id: string, y: number, h: number) => void; children: (h: InlineHandle) => React.ReactNode;
}) {
  const live = useRef({ canStart, begin, move, end, id }); live.current = { canStart, begin, move, end, id };
  const sh = useSharedValue(0);
  const lift = useSharedValue(1);
  useEffect(() => { sh.value = listActive ? withTiming(shift, { duration: 160 }) : 0; }, [shift, listActive, sh]);
  useEffect(() => { lift.value = withTiming(active ? 1.03 : 1, { duration: 120 }); }, [active, lift]);
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => live.current.canStart(),
    onMoveShouldSetPanResponder: () => false,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (_, g) => live.current.begin(live.current.id, g.y0),
    onPanResponderMove: (_, g) => live.current.move(g.moveY),
    onPanResponderRelease: () => live.current.end(false),
    onPanResponderTerminate: () => live.current.end(true),
  })).current;
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: !listActive ? 0 : active ? dragY.value : sh.value }, { scale: lift.value }] }));
  return (
    <Animated.View onLayout={e => onLayout(id, e.nativeEvent.layout.y, e.nativeEvent.layout.height)}
      style={[{ zIndex: active ? 10 : 0, elevation: active ? 8 : 0 }, style]}>
      {children(pan.panHandlers)}
    </Animated.View>
  );
}

/** Inline variable-height drag rows inside a parent ScrollView (native). */
export function InlineQuitDragList<T>(p: InlineQuitDragListProps<T>) {
  const { data, keyExtractor, renderItem, gap = 10 } = p;
  const live = useRef(p); live.current = p;
  const [ds, setDs] = useState<DS | null>(null);
  const layouts = useRef<Record<string, { y: number; h: number }>>({});
  const box = useRef<View>(null);
  const sess = useRef<Sess | null>(null);
  const cur = useRef<DS | null>(null);
  const dragY = useSharedValue(0);
  const stopTimer = () => { if (sess.current) clearInterval(sess.current.timer); };
  useEffect(() => () => { if (sess.current) { stopTimer(); sess.current = null; live.current.onDragStateChange?.(false); } }, []);

  const rowsGeo = () => live.current.data.map(t => { const l = layouts.current[live.current.keyExtractor(t)]; return l ? { top: l.y, height: l.h } : null; });
  const compute = () => {
    const s = sess.current; if (!s) return;
    const geo = rowsGeo();
    if (geo.some(g => !g)) return;
    const rows = geo as { top: number; height: number }[];
    const scroll = live.current.scrollOffsetRef?.current ?? 0;
    const raw = s.lastY - s.startY + scroll - s.startScroll;
    const src = rows[s.src]; const first = rows[0]; const lastR = rows[rows.length - 1];
    const dy = Math.max(first.top - src.top, Math.min(lastR.top + lastR.height - src.top - src.height, raw));
    let to = s.src;
    if (s.pointer0 != null) { try { to = quitDragDestination(s.pointer0 + raw, rows, s.src); } catch { to = s.src; } }
    const prevTo = cur.current?.to; cur.current = { id: s.id, dy, to }; dragY.value = dy;
    if (prevTo !== to) setDs({ id: s.id, dy: 0, to });
  };
  const begin = (id: string, y: number) => {
    if (sess.current) return;
    const items = live.current.data;
    const src = items.findIndex(t => live.current.keyExtractor(t) === id);
    if (src < 0 || rowsGeo().some(g => !g)) return;
    const startScroll = live.current.scrollOffsetRef?.current ?? 0;
    const s: Sess = { id, src, startY: y, startScroll, lastY: y, pointer0: null, vpTop: -Infinity, vpBottom: Infinity, last: Date.now(),
      timer: setInterval(() => {
        const ss = sess.current; if (!ss) return;
        const now = Date.now(); const dt = Math.min(50, now - ss.last) / 1000; ss.last = now;
        const ref = live.current.scrollRef?.current; const off = live.current.scrollOffsetRef;
        let v = 0;
        if (ss.lastY < ss.vpTop + EDGE) v = -Math.min(1, (ss.vpTop + EDGE - ss.lastY) / EDGE);
        else if (ss.lastY > ss.vpBottom - EDGE) v = Math.min(1, (ss.lastY - (ss.vpBottom - EDGE)) / EDGE);
        if (v && ref && off) { const y2 = Math.max(0, Math.min(live.current.scrollMaxRef?.current ?? 0, off.current + v * SPEED * dt)); if (y2 !== off.current) { off.current = y2; ref.scrollTo({ y: y2, animated: false }); compute(); } }
      }, 16) };
    sess.current = s; cur.current = { id, dy: 0, to: src }; dragY.value = 0;
    (box.current as unknown as Measurable | null)?.measureInWindow?.((_x, top) => {
      const ss = sess.current; if (!ss || ss.id !== id) return;
      const l = layouts.current[id]; if (!l) return;
      const scrollNow = live.current.scrollOffsetRef?.current ?? 0;
      ss.pointer0 = ss.startY - top - (scrollNow - ss.startScroll); compute();
    });
    (live.current.scrollRef?.current as unknown as Measurable | null)?.measureInWindow?.((_x, top, _w, h) => { const ss = sess.current; if (ss) { ss.vpTop = top; ss.vpBottom = top + h; } });
    setDs(cur.current); live.current.onDragStateChange?.(true);
  };
  const move = (y: number) => { const s = sess.current; if (!s) return; s.lastY = y; compute(); };
  const end = (cancel: boolean) => {
    const s = sess.current; if (!s) return;
    stopTimer(); sess.current = null; const to = cur.current?.to ?? s.src; cur.current = null; dragY.value = 0; setDs(null);
    live.current.onDragStateChange?.(false);
    if (cancel || to === s.src) return;
    const next = live.current.data.slice(); const [m] = next.splice(s.src, 1); next.splice(to, 0, m);
    live.current.onDragEnd({ data: next, from: s.src, to });
  };
  const srcIdx = ds ? data.findIndex(t => keyExtractor(t) === ds.id) : -1;
  const srcH = srcIdx >= 0 ? layouts.current[ds!.id]?.h ?? 0 : 0;
  const shiftFor = (i: number) => {
    if (!ds || srcIdx < 0 || i === srcIdx) return 0;
    if (srcIdx < ds.to && i > srcIdx && i <= ds.to) return -srcH;
    if (srcIdx > ds.to && i >= ds.to && i < srcIdx) return srcH;
    return 0;
  };
  return (
    <View ref={box} collapsable={false}>
      {data.map((item, i) => {
        const id = keyExtractor(item);
        return (
          <Row key={id} id={id} shift={shiftFor(i)} active={ds?.id === id} listActive={!!ds} dragY={dragY}
            canStart={() => !sess.current && (live.current.canStartDrag?.() ?? true)} begin={begin} move={move} end={end}
            onLayout={(k, y, h) => { layouts.current[k] = { y, h }; }}>
            {handle => <View style={{ paddingBottom: gap }}>{renderItem({ item, handle: live.current.data.length > 1 ? handle : undefined, isActive: ds?.id === id })}</View>}
          </Row>
        );
      })}
    </View>
  );
}
