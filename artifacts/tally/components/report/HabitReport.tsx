import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Habit } from '@/lib/types';
import { useHabits } from '@/contexts/HabitContext';
import { getStats } from '@/lib/calculations';
import { bucketTotals, completionRates, habitDays, measurementSeries } from '@/lib/report';
import { useColors } from '@/hooks/useColors';
import { DAY_NAMES, IconButton, T, fmt, prettyDate } from '@/components/ui';
import { HabitExplain } from '@/components/report/ReportExtras';
import { BarChart, Cell, LineChart, MonthGrid, YearHeatmap, shortDate } from '@/components/report/charts';
import { Legend, MONTH_NAMES, Panel, STATUS_LABEL, Seg, addDays, measureReadings, statusFill } from '@/components/report/shared';

function Pager({ label, onPrev, onNext, nextDisabled, id }: { label: string; onPrev: () => void; onNext: () => void; nextDisabled: boolean; id: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconButton name="chevron-left" onPress={onPrev} testID={`${id}-prev`} label="Previous" size={20} />
      <T v="h3" style={{ minWidth: 120, textAlign: 'center' }} testID={`${id}-label`}>{label}</T>
      <View style={{ opacity: nextDisabled ? 0.3 : 1 }} pointerEvents={nextDisabled ? 'none' : 'auto'}>
        <IconButton name="chevron-right" onPress={onNext} testID={`${id}-next`} label="Next" size={20} />
      </View>
    </View>
  );
}

