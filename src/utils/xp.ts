import type {
  AchievementBadge,
  FitnessGoals,
  LeaderboardEntry,
  LeaderboardScope,
  RankedLeaderboardEntry,
  Task,
  UserProfile,
  Workout,
  XPBreakdown,
} from '../types';
import { addDaysISO, getTodayISO, getWeekDatesMonToSun } from './date';

const LEVEL_TITLES = [
  'Starter',
  'Momentum',
  'Steady',
  'Disciplined',
  'Resilient',
  'Endurance',
  'Vanguard',
  'Apex',
];

export function xpRequiredForLevel(level: number): number {
  // Progressive XP required to advance from `level` to `level + 1`
  return Math.round(150 * Math.pow(level, 1.25));
}

export function getLevelInfo(totalXp: number): {
  level: number;
  levelTitle: string;
  currentLevelXp: number;
  nextLevelXpRequired: number;
  progressPct: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  let needed = xpRequiredForLevel(level);

  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = xpRequiredForLevel(level);
  }

  const titleIndex = Math.min(LEVEL_TITLES.length - 1, level - 1);
  const progressPct = needed > 0 ? Math.min(100, Math.round((remaining / needed) * 100)) : 0;

  return {
    level,
    levelTitle: LEVEL_TITLES[titleIndex],
    currentLevelXp: remaining,
    nextLevelXpRequired: needed,
    progressPct,
  };
}

export function computeActiveStreakDays(tasks: Task[], workouts: Workout[]): number {
  const activeDates = new Set<string>();
  for (const t of tasks) {
    if (t.completed) {
      activeDates.add(t.completedAt ? t.completedAt.slice(0, 10) : t.dueDate);
    }
  }
  for (const w of workouts) {
    if (w.status === 'completed') {
      activeDates.add(w.date);
    }
  }

  const today = getTodayISO();
  let cursor = activeDates.has(today) ? today : addDaysISO(today, -1);
  let streak = 0;

  while (activeDates.has(cursor)) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }

  return streak;
}

export function calculateXPBreakdown(
  tasks: Task[],
  workouts: Workout[],
  goals: FitnessGoals
): XPBreakdown {
  const todayISO = getTodayISO();
  const weekISOSet = new Set(getWeekDatesMonToSun(todayISO).map((d) => d.iso));

  // 1. Tasks XP
  const completedTasks = tasks.filter((t) => t.completed);
  let tasksXp = 0;
  for (const task of completedTasks) {
    const priorityBonus =
      task.priority === 'high' ? 15 : task.priority === 'medium' ? 5 : 0;
    tasksXp += 25 + priorityBonus;
  }

  // 2. Workouts XP
  const completedWorkouts = workouts.filter((w) => w.status === 'completed');
  let workoutsXp = 0;
  let workoutMinutes = 0;
  for (const wo of completedWorkouts) {
    const intensityBonus =
      wo.intensity === 'Vigorous' ? 30 : wo.intensity === 'Moderate' ? 15 : 5;
    workoutsXp += 40 + wo.durationMinutes + intensityBonus;
    workoutMinutes += wo.durationMinutes;
  }

  // 3. Daily Steps & Hydration XP
  const stepsXp = Math.floor(Math.max(0, goals.dailyStepsToday) / 1000) * 10;
  const waterXp = Math.floor(Math.max(0, goals.waterLoggedTodayMl) / 500) * 10;
  const movementXp = stepsXp + waterXp;

  // 4. Consistency & Goal Bonuses
  let bonusXp = 0;
  const todayTasks = tasks.filter((t) => t.dueDate === todayISO);
  if (todayTasks.length > 0 && todayTasks.every((t) => t.completed)) {
    bonusXp += 50;
  }

  const weeklyCompletedSessions = completedWorkouts.filter((w) =>
    weekISOSet.has(w.date)
  ).length;
  if (weeklyCompletedSessions >= goals.weeklyWorkoutTarget && goals.weeklyWorkoutTarget > 0) {
    bonusXp += 100;
  }

  if (goals.dailyStepsToday >= goals.dailyStepsTarget && goals.dailyStepsTarget > 0) {
    bonusXp += 35;
  }

  if (goals.waterLoggedTodayMl >= goals.dailyWaterTargetMl && goals.dailyWaterTargetMl > 0) {
    bonusXp += 25;
  }

  const streakDays = computeActiveStreakDays(tasks, workouts);
  bonusXp += streakDays * 15;

  const totalXp = tasksXp + workoutsXp + movementXp + bonusXp;
  const levelInfo = getLevelInfo(totalXp);

  return {
    tasksXp,
    workoutsXp,
    movementXp,
    bonusXp,
    totalXp,
    ...levelInfo,
    tasksCompleted: completedTasks.length,
    workoutMinutes,
    streakDays,
  };
}

