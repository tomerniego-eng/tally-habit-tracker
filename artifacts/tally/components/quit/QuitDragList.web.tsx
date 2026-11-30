import React, { useEffect, useRef, useState } from 'react';
import { quitDragDestination } from '@/lib/quitPresentation';
import type { QuitDragListProps } from './QuitDragList.types';

export type { QuitDragListProps } from './QuitDragList.types';

type Geo = { tops: number[]; hs: number[] };
type DS = { id: string; dy: number; to: number };
const CSS = '[data-testid^="drag-"]{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}';

/** Web: DOM pointer-event drag, started only from a [data-testid^="drag-"] grip. */
export function QuitDragList<T>(props: QuitDragListProps<T>) {
  const { data, keyExtractor, onDragEnd, renderItem, autoscrollThreshold = 80, autoscrollSpeed = 200, containerStyle, contentContainerStyle, ListHeaderComponent, ListFooterComponent, canStartDrag, embedded, onDragStateChange } = props;
  const scroller = useRef<HTMLDivElement>(null);
  const [ds, setDs] = useState<DS | null>(null);
  const live = useRef({ data, keyExtractor, onDragEnd, canStartDrag, autoscrollThreshold, autoscrollSpeed, onDragStateChange });
  live.current = { data, keyExtractor, onDragEnd, canStartDrag, autoscrollThreshold, autoscrollSpeed, onDragStateChange };
  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => { cleanup.current?.(); }, []);

  const begin = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const grip = target.closest?.('[data-testid^="drag-"]') as HTMLElement | null;
    const box = scroller.current;
    if (!grip || !box || e.button !== 0 || cleanup.current) return;
    if (live.current.canStartDrag && !live.current.canStartDrag()) return;
    const rowEl = grip.closest('[data-qrow]') as HTMLElement | null;
    const id = rowEl?.getAttribute('data-qrow');
    const items = live.current.data;
    const src = items.findIndex(t => live.current.keyExtractor(t) === id);
    if (!rowEl || src < 0) return;
    e.preventDefault(); e.stopPropagation();
    const pid = e.pointerId;
    // Embedded: the scroll host is the nearest scrolling ancestor, captured before the parent locks it.
    let sc: HTMLElement = box;
    if (embedded) {
      let n: HTMLElement | null = box.parentElement; let found: HTMLElement | null = null;
      while (n && !found) { const o = getComputedStyle(n).overflowY; if (o === 'auto' || o === 'scroll' || o === 'overlay') found = n; n = n.parentElement; }
      sc = found ?? ((document.scrollingElement as HTMLElement | null) ?? document.documentElement);
    }
    const isDoc = sc === document.scrollingElement || sc === document.documentElement;
    const view = () => (isDoc ? { top: 0, bottom: window.innerHeight } : sc.getBoundingClientRect());
    try { box.setPointerCapture(pid); } catch { /* window listeners cover it */ }
    const base = isDoc ? 0 : sc.getBoundingClientRect().top;
    const geo: Geo = { tops: [], hs: [] };
    box.querySelectorAll<HTMLElement>('[data-qrow]').forEach(el => {
      const r = el.getBoundingClientRect();
      geo.tops.push(r.top - base + sc.scrollTop); geo.hs.push(r.height);
    });
    if (geo.tops.length !== items.length) return;
    const startY = e.clientY; const startScroll = sc.scrollTop;
    let lastY = startY; let cur: DS = { id: id!, dy: 0, to: src };
    let raf = 0; let last = 0; let done = false;
    const total = geo.tops[geo.tops.length - 1] + geo.hs[geo.hs.length - 1];
    const lo = embedded ? geo.tops[0] : 0;
    const compute = () => {
      const raw = lastY - startY + sc.scrollTop - startScroll;
      const dy = Math.max(lo - geo.tops[src], Math.min(total - geo.tops[src] - geo.hs[src], raw));
      const pointerY = lastY - base + sc.scrollTop;
      const to = quitDragDestination(pointerY, geo.tops.map((top, i) => ({ top, height: geo.hs[i] })), src);
      cur = { id: id!, dy, to }; setDs(cur);
    };
    const tick = (ts: number) => {
      if (done) return;
      const dt = last ? Math.min(50, ts - last) / 1000 : 0.016; last = ts;
      const r = view(); const th = live.current.autoscrollThreshold;
      let v = 0;
      if (lastY < r.top + th) v = -Math.min(1, (r.top + th - lastY) / th);
      else if (lastY > r.bottom - th) v = Math.min(1, (lastY - (r.bottom - th)) / th);
      if (v) { const b = sc.scrollTop; sc.scrollTop = b + v * live.current.autoscrollSpeed * 3 * dt; if (sc.scrollTop !== b) compute(); }
      raf = requestAnimationFrame(tick);
    };
    const move = (ev: PointerEvent) => { if (ev.pointerId !== pid) return; ev.preventDefault(); lastY = ev.clientY; compute(); };
    const end = (ev: PointerEvent, cancel: boolean) => {
      if (ev.pointerId !== pid || done) return;
      stop();
      if (cancel || cur.to === src) return;
      const next = items.slice(); const [m] = next.splice(src, 1); next.splice(cur.to, 0, m);
      live.current.onDragEnd({ data: next, from: src, to: cur.to });
    };
    const up = (ev: PointerEvent) => end(ev, false);
    const cancel = (ev: PointerEvent) => end(ev, true);
    const stop = () => {
      done = true; cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel);
      try { box.releasePointerCapture(pid); } catch { /* released */ }
      cleanup.current = null; setDs(null); live.current.onDragStateChange?.(false);
    };
    window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel);
    cleanup.current = stop;
    setDs(cur); raf = requestAnimationFrame(tick); live.current.onDragStateChange?.(true);
  };

  const srcIdx = ds ? data.findIndex(t => keyExtractor(t) === ds.id) : -1;
  const srcH = ds && srcIdx >= 0 ? (scroller.current?.querySelector<HTMLElement>(`[data-qrow="${ds.id}"]`)?.getBoundingClientRect().height ?? 0) : 0;
  const shiftFor = (i: number) => {
    if (!ds || srcIdx < 0 || i === srcIdx) return 0;
    if (srcIdx < ds.to && i > srcIdx && i <= ds.to) return -srcH;
    if (srcIdx > ds.to && i >= ds.to && i < srcIdx) return srcH;
    return 0;
  };
  return (
    <div ref={scroller} onPointerDownCapture={begin} onContextMenu={e => { if ((e.target as HTMLElement).closest?.('[data-testid^="drag-"]')) e.preventDefault(); }}
      style={embedded ? { position: 'relative', display: 'block', ...(containerStyle as React.CSSProperties) } : { flex: 1, minHeight: 0, overflowY: 'auto', position: 'relative', display: 'block', overscrollBehavior: 'contain', ...(containerStyle as React.CSSProperties) }}>
      <style>{CSS}</style>
      <div style={{ ...(contentContainerStyle as React.CSSProperties) }}>
        {ListHeaderComponent}
        {data.map((item, i) => {
          const id = keyExtractor(item); const on = ds?.id === id;
          const y = on ? ds!.dy : shiftFor(i);
          return (
            <div key={id} data-qrow={id} style={{ display: 'flow-root', position: 'relative', zIndex: on ? 10 : 0, transform: y ? `translateY(${y}px)` : undefined, transition: ds && !on ? 'transform 150ms ease' : undefined, willChange: ds ? 'transform' : undefined }}>
              {renderItem({ item, drag: () => {}, isActive: on, getIndex: () => i })}
            </div>
          );
        })}
        {ListFooterComponent}
      </div>
    </div>
  );
}
