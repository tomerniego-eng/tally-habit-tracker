import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { dateKey, daysBetween, parseDate } from '@/lib/calculations';
import { useColors } from '@/hooks/useColors';
import { T, Tap } from '@/components/ui';
import { MONTH_NAMES, statusFill, useWidth } from '@/components/report/shared';

const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export function shortDate(d: string): string { return `${Number(d.slice(8, 10))} ${MON[Number(d.slice(5, 7)) - 1] ?? ''}`; }

export interface Cell { date: string; fill: string; border: string; label?: string }

export function YearHeatmap({ year, cells, weekStartsOn, selected, onSelect, scrollToDate, testID }: { year: number; cells: Cell[]; weekStartsOn: number; selected: string | null; onSelect: (d: string) => void; scrollToDate?: string; testID?: string }) {
  const c = useColors();
  const ref = React.useRef<ScrollView>(null);
  const byDate = new Map(cells.map(x => [x.date, x]));
  const offset = (new Date(year, 0, 1, 12).getDay() - weekStartsOn + 7) % 7;
  const days = (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 366 : 365;
  const cols = Math.ceil((offset + days) / 7);
  const cs = 15; const gap = 3; const step = cs + gap; const top = 16;
  const width = cols * step;
  const items: React.ReactNode[] = [];
  const targets: React.ReactNode[] = [];
  const labels: React.ReactNode[] = [];
  let lastMonth = -1;
  for (let i = 0; i < days; i++) {
    const d = new Date(year, 0, 1 + i, 12);
    const k = dateKey(d);
    const col = Math.floor((offset + i) / 7); const row = (offset + i) % 7;
    const x = col * step; const y = top + row * step;
    const cell = byDate.get(k);
    if (d.getMonth() !== lastMonth) {
      lastMonth = d.getMonth();
      labels.push(<SvgText key={`m${lastMonth}`} x={x} y={10} fontSize={10} fill={c.mutedForeground}>{MONTH_NAMES[lastMonth].slice(0, 3)}</SvgText>);
    }
    items.push(
      <Rect key={k} x={x} y={y} width={cs} height={cs} rx={4} fill={cell?.fill ?? 'transparent'} stroke={k === selected ? c.foreground : cell?.border ?? c.border}
        strokeWidth={k === selected ? 2 : 0.8} />,
    );
    targets.push(
      <Pressable key={k} onPress={() => onSelect(k)} testID={`heat-${k}`}
        accessibilityRole="button" accessibilityLabel={cell?.label ?? k} accessibilityState={{ selected: k === selected }}
        style={{ position: 'absolute', left: x, top: y, width: cs, height: cs }} />,
    );
  }
  const scrollTarget = () => {
    if (!scrollToDate || scrollToDate.slice(0, 4) !== String(year)) { ref.current?.scrollTo({ x: 0, animated: false }); return; }
    const idx = daysBetween(`${year}-01-01`, scrollToDate);
    const col = Math.floor((offset + idx) / 7);
    ref.current?.scrollTo({ x: Math.max(0, col * step - 220), animated: false });
  };
  return (
    <View testID={testID ?? 'year-heatmap'}>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator onContentSizeChange={scrollTarget} key={year}>
        <View style={{ width, height: top + 7 * step }}>
          <View pointerEvents="none"><Svg width={width} height={top + 7 * step}>{labels}{items}</Svg></View>
          {targets}
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
        <Feather name="chevrons-right" size={12} color={c.mutedForeground} />
        <T v="small" muted style={{ fontSize: 11 }}>Scroll sideways for the whole year</T>
      </View>
    </View>
  );
}

export function MonthGrid({ year, month, cells, weekStartsOn, today, selected, onSelect, color }: {
  year: number; month: number; cells: Record<string, Cell & { future?: boolean }>; weekStartsOn: number; today: string; selected: string | null; onSelect: (d: string) => void; color: string;
}) {
  const c = useColors();
  const HEAD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const lead = (new Date(year, month, 1, 12).getDay() - weekStartsOn + 7) % 7;
  const dim = new Date(year, month + 1, 0, 12).getDate();
  const out: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let n = 1; n <= dim; n++) out.push(dateKey(new Date(year, month, n, 12)));
  while (out.length % 7) out.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < out.length; i += 7) rows.push(out.slice(i, i + 7));
  void color;
  return (
    <View testID="month-calendar">
      <View style={{ flexDirection: 'row' }}>
        {Array.from({ length: 7 }, (_, i) => <T key={i} v="label" muted style={{ flex: 1, textAlign: 'center', fontSize: 10 }}>{HEAD[(weekStartsOn + i) % 7]}</T>)}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={{ flexDirection: 'row' }}>
          {r.map((k, ci) => {
            if (!k) return <View key={ci} style={{ flex: 1, height: 46 }} />;
            const cell = cells[k]; const future = k > today;
            const fill = future ? 'transparent' : cell?.fill ?? 'transparent';
            const solid = !future && cell && cell.fill !== 'transparent' && cell.fill.length === 7;
            return (
              <View key={ci} style={{ flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' }}>
                <Tap onPress={() => onSelect(k)} disabled={future} testID={`month-${k}`} accessibilityLabel={k}
                  style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: fill, opacity: future ? 0.3 : 1,
                    borderWidth: k === selected ? 2 : k === today ? 1.5 : 1, borderColor: k === selected ? c.foreground : future ? c.border : cell?.border ?? c.border }}>
                  <T v="small" color={solid ? c.primaryForeground : c.foreground} style={{ fontSize: 12.5 }}>{Number(k.slice(8))}</T>
                </Tap>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function BarChart({ data, color, height = 120, selected, onSelect, format, testID, xLabel = shortDate, max: fixedMax }: {
  data: { date: string; value: number | null }[]; color: string; height?: number; selected: number | null; onSelect: (i: number) => void; format: (n: number) => string; testID?: string; xLabel?: (date: string) => string; max?: number;
}) {
  const c = useColors();
  const { w, onLayout } = useWidth();
  const n = Math.max(1, data.length);
  const max = fixedMax ?? Math.max(0.0001, ...data.map(d => d.value ?? 0));
  const padL = 34; const padB = 14;
  const slot = w ? (w - padL) / n : 10;
  const bw = Math.max(2, slot * 0.68);
  const h = height - padB;
  return (
    <View onLayout={onLayout} testID={testID ?? 'bar-chart'}>
      <View style={{ height }}>
        {w ? (
          <View pointerEvents="none"><Svg width={w} height={height}>
            <SvgText x={0} y={10} fontSize={10} fill={c.mutedForeground}>{format(max)}</SvgText>
            <SvgText x={0} y={h} fontSize={10} fill={c.mutedForeground}>0</SvgText>
            <Line x1={padL} x2={w} y1={h} y2={h} stroke={c.border} strokeWidth={1} />
            {data.length ? <SvgText x={padL} y={height - 1} fontSize={9.5} fill={c.mutedForeground}>{xLabel(data[0].date)}</SvgText> : null}
            {data.length ? <SvgText x={w - 2} y={height - 1} fontSize={9.5} textAnchor="end" fill={c.mutedForeground}>{xLabel(data[n - 1].date)}</SvgText> : null}
            {data.map((d, i) => {
              if (d.value === null) return <Circle key={d.date} cx={padL + slot * i + slot / 2} cy={h - 1} r={1.2} fill={c.mutedForeground} />;
              const bh = Math.max(d.value > 0 ? 2 : 0, Math.min(1, d.value / max) * (h - 14));
              return <Rect key={d.date} x={padL + slot * i + (slot - bw) / 2} y={h - bh} width={bw} height={bh} rx={Math.min(3, bw / 2)} fill={i === selected ? c.foreground : color} />;
            })}
          </Svg></View>
        ) : <View style={{ height }} />}
        {w ? data.map((d, i) => <Pressable key={d.date} onPress={() => onSelect(i)}
          testID={`bar-point-${d.date}`} accessibilityRole="button"
          accessibilityLabel={`${xLabel(d.date)}: ${d.value === null ? 'No data' : format(d.value)}`}
          accessibilityState={{ selected: i === selected }}
          style={{ position: 'absolute', left: padL + slot * i, top: 0, width: slot, height: h }} />) : null}
      </View>
    </View>
  );
}

export function LineChart({ series, color, height = 150, selected, onSelect, format, showAverage = true, testID, domain }: {
  series: { date: string; value: number | null; average: number | null }[]; color: string; height?: number; selected: number | null; onSelect: (i: number) => void; format: (n: number) => string; showAverage?: boolean; testID?: string; domain?: { min: number; max: number };
}) {
  const c = useColors();
  const { w, onLayout } = useWidth();
  const vals = series.flatMap(s => [s.value, showAverage ? s.average : null]).filter((v): v is number => v !== null);
  let lo = vals.length ? Math.min(...vals) : 0; let hi = vals.length ? Math.max(...vals) : 1;
  if (hi === lo) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.1; lo -= pad; hi += pad;
  if (domain) { lo = domain.min; hi = domain.max; }
  const padL = 40; const padT = 8; const padB = 16;
  const n = series.length;
  const x = (i: number) => padL + (n <= 1 ? (w - padL) / 2 : (i / (n - 1)) * (w - padL - 6));
  const y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (height - padT - padB);
  let avgPath = '';
  let pen = false;
  series.forEach((s, i) => { if (s.average === null) { pen = false; return; } avgPath += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(s.average).toFixed(1)} `; pen = true; });
  let valPath = ''; pen = false;
  series.forEach((s, i) => { if (s.value === null) { pen = false; return; } valPath += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(s.value).toFixed(1)} `; pen = true; });
  const mid = n > 2 ? Math.floor((n - 1) / 2) : -1;
  return (
    <View onLayout={onLayout} testID={testID ?? 'line-chart'}>
      <View style={{ height }}>
        {w ? (
          <View pointerEvents="none"><Svg width={w} height={height}>
            <SvgText x={0} y={padT + 8} fontSize={10} fill={c.mutedForeground}>{format(hi)}</SvgText>
            <SvgText x={0} y={height - padB} fontSize={10} fill={c.mutedForeground}>{format(lo)}</SvgText>
            <Line x1={padL} x2={w} y1={height - padB + 3} y2={height - padB + 3} stroke={c.border} />
            {series.length ? <SvgText x={padL} y={height - 2} fontSize={9.5} fill={c.mutedForeground}>{shortDate(series[0].date)}</SvgText> : null}
            {series.length ? <SvgText x={w - 6} y={height - 2} fontSize={9.5} textAnchor="end" fill={c.mutedForeground}>{shortDate(series[n - 1].date)}</SvgText> : null}
            {valPath ? <Path d={valPath} stroke={showAverage ? color + '66' : color} strokeWidth={showAverage ? 1.4 : 2.6} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
            {mid > 0 ? <SvgText x={x(mid)} y={height - 2} fontSize={9.5} textAnchor="middle" fill={c.mutedForeground}>{shortDate(series[mid].date)}</SvgText> : null}
            {showAverage && avgPath ? <Path d={avgPath} stroke={color} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
            {series.map((s, i) => s.value === null ? null : <Circle key={s.date} cx={x(i)} cy={y(s.value)} r={i === selected ? 5 : 2.6} fill={i === selected ? c.foreground : c.card} stroke={color} strokeWidth={1.5} />)}
            {selected !== null && series[selected] ? <Line x1={x(selected)} x2={x(selected)} y1={padT} y2={height - padB} stroke={c.foreground + '33'} /> : null}
          </Svg></View>
        ) : <View style={{ height }} />}
        {w ? series.map((s, i) => {
          const step = (w - padL - 6) / Math.max(1, n - 1);
          const left = n <= 1 ? padL : Math.max(padL, x(i) - step / 2);
          const right = n <= 1 ? w - 6 : Math.min(w - 6, x(i) + step / 2);
          return <Pressable key={s.date} onPress={() => onSelect(i)} testID={`line-point-${s.date}`}
            accessibilityRole="button" accessibilityLabel={`${s.date}: ${s.value === null ? 'No data' : format(s.value)}`}
            accessibilityState={{ selected: i === selected }}
            style={{ position: 'absolute', left, top: 0, width: Math.max(1, right - left), height: height - padB }} />;
        }) : null}
      </View>
    </View>
  );
}

export function cellFor(c: ReturnType<typeof useColors>, color: string, status: string): Cell {
  return { date: '', ...statusFill(c, color, status) };
}
export { parseDate };
