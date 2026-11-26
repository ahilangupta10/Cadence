export type ActiveTab = 'overview' | 'tasks' | 'fitness' | 'leaderboard' | 'chat';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskCategory = 'Work' | 'Personal' | 'Health' | 'Errands';

export interface VerificationProof {
  verifiedWithCamera: boolean;
  verifiedAt: string;
  verifiedDurationSec?: number;
  verifiedSnapshotUrl?: string;
}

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
  verification?: VerificationProof;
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
  verification?: VerificationProof;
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
  userName?: string;
  todayISO: string;
  tomorrowISO: string;
  currentTime: string;
  weekdayName: string;
  tasks: Task[];
  workouts: Workout[];
  goals: FitnessGoals;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  region: string;
  country: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  region: string;
  country: string;
}

export type LeaderboardScope = 'global' | 'national' | 'regional';

export interface LeaderboardEntry {
  id: string;
  name: string;
  region: string;
  country: string;
  xp: number;
  level: number;
  levelTitle: string;
  tasksCompleted: number;
  workoutMinutes: number;
  streakDays: number;
  updatedAt: string;
  isCurrentUser?: boolean;
}

export interface RankedLeaderboardEntry extends LeaderboardEntry {
  rank: number;
}

export interface XPBreakdown {
  tasksXp: number;
  workoutsXp: number;
  movementXp: number;
  bonusXp: number;
  totalXp: number;
  level: number;
  levelTitle: string;
  currentLevelXp: number;
  nextLevelXpRequired: number;
  progressPct: number;
  tasksCompleted: number;
  workoutMinutes: number;
  streakDays: number;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  current: number;
  target: number;
  unlocked: boolean;
}

export interface XpPopupNotification {
  id: string;
  userName: string;
  xpEarned: number;
  itemTitle: string;
  itemType: 'task' | 'workout';
  totalXp: number;
  level: number;
}
