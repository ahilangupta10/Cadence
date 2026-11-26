export type ActiveTab = 'overview' | 'tasks' | 'fitness' | 'chat';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskCategory = 'Work' | 'Personal' | 'Health' | 'Errands';

export interface Task {
  id: string;
  title: string;
  notes?: string;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  priority: TaskPriority;
  category: TaskCategory;
  estimatedMinutes?: number;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export type WorkoutType = 'Running' | 'Strength' | 'Cycling' | 'Mobility' | 'HIIT' | 'Walk';
export type WorkoutIntensity = 'Light' | 'Moderate' | 'Vigorous';
export type WorkoutStatus = 'planned' | 'completed';

export interface WorkoutExercise {
  name: string;
  sets?: number;
  reps?: string;
  weightKg?: number;
}

export interface Workout {
  id: string;
  title: string;
  type: WorkoutType;
  date: string; // YYYY-MM-DD
  scheduledTime?: string; // HH:mm
  durationMinutes: number;
  distanceKm?: number;
  calories?: number;
  intensity: WorkoutIntensity;
  exercises?: WorkoutExercise[];
  notes?: string;
  status: WorkoutStatus;
}

export interface FitnessGoals {
  weeklyWorkoutTarget: number;
  weeklyMinutesTarget: number;
  dailyStepsTarget: number;
  dailyStepsToday: number;
  dailyWaterTargetMl: number;
  waterLoggedTodayMl: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  createdAt: string;
  error?: boolean;
}

export interface PlannerContextPayload {
  todayISO: string;
  tomorrowISO: string;
  currentTime: string;
  weekdayName: string;
  tasks: Task[];
  workouts: Workout[];
  goals: FitnessGoals;
}
