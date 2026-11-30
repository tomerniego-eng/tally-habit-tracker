import { HabitInput, Period, TimeOfDay } from './types';
import { defaultIncrement } from './calculations';
export interface Template {
  name: string; category: string; icon: string; color: string;
  type: 'build' | 'limit'; target: number; unit: string; period: Period; timeOfDay: TimeOfDay;
}
export const CATEGORIES = ['Health', 'Fitness', 'Mind', 'Learning', 'Sleep', 'Productivity', 'Social', 'Finance'];
const groups: [string, string, string, [string, string, number, string, TimeOfDay?, Period?, ('build' | 'limit')?][]][] = [
  ['Health', '#478C76', '🌿', [
    ['Drink water','💧',8,'glasses','Anytime'], ['Take vitamins','💊',1,'times','Morning'],
    ['Take medication','💊',1,'times','Anytime'],
    ['Eat vegetables','🥦',3,'times'], ['Eat fruit','🍎',2,'times'], ['Floss','🦷',1,'times','Evening'],
    ['Stretch at your desk','🌱',5,'minutes'], ['Get outside','☀️',20,'minutes'], ['Limit coffee','☕',2,'times','Anytime','daily','limit'],
  ]],
  ['Fitness', '#D48754', '🏃', [
    ['Go for a walk','🚶',30,'minutes'], ['Exercise','🏋️',3,'times','Anytime','weekly'],
    ['Run','🏃',5,'km'], ['Yoga','🧘',20,'minutes','Morning'], ['Stretch','🤸',10,'minutes','Morning'],
    ['Cycle','🚴',30,'minutes'], ['Daily steps','👟',8000,'steps'], ['Swim','🏊',2,'times','Anytime','weekly'],
  ]],
  ['Mind', '#8975B0', '🧘', [
    ['Meditate','🧘',20,'minutes','Morning'], ['Practice gratitude','✨',1,'times','Evening'],
    ['Breathing exercise','🌬️',5,'minutes'], ['Write in a notebook','📓',10,'minutes','Evening'],
    ['Spend time in nature','🌳',30,'minutes'], ['Creative time','🎨',20,'minutes'],
    ['Quiet time','🕯️',15,'minutes','Evening'], ['Limit social scrolling','📱',30,'minutes','Anytime','daily','limit'],
  ]],
  ['Learning', '#5B87B0', '📚', [
    ['Read','📖',20,'pages','Evening'], ['Learn a language','🌍',15,'minutes'],
    ['Practice an instrument','🎹',20,'minutes'], ['Study','📚',60,'minutes'],
    ['Finish books','📕',4,'books','Anytime','yearly'], ['Listen to a podcast','🎧',1,'times'],
    ['Learn something new','💡',1,'times'], ['Practice a skill','🛠️',30,'minutes'],
  ]],
  ['Sleep', '#6A79AD', '🌙', [
    ['Wind down','🌙',30,'minutes','Evening'], ['Read before bed','📖',10,'minutes','Evening'],
    ['Screen-free evening','🕯️',1,'times','Evening'], ['Morning sunlight','🌤️',10,'minutes','Morning'],
    ['Consistent bedtime','🛌',1,'times','Evening'], ['Make your bed','🛏️',1,'times','Morning'],
    ['Limit evening caffeine','☕',0,'times','Evening','daily','limit'],
  ]],
  ['Productivity', '#B18B46', '🎯', [
    ['Focus session','🎯',60,'minutes','Morning'], ['Plan your day','📝',5,'minutes','Morning'],
    ['Tidy your space','🧹',10,'minutes','Evening'], ['Inbox check','📬',2,'times','Anytime','daily','limit'],
    ['Take a work break','🍵',3,'times'], ['Declutter','🧺',1,'times','Anytime','weekly'],
    ['Weekly reflection','🔍',1,'times','Anytime','weekly'], ['Side project','🧩',3,'hours','Anytime','weekly'],
  ]],
  ['Social', '#BF7690', '🤝', [
    ['Call family','☎️',1,'times','Anytime','weekly'], ['Catch up with a friend','🤝',2,'times','Anytime','monthly'],
    ['Send a kind message','💌',1,'times'], ['Quality time','❤️',30,'minutes','Evening'],
    ['Meet someone new','👋',1,'times','Anytime','monthly'], ['Help someone','🤲',1,'times'],
    ['Volunteer','🌻',4,'times','Anytime','yearly'],
  ]],
  ['Finance', '#5B927B', '🌱', [
    ['Track spending','🧾',1,'times','Evening'], ['Review budget','💰',1,'times','Anytime','weekly'],
    ['Save money','🐷',100,'dollars','Anytime','monthly'], ['No impulse purchases','🛍️',0,'times','Anytime','daily','limit'],
    ['Pack lunch','🥪',1,'times','Morning'], ['Financial learning','📈',15,'minutes'],
    ['Review subscriptions','🔎',1,'times','Anytime','monthly'],
  ]],
];
export const HABIT_TEMPLATES: Template[] = groups.flatMap(([category, color, , rows]) =>
  rows.map(([name, icon, target, unit, timeOfDay = 'Anytime', period = 'daily', type = 'build']) =>
    ({ name, category, icon, color, target, unit, timeOfDay, period, type })));
export function makeTemplateInput(template: Template, today: string): HabitInput {
  return { name: template.name, icon: template.icon, color: template.color, type: template.type,
    target: template.target, unit: template.unit, period: template.period, timeOfDay: template.timeOfDay,
    days: [0,1,2,3,4,5,6], increment: defaultIncrement(template.target, template.unit) || 1, startDate: today, why: '' };
}
