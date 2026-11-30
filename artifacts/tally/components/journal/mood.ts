import type { MoodValue } from '@/lib/journalTypes';
export type MoodKey = MoodValue;
export const MOODS: { v: MoodKey; emoji: string; label: string; color: string }[] = [
  { v: 1, emoji: '😞', label: 'Rough', color: '#D9666E' },
  { v: 2, emoji: '🙁', label: 'Low', color: '#E8A33D' },
  { v: 3, emoji: '😐', label: 'Okay', color: '#B8B94A' },
  { v: 4, emoji: '🙂', label: 'Good', color: '#6BAE75' },
  { v: 5, emoji: '😄', label: 'Great', color: '#3FA796' },
  { v: 'mixed', emoji: '', label: 'Mixed day', color: '#8C7FB8' },
];
export const moodFor = (v: number | 'mixed') => (v === 'mixed' ? MOODS[5] : MOODS[Math.max(0, Math.min(4, Math.round(v) - 1))]);
export const PRESET_TAGS = ['Happy', 'Joyful', 'Excited', 'Content', 'Proud', 'Playful', 'Loved', 'Calm', 'Tired', 'Social', 'Focused', 'Anxious', 'Grateful', 'Busy', 'Outdoors', 'Slept well', 'Slept badly',
  'Energetic', 'Restless', 'Stressed', 'Relaxed', 'Lonely', 'Motivated', 'Creative', 'Irritable', 'Hopeful', 'Overwhelmed',
  'Productive', 'Bored', 'Sick', 'Exercised', 'Family', 'Friends', 'Work', 'Travel', 'Quiet day', 'Craving'];
export const PROMPTS = ['What stood out today?', 'What took the most energy?', 'What would you tell tomorrow-you?', 'What went better than expected?',
  'What did you do that you are glad about?', 'When did you feel most like yourself?', 'What was harder than it looked?', 'Who or what helped today?',
  'What are you putting off, and why?', 'What would make tomorrow a little easier?', 'What did your body need today?', 'What surprised you?'];
export const timeOf = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
