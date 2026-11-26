import { useEffect, useState } from 'react';
import { Camera, Plus, Trash2, X } from 'lucide-react';
import type {
  Task,
  TaskCategory,
  TaskPriority,
  Workout,
  WorkoutExercise,
  WorkoutIntensity,
  WorkoutStatus,
  WorkoutType,
} from '../types';
import { getTodayISO } from '../utils/date';

export type ModalEntryMode = 'task' | 'workout';

interface QuickAddModalProps {
  isOpen: boolean;
  initialMode: ModalEntryMode;
  editingTask: Task | null;
  editingWorkout: Workout | null;
  onClose: () => void;
  onSaveTask: (taskData: Omit<Task, 'id' | 'createdAt'>, existingId?: string) => void;
  onSaveWorkout: (
    workoutData: Omit<Workout, 'id'>,
    existingId?: string,
    requiresCameraVerify?: boolean
  ) => void;
}

const CATEGORIES: TaskCategory[] = ['Work', 'Personal', 'Health', 'Errands'];
const PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];
const WORKOUT_TYPES: WorkoutType[] = ['Running', 'Strength', 'Cycling', 'Mobility', 'HIIT', 'Walk'];
const INTENSITIES: WorkoutIntensity[] = ['Light', 'Moderate', 'Vigorous'];

