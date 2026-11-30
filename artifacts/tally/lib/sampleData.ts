import { AppData, Habit, HabitLog, Settings } from './types';
import { addDays, parseDate } from './calculations';
import { HABIT_TEMPLATES, makeTemplateInput } from './templates';
export function createSampleData(today: string, settings: Settings): AppData {
  const names = ['Drink water', 'Meditate', 'Read', 'Exercise', 'Limit coffee', 'Finish books'];
  const habits: Habit[] = names.map((name, index) => {
    const template = HABIT_TEMPLATES.find(t => t.name === name)!;
    return { ...makeTemplateInput(template, addDays(today, -100)), id: `sample-${index}`,
      sample: true, archived: false, order: index,
      why: ['More energy, one glass at a time.', 'A little space to slow down.', 'Make time for stories.',
        'Feel stronger and move regularly.', 'Enjoy coffee without overdoing it.', 'Keep learning throughout the year.'][index] };
  });
  const logs: HabitLog[] = [];
  for (let day = 0; day < 100; day++) {
    const date = addDays(today, day - 100);
    habits.forEach((h, index) => {
      const weekday = parseDate(date).getDay();
      let amount = 0;
      if (h.name === 'Exercise') amount = [1,3,5].includes(weekday) && day % 13 !== 0 ? 1 : 0;
      else if (h.name === 'Finish books') amount = day === 12 || day === 67 ? 1 : 0;
      else if (h.type === 'limit') amount = day % 9 === 0 ? 3 : day % 4 === 0 ? 1 : 2;
      else amount = day % 11 === index ? 0 : day % 7 === index ? h.target / 2 : h.target;
      if (amount || (day % 23 === 0 && h.type === 'build')) {
        logs.push({ id: `sample-log-${day}-${index}`, habitId: h.id, date, amount,
          skipped: day % 23 === 0 && h.type === 'build',
          note: day % 19 === 0 && index === 1 ? 'Took a quiet moment before a busy day.' : '',
          createdAt: parseDate(date).getTime() });
      }
    });
  }
  return { habits, logs, settings };
}
