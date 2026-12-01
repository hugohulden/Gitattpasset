import { test, assert, assertEq } from './harness.js';
import { defaultState, dateKey } from '../js/storage.js';
import { streak, longestStreak, monthGrid, lineChartSVG, totalMinutes } from '../js/stats.js';

const day = (offset) => { const d = new Date(2026, 11, 10); d.setDate(d.getDate() + offset); return d; };

test('Streak räknar dagar i rad och tål att dagens pass inte är gjort än', () => {
  const s = defaultState();
  for (const o of [-3, -2, -1]) s.log[dateKey(day(o))] = 1200;
  assert(streak(s, day(0)) === 3);
  s.log[dateKey(day(0))] = 600;
  assert(streak(s, day(0)) === 4);
  s.log[dateKey(day(-5))] = 1200;
  assert(longestStreak(s) === 4);
  assert(totalMinutes(s) === 90, totalMinutes(s));
});

test('Kort övning (< 5 min) räknas inte', () => {
  const s = defaultState();
  s.log[dateKey(day(-1))] = 120;
  assert(streak(s, day(0)) === 0);
});

test('Kalendern börjar på måndag', () => {
  const weeks = monthGrid(defaultState(), 2026, 11); // december 2026 börjar en tisdag
  assert(weeks[0][0] === null && weeks[0][1].day === 1);
  assert(weeks.every((w) => w.length === 7));
});

test('Linjegraf ritas', () => {
  const svg = lineChartSVG([{ y: 10 }, { y: 30 }, { y: 45 }], { target: 60 });
  assert(svg.includes('<path') && svg.includes('mål 60'));
});