export function QuickAddModal({
  isOpen,
  initialMode,
  editingTask,
  editingWorkout,
  onClose,
  onSaveTask,
  onSaveWorkout,
}: QuickAddModalProps) {
  const [mode, setMode] = useState<ModalEntryMode>(initialMode);

  // Task form state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskNotes, setTaskNotes] = useState('');
  const [taskDueDate, setTaskDueDate] = useState(getTodayISO());
  const [taskDueTime, setTaskDueTime] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskCategory, setTaskCategory] = useState<TaskCategory>('Work');
  const [taskEstMin, setTaskEstMin] = useState('');

  // Workout form state
  const [woTitle, setWoTitle] = useState('');
  const [woType, setWoType] = useState<WorkoutType>('Running');
  const [woDate, setWoDate] = useState(getTodayISO());
  const [woTime, setWoTime] = useState('07:30');
  const [woDuration, setWoDuration] = useState('40');
  const [woDistance, setWoDistance] = useState('');
  const [woCalories, setWoCalories] = useState('');
  const [woIntensity, setWoIntensity] = useState<WorkoutIntensity>('Moderate');
  const [woStatus, setWoStatus] = useState<WorkoutStatus>('planned');
  const [woNotes, setWoNotes] = useState('');
  const [woExercises, setWoExercises] = useState<WorkoutExercise[]>([]);

  useEffect(() => {
    if (!isOpen) return;

    if (editingTask) {
      setMode('task');
      setTaskTitle(editingTask.title);
      setTaskNotes(editingTask.notes ?? '');
      setTaskDueDate(editingTask.dueDate);
      setTaskDueTime(editingTask.dueTime ?? '');
      setTaskPriority(editingTask.priority);
      setTaskCategory(editingTask.category);
      setTaskEstMin(editingTask.estimatedMinutes ? String(editingTask.estimatedMinutes) : '');
    } else if (editingWorkout) {
      setMode('workout');
      setWoTitle(editingWorkout.title);
      setWoType(editingWorkout.type);
      setWoDate(editingWorkout.date);
      setWoTime(editingWorkout.scheduledTime ?? '');
      setWoDuration(String(editingWorkout.durationMinutes));
      setWoDistance(editingWorkout.distanceKm ? String(editingWorkout.distanceKm) : '');
      setWoCalories(editingWorkout.calories ? String(editingWorkout.calories) : '');
      setWoIntensity(editingWorkout.intensity);
      setWoStatus(editingWorkout.status);
      setWoNotes(editingWorkout.notes ?? '');
      setWoExercises(editingWorkout.exercises ? [...editingWorkout.exercises] : []);
    } else {
      setMode(initialMode);
      const today = getTodayISO();
      setTaskTitle('');
      setTaskNotes('');
      setTaskDueDate(today);
      setTaskDueTime('');
      setTaskPriority('medium');
      setTaskCategory('Work');
      setTaskEstMin('');

      setWoTitle('');
      setWoType('Running');
      setWoDate(today);
      setWoTime('07:30');
      setWoDuration('40');
      setWoDistance('');
      setWoCalories('');
      setWoIntensity('Moderate');
      setWoStatus('planned');
      setWoNotes('');
      setWoExercises([]);
    }
  }, [isOpen, initialMode, editingTask, editingWorkout]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingTask || editingWorkout);
  const needsCameraVerifyOnSave =
    mode === 'workout' &&
    woStatus === 'completed' &&
    !editingWorkout?.verification?.verifiedWithCamera;

  const handleSubmitTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = taskTitle.trim();
    if (!trimmed) return;

    onSaveTask(
      {
        title: trimmed,
        notes: taskNotes.trim() || undefined,
        dueDate: taskDueDate || getTodayISO(),
        dueTime: taskDueTime || undefined,
        priority: taskPriority,
        category: taskCategory,
        estimatedMinutes: taskEstMin ? Math.max(1, Number(taskEstMin)) : undefined,
        completed: editingTask ? editingTask.completed : false,
        completedAt: editingTask?.completedAt,
        verification: editingTask?.verification,
      },
      editingTask?.id
    );
    onClose();
  };

  const handleSubmitWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = woTitle.trim();
    if (!trimmed) return;

    const cleanExercises = woExercises
      .filter((ex) => ex.name.trim().length > 0)
      .map((ex) => ({
        name: ex.name.trim(),
        sets: ex.sets && ex.sets > 0 ? ex.sets : undefined,
        reps: ex.reps?.trim() || undefined,
        weightKg: ex.weightKg && ex.weightKg > 0 ? ex.weightKg : undefined,
      }));

    onSaveWorkout(
      {
        title: trimmed,
        type: woType,
        date: woDate || getTodayISO(),
        scheduledTime: woTime || undefined,
        durationMinutes: Math.max(5, Number(woDuration) || 30),
        distanceKm: woDistance ? Math.max(0.1, Number(woDistance)) : undefined,
        calories: woCalories ? Math.max(10, Number(woCalories)) : undefined,
        intensity: woIntensity,
        status: needsCameraVerifyOnSave ? 'planned' : woStatus,
        notes: woNotes.trim() || undefined,
        exercises: cleanExercises.length > 0 ? cleanExercises : undefined,
        verification: editingWorkout?.verification,
      },
      editingWorkout?.id,
      needsCameraVerifyOnSave
    );
    onClose();
  };

  const addExerciseRow = () => {
    setWoExercises((prev) => [...prev, { name: '', sets: 3, reps: '10', weightKg: undefined }]);
  };

  const updateExerciseRow = (index: number, patch: Partial<WorkoutExercise>) => {
    setWoExercises((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  };

  const removeExerciseRow = (index: number) => {
    setWoExercises((prev) => prev.filter((_, idx) => idx !== index));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-[#2A303A] bg-[#191C21] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2A303A] px-6 py-4">
          <h2 id="quick-add-title" className="font-display text-base font-semibold text-[#F4F6F8]">
            {editingTask ? 'Edit Task' : editingWorkout ? 'Edit Workout' : 'New Entry'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#A0AAB8] transition-colors hover:bg-[#20242B] hover:text-[#F4F6F8] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!isEditing && (
          <div className="px-6 pt-4">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#121417] p-1 border border-[#2A303A]">
              <button
                type="button"
                onClick={() => setMode('task')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'task'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#A0AAB8] hover:text-[#F4F6F8]'
                }`}
              >
                Task
              </button>
              <button
                type="button"
                onClick={() => setMode('workout')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'workout'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#A0AAB8] hover:text-[#F4F6F8]'
                }`}
              >
                Workout
              </button>
            </div>
          </div>
        )}

        {mode === 'task' ? (
          <form onSubmit={handleSubmitTask} className="space-y-4 p-6">
            <div>
              <label htmlFor="task-title" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                Task title
              </label>
              <input
                id="task-title"
                type="text"
                required
                autoFocus
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="e.g., Prepare sprint review slides"
                className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-date" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Date
                </label>
                <input
                  id="task-date"
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] tabular-nums focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="task-time" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Time (optional)
                </label>
                <input
                  id="task-time"
                  type="time"
                  value={taskDueTime}
                  onChange={(e) => setTaskDueTime(e.target.value)}
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] tabular-nums focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="task-category" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Category
                </label>
                <select
                  id="task-category"
                  value={taskCategory}
                  onChange={(e) => setTaskCategory(e.target.value as TaskCategory)}
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="task-priority" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Priority
                </label>
                <select
                  id="task-priority"
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] capitalize focus:border-[#3B82F6] focus:outline-none"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p} className="capitalize">
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="task-est" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Est. min
                </label>
                <input
                  id="task-est"
                  type="number"
                  min={1}
                  max={480}
                  value={taskEstMin}
                  onChange={(e) => setTaskEstMin(e.target.value)}
                  placeholder="30"
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] tabular-nums placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="task-notes" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                Notes (optional)
              </label>
              <textarea
                id="task-notes"
                rows={2}
                value={taskNotes}
                onChange={(e) => setTaskNotes(e.target.value)}
                placeholder="Context or deliverables..."
                className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#2A303A] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-4 py-2 text-xs font-medium text-[#A0AAB8] transition-colors hover:bg-[#20242B] hover:text-[#F4F6F8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8] cursor-pointer"
              >
                {editingTask ? 'Save Changes' : 'Add Task'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmitWorkout} className="space-y-4 p-6">
            <div>
              <label htmlFor="wo-title" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                Workout title
              </label>
              <input
                id="wo-title"
                type="text"
                required
                autoFocus
                value={woTitle}
                onChange={(e) => setWoTitle(e.target.value)}
                placeholder="e.g., Zone 2 Morning Run"
                className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="wo-type" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Activity type
                </label>
                <select
                  id="wo-type"
                  value={woType}
                  onChange={(e) => setWoType(e.target.value as WorkoutType)}
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
                >
                  {WORKOUT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wo-status" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Status
                </label>
                <select
                  id="wo-status"
                  value={woStatus}
                  onChange={(e) => setWoStatus(e.target.value as WorkoutStatus)}
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="planned">Planned</option>
                  <option value="completed">Completed (Verify via Camera)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="wo-date" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Date
                </label>
                <input
                  id="wo-date"
                  type="date"
                  value={woDate}
                  onChange={(e) => setWoDate(e.target.value)}
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] tabular-nums focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="wo-time" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Time
                </label>
                <input
                  id="wo-time"
                  type="time"
                  value={woTime}
                  onChange={(e) => setWoTime(e.target.value)}
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] tabular-nums focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="wo-duration" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Duration (min)
                </label>
                <input
                  id="wo-duration"
                  type="number"
                  required
                  min={5}
                  max={600}
                  value={woDuration}
                  onChange={(e) => setWoDuration(e.target.value)}
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] tabular-nums focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="wo-intensity" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Intensity
                </label>
                <select
                  id="wo-intensity"
                  value={woIntensity}
                  onChange={(e) => setWoIntensity(e.target.value as WorkoutIntensity)}
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
                >
                  {INTENSITIES.map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wo-distance" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Distance (km)
                </label>
                <input
                  id="wo-distance"
                  type="number"
                  step="0.1"
                  min={0}
                  value={woDistance}
                  onChange={(e) => setWoDistance(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] tabular-nums placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="wo-calories" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Calories
                </label>
                <input
                  id="wo-calories"
                  type="number"
                  min={0}
                  value={woCalories}
                  onChange={(e) => setWoCalories(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] tabular-nums placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>

            {/* Optional Strength Exercises */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-[#A0AAB8]">Exercises (optional)</span>
                <button
                  type="button"
                  onClick={addExerciseRow}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add exercise</span>
                </button>
              </div>
              {woExercises.length > 0 && (
                <div className="space-y-2">
                  {woExercises.map((ex, idx) => (
                    <div key={idx} className="grid grid-cols-12 items-center gap-2">
                      <input
                        type="text"
                        value={ex.name}
                        onChange={(e) => updateExerciseRow(idx, { name: e.target.value })}
                        placeholder="Exercise name"
                        className="col-span-5 rounded-md border border-[#2A303A] bg-[#121417] px-2.5 py-1.5 text-xs text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
                      />
                      <input
                        type="number"
                        min={1}
                        value={ex.sets ?? ''}
                        onChange={(e) =>
                          updateExerciseRow(idx, { sets: e.target.value ? Number(e.target.value) : undefined })
                        }
                        placeholder="Sets"
                        className="col-span-2 rounded-md border border-[#2A303A] bg-[#121417] px-2 py-1.5 text-xs tabular-nums text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={ex.reps ?? ''}
                        onChange={(e) => updateExerciseRow(idx, { reps: e.target.value })}
                        placeholder="Reps"
                        className="col-span-2 rounded-md border border-[#2A303A] bg-[#121417] px-2 py-1.5 text-xs tabular-nums text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={ex.weightKg ?? ''}
                        onChange={(e) =>
                          updateExerciseRow(idx, {
                            weightKg: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                        placeholder="kg"
                        className="col-span-2 rounded-md border border-[#2A303A] bg-[#121417] px-2 py-1.5 text-xs tabular-nums text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeExerciseRow(idx)}
                        aria-label="Remove exercise"
                        className="col-span-1 flex justify-center text-[#717B8A] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="wo-notes" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                Notes (optional)
              </label>
              <textarea
                id="wo-notes"
                rows={2}
                value={woNotes}
                onChange={(e) => setWoNotes(e.target.value)}
                placeholder="Pacing, splits, or recovery cues..."
                className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2 text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#2A303A] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-4 py-2 text-xs font-medium text-[#A0AAB8] transition-colors hover:bg-[#20242B] hover:text-[#F4F6F8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8] cursor-pointer"
              >
                {needsCameraVerifyOnSave && <Camera className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>
                  {needsCameraVerifyOnSave
                    ? 'Save & Verify with Camera'
                    : editingWorkout
                      ? 'Save Changes'
                      : 'Save Workout'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
