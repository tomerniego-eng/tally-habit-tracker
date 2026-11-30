import React, { useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useHabits } from '@/contexts/HabitContext';
import { HABIT_TEMPLATES, makeTemplateInput } from '@/lib/templates';
import { defaultIncrement, periodBounds, validateHabit } from '@/lib/calculations';
import { HabitInput, Period, TimeOfDay } from '@/lib/types';
import { HABIT_COLORS } from '@/constants/colors';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Button, Chip, DAY_NAMES, ScreenHeader, T, Tap, errMsg, haptic, useBottom } from '@/components/ui';
import { DateTimeField } from '@/components/quit/DateTimeField';
import { AIWritingField } from '@/components/AIWritingField';

const EMOJI = ['💧', '🏃', '📚', '🧘', '🥗', '😴', '✍️', '🎸', '🧹', '💊', '🚶', '🏋️', '🚴', '🏊', '🍎', '🥦', '☕', '🍷', '🚬', '📵', '🧠', '🎨', '🌱', '🙏', '💰', '📞', '🦷', '🧴', '🐕', '🌞', '🌙', '🛏️', '🎧', '🧑‍💻', '📝', '❤️'];
const UNITS = ['times', 'minutes', 'hours', 'glasses', 'pages', 'steps', 'km', 'cups', 'drinks'];
const TODS: TimeOfDay[] = ['Morning', 'Afternoon', 'Evening', 'Anytime'];
const PERIODS: Period[] = ['daily', 'weekly', 'monthly', 'yearly'];

function Label({ children }: { children: string }) { return <T v="label" muted style={{ marginTop: 24, marginBottom: 10 }}>{children}</T>; }

export default function EditHabit() {
  const { ready } = useHabits();
  const c = useColors();
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.background }}><ScreenHeader left="close" /></View>;
  return <Form />;
}

