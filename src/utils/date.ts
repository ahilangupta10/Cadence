export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}

export function getTomorrowISO(): string {
  return addDaysISO(getTodayISO(), 1);
}

export function parseISODateLocal(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatFriendlyDate(isoDate: string, todayISO = getTodayISO()): string {
  const tomorrowISO = addDaysISO(todayISO, 1);
  const yesterdayISO = addDaysISO(todayISO, -1);

  if (isoDate === todayISO) return 'Today';
  if (isoDate === tomorrowISO) return 'Tomorrow';
  if (isoDate === yesterdayISO) return 'Yesterday';

  const dt = parseISODateLocal(isoDate);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatLongDate(date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function getCurrentTimeHHMM(date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function getGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export interface WeekDayInfo {
  iso: string;
  shortLabel: string;
  dayNumber: string;
  isToday: boolean;
}

export function getWeekDatesMonToSun(referenceISO = getTodayISO()): WeekDayInfo[] {
  const ref = parseISODateLocal(referenceISO);
  const jsDay = ref.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(ref);
  monday.setDate(ref.getDate() + diffToMonday);

  const days: WeekDayInfo[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const iso = toISODate(d);
    days.push({
      iso,
      shortLabel: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNumber: String(d.getDate()),
      isToday: iso === referenceISO,
    });
  }
  return days;
}