export function evaluateAchievements(
  tasks: Task[],
  workouts: Workout[],
  goals: FitnessGoals,
  breakdown: XPBreakdown
): AchievementBadge[] {
  const completedTasks = tasks.filter((t) => t.completed).length;
  const completedWorkouts = workouts.filter((w) => w.status === 'completed').length;

  return [
    {
      id: 'first-task',
      title: 'First Priority Cleared',
      description: 'Complete your first task.',
      xpReward: 25,
      current: Math.min(1, completedTasks),
      target: 1,
      unlocked: completedTasks >= 1,
    },
    {
      id: 'five-tasks',
      title: 'Execution Rhythm',
      description: 'Complete 5 tasks.',
      xpReward: 50,
      current: Math.min(5, completedTasks),
      target: 5,
      unlocked: completedTasks >= 5,
    },
    {
      id: 'first-workout',
      title: 'In Motion',
      description: 'Log your first completed workout.',
      xpReward: 40,
      current: Math.min(1, completedWorkouts),
      target: 1,
      unlocked: completedWorkouts >= 1,
    },
    {
      id: 'weekly-target',
      title: 'Weekly Cadence',
      description: `Complete ${goals.weeklyWorkoutTarget} workouts in total.`,
      xpReward: 100,
      current: Math.min(goals.weeklyWorkoutTarget, completedWorkouts),
      target: Math.max(1, goals.weeklyWorkoutTarget),
      unlocked: completedWorkouts >= goals.weeklyWorkoutTarget,
    },
    {
      id: 'hydration-goal',
      title: 'Hydration Target',
      description: `Reach ${goals.dailyWaterTargetMl} ml water intake in a day.`,
      xpReward: 25,
      current: Math.min(goals.dailyWaterTargetMl, goals.waterLoggedTodayMl),
      target: Math.max(1, goals.dailyWaterTargetMl),
      unlocked: goals.waterLoggedTodayMl >= goals.dailyWaterTargetMl,
    },
    {
      id: 'steps-goal',
      title: 'Step Target',
      description: `Reach ${goals.dailyStepsTarget.toLocaleString()} daily steps.`,
      xpReward: 35,
      current: Math.min(goals.dailyStepsTarget, goals.dailyStepsToday),
      target: Math.max(1, goals.dailyStepsTarget),
      unlocked: goals.dailyStepsToday >= goals.dailyStepsTarget,
    },
    {
      id: 'three-day-streak',
      title: 'Three-Day Streak',
      description: 'Stay active for 3 consecutive days.',
      xpReward: 45,
      current: Math.min(3, breakdown.streakDays),
      target: 3,
      unlocked: breakdown.streakDays >= 3,
    },
    {
      id: 'xp-500',
      title: 'Momentum Tier',
      description: 'Earn 500 total XP across tasks and training.',
      xpReward: 75,
      current: Math.min(500, breakdown.totalXp),
      target: 500,
      unlocked: breakdown.totalXp >= 500,
    },
  ];
}

