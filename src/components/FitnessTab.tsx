import { useMemo, useState } from 'react';
import { Camera, Check, Droplets, Footprints, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import type { FitnessGoals, Workout, WorkoutStatus, WorkoutType } from '../types';
import { formatFriendlyDate, getTodayISO, getWeekDatesMonToSun } from '../utils/date';

interface FitnessTabProps {
  workouts: Workout[];
  goals: FitnessGoals;
  onRequestToggleWorkout: (workout: Workout) => void;
  onViewWorkoutProof: (workout: Workout) => void;
  onEditWorkout: (workout: Workout) => void;
  onDeleteWorkout: (id: string) => void;
  onOpenNewWorkoutModal: () => void;
  onAddWater: (deltaMl: number) => void;
  onAddSteps: (deltaSteps: number) => void;
  onUpdateTargets: (patch: Partial<FitnessGoals>) => void;
}

const WORKOUT_TYPES: ('all' | WorkoutType)[] = [
  'all',
  'Running',
  'Strength',
  'Cycling',
  'Mobility',
  'HIIT',
  'Walk',
];

export function FitnessTab({
  workouts,
  goals,
  onRequestToggleWorkout,
  onViewWorkoutProof,
  onEditWorkout,
  onDeleteWorkout,
  onOpenNewWorkoutModal,
  onAddWater,
  onAddSteps,
  onUpdateTargets,
}: FitnessTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | WorkoutStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | WorkoutType>('all');
  const [selectedDayISO, setSelectedDayISO] = useState<string | null>(null);
  const [editingTargets, setEditingTargets] = useState(false);

  const todayISO = getTodayISO();
  const weekDays = useMemo(() => getWeekDatesMonToSun(todayISO), [todayISO]);
  const weekISOSet = useMemo(() => new Set(weekDays.map((d) => d.iso)), [weekDays]);

  const weeklyStats = useMemo(() => {
    const dayTotals = weekDays.map((day) => {
      const dayWorkouts = workouts.filter((w) => w.date === day.iso);
      const completedMin = dayWorkouts
        .filter((w) => w.status === 'completed')
        .reduce((s, w) => s + w.durationMinutes, 0);
      const plannedMin = dayWorkouts
        .filter((w) => w.status === 'planned')
        .reduce((s, w) => s + w.durationMinutes, 0);
      return {
        ...day,
        completedMin,
        plannedMin,
        totalMin: completedMin + plannedMin,
        sessions: dayWorkouts,
      };
    });

    const maxMinutes = Math.max(60, ...dayTotals.map((d) => d.totalMin));
    const totalCompletedMin = dayTotals.reduce((s, d) => s + d.completedMin, 0);
    const totalCompletedSessions = workouts.filter(
      (w) => w.status === 'completed' && weekISOSet.has(w.date)
    ).length;
    const totalDistanceKm = workouts
      .filter((w) => w.status === 'completed' && weekISOSet.has(w.date))
      .reduce((s, w) => s + (w.distanceKm ?? 0), 0);

    return {
      dayTotals,
      maxMinutes,
      totalCompletedMin,
      totalCompletedSessions,
      totalDistanceKm,
    };
  }, [workouts, weekDays, weekISOSet]);

  const filteredWorkouts = useMemo(() => {
    return workouts
      .filter((w) => {
        if (selectedDayISO && w.date !== selectedDayISO) return false;
        if (statusFilter !== 'all' && w.status !== statusFilter) return false;
        if (typeFilter !== 'all' && w.type !== typeFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.scheduledTime ?? '00:00').localeCompare(a.scheduledTime ?? '00:00');
      });
  }, [workouts, selectedDayISO, statusFilter, typeFilter]);

  const waterPct = Math.min(
    100,
    Math.round((goals.waterLoggedTodayMl / Math.max(1, goals.dailyWaterTargetMl)) * 100)
  );
  const stepsPct = Math.min(
    100,
    Math.round((goals.dailyStepsToday / Math.max(1, goals.dailyStepsTarget)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F4F6F8]">
            Fitness
          </h1>
          <p className="mt-1 text-sm text-[#A0AAB8] tabular-nums">
            {weeklyStats.totalCompletedSessions} of {goals.weeklyWorkoutTarget} sessions verified this week
            <span aria-hidden="true"> · </span>
            {weeklyStats.totalCompletedMin} / {goals.weeklyMinutesTarget} active min
            {weeklyStats.totalDistanceKm > 0
              ? ` · ${weeklyStats.totalDistanceKm.toFixed(1)} km logged`
              : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewWorkoutModal}
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Log or Plan Workout</span>
        </button>
      </div>

      {/* Top Grid: Weekly Volume Chart + Daily Check-In */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Weekly Volume Bar Chart */}
        <section className="flex flex-col justify-between rounded-xl border border-[#2A303A] bg-[#191C21] p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
                Weekly Activity Volume
              </h2>
              <p className="mt-0.5 text-xs text-[#A0AAB8]">
                Click a day bar to filter sessions below. Cobalt bars are verified; outlined are planned.
              </p>
            </div>
            {selectedDayISO && (
              <button
                type="button"
                onClick={() => setSelectedDayISO(null)}
                className="text-xs font-medium text-[#60A5FA] underline underline-offset-2 hover:text-[#93C5FD] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Show all days
              </button>
            )}
          </div>

          <div className="mt-8 grid grid-cols-7 gap-3 items-end h-44">
            {weeklyStats.dayTotals.map((day) => {
              const completedH = Math.round((day.completedMin / weeklyStats.maxMinutes) * 124);
              const plannedH = Math.round((day.plannedMin / weeklyStats.maxMinutes) * 124);
              const isSelected = selectedDayISO === day.iso;

              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() =>
                    setSelectedDayISO((prev) => (prev === day.iso ? null : day.iso))
                  }
                  className={`group flex flex-col items-center justify-end h-full rounded-lg px-1 py-1.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#20242B]' : 'hover:bg-[#20242B]/60'
                  }`}
                >
                  <span className="mb-1.5 font-mono text-[11px] text-[#A0AAB8] tabular-nums">
                    {day.totalMin > 0 ? `${day.totalMin}m` : ''}
                  </span>
                  <div className="flex w-full max-w-[32px] flex-col-reverse items-stretch gap-0.5">
                    {day.completedMin > 0 && (
                      <div
                        style={{ height: `${Math.max(8, completedH)}px` }}
                        className="w-full rounded-sm bg-[#3B82F6] transition-opacity"
                      />
                    )}
                    {day.plannedMin > 0 && (
                      <div
                        style={{ height: `${Math.max(8, plannedH)}px` }}
                        className="w-full rounded-sm border border-dashed border-[#52F29D]/60 bg-[#0E2C22]"
                      />
                    )}
                    {day.totalMin === 0 && (
                      <div className="h-[3px] w-full rounded-full bg-[#2A303A]" />
                    )}
                  </div>
                  <div className="mt-2.5 text-center">
                    <p
                      className={`text-xs font-medium ${
                        day.isToday ? 'text-[#52F29D]' : 'text-[#A0AAB8]'
                      }`}
                    >
                      {day.shortLabel}
                    </p>
                    <p className="font-mono text-[11px] text-[#717B8A] tabular-nums">
                      {day.dayNumber}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Daily Check-in & Weekly Targets */}
        <section className="flex flex-col justify-between rounded-xl border border-[#2A303A] bg-[#191C21] lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#2A303A] px-6 py-4">
            <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
              Daily Metrics & Targets
            </h2>
            <button
              type="button"
              onClick={() => setEditingTargets((v) => !v)}
              className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] cursor-pointer"
            >
              {editingTargets ? 'Done' : 'Edit targets'}
            </button>
          </div>

          <div className="divide-y divide-[#2A303A]">
            {/* Hydration */}
            <div className="px-6 py-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                  <span className="text-sm font-medium text-[#F4F6F8]">Hydration</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAddWater(-250)}
                    aria-label="Remove 250 ml water"
                    className="rounded-md border border-[#2A303A] bg-[#121417] p-1 text-[#A0AAB8] hover:text-[#F4F6F8] cursor-pointer"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddWater(250)}
                    className="rounded-md border border-[#2A303A] bg-[#20242B] px-2.5 py-1 text-xs font-medium text-[#F4F6F8] hover:border-[#3B82F6] cursor-pointer"
                  >
                    +250 ml
                  </button>
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between text-xs text-[#A0AAB8] tabular-nums">
                <span className="font-mono font-medium text-[#F4F6F8]">
                  {goals.waterLoggedTodayMl} ml
                </span>
                <span>Target {goals.dailyWaterTargetMl} ml ({waterPct}%)</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#121417]">
                <div
                  style={{ width: `${waterPct}%` }}
                  className="h-full rounded-full bg-[#3B82F6] transition-all"
                />
              </div>
            </div>

            {/* Steps */}
            <div className="px-6 py-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Footprints className="h-4 w-4 text-[#52F29D]" aria-hidden="true" />
                  <span className="text-sm font-medium text-[#F4F6F8]">Daily Steps</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAddSteps(-500)}
                    aria-label="Remove 500 steps"
                    className="rounded-md border border-[#2A303A] bg-[#121417] p-1 text-[#A0AAB8] hover:text-[#F4F6F8] cursor-pointer"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddSteps(1000)}
                    className="rounded-md border border-[#2A303A] bg-[#20242B] px-2.5 py-1 text-xs font-medium text-[#F4F6F8] hover:border-[#52F29D] cursor-pointer"
                  >
                    +1,000
                  </button>
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between text-xs text-[#A0AAB8] tabular-nums">
                <span className="font-mono font-medium text-[#F4F6F8]">
                  {goals.dailyStepsToday.toLocaleString()}
                </span>
                <span>Target {goals.dailyStepsTarget.toLocaleString()} ({stepsPct}%)</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#121417]">
                <div
                  style={{ width: `${stepsPct}%` }}
                  className="h-full rounded-full bg-[#52F29D] transition-all"
                />
              </div>
            </div>

            {/* Editable Weekly Targets */}
            {editingTargets ? (
              <div className="grid grid-cols-2 gap-3 px-6 py-4 bg-[#121417]/60">
                <div>
                  <label htmlFor="target-sessions" className="block text-xs text-[#A0AAB8] mb-1">
                    Weekly sessions
                  </label>
                  <input
                    id="target-sessions"
                    type="number"
                    min={1}
                    max={14}
                    value={goals.weeklyWorkoutTarget}
                    onChange={(e) =>
                      onUpdateTargets({
                        weeklyWorkoutTarget: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-md border border-[#2A303A] bg-[#121417] px-2.5 py-1 text-xs font-mono tabular-nums text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="target-minutes" className="block text-xs text-[#A0AAB8] mb-1">
                    Weekly minutes
                  </label>
                  <input
                    id="target-minutes"
                    type="number"
                    min={30}
                    step={15}
                    max={1500}
                    value={goals.weeklyMinutesTarget}
                    onChange={(e) =>
                      onUpdateTargets({
                        weeklyMinutesTarget: Math.max(30, Number(e.target.value) || 30),
                      })
                    }
                    className="w-full rounded-md border border-[#2A303A] bg-[#121417] px-2.5 py-1 text-xs font-mono tabular-nums text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between px-6 py-4 text-xs text-[#A0AAB8] tabular-nums">
                <span>Weekly goals</span>
                <span className="font-mono text-[#F4F6F8]">
                  {goals.weeklyWorkoutTarget} sessions · {goals.weeklyMinutesTarget} min
                </span>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Workout Log & Schedule */}
      <section className="rounded-xl border border-[#2A303A] bg-[#191C21]">
        <div className="flex flex-col gap-3 border-b border-[#2A303A] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
              {selectedDayISO
                ? `Workouts for ${formatFriendlyDate(selectedDayISO, todayISO)}`
                : 'Workout Log & Schedule'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-[#121417] p-1 border border-[#2A303A]">
              {(['all', 'planned', 'completed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#A0AAB8] hover:text-[#F4F6F8]'
                  }`}
                >
                  {st === 'all' ? 'All' : st}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by workout type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | WorkoutType)}
              className="rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-1.5 text-xs font-medium text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
            >
              {WORKOUT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t === 'all' ? 'All types' : t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="divide-y divide-[#2A303A]">
          {filteredWorkouts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <p className="text-sm font-medium text-[#F4F6F8]">No workouts found</p>
              <p className="mt-1 text-xs text-[#A0AAB8]">
                Log a training session and verify it with your camera to earn XP.
              </p>
              <button
                type="button"
                onClick={onOpenNewWorkoutModal}
                className="mt-4 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Log Workout
              </button>
            </div>
          ) : (
            filteredWorkouts.map((wo) => (
              <div
                key={wo.id}
                className="group flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-[#20242B]/70 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onRequestToggleWorkout(wo)}
                      aria-label={
                        wo.status === 'completed'
                          ? `Mark "${wo.title}" as planned`
                          : `Verify "${wo.title}" with camera`
                      }
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                        wo.status === 'completed'
                          ? 'border-[#1B5E46] bg-[#0E2C22] text-[#52F29D]'
                          : 'border-[#3A4250] bg-[#121417] hover:border-[#3B82F6]'
                      }`}
                    >
                      {wo.status === 'completed' && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    </button>
                    <p className="text-sm font-semibold text-[#F4F6F8]">{wo.title}</p>
                  </div>

                  <p className="mt-1 pl-8 text-xs text-[#A0AAB8] tabular-nums">
                    <span className="text-[#F4F6F8] font-medium">
                      {formatFriendlyDate(wo.date, todayISO)}
                    </span>
                    {wo.scheduledTime ? ` · ${wo.scheduledTime}` : ''}
                    {` · ${wo.type}`}
                    {` · ${wo.durationMinutes} min`}
                    {wo.distanceKm ? ` · ${wo.distanceKm} km` : ''}
                    {wo.calories ? ` · ${wo.calories} kcal` : ''}
                    {` · ${wo.intensity}`}
                    <span aria-hidden="true"> · </span>
                    <span
                      className={
                        wo.status === 'completed' ? 'text-[#52F29D] font-medium' : 'text-[#60A5FA]'
                      }
                    >
                      {wo.status === 'completed' ? 'Completed' : 'Planned'}
                    </span>
                    {wo.status === 'completed' && wo.verification?.verifiedWithCamera && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <button
                          type="button"
                          onClick={() => onViewWorkoutProof(wo)}
                          className="inline-flex items-center gap-1 text-[#52F29D] hover:underline cursor-pointer"
                        >
                          <Camera className="h-3 w-3" aria-hidden="true" />
                          <span>View proof</span>
                        </button>
                      </>
                    )}
                  </p>

                  {wo.exercises && wo.exercises.length > 0 && (
                    <div className="mt-2 pl-8 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#A0AAB8] tabular-nums">
                      {wo.exercises.map((ex, i) => (
                        <span key={i}>
                          {ex.name}
                          {ex.sets ? ` ${ex.sets}×${ex.reps ?? ''}` : ''}
                          {ex.weightKg ? ` (${ex.weightKg} kg)` : ''}
                        </span>
                      ))}
                    </div>
                  )}

                  {wo.notes && (
                    <p className="mt-1.5 pl-8 text-xs text-[#A0AAB8] leading-relaxed">{wo.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 pl-8 sm:pl-0 shrink-0">
                  {wo.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => onRequestToggleWorkout(wo)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#1B5E46] bg-[#0E2C22] px-2.5 py-1 text-xs font-medium text-[#52F29D] hover:bg-[#143D2F] whitespace-nowrap cursor-pointer"
                    >
                      <Camera className="h-3 w-3" aria-hidden="true" />
                      <span>Verify</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditWorkout(wo)}
                    aria-label={`Edit ${wo.title}`}
                    className="rounded-md p-1.5 text-[#717B8A] hover:bg-[#20242B] hover:text-[#F4F6F8] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteWorkout(wo.id)}
                    aria-label={`Delete ${wo.title}`}
                    className="rounded-md p-1.5 text-[#717B8A] hover:bg-[#20242B] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
