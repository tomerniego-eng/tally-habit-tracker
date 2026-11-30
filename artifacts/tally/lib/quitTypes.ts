export const QUIT_TYPES = ['alcohol', 'smoking', 'vaping', 'nicotine-pouches', 'cannabis', 'caffeine', 'sugar', 'junk-food', 'energy-drinks', 'social-media', 'doomscrolling', 'gaming', 'porn', 'gambling', 'online-shopping', 'nail-biting', 'skin-picking', 'custom'] as const;
export type QuitType = typeof QUIT_TYPES[number];
// Keep calendar readable for legacy saved preferences; the live UI normalises it to hours.
export type CounterFormat = 'calendar' | 'days' | 'hours' | 'weeks';
export interface SupportContact { name: string; phone: string }
export interface CustomMilestone { id: string; label: string; amount: number; unit: 'days' | 'months' | 'years'; targetDate?: string }
export interface QuitTracker {
  id: string; name: string; icon: string; color: string; type: QuitType;
  quitAt: number; format: CounterFormat | null; archived: boolean; order: number;
  spend: number; spendPeriod: 'day' | 'week'; minutesPerDay: number;
  reasons: string; photos: string[]; contacts: SupportContact[];
  pledgeEnabled: boolean; reviewEnabled: boolean;
  pledgeReminder: number | null; reviewReminder: number | null;
  customMilestones: CustomMilestone[];
  checkInTime?: number | null;
  checkInFrequency?: 'daily' | 'interval' | 'weekdays';
  checkInEvery?: number;
  checkInDays?: number[];
  checkInReminder?: boolean;
}
export type QuitTrackerInput = Omit<QuitTracker, 'id' | 'order' | 'archived'>;
export interface QuitAttempt {
  customMilestones?: CustomMilestone[];
  id: string; trackerId: string; startAt: number; endAt: number | null;
  note: string; trigger: string;
}
export interface QuitPledge { trackerId: string; date: string }
export interface QuitCheckIn {
  trackerId: string; attemptId: string; date: string;
  refrained: boolean; confirmedAt: number; note: string;
}
export interface QuitReview {
  id: string; trackerId: string; date: string; how: string; craving: number;
  mood: string; triggers: string[]; note: string;
}
export type QuitReviewInput = Omit<QuitReview, 'id'>;
export interface QuitUrge {
  id: string; trackerId: string; at: number; date: string; intensity: number;
  triggers: string[]; resisted: boolean; note: string;
  followUp: 'passed' | 'not-yet' | null; followUpAt: number;
}
export type QuitUrgeInput = Pick<QuitUrge, 'trackerId' | 'intensity' | 'triggers' | 'resisted' | 'note'>;
export interface QuitTip {
  id: string; text: string; types: QuitType[]; triggers: string[];
  times: ('morning' | 'afternoon' | 'evening' | 'night')[];
}
export interface TipPreference { pinned?: boolean; hidden?: boolean }
export interface TipRating { urgeId: string; tipId: string; helped: boolean }
export interface QuitQuote { id: string; text: string; author?: string; source?: string; themes: string[] }
export interface QuotePreference { favorite?: boolean; hidden?: boolean }
export interface QuitData {
  trackers: QuitTracker[]; attempts: QuitAttempt[]; pledges: QuitPledge[];
  reviews: QuitReview[]; urges: QuitUrge[]; checkIns: QuitCheckIn[];
  customTips: QuitTip[]; tipPreferences: Record<string, TipPreference>; tipRatings: TipRating[];
  customQuotes: QuitQuote[]; quotePreferences: Record<string, QuotePreference>;
  quoteSeen: string[]; sosQuoteSeen: string[]; dailyQuote: { date: string; id: string } | null;
  sosQuoteId: string | null; celebrationQuoteId: string | null;
  celebrated: string[]; sos: { trackerId: string; startedAt: number } | null;
}
export const emptyQuitData = (): QuitData => ({
  trackers: [], attempts: [], pledges: [], reviews: [], urges: [], checkIns: [], customTips: [],
  tipPreferences: {}, tipRatings: [], customQuotes: [], quotePreferences: {},
  quoteSeen: [], sosQuoteSeen: [], dailyQuote: null, sosQuoteId: null, celebrationQuoteId: null,
  celebrated: [], sos: null,
});
export interface Milestone {
  id: string; label: string; at: number; reached: boolean; major: boolean;
}
export interface QuitNotice {
  date?: string;
  id: string; at: number; title: string; body: string;
  trackerId: string; kind: 'pledge' | 'review' | 'urge' | 'milestone' | 'sos' | 'checkin'; urgeId?: string;
}
