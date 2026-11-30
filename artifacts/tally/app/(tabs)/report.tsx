import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useHabits } from '@/contexts/HabitContext';
import { completionHeatmapLevel, overallDays, overallReport, trendChartSeries } from '@/lib/report';
import { useColors } from '@/hooks/useColors';
import { T, Tap, IconButton, Skeleton, Button, useTop, prettyDate } from '@/components/ui';
import { HabitReport } from '@/components/report/HabitReport';
import { Cell, LineChart, MonthGrid, YearHeatmap } from '@/components/report/charts';
import { ReportPicker } from '@/components/report/ReportPicker';
import { AboutHabit, ManageHabit, OverviewExplain } from '@/components/report/ReportExtras';
import { overallCompletionFill, Panel, Seg } from '@/components/report/shared';
import { MONTH_NAMES } from '@/components/report/shared';
import { useConsistencyNow } from '@/hooks/useConsistencyNow';

export default function Report() {
  const c = useColors();
  const top = useTop();
  const { habits, quit, ready, today } = useHabits();
  const list = useMemo(() => [...habits].sort((a, b) => a.order - b.order), [habits]);
  const [pick, setPick] = useState<string>('all');
  const habit = list.find(h => h.id === pick);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ paddingTop: top + 12, paddingHorizontal: 20, paddingBottom: 130, gap: 12 }}>
      <T v="title">Report</T>
      <T v="small" muted>What actually happened, as of {prettyDate(today)}.</T>
      {!ready ? <><Skeleton h={60} /><Skeleton h={200} /></> : list.length === 0 && !quit?.trackers.length ? (
        <View style={{ alignItems: 'center', gap: 8, padding: 40 }}>
          <Feather name="bar-chart-2" size={28} color={c.mutedForeground} />
          <T v="h3">Nothing to report yet</T>
          <T v="small" muted style={{ textAlign: 'center' }}>Add a habit and log a few days. Your charts will fill in here.</T>
        </View>
      ) : (
        <>
          <ReportPicker habits={list} quitCount={quit?.trackers.length ?? 0} value={habit ? habit.id : 'all'} onChange={setPick} />
          {habit ? (
            <>
              <View style={{ gap: 10 }}>
                <T v="h2">{habit.icon}  {habit.name}{habit.archived ? ' (Archived)' : ''}</T>
                <Button label="Edit habit" icon="edit-2" variant="soft" onPress={() => router.push(`/habit/edit?id=${habit.id}` as never)} testID="report-edit-habit" />
              </View>
              <HabitReport key={habit.id} habit={habit} />
              <AboutHabit habit={habit} />
              <ManageHabit key={`m-${habit.id}`} habit={habit} onDeleted={() => setPick('all')} />
            </>
          ) : <Overall onPick={setPick} />}
        </>
      )}
    </ScrollView>
  );
}