function Tile({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  const c = useColors();
  return (
    <View style={{ flexBasis: '47%', flexGrow: 1, padding: 12, borderRadius: 16, backgroundColor: c.secondary }}>
      <T v="label" muted style={{ fontSize: 10.5 }}>{label}</T>
      <T v="h2" color={color} style={{ marginTop: 2 }}>{value}</T>
      {sub ? <T v="small" muted style={{ fontSize: 11.5 }}>{sub}</T> : null}
    </View>
  );
}

export function HabitReport({ habit }: { habit: Habit }) {
  const c = useColors();
  const { logs, settings, today } = useHabits();
  const ty = Number(today.slice(0, 4)); const tm = Number(today.slice(5, 7)) - 1;
  const isM = habit.type === 'measure';
  const [year, setYear] = useState(ty);
  const [ym, setYm] = useState({ y: ty, m: tm });
  const [sel, setSel] = useState<string | null>(today);
  const [gran, setGran] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [win, setWin] = useState(30);
  const [barSel, setBarSel] = useState<number | null>(null);
  const [lineSel, setLineSel] = useState<number | null>(null);

  const yearEnd = `${year}-12-31`;
  const yearDays = useMemo(() => habitDays(habit, logs, `${year}-01-01`, yearEnd, today, settings), [habit, logs, year, yearEnd, today, settings]);
  const mStart = `${ym.y}-${String(ym.m + 1).padStart(2, '0')}-01`;
  const mEnd = addDays(`${ym.m === 11 ? ym.y + 1 : ym.y}-${String(ym.m === 11 ? 1 : ym.m + 2).padStart(2, '0')}-01`, -1);
  const monthDays = useMemo(() => habitDays(habit, logs, mStart, mEnd, today, settings), [habit, logs, mStart, mEnd, today, settings]);
  const dayMap = useMemo(() => { const m = new Map<string, (typeof yearDays)[number]>(); [...yearDays, ...monthDays].forEach(d => m.set(d.date, d)); return m; }, [yearDays, monthDays]);

  const toCell = (d: { date: string; status: string; ratio: number | null }): Cell => {
    const base = d.date > today ? { fill: 'transparent', border: c.border + '66' } : statusFill(c, habit.color, d.status);
    if (d.date <= today && d.status === 'partial' && d.ratio !== null) {
      const a = Math.round(50 + 170 * Math.max(0, Math.min(1, d.ratio))).toString(16).padStart(2, '0');
      return { date: d.date, fill: habit.color + a, border: habit.color + a, label: `${d.date}, ${Math.round(d.ratio * 100)}% of goal` };
    }
    return { date: d.date, ...base, label: `${d.date}, ${d.date > today ? 'not here yet' : STATUS_LABEL[d.status] ?? d.status}` };
  };
  const yearCells = useMemo(() => yearDays.map(toCell), [yearDays, c, habit.color, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const monthCells = useMemo(() => Object.fromEntries(monthDays.map(d => [d.date, toCell(d)])), [monthDays, c, habit.color, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const rates = useMemo(() => (isM ? [] : completionRates(habit, logs, today, settings)), [isM, habit, logs, today, settings]);
  const stats = useMemo(() => getStats(habit, logs, today, settings), [habit, logs, today, settings]);
  const barStart = addDays(today, gran === 'daily' ? -29 : gran === 'weekly' ? -83 : -364);
  const bars = useMemo(() => (isM ? [] : bucketTotals(habit, logs, barStart, today, gran, settings)), [isM, habit, logs, barStart, today, gran, settings]);
  const series = useMemo(() => (isM ? measurementSeries(habit, logs, addDays(today, -(win - 1)), today) : []), [isM, habit, logs, win, today]);
  const readings = useMemo(() => (isM ? measureReadings(logs, habit.id) : []), [isM, logs, habit.id]);

  const sd = sel ? dayMap.get(sel) : undefined;
  const legend = isM ? ['recorded', 'unlogged', 'unscheduled'] : ['complete', 'partial', 'skipped', 'missed', 'pending', 'unscheduled'];
  const monthPrev = () => setYm(p => (p.m === 0 ? { y: p.y - 1, m: 11 } : { ...p, m: p.m - 1 }));
  const monthNext = () => setYm(p => (p.m === 11 ? { y: p.y + 1, m: 0 } : { ...p, m: p.m + 1 }));
  const atMonthMax = ym.y > ty || (ym.y === ty && ym.m >= tm);
  const reading = (d: string) => readings.find(r => r.date === d)?.value;
  const detail = sd ? (
    <View style={{ padding: 12, borderRadius: 14, backgroundColor: c.secondary }} testID="report-selected-day">
      <T v="small">{prettyDate(sd.date)}</T>
      <T v="small" muted>
        {sd.date > today ? 'Not here yet' : `${STATUS_LABEL[sd.status] ?? sd.status}${isM ? (reading(sd.date) !== undefined ? ` · ${fmt(reading(sd.date)!)} ${habit.unit}` : '') : sd.value !== null ? ` · ${fmt(sd.value)} ${habit.unit}` : ''}`}
      </T>
    </View>
  ) : null;

  const winDays = gran === 'daily' ? 30 : gran === 'weekly' ? 84 : 365;
  const winTotal = bars.reduce((n, b) => n + (b.value ?? 0), 0);
  const loggedDays = useMemo(() => (isM ? 0 : new Set(logs.filter(l => l.habitId === habit.id && !l.skipped && l.amount > 0 && l.date >= barStart && l.date <= today).map(l => l.date)).size), [isM, logs, habit.id, barStart, today]);
  const bucketEnd = (s: string) => gran === 'daily' ? s : gran === 'weekly' ? addDays(s, 6) : addDays(Number(s.slice(5, 7)) === 12 ? `${Number(s.slice(0, 4)) + 1}-01-01` : `${s.slice(0, 4)}-${String(Number(s.slice(5, 7)) + 1).padStart(2, '0')}-01`, -1);
  const barDetail = (i: number) => {
    const b = bars[i]; const s = b.date; const e = bucketEnd(s);
    const from = s < barStart ? barStart : s; const to = e > today ? today : e;
    const amount = b.value === null ? 'not scheduled' : `${fmt(b.value)} ${habit.unit}`;
    if (gran === 'daily') return `${prettyDate(s)}: ${amount}`;
    const label = gran === 'monthly' ? `${MONTH_NAMES[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}` : `Week of ${prettyDate(s)}`;
    const partial = s < barStart ? ` Partial: only counts from ${prettyDate(barStart)}.` : e > today ? ` Partial: ${gran === 'weekly' ? 'this week' : 'this month'} so far.` : '';
    return `${label} (${shortDate(from)} to ${shortDate(to)}): ${amount}.${partial}`;
  };
  const totalsSub = gran === 'daily' ? `${habit.unit} per day, the last 30 days ending today.`
    : gran === 'weekly' ? `${habit.unit} per week over the 84 days ending today. Weeks start on ${DAY_NAMES[settings.weekStartsOn]}. The first week may be partial and the last is this week so far.`
    : `${habit.unit} per month over the 365 days ending today. The first month may be partial and the last is this month so far.`;
  const vals = readings.map(r => r.value);
  const latest = readings.length ? readings[readings.length - 1] : null;
  return (
    <View style={{ gap: 12 }} testID="habit-report">
      {isM ? (
        <Panel title="Readings" sub="Newest reading each day">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Tile label="Latest" value={latest ? `${fmt(latest.value)}` : '—'} sub={latest ? `${habit.unit} · ${prettyDate(latest.date)}` : 'No readings yet'} color={habit.color} />
            <Tile label="Readings" value={String(readings.length)} sub="days with a reading" />
            <Tile label="Lowest" value={vals.length ? fmt(Math.min(...vals)) : '—'} sub={habit.unit} />
            <Tile label="Highest" value={vals.length ? fmt(Math.max(...vals)) : '—'} sub={habit.unit} />
          </View>
        </Panel>
      ) : (
        <Panel title="Completion" sub="Each goal period is scored once. Skipped, paused and unfinished unmet periods are left out.">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }} testID="completion-rates">
            {rates.map(r => <Tile key={r.days} label={`Last ${r.days} days`} value={r.rate === null ? '—' : `${Math.round(r.rate * 100)}%`} sub={r.rate === null ? 'Not enough data yet' : `${r.successes} of ${r.eligiblePeriods}`} />)}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Tile label="Current streak" value={String(stats.currentStreak)} color={stats.currentStreak ? habit.color : c.mutedForeground} />
            <Tile label="Best streak" value={String(stats.bestStreak)} />
            <Tile label="All-time total" value={fmt(stats.allTimeTotal)} sub={habit.unit} />
            <Tile label="Overall rate" value={`${Math.round(stats.completionRate * 100)}%`} sub={`${stats.successes} of ${stats.eligiblePeriods}`} />
          </View>
        </Panel>
      )}
      {isM ? null : <HabitExplain habit={habit} />}

      <Panel title="Year" right={<Pager id="year" label={String(year)} onPrev={() => setYear(year - 1)} onNext={() => setYear(year + 1)} nextDisabled={year >= ty} />}>
        <YearHeatmap year={year} scrollToDate={today} cells={yearCells} weekStartsOn={settings.weekStartsOn} selected={sel} onSelect={setSel} />
        <Legend items={legend} color={habit.color} />
      </Panel>

      <Panel title="Month" right={<Pager id="month" label={`${MONTH_NAMES[ym.m].slice(0, 3)} ${ym.y}`} onPrev={monthPrev} onNext={monthNext} nextDisabled={atMonthMax} />}>
        <MonthGrid year={ym.y} month={ym.m} cells={monthCells} weekStartsOn={settings.weekStartsOn} today={today} selected={sel} onSelect={setSel} color={habit.color} />
        <Legend items={legend} color={habit.color} />
        {detail ?? <T v="small" muted>Tap a day to see what happened.</T>}
      </Panel>

      {isM ? (
        <Panel title="Readings over time" sub="Dots are readings. The line is the average of the last 7 calendar days; days without a reading are not counted as zero.">
          <Seg options={[{ k: 30, label: '30 days' }, { k: 90, label: '90 days' }, { k: 365, label: '1 year' }]} value={win} onChange={k => { setWin(k); setLineSel(null); }} color={habit.color} testPrefix="range" />
          {readings.length === 0 ? (
            <View style={{ alignItems: 'center', padding: 22, gap: 6 }}><Feather name="activity" size={22} color={c.mutedForeground} /><T v="small" muted style={{ textAlign: 'center' }}>No readings yet. Log one from Today.</T></View>
          ) : (
            <>
              <LineChart series={series} color={habit.color} selected={lineSel} onSelect={setLineSel} format={fmt} />
              <T v="small" muted testID="chart-detail">
                {lineSel !== null && series[lineSel] ? `${prettyDate(series[lineSel].date)} · ${series[lineSel].value === null ? 'no reading' : `${fmt(series[lineSel].value!)} ${habit.unit}`}${series[lineSel].average !== null ? ` · 7-day avg ${fmt(series[lineSel].average!)}` : ''}` : 'Tap the chart to read a day.'}
              </T>
            </>
          )}
        </Panel>
      ) : (
        <Panel title="Totals" sub={totalsSub}>
          <Seg options={[{ k: 'daily' as const, label: 'Daily' }, { k: 'weekly' as const, label: 'Weekly' }, { k: 'monthly' as const, label: 'Monthly' }]} value={gran} onChange={k => { setGran(k); setBarSel(null); }} color={habit.color} testPrefix="gran" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }} testID="totals-summary">
            <Tile label="Total in window" value={fmt(winTotal)} sub={habit.unit} />
            <Tile label="Days logged" value={`${loggedDays}`} sub={`of ${winDays} days`} />
            {loggedDays > 0 ? <Tile label="Average per logged day" value={fmt(winTotal / loggedDays)} sub={habit.unit} /> : null}
          </View>
          {winTotal === 0 ? (
            <View style={{ alignItems: 'center', padding: 20, gap: 6 }}><Feather name="bar-chart-2" size={22} color={c.mutedForeground} /><T v="small" muted style={{ textAlign: 'center' }}>{loggedDays > 0 ? 'The net total is zero after corrections. Your logs are still saved.' : 'Nothing logged in this window, so there are no bars to draw.'}</T></View>
          ) : (
            <BarChart data={bars} color={habit.color} selected={barSel} onSelect={setBarSel} format={fmt} xLabel={shortDate} />
          )}
          <T v="small" muted testID="chart-detail">{winTotal === 0 ? '' : barSel !== null && bars[barSel] ? barDetail(barSel) : 'Tap a bar to see its dates and total.'}</T>
        </Panel>
      )}
    </View>
  );
}
