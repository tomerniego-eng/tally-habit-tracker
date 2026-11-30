import { useHabits } from '@/contexts/HabitContext';
import { emptyQuitData, CounterFormat, QuitTrackerInput, QuitUrgeInput, QuitReviewInput, QuitTip, QuitQuote, TipPreference, QuotePreference } from '@/lib/quitTypes';
import { quitMutation } from '@/lib/quitMutations';
import { QUIT_PRESETS, QUIT_TIPS, QUIT_QUOTES, TRIGGERS } from '@/lib/quitContent';

export function useQuit() {
  const { quit, settings, today, ready, updateQuit } = useHabits();
  const data = quit ?? emptyQuitData();
  const id = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const change = (action: Parameters<typeof quitMutation>[1]) => updateQuit(before => quitMutation(before, action, Date.now(), settings));
  return {
    ...data, settings, today, ready, presets: QUIT_PRESETS, triggers: TRIGGERS,
    tips: QUIT_TIPS, quotes: [...QUIT_QUOTES, ...data.customQuotes],
    saveTracker: (input: QuitTrackerInput, trackerId?: string) => change({ kind: 'tracker', input, id: trackerId ?? id() }),
    archiveTracker: (trackerId: string, archived: boolean) => change({ kind: 'archive', trackerId, archived }),
    deleteTracker: (trackerId: string) => change({ kind: 'delete', trackerId }),
    reorderTrackers: (ids: string[]) => change({ kind: 'order', ids }),
    reorderVisibleTrackers: (ids: string[]) => change({ kind: 'order-visible', ids }),
    moveTracker: (trackerId: string, direction: -1 | 1) => change({ kind: 'move', trackerId, direction }),
    setFormat: (trackerId: string, format: CounterFormat) => change({ kind: 'format', trackerId, format }),
    resetTracker: (trackerId: string, at: number, note: string, trigger: string) => change({ kind: 'reset', trackerId, at, note, trigger, id: id() }),
    confirmQuitDay: (trackerId: string, date: string, refrained = true) => change({ kind: 'checkin', trackerId, date, refrained }),
    saveQuitDayNote: (trackerId: string, date: string, attemptId: string, note: string) => change({ kind: 'checkin-note', trackerId, date, attemptId, note }),
    savePledge: (trackerId: string, date = today) => change({ kind: 'pledge', trackerId, date }),
    saveReview: (input: QuitReviewInput) => change({ kind: 'review', input, id: id() }),
    logUrge: async (input: QuitUrgeInput) => {
      const urgeId = id(); await change({ kind: 'urge', input, id: urgeId }); return urgeId;
    },
    answerUrge: (urgeId: string, passed: boolean) => change({ kind: 'answer', urgeId, passed }),
    rateTip: (urgeId: string, tipId: string, helped: boolean) => change({ kind: 'rating', urgeId, tipId, helped }),
    saveTip: (input: Omit<QuitTip, 'id'>) => change({ kind: 'tip', input, id: id() }),
    setTip: (tipId: string, preference: TipPreference) => change({ kind: 'tipPreference', tipId, preference }),
    saveQuote: (input: Omit<QuitQuote, 'id'>) => change({ kind: 'quote', input, id: id() }),
    setQuote: (quoteId: string, preference: QuotePreference) => change({ kind: 'quotePreference', quoteId, preference }),
    selectQuote: (surface: 'daily' | 'sos' | 'milestone') => change({ kind: 'rotateQuote', surface }),
    celebrate: (trackerId: string, milestoneId: string) => change({ kind: 'celebrate', trackerId, milestoneId }),
    startSOS: (trackerId: string, restart = false) => change({ kind: 'sos', trackerId, restart }),
    stopSOS: () => change({ kind: 'sos', trackerId: null }),
  };
}