export function sortAndRankLeaderboard(entries: LeaderboardEntry[]): RankedLeaderboardEntry[] {
  const sorted = [...entries].sort((a, b) => {
    if (b.xp !== a.xp) return b.xp - a.xp;
    if (b.workoutMinutes !== a.workoutMinutes) return b.workoutMinutes - a.workoutMinutes;
    if (b.tasksCompleted !== a.tasksCompleted) return b.tasksCompleted - a.tasksCompleted;
    return a.name.localeCompare(b.name);
  });

  return sorted.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

export function filterLeaderboardByScope(
  entries: LeaderboardEntry[],
  scope: LeaderboardScope,
  profile: UserProfile
): LeaderboardEntry[] {
  if (scope === 'global') return entries;
  if (scope === 'national') {
    const targetCountry = profile.country.trim().toLowerCase();
    if (!targetCountry) return entries;
    return entries.filter((e) => e.country.trim().toLowerCase() === targetCountry);
  }
  const targetRegion = profile.region.trim().toLowerCase();
  const targetCountry = profile.country.trim().toLowerCase();
  if (!targetRegion) return entries;
  return entries.filter(
    (e) =>
      e.region.trim().toLowerCase() === targetRegion &&
      (!targetCountry || e.country.trim().toLowerCase() === targetCountry)
  );
}

export function downloadAchievementCertificate(
  profile: UserProfile,
  breakdown: XPBreakdown
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background - Charcoal Black
  ctx.fillStyle = '#121417';
  ctx.fillRect(0, 0, 1200, 800);

  // Outer border - Cobalt Blue
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, 1112, 712);

  // Inner hairline - Limousine Green
  ctx.strokeStyle = '#1B5E46';
  ctx.lineWidth = 2;
  ctx.strokeRect(64, 64, 1072, 672);

  // Header brand
  ctx.fillStyle = '#52F29D';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('STRIV ACHIEVEMENT RECORD · PROGRESS IS A LIFESTYLE', 110, 140);

  // Title
  ctx.fillStyle = '#F4F6F8';
  ctx.font = '700 48px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(profile.name || 'Striv Member', 110, 240);

  // Subtitle
  ctx.fillStyle = '#A0AAB8';
  ctx.font = '400 24px "DM Sans", sans-serif';
  const loc = [profile.region, profile.country].filter(Boolean).join(', ');
  ctx.fillText(
    loc ? `${loc} · Level ${breakdown.level} (${breakdown.levelTitle})` : `Level ${breakdown.level} (${breakdown.levelTitle})`,
    110,
    290
  );

  // Divider
  ctx.strokeStyle = '#2A303A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(110, 345);
  ctx.lineTo(1090, 345);
  ctx.stroke();

  // Metrics row
  const stats = [
    { label: 'Total XP', value: `${breakdown.totalXp.toLocaleString()} XP` },
    { label: 'Tasks Completed', value: `${breakdown.tasksCompleted}` },
    { label: 'Active Minutes', value: `${breakdown.workoutMinutes} min` },
    { label: 'Active Streak', value: `${breakdown.streakDays} days` },
  ];

  stats.forEach((stat, idx) => {
    const x = 110 + idx * 250;
    ctx.fillStyle = '#A0AAB8';
    ctx.font = '500 18px "DM Sans", sans-serif';
    ctx.fillText(stat.label, x, 420);

    ctx.fillStyle = idx === 0 ? '#52F29D' : '#F4F6F8';
    ctx.font = '600 36px "JetBrains Mono", monospace';
    ctx.fillText(stat.value, x, 470);
  });

  // Footer
  ctx.fillStyle = '#717B8A';
  ctx.font = '400 18px "DM Sans", sans-serif';
  ctx.fillText(
    `Issued ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`,
    110,
    670
  );

  const link = document.createElement('a');
  link.download = `striv-level-${breakdown.level}-certificate.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
