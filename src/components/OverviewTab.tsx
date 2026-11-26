import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Droplets,
  Footprints,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { ActiveTab, FitnessGoals, Task, Workout } from '../types';
import {
  formatLongDate,
  getGreeting,
  getTodayISO,
  getTomorrowISO,
  getWeekDatesMonToSun,
} from '../utils/date';

interface OverviewTabProps {
  tasks: Task[];
  workouts: Workout[];
  goals: FitnessGoals;
  onToggleTask: (id: string) => void;
  onQuickAddTask: (title: string, dueDate: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onToggleWorkoutStatus: (id: string) => void;
  onEditWorkout: (workout: Workout) => void;
  onAddWater: (deltaMl: number) => void;
  onAddSteps: (deltaSteps: number) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onAskAiPrompt: (prompt: string) => void;
}

export function OverviewTab({
  tasks,
  workouts,
  goals,
  onToggleTask,
  onQuickAddTask,
  onEditTask,
  onDeleteTask,
  onToggleWorkoutStatus,
  onEditWorkout,
  onAddWater,
  onAddSteps,
  onNavigateTab,
  onAskAiPrompt,
}: OverviewTabProps) {
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [todayFilter, setTodayFilter] = useState<'all' | 'open'>('all');

  const todayISO = getTodayISO();
  const tomorrowISO = getTomorrowISO();
  const weekDays = getWeekDatesMonToSun(todayISO);
  const weekISOSet = new Set(weekDays.map((d) => d.iso));

  const todayTasks = tasks
    .filter((t) => t.dueDate === todayISO)
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99');
    });

  const visibleTodayTasks =
    todayFilter === 'open' ? todayTasks.filter((t) => !t.completed) : todayTasks;

  const todayCompletedCount = todayTasks.filter((t) => t.completed).length;
  const todayRemainingCount = todayTasks.length - todayCompletedCount;

  const tomorrowTasks = tasks
    .filter((t) => t.dueDate === tomorrowISO && !t.completed)
    .sort((a, b) => (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99'));

  const todayWorkouts = workouts.filter((w) => w.date === todayISO);
  const tomorrowWorkouts = workouts.filter((w) => w.date === tomorrowISO);

  const weeklyCompletedWorkouts = workouts.filter(
    (w) => w.status === 'completed' && weekISOSet.has(w.date)
  );
  const weeklyCompletedMinutes = weeklyCompletedWorkouts.reduce(
    (sum, w) => sum + w.durationMinutes,
    0
  );
  const tomorrowTrainingMinutes = tomorrowWorkouts.reduce(
    (sum, w) => sum + w.durationMinutes,
    0
  );

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTaskTitle.trim();
    if (!trimmed) return;
    onQuickAddTask(trimmed, todayISO);
    setQuickTaskTitle('');
  };

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-zinc-500">{formatLongDate()}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            {getGreeting()}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            {todayRemainingCount === 0
              ? 'All tasks for today are complete.'
              : `${todayRemainingCount} ${todayRemainingCount === 1 ? 'task' : 'tasks'} remaining today`}{' '}
            <span aria-hidden="true">·</span>{' '}
            {todayWorkouts.length > 0
              ? `${todayWorkouts[0].title} (${todayWorkouts[0].durationMinutes} min)`
              : 'Rest day or unscheduled training'}{' '}
            <span aria-hidden="true">·</span>{' '}
            {`Tomorrow: ${tomorrowTasks.length} ${tomorrowTasks.length === 1 ? 'task' : 'tasks'}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onAskAiPrompt(
              'Give me a calm briefing on what remains today and how my upcoming day tomorrow looks.'
            )
          }
          className="inline-flex items-center gap-2 self-start rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition-colors hover:border-zinc-300 hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageSquare className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
          <span>Brief me on today & tomorrow</span>
        </button>
      </section>

      {/* 4-Column Metric Strip */}
      <section
        aria-label="Daily and weekly metrics"
        className="grid grid-cols-2 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-zinc-500">Tasks Today</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-zinc-900 tabular-nums">
            {todayCompletedCount} / {todayTasks.length}
          </p>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums">
            {todayRemainingCount} remaining
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-zinc-500">Weekly Active Volume</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-zinc-900 tabular-nums">
            {weeklyCompletedMinutes} <span className="text-sm font-normal text-zinc-500">/ {goals.weeklyMinutesTarget}m</span>
          </p>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums">
            {Math.min(100, Math.round((weeklyCompletedMinutes / Math.max(1, goals.weeklyMinutesTarget)) * 100))}% of weekly target
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-zinc-500">Sessions This Week</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-zinc-900 tabular-nums">
            {weeklyCompletedWorkouts.length} / {goals.weeklyWorkoutTarget}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {weeklyCompletedWorkouts.length >= goals.weeklyWorkoutTarget
              ? 'Target reached'
              : `${goals.weeklyWorkoutTarget - weeklyCompletedWorkouts.length} left this week`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-zinc-500">Upcoming Day Load</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-zinc-900 tabular-nums">
            {tomorrowTasks.length} {tomorrowTasks.length === 1 ? 'task' : 'tasks'}
          </p>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums">
            {tomorrowTrainingMinutes > 0
              ? `${tomorrowTrainingMinutes}m planned training`
              : 'No workout scheduled'}
          </p>
        </div>
      </section>

      {/* Main 2-Column Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left Column: Today's Tasks */}
        <section className="flex flex-col rounded-xl border border-zinc-200 bg-white lg:col-span-7">
          <div className="flex items-center justify-between gap-4 border-b border-zinc-100 px-6 py-4">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-base font-semibold text-zinc-900">
                Today&apos;s Agenda
              </h2>
              <span className="text-xs text-zinc-500 tabular-nums">
                {todayCompletedCount} of {todayTasks.length} done
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1">
              <button
                type="button"
                onClick={() => setTodayFilter('all')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  todayFilter === 'all'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setTodayFilter('open')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  todayFilter === 'open'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Remaining
              </button>
            </div>
          </div>

          {/* Inline Quick Add */}
          <form
            onSubmit={handleQuickAddSubmit}
            className="flex items-center gap-2 border-b border-zinc-100 px-6 py-3"
          >
            <Plus className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
            <input
              type="text"
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
              placeholder="Add a task for today..."
              className="w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
            />
            {quickTaskTitle.trim().length > 0 && (
              <button
                type="submit"
                className="rounded-md bg-zinc-900 px-3 py-1 text-xs font-medium text-white hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Add
              </button>
            )}
          </form>

          {/* Task Rows */}
          <div className="flex-1 divide-y divide-zinc-100">
            {visibleTodayTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <p className="text-sm font-medium text-zinc-800">
                  {todayTasks.length === 0
                    ? 'Nothing scheduled for today yet'
                    : 'All remaining tasks are cleared'}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Use the field above to capture a priority for today, or view all tasks.
                </p>
              </div>
            ) : (
              visibleTodayTasks.map((task) => (
                <div
                  key={task.id}
                  className="group flex items-start justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-zinc-50/70"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={task.completed ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                        task.completed
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-zinc-300 bg-white hover:border-zinc-500'
                      }`}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    </button>

                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium leading-snug ${
                          task.completed ? 'text-zinc-400 line-through' : 'text-zinc-900'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 tabular-nums">
                        {task.dueTime && (
                          <>
                            <span className="font-mono text-zinc-700">{task.dueTime}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === 'high' && !task.completed
                              ? 'font-medium text-amber-700'
                              : undefined
                          }
                        >
                          {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                        </span>
                        {task.estimatedMinutes && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{task.estimatedMinutes}m</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      aria-label={`Edit ${task.title}`}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`Delete ${task.title}`}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between border-t border-zinc-100 px-6 py-3">
            <button
              type="button"
              onClick={() => onNavigateTab('tasks')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
            >
              <span>Open full task list</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* Right Column: Today's Training + Daily Check-in + Upcoming Day Preview */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          {/* Today's Training & Movement */}
          <section className="rounded-xl border border-zinc-200 bg-white">
            <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4">
              <h2 className="font-display text-base font-semibold text-zinc-900">
                Today&apos;s Movement
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('fitness')}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                Fitness log
              </button>
            </div>

            <div className="divide-y divide-zinc-100">
              {todayWorkouts.length === 0 ? (
                <div className="px-6 py-5">
                  <p className="text-sm text-zinc-700">No workout scheduled for today.</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Focus on daily steps and hydration, or plan a quick mobility session.
                  </p>
                </div>
              ) : (
                todayWorkouts.map((wo) => (
                  <div key={wo.id} className="px-6 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onEditWorkout(wo)}
                          className="text-left text-sm font-semibold text-zinc-900 hover:underline cursor-pointer"
                        >
                          {wo.title}
                        </button>
                        <p className="mt-1 text-xs text-zinc-500 tabular-nums">
                          {wo.type}
                          {wo.scheduledTime ? ` · ${wo.scheduledTime}` : ''}
                          {` · ${wo.durationMinutes} min`}
                          {wo.distanceKm ? ` · ${wo.distanceKm} km` : ''}
                          {` · ${wo.intensity}`}
                        </p>
                        {wo.notes && (
                          <p className="mt-1.5 text-xs text-zinc-600 leading-relaxed">{wo.notes}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleWorkoutStatus(wo.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          wo.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-zinc-900 text-white hover:bg-zinc-800'
                        }`}
                      >
                        {wo.status === 'completed' ? 'Completed' : 'Mark Done'}
                      </button>
                    </div>
                  </div>
                ))
              )}

              {/* Quick Hydration & Steps */}
              <div className="grid grid-cols-2 divide-x divide-zinc-100">
                <div className="px-5 py-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
                      <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                      Hydration
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddWater(250)}
                      className="text-xs font-medium text-zinc-800 hover:text-zinc-950 underline underline-offset-2 cursor-pointer"
                    >
                      +250 ml
                    </button>
                  </div>
                  <p className="mt-1.5 font-mono text-sm font-semibold text-zinc-900 tabular-nums">
                    {goals.waterLoggedTodayMl} / {goals.dailyWaterTargetMl} ml
                  </p>
                </div>

                <div className="px-5 py-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
                      <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                      Steps
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddSteps(1000)}
                      className="text-xs font-medium text-zinc-800 hover:text-zinc-950 underline underline-offset-2 cursor-pointer"
                    >
                      +1,000
                    </button>
                  </div>
                  <p className="mt-1.5 font-mono text-sm font-semibold text-zinc-900 tabular-nums">
                    {goals.dailyStepsToday.toLocaleString()} / {goals.dailyStepsTarget.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Upcoming Day Preview (Tomorrow) */}
          <section className="flex-1 rounded-xl border border-zinc-200 bg-white">
            <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4">
              <h2 className="font-display text-base font-semibold text-zinc-900">
                Upcoming Day
              </h2>
              <span className="text-xs text-zinc-500 font-mono tabular-nums">{tomorrowISO}</span>
            </div>

            <div className="divide-y divide-zinc-100">
              {tomorrowWorkouts.map((wo) => (
                <div key={wo.id} className="flex items-center justify-between gap-3 px-6 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900 truncate">{wo.title}</p>
                    <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                      Workout · {wo.scheduledTime ?? 'Anytime'} · {wo.durationMinutes} min · {wo.intensity}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-zinc-600 shrink-0">Planned</span>
                </div>
              ))}

              {tomorrowTasks.slice(0, 4).map((task) => (
                <div key={task.id} className="flex items-center justify-between gap-3 px-6 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900 truncate">{task.title}</p>
                    <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                      {task.dueTime ? `${task.dueTime} · ` : ''}
                      {task.category} · {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                      {task.estimatedMinutes ? ` · ${task.estimatedMinutes}m` : ''}
                    </p>
                  </div>
                </div>
              ))}

              {tomorrowWorkouts.length === 0 && tomorrowTasks.length === 0 && (
                <div className="px-6 py-8 text-center">
                  <p className="text-sm text-zinc-600">Your upcoming day is open.</p>
                </div>
              )}
            </div>

            <div className="border-t border-zinc-100 px-6 py-3">
              <button
                type="button"
                onClick={() =>
                  onAskAiPrompt(
                    'Plan my upcoming day tomorrow step by step, including time-blocking my tasks around tomorrow’s workout.'
                  )
                }
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-950 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ask AI to plan tomorrow</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