function Form() {
  const c = useColors();
  const bottom = useBottom();
  const { id, template } = useLocalSearchParams<{ id?: string; template?: string }>();
  const { habits, today, settings, saveHabit } = useHabits();
  const existing = id ? habits.find(h => h.id === id) : undefined;
  const init: HabitInput = (() => {
    if (existing) { const { id: _i, archived: _a, inactivePeriods: _p, order: _o, sample: _s, ...rest } = existing; return rest; }
    const t = template ? HABIT_TEMPLATES.find(x => x.name === template) : undefined;
    if (t) return makeTemplateInput(t, today);
    return { name: '', icon: '🌱', color: HABIT_COLORS[4], type: 'build', target: 1, unit: 'times', period: 'daily', days: [0, 1, 2, 3, 4, 5, 6], increment: 1, timeOfDay: 'Anytime', startDate: today, why: '' };
  })();
  const [name, setName] = useState(init.name);
  const [nameFocused, setNameFocused] = useState(false);
  const [icon, setIcon] = useState(init.icon);
  const [color, setColor] = useState(init.color);
  const [type, setType] = useState(init.type);
  const [target, setTarget] = useState(String(init.target));
  const [unit, setUnit] = useState(init.unit);
  const [period, setPeriod] = useState<Period>(init.period);
  const [days, setDays] = useState<number[]>(init.days);
  const [incStr, setIncStr] = useState<string | null>(existing || template ? String(init.increment) : null);
  const [tod, setTod] = useState<TimeOfDay>(init.timeOfDay);
  const [start, setStart] = useState(init.startDate);
  const [why, setWhy] = useState(init.why);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const n = (s: string) => s.trim() ? Number(s.replace(',', '.')) : NaN;
  const inc = incStr ?? String(defaultIncrement(n(target) || 1, unit.trim().toLowerCase()));
  const startSet = settings.weekStartsOn;

  async function save() {
    const input: HabitInput = { name: name.trim(), icon: icon.trim() || '🌱', color, type, target: type === 'measure' ? 0 : n(target), unit: unit.trim(), period: type === 'measure' ? 'daily' : period, days, increment: type === 'measure' ? 1 : n(inc), timeOfDay: tod, startDate: start.trim(), startTime: existing?.startTime ?? null, why: why.trim() };
    try {
      validateHabit(input); setErr(''); setBusy(true);
      const saved = await saveHabit(input, existing?.id);
      haptic(settings.haptics, 'success');
      if (existing) router.back();
      else router.dismissTo({ pathname: '/(tabs)', params: { date: saved.startDate > today ? today : saved.startDate, navigationId: saved.id } });
    } catch (e) { setErr(errMsg(e)); haptic(settings.haptics, 'warn'); } finally { setBusy(false); }
  }
  const field = { height: 50, borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, paddingHorizontal: 16, fontSize: 16, fontFamily: 'Inter_500Medium', color: c.foreground } as const;
  void startSet;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title={existing ? 'Edit habit' : 'New habit'} left="close" />
      <KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 40 }} bottomOffset={30}>
        {!existing ? (
          <Tap onPress={() => router.replace('/templates' as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 20, backgroundColor: c.accent }}>
            <T v="h3" color={c.accentForeground} style={{ flex: 1 }}>Start from a template</T>
            <T v="small" color={c.accentForeground}>Browse {HABIT_TEMPLATES.length}</T>
          </Tap>
        ) : null}
        <View style={{ alignItems: 'center', marginTop: 20 }}>
          <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: color + '30', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: color }}>
            <Text style={{ fontSize: 42 }}>{icon}</Text>
          </View>
        </View>
        <Label>Name</Label>
        <TextInput value={name} onChangeText={setName} onFocus={() => setNameFocused(true)} onBlur={() => setNameFocused(false)}
          placeholder="e.g. Evening stretch" placeholderTextColor={c.mutedForeground} style={field} testID="habit-name" />
        <Label>Emoji</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {EMOJI.map(e => (
            <Tap key={e} onPress={() => { setIcon(e); haptic(settings.haptics, 'select'); }} style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: icon === e ? color + '40' : c.secondary, borderWidth: icon === e ? 2 : 0, borderColor: color }}>
              <Text style={{ fontSize: 22 }}>{e}</Text>
            </Tap>
          ))}
        </View>
        <TextInput value={icon} onChangeText={setIcon} placeholder="Or type your own emoji" placeholderTextColor={c.mutedForeground} style={[field, { marginTop: 10 }]} />
        <Label>Colour</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {HABIT_COLORS.map(k => (
            <Tap key={k} onPress={() => { setColor(k); haptic(settings.haptics, 'select'); }} testID={`color-${k}`} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: k, borderWidth: color === k ? 4 : 0, borderColor: c.background, outlineWidth: 0, shadowColor: k, shadowOpacity: color === k ? 0.6 : 0, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } }} />
          ))}
        </View>
        <Label>Kind</Label>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Build" icon="trending-up" selected={type === 'build'} onPress={() => { setType('build'); if (target === '0') setTarget('1'); }} />
          <Chip label="Limit" icon="minus-circle" selected={type === 'limit'} onPress={() => setType('limit')} />
          <Chip label="Measure" icon="activity" selected={type === 'measure'} onPress={() => { setType('measure'); setPeriod('daily'); setTarget('0'); }} />
        </View>
        <T v="small" muted style={{ marginTop: 8 }}>{type === 'measure' ? 'Record readings such as weight or sleep hours. No goal, no streak. Zero and negative values are fine; the newest reading each day is the one that counts.' : type === 'build' ? 'Reach your goal to complete the period.' : 'Stay at or under your limit. It stays pending until the period ends. A limit of 0 is allowed.'}</T>
        <Label>{type === 'measure' ? 'Unit' : type === 'build' ? 'Goal' : 'Limit'}</Label>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {type === 'measure' ? null : <TextInput value={target} onChangeText={setTarget} keyboardType="decimal-pad" style={[field, { width: 96, textAlign: 'center' }]} testID="habit-target" />}
          <TextInput value={unit} onChangeText={setUnit} autoCapitalize="none" placeholder="unit" placeholderTextColor={c.mutedForeground} style={[field, { flex: 1 }]} testID="habit-unit" />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {UNITS.map(u => <Chip key={u} label={u} selected={unit === u} onPress={() => setUnit(u)} />)}
        </View>
        {type === 'measure' ? null : <><Label>Period</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PERIODS.map(p => <Chip key={p} label={p[0].toUpperCase() + p.slice(1)} selected={period === p} onPress={() => setPeriod(p)} />)}
        </View></>}
        {period === 'daily' ? (
          <>
            <Label>Days</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[1, 2, 3, 4, 5, 6, 0].map(d => (
                <Chip key={d} label={DAY_NAMES[d].slice(0, 3)} selected={days.includes(d)} onPress={() => setDays(days.includes(d) ? days.filter(x => x !== d) : [...days, d].sort())} />
              ))}
            </View>
            <Label>Time of day</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {TODS.map(t => <Chip key={t} label={t} selected={tod === t} onPress={() => setTod(t)} />)}
            </View>
          </>
        ) : null}
        {type === 'measure' ? null : <><Label>{`Each tap adds (${unit || 'units'})`}</Label>
        <TextInput value={inc} onChangeText={setIncStr} keyboardType="decimal-pad" style={[field, { width: 120 }]} testID="habit-increment" /></>}
        <Label>Start date</Label>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><DateTimeField mode="date" value={start} onChange={setStart} testID="habit-start" /></View>
          <Chip label="Today" onPress={() => setStart(today)} />
        </View>
        {period !== 'daily' ? (
          <View style={{ flexDirection: 'row', marginTop: 8 }}>
            <Chip label={`Start of ${period === 'weekly' ? 'week' : period === 'monthly' ? 'month' : 'year'}`}
              onPress={() => setStart(periodBounds(today, period, settings.weekStartsOn).start)} />
          </View>
        ) : null}
        <T v="small" muted style={{ marginTop: 8 }}>Defaults to today. The habit is hidden before its start date, even within the same week, month or year. Choose an earlier start date to backfill; dates before it are never scored as missed.</T>
        <Label>Why it matters</Label>
        <AIWritingField context={{ kind: 'habit', habitName: name, habitType: type }} enabled={!nameFocused} value={why} onChangeText={setWhy}
          emptyLabel="Your reason (optional)" accessibilityLabel="Why this habit matters" testID="habit-reason"
          style={[field, { height: 110, paddingTop: 14, textAlignVertical: 'top' }]} />
        {existing ? (
          <View style={{ marginTop: 22, padding: 14, borderRadius: 18, backgroundColor: c.accent }}>
            <T v="small" color={c.accentForeground}>Changing the goal, kind, period or schedule re-evaluates your existing history against the new goal. Logged amounts are never deleted.</T>
          </View>
        ) : null}
        {err ? <T v="small" color={c.destructive} style={{ marginTop: 16 }}>{err}</T> : null}
        <Button label={busy ? 'Saving…' : existing ? 'Save changes' : 'Create habit'} icon="check" tint={color} onPress={() => void save()} disabled={busy} style={{ marginTop: 22 }} testID="habit-save" />
        {!existing && !name ? null : null}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}
void Alert;
