import type { FitnessGoals, Task, Workout } from '../types';
import { addDaysISO, getTodayISO } from '../utils/date';

export function createInitialTasks(): Task[] {
  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);
  const inTwoDays = addDaysISO(today, 2);
  const yesterday = addDaysISO(today, -1);

  return [
    {
      id: 'task-1',
      title: 'Review Q4 product roadmap & priorities',
      notes: 'Finalize engineering milestones before afternoon sync.',
      dueDate: today,
      dueTime: '09:30',
      priority: 'high',
      category: 'Work',
      estimatedMinutes: 45,
      completed: true,
      completedAt: `${today}T09:50:00`,
      createdAt: `${yesterday}T18:00:00`,
    },
    {
      id: 'task-2',
      title: 'Send design feedback on onboarding flow',
      notes: 'Focus on step 2 copy and empty-state spacing.',
      dueDate: today,
      dueTime: '11:30',
      priority: 'medium',
      category: 'Work',
      estimatedMinutes: 25,
      completed: false,
      createdAt: `${today}T08:15:00`,
    },
    {
      id: 'task-3',
      title: 'Pick up fresh greens, salmon, and oats',
      dueDate: today,
      dueTime: '17:45',
      priority: 'low',
      category: 'Errands',
      estimatedMinutes: 20,
      completed: false,
      createdAt: `${today}T08:30:00`,
    },
    {
      id: 'task-4',
      title: 'Prep running gear & hydration bottle for morning',
      dueDate: today,
      dueTime: '21:00',
      priority: 'low',
      category: 'Health',
      estimatedMinutes: 10,
      completed: false,
      createdAt: `${today}T08:35:00`,
    },
    {
      id: 'task-5',
      title: 'Draft weekly team update memo',
      notes: 'Include velocity metrics and blockers for next sprint.',
      dueDate: tomorrow,
      dueTime: '09:00',
      priority: 'high',
      category: 'Work',
      estimatedMinutes: 40,
      completed: false,
      createdAt: `${today}T09:00:00`,
    },
    {
      id: 'task-6',
      title: '1:1 architecture check-in with Maya',
      dueDate: tomorrow,
      dueTime: '11:00',
      priority: 'medium',
      category: 'Work',
      estimatedMinutes: 30,
      completed: false,
      createdAt: `${today}T09:10:00`,
    },
    {
      id: 'task-7',
      title: 'Schedule annual dental cleaning',
      dueDate: tomorrow,
      dueTime: '14:30',
      priority: 'low',
      category: 'Personal',
      estimatedMinutes: 10,
      completed: false,
      createdAt: `${today}T09:20:00`,
    },
    {
      id: 'task-8',
      title: 'Deep clean desk & archive receipts',
      dueDate: inTwoDays,
      dueTime: '16:00',
      priority: 'low',
      category: 'Personal',
      estimatedMinutes: 30,
      completed: false,
      createdAt: `${today}T10:00:00`,
    },
  ];
}

export function createInitialWorkouts(): Workout[] {
  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);
  const minusOne = addDaysISO(today, -1);
  const minusTwo = addDaysISO(today, -2);
  const minusThree = addDaysISO(today, -3);

  return [
    {
      id: 'wo-1',
      title: 'Easy Aerobic Base Run',
      type: 'Running',
      date: minusThree,
      scheduledTime: '07:00',
      durationMinutes: 38,
      distanceKm: 6.2,
      calories: 390,
      intensity: 'Moderate',
      notes: 'Conversational pace along the river path, steady cadence.',
      status: 'completed',
    },
    {
      id: 'wo-2',
      title: 'Upper Body Push & Pull',
      type: 'Strength',
      date: minusTwo,
      scheduledTime: '18:00',
      durationMinutes: 48,
      calories: 310,
      intensity: 'Vigorous',
      exercises: [
        { name: 'Bench Press', sets: 4, reps: '8', weightKg: 65 },
        { name: 'Pull-Ups', sets: 4, reps: '8-10' },
        { name: 'Overhead Dumbbell Press', sets: 3, reps: '10', weightKg: 18 },
        { name: 'Cable Row', sets: 3, reps: '12', weightKg: 50 },
      ],
      notes: 'Last set of bench felt strong; ready to add 2.5 kg next week.',
      status: 'completed',
    },
    {
      id: 'wo-3',
      title: 'Hip & Thoracic Mobility Reset',
      type: 'Mobility',
      date: minusOne,
      scheduledTime: '07:30',
      durationMinutes: 25,
      calories: 95,
      intensity: 'Light',
      notes: 'Focused on ankle dorsiflexion and hamstring decompression.',
      status: 'completed',
    },
    {
      id: 'wo-4',
      title: 'Evening Tempo Intervals',
      type: 'Running',
      date: today,
      scheduledTime: '18:30',
      durationMinutes: 40,
      distanceKm: 7.0,
      calories: 440,
      intensity: 'Vigorous',
      notes: '10m warm-up, 4x4 min @ threshold with 2 min jog recovery.',
      status: 'planned',
    },
    {
      id: 'wo-5',
      title: 'Morning Lower Body & Core',
      type: 'Strength',
      date: tomorrow,
      scheduledTime: '07:15',
      durationMinutes: 45,
      calories: 320,
      intensity: 'Moderate',
      exercises: [
        { name: 'Goblet Squat', sets: 4, reps: '10', weightKg: 28 },
        { name: 'Romanian Deadlift', sets: 3, reps: '10', weightKg: 70 },
        { name: 'Walking Lunges', sets: 3, reps: '12/leg', weightKg: 16 },
        { name: 'Hanging Knee Raises', sets: 3, reps: '14' },
      ],
      notes: 'Keep RPE around 7.5 since tonight has tempo intervals.',
      status: 'planned',
    },
  ];
}

export const INITIAL_GOALS: FitnessGoals = {
  weeklyWorkoutTarget: 5,
  weeklyMinutesTarget: 210,
  dailyStepsTarget: 8500,
  dailyStepsToday: 5420,
  dailyWaterTargetMl: 2500,
  waterLoggedTodayMl: 1500,
};
