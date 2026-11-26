import { useState } from 'react';
import {
  ArrowRight,
  Camera,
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
import { BrandLogo } from './BrandLogo';

interface OverviewTabProps {
  userName: string;
  tasks: Task[];
  workouts: Workout[];
  goals: FitnessGoals;
  xpLevel: number;
  xpLevelTitle: string;
  totalXp: number;
  onRequestToggleTask: (task: Task) => void;
  onViewTaskProof: (task: Task) => void;
  onQuickAddTask: (title: string, dueDate: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onRequestToggleWorkout: (workout: Workout) => void;
  onEditWorkout: (workout: Workout) => void;
  onOpenNewWorkoutModal: () => void;
  onOpenNewTaskModal: () => void;
  onAddWater: (deltaMl: number) => void;
  onAddSteps: (deltaSteps: number) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onAskAiPrompt: (prompt: string) => void;
}

export function OverviewTab({
  userName,
  tasks,
  workouts,
  goals,
  xpLevel,
  xpLevelTitle,
  totalXp,
  onRequestToggleTask,
  onViewTaskProof,
  onQuickAddTask,
  onEditTask,
  onDeleteTask,
  onRequestToggleWorkout,
  onEditWorkout,
  onOpenNewWorkoutModal,
  onOpenNewTaskModal,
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
      {/* Editorial Dashboard Header with Striv Logo & Tagline */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-4">
          <BrandLogo size="lg" className="hidden sm:block" />
          <div>
            <p className="text-xs font-medium text-[#A0AAB8]">
              {formatLongDate()}
              <span aria-hidden="true"> · </span>
              <span className="text-[#52F29D]">Progress is a lifestyle.</span>
              <span aria-hidden="true"> · </span>
              <button
                type="button"
                onClick={() => onNavigateTab('leaderboard')}
                className="font-mono text-[#60A5FA] hover:text-[#93C5FD] underline underline-offset-2 cursor-pointer tabular-nums"
              >
                Lv. {xpLevel} ({xpLevelTitle}) · {totalXp.toLocaleString()} XP
              </button>
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#F4F6F8] sm:text-3xl">
              {getGreeting()}, {userName}
            </h1>
            <p className="mt-1.5 text-sm text-[#A0AAB8]">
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
        </div>

        <button
          type="button"
          onClick={() =>
            onAskAiPrompt(
              'Give me a calm briefing on what remains today and how my upcoming day tomorrow looks.'
            )
          }
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[#2A303A] bg-[#191C21] px-3.5 py-2 text-xs font-medium text-[#F4F6F8] transition-colors hover:border-[#3B82F6] hover:bg-[#20242B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageSquare className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
          <span>Brief me on today & tomorrow</span>
        </button>
      </section>

      {/* 4-Column Metric Strip */}
      <section
        aria-label="Daily and weekly metrics"
        className="grid grid-cols-2 divide-y divide-[#2A303A] rounded-xl border border-[#2A303A] bg-[#191C21] lg:grid-cols-4 lg:divide-x lg:divide-y-0"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-[#A0AAB8]">Tasks Today</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#F4F6F8] tabular-nums">
            {todayCompletedCount} / {todayTasks.length}
          </p>
          <p className="mt-1 text-xs text-[#717B8A] tabular-nums">
            {todayRemainingCount} remaining
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#A0AAB8]">Weekly Active Volume</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#F4F6F8] tabular-nums">
            {weeklyCompletedMinutes}{' '}
            <span className="text-sm font-normal text-[#717B8A]">/ {goals.weeklyMinutesTarget}m</span>
          </p>
          <p className="mt-1 text-xs text-[#52F29D] tabular-nums">
            {Math.min(100, Math.round((weeklyCompletedMinutes / Math.max(1, goals.weeklyMinutesTarget)) * 100))}% of weekly target
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#A0AAB8]">Sessions This Week</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#F4F6F8] tabular-nums">
            {weeklyCompletedWorkouts.length} / {goals.weeklyWorkoutTarget}
          </p>
          <p className="mt-1 text-xs text-[#717B8A]">
            {weeklyCompletedWorkouts.length >= goals.weeklyWorkoutTarget
              ? 'Target reached'
              : `${goals.weeklyWorkoutTarget - weeklyCompletedWorkouts.length} left this week`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#A0AAB8]">Upcoming Day Load</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#F4F6F8] tabular-nums">
            {tomorrowTasks.length} {tomorrowTasks.length === 1 ? 'task' : 'tasks'}
          </p>
          <p className="mt-1 text-xs text-[#60A5FA] tabular-nums">
            {tomorrowTrainingMinutes > 0
              ? `${tomorrowTrainingMinutes}m planned training`
              : 'No workout scheduled'}
          </p>
        </div>
      </section>

      {/* Main 2-Column Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left Column: Today's Tasks */}
        <section className="flex flex-col rounded-xl border border-[#2A303A] bg-[#191C21] lg:col-span-7">
          <div className="flex items-center justify-between gap-4 border-b border-[#2A303A] px-6 py-4">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
                Today&apos;s Agenda
              </h2>
              <span className="text-xs text-[#A0AAB8] tabular-nums">
                {todayCompletedCount} of {todayTasks.length} verified
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#121417] p-1 border border-[#2A303A]">
              <button
                type="button"
                onClick={() => setTodayFilter('all')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  todayFilter === 'all'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#A0AAB8] hover:text-[#F4F6F8]'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setTodayFilter('open')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  todayFilter === 'open'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#A0AAB8] hover:text-[#F4F6F8]'
                }`}
              >
                Remaining
              </button>
            </div>
          </div>

          {/* Inline Quick Add */}
          <form
            onSubmit={handleQuickAddSubmit}
            className="flex items-center gap-2 border-b border-[#2A303A] px-6 py-3"
          >
            <Plus className="h-4 w-4 shrink-0 text-[#717B8A]" aria-hidden="true" />
            <input
              type="text"
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
              placeholder="Add a task for today..."
              className="w-full bg-transparent text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:outline-none"
            />
            {quickTaskTitle.trim().length > 0 && (
              <button
                type="submit"
                className="rounded-md bg-[#2563EB] px-3 py-1 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Add
              </button>
            )}
          </form>

          {/* Task Rows */}
          <div className="flex-1 divide-y divide-[#2A303A]">
            {visibleTodayTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <p className="text-sm font-medium text-[#F4F6F8]">
                  {todayTasks.length === 0
                    ? 'Nothing scheduled for today yet'
                    : 'All remaining tasks are cleared'}
                </p>
                <p className="mt-1 text-xs text-[#A0AAB8]">
                  Use the field above to capture a priority for today, then verify with your camera when done.
                </p>
              </div>
            ) : (
              visibleTodayTasks.map((task) => (
                <div
                  key={task.id}
                  className="group flex items-start justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-[#20242B]/70"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onRequestToggleTask(task)}
                      aria-label={
                        task.completed
                          ? `Mark "${task.title}" incomplete`
                          : `Record camera verification to complete "${task.title}"`
                      }
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                        task.completed
                          ? 'border-[#1B5E46] bg-[#0E2C22] text-[#52F29D]'
                          : 'border-[#3A4250] bg-[#121417] hover:border-[#3B82F6]'
                      }`}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    </button>

                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium leading-snug ${
                          task.completed ? 'text-[#717B8A] line-through' : 'text-[#F4F6F8]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#A0AAB8] tabular-nums">
                        {task.dueTime && (
                          <>
                            <span className="font-mono text-[#F4F6F8]">{task.dueTime}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === 'high' && !task.completed
                              ? 'font-medium text-amber-400'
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
                        {task.completed && task.verification?.verifiedWithCamera && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => onViewTaskProof(task)}
                              className="inline-flex items-center gap-1 text-[#52F29D] hover:underline cursor-pointer"
                            >
                              <Camera className="h-3 w-3" aria-hidden="true" />
                              <span>Camera verified</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!task.completed && (
                      <button
                        type="button"
                        onClick={() => onRequestToggleTask(task)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#1B5E46] bg-[#0E2C22] px-2.5 py-1 text-xs font-medium text-[#52F29D] hover:bg-[#143D2F] whitespace-nowrap cursor-pointer"
                      >
                        <Camera className="h-3 w-3" aria-hidden="true" />
                        <span>Verify</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      aria-label={`Edit ${task.title}`}
                      className="rounded-md p-1.5 text-[#717B8A] hover:bg-[#20242B] hover:text-[#F4F6F8] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`Delete ${task.title}`}
                      className="rounded-md p-1.5 text-[#717B8A] hover:bg-[#20242B] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[#2A303A] px-6 py-3">
            <button
              type="button"
              onClick={() => onNavigateTab('tasks')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] cursor-pointer"
            >
              <span>Open full task list</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* Right Column: Today's Training + Daily Check-in + Upcoming Day Preview */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          {/* Today's Training & Movement */}
          <section className="rounded-xl border border-[#2A303A] bg-[#191C21]">
            <div className="flex items-center justify-between border-b border-[#2A303A] px-6 py-4">
              <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
                Today&apos;s Movement
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('fitness')}
                className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] cursor-pointer"
              >
                Fitness log
              </button>
            </div>

            <div className="divide-y divide-[#2A303A]">
              {todayWorkouts.length === 0 ? (
                <div className="flex items-center justify-between gap-4 px-6 py-5">
                  <div>
                    <p className="text-sm text-[#F4F6F8]">No workout scheduled for today.</p>
                    <p className="mt-1 text-xs text-[#A0AAB8]">
                      Log a session or plan one for later.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenNewWorkoutModal}
                    className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Add workout
                  </button>
                </div>
              ) : (
                todayWorkouts.map((wo) => (
                  <div key={wo.id} className="px-6 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onEditWorkout(wo)}
                          className="text-left text-sm font-semibold text-[#F4F6F8] hover:underline cursor-pointer"
                        >
                          {wo.title}
                        </button>
                        <p className="mt-1 text-xs text-[#A0AAB8] tabular-nums">
                          {wo.type}
                          {wo.scheduledTime ? ` · ${wo.scheduledTime}` : ''}
                          {` · ${wo.durationMinutes} min`}
                          {wo.distanceKm ? ` · ${wo.distanceKm} km` : ''}
                          {` · ${wo.intensity}`}
                        </p>
                        {wo.notes && (
                          <p className="mt-1.5 text-xs text-[#A0AAB8] leading-relaxed">{wo.notes}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onRequestToggleWorkout(wo)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          wo.status === 'completed'
                            ? 'bg-[#0E2C22] text-[#52F29D] border border-[#1B5E46] hover:bg-[#143D2F]'
                            : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                        }`}
                      >
                        {wo.status === 'completed' ? (
                          <span>Verified</span>
                        ) : (
                          <>
                            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Verify & Complete</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))
              )}

              {/* Quick Hydration & Steps */}
              <div className="grid grid-cols-2 divide-x divide-[#2A303A]">
                <div className="px-5 py-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A0AAB8]">
                      <Droplets className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                      Hydration
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddWater(250)}
                      className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] underline underline-offset-2 cursor-pointer"
                    >
                      +250 ml
                    </button>
                  </div>
                  <p className="mt-1.5 font-mono text-sm font-semibold text-[#F4F6F8] tabular-nums">
                    {goals.waterLoggedTodayMl} / {goals.dailyWaterTargetMl} ml
                  </p>
                </div>

                <div className="px-5 py-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A0AAB8]">
                      <Footprints className="h-3.5 w-3.5 text-[#52F29D]" aria-hidden="true" />
                      Steps
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddSteps(1000)}
                      className="text-xs font-medium text-[#52F29D] hover:text-[#7CF7B6] underline underline-offset-2 cursor-pointer"
                    >
                      +1,000
                    </button>
                  </div>
                  <p className="mt-1.5 font-mono text-sm font-semibold text-[#F4F6F8] tabular-nums">
                    {goals.dailyStepsToday.toLocaleString()} / {goals.dailyStepsTarget.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Upcoming Day Preview (Tomorrow) */}
          <section className="flex-1 rounded-xl border border-[#2A303A] bg-[#191C21]">
            <div className="flex items-center justify-between border-b border-[#2A303A] px-6 py-4">
              <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
                Upcoming Day
              </h2>
              <span className="text-xs text-[#A0AAB8] font-mono tabular-nums">{tomorrowISO}</span>
            </div>

            <div className="divide-y divide-[#2A303A]">
              {tomorrowWorkouts.map((wo) => (
                <div key={wo.id} className="flex items-center justify-between gap-3 px-6 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F4F6F8] truncate">{wo.title}</p>
                    <p className="mt-0.5 text-xs text-[#A0AAB8] tabular-nums">
                      Workout · {wo.scheduledTime ?? 'Anytime'} · {wo.durationMinutes} min · {wo.intensity}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[#60A5FA] shrink-0">Planned</span>
                </div>
              ))}

              {tomorrowTasks.slice(0, 4).map((task) => (
                <div key={task.id} className="flex items-center justify-between gap-3 px-6 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F4F6F8] truncate">{task.title}</p>
                    <p className="mt-0.5 text-xs text-[#A0AAB8] tabular-nums">
                      {task.dueTime ? `${task.dueTime} · ` : ''}
                      {task.category} · {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                      {task.estimatedMinutes ? ` · ${task.estimatedMinutes}m` : ''}
                    </p>
                  </div>
                </div>
              ))}

              {tomorrowWorkouts.length === 0 && tomorrowTasks.length === 0 && (
                <div className="flex flex-col items-center justify-center px-6 py-8 text-center">
                  <p className="text-sm text-[#A0AAB8]">No tasks or workouts planned for tomorrow.</p>
                  <button
                    type="button"
                    onClick={onOpenNewTaskModal}
                    className="mt-3 rounded-lg border border-[#2A303A] bg-[#20242B] px-3.5 py-1.5 text-xs font-medium text-[#F4F6F8] hover:border-[#3B82F6] cursor-pointer"
                  >
                    Schedule entry
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-[#2A303A] px-6 py-3">
              <button
                type="button"
                onClick={() =>
                  onAskAiPrompt(
                    'Plan my upcoming day tomorrow step by step, including time-blocking my tasks around tomorrow’s workout.'
                  )
                }
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] cursor-pointer"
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