function Overall({ onPick }: { onPick: (id: string) => void }) {
  const c = useColors();
  const { habits, logs, quit, settings, today } = useHabits();
  const now = useConsistencyNow(today, settings, quit?.trackers);
  const ty = Number(today.slice(0, 4));
  const [year, setYear] = useState(ty);
  const [sel, setSel] = useState<string | null>(null);
  const [tsel, setTsel] = useState<number | null>(null);
  const [win, setWin] = useState(30);
  const [view, setView] = useState<'year' | 'month' | 'trend'>('year');
  const [month, setMonth] = useState(Number(today.slice(5, 7)) - 1);
  const active = habits;
  const days = useMemo(() => overallDays(active, logs, `${year}-01-01`, `${year}-12-31`, today, settings, quit, now), [active, logs, quit, year, today, settings, now]);
  const cells: Cell[] = useMemo(() => days.map(d => {
    const level = d.date > today ? null : completionHeatmapLevel(d.value);
    return {
      date: d.date,
      ...overallCompletionFill(c, level),
      label: `${prettyDate(d.date)}: ${d.date > today ? 'not here yet' : d.total === 0 ? 'nothing scheduled' : `${d.completed} of ${d.total} complete (${Math.round(d.value!)}%)`}`,
    };
  }), [days, c, today]);
  const cellMap = useMemo(() => Object.fromEntries(cells.map(x => [x.date, { ...x, future: x.date > today }])), [cells, today]);
  const rep = useMemo(() => overallReport(active, logs, today, settings, win, quit, now), [active, logs, quit, today, settings, win, now]);
  const sd = days.find(d => d.date === sel);
  const trend = trendChartSeries(rep.trend);
  const pct = (n: number) => `${Math.round(n)}%`;
  return (
    <View style={{ gap: 12 }} testID="overall-report">
      <OverviewExplain />
      <Panel title={view === 'year' ? 'Year heatmap' : view === 'month' ? 'Month calendar' : 'Trend'}
        sub={view === 'trend' ? '7-day rolling completion rate. Unscheduled days do not lower your rate.' : 'Goal habits and daily quit check-ins combined.'}
        right={<Pressable onPress={() => { setView(view === 'year' ? 'month' : view === 'month' ? 'trend' : 'year'); setSel(null); setTsel(null); }} testID="overall-view-cycle" accessibilityRole="button" accessibilityLabel={`Showing ${view === 'year' ? 'year heatmap' : view === 'month' ? 'month calendar' : 'trend'}. Switch to ${view === 'year' ? 'month calendar' : view === 'month' ? 'trend' : 'year heatmap'}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: c.secondary }}>
          <Feather name="repeat" size={14} color={c.secondaryForeground} />
          <T v="small" color={c.secondaryForeground}>{view === 'year' ? 'Year' : view === 'month' ? 'Month' : 'Trend'}</T>
        </Pressable>}>
        {view === 'trend' ? (
          <>
            <LineChart series={trend} color={c.primary} showAverage={false} selected={tsel} onSelect={setTsel} format={pct} domain={{ min: 0, max: 100 }} testID="overall-trend" />
            <T v="small" muted>{tsel !== null && trend[tsel] ? `${prettyDate(trend[tsel].date)} · ${trend[tsel].value === null ? 'nothing scheduled' : pct(trend[tsel].value!)}` : 'Tap the chart to read a day.'}</T>
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
              <IconButton name="chevron-left" size={20} onPress={() => view === 'year' ? setYear(year - 1) : month === 0 ? (setMonth(11), setYear(year - 1)) : setMonth(month - 1)} testID="overall-year-prev" label={view === 'year' ? 'Previous year' : 'Previous month'} />
              <T v="h3" testID="overall-year-label">{view === 'year' ? year : `${MONTH_NAMES[month]} ${year}`}</T>
              <View style={{ opacity: (view === 'year' ? year >= ty : year * 12 + month >= ty * 12 + Number(today.slice(5, 7)) - 1) ? 0.3 : 1 }} pointerEvents={(view === 'year' ? year >= ty : year * 12 + month >= ty * 12 + Number(today.slice(5, 7)) - 1) ? 'none' : 'auto'}>
                <IconButton name="chevron-right" size={20} onPress={() => view === 'year' ? setYear(year + 1) : month === 11 ? (setMonth(0), setYear(year + 1)) : setMonth(month + 1)} testID="overall-year-next" label={view === 'year' ? 'Next year' : 'Next month'} />
              </View>
            </View>
            {view === 'year'
              ? <YearHeatmap year={year} scrollToDate={today} cells={cells} weekStartsOn={settings.weekStartsOn} selected={sel} onSelect={setSel} testID="overall-heatmap" />
              : <MonthGrid year={year} month={month} cells={cellMap} weekStartsOn={settings.weekStartsOn} today={today} selected={sel} onSelect={setSel} color={c.primary} />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }} testID="report-legend">
          {[{ label: 'None done', level: 0 }, { label: '<25%', level: 0.125 }, { label: '25–<50%', level: 0.375 }, { label: '50–<75%', level: 0.625 }, { label: '75–<100%', level: 0.875 }, { label: 'All done', level: 1 }, { label: 'Nothing scheduled', level: null }].map(item => {
            const swatch = overallCompletionFill(c, item.level);
            return <View key={item.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: swatch.fill, borderWidth: 1, borderColor: swatch.border }} />
              <T v="small" muted style={{ fontSize: 11.5 }}>{item.label}</T>
            </View>;
          })}
        </View>
        {sd ? <T v="small" muted testID="report-selected-day">{prettyDate(sd.date)}: {sd.date > today ? 'not here yet' : sd.total === 0 ? 'nothing scheduled' : `${sd.completed} of ${sd.total} complete (${Math.round(sd.value!)}%)`}</T> : <T v="small" muted>Tap a square to see that day.</T>}
          </>
        )}
      </Panel>

      <Panel title="Consistency ranking" sub={`Goal periods and scheduled quit check-ins, last ${win} days`}>
        <Seg options={[{ k: 30, label: '30 days' }, { k: 90, label: '90 days' }]} value={win} onChange={k => { setWin(k); setTsel(null); }} testPrefix="trend-range" />
        <T v="small" muted>This range also applies to the trend view.</T>
        {rep.ranking.length === 0 ? <T v="small" muted>No scored periods yet.</T> : rep.ranking.map((r, i) => {
          const h = r.kind === 'quit' ? quit?.trackers.find(x => x.id === r.habitId) : habits.find(x => x.id === r.habitId);
          return (
            <Tap key={`${r.kind}-${r.habitId}`} onPress={() => r.kind === 'quit' ? router.push(`/quit/${r.habitId}` as never) : onPick(r.habitId)} testID={r.kind === 'quit' ? `rank-quit-${r.habitId}` : `rank-${r.habitId}`} accessibilityLabel={`Open ${r.kind === 'quit' ? 'quit tracker' : 'report'} for ${r.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
              <T v="small" muted style={{ width: 18 }}>{i + 1}</T>
              <Text style={{ fontSize: 18 }}>{h?.icon}</Text>
              <View style={{ flex: 1 }}>
                <T v="small" numberOfLines={1}>{r.name}</T>
                {r.kind === 'quit' ? <T v="small" muted style={{ fontSize: 10.5 }}>{h?.archived ? 'Archived · saved quit check-ins' : 'Scheduled quit check-ins'}</T> : null}
                <View style={{ height: 6, borderRadius: 3, backgroundColor: c.muted, marginTop: 4, overflow: 'hidden' }}>
                  <View style={{ height: 6, width: `${Math.round((r.rate ?? 0) * 100)}%`, backgroundColor: h?.color ?? c.primary, borderRadius: 3 }} />
                </View>
              </View>
              <T v="small" style={{ width: 92, textAlign: 'right' }}>{r.rate === null ? 'No data' : `${Math.round(r.rate * 100)}% · ${r.eligiblePeriods} scored`}</T>
            </Tap>
          );
        })}
      </Panel>
    </View>
  );
}
