import type { FitnessGoals, Task, Workout } from '../types';

export function createInitialTasks(): Task[] {
  return [];
}

export function createInitialWorkouts(): Workout[] {
  return [];
}

export const INITIAL_GOALS: FitnessGoals = {
  weeklyWorkoutTarget: 5,
  weeklyMinutesTarget: 210,
  dailyStepsTarget: 8500,
  dailyStepsToday: 0,
  dailyWaterTargetMl: 2500,
  waterLoggedTodayMl: 0,
};
