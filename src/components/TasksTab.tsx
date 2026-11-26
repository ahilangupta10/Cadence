import { useMemo, useState } from 'react';
import { Camera, Check, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Task, TaskCategory, TaskPriority } from '../types';
import { formatFriendlyDate, getTodayISO, getTomorrowISO } from '../utils/date';

type DateScope = 'all' | 'today' | 'tomorrow' | 'upcoming' | 'completed';

interface TasksTabProps {
  tasks: Task[];
  onRequestToggleTask: (task: Task) => void;
  onViewTaskProof: (task: Task) => void;
  onQuickCreateTask: (
    title: string,
    dueDate: string,
    priority: TaskPriority,
    category: TaskCategory
  ) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onClearCompleted: () => void;
  onOpenNewTaskModal: () => void;
}

const SCOPES: { id: DateScope; label: string }[] = [
  { id: 'all', label: 'All Open' },
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
];

export function TasksTab({
  tasks,
  onRequestToggleTask,
  onViewTaskProof,
  onQuickCreateTask,
  onEditTask,
  onDeleteTask,
  onClearCompleted,
  onOpenNewTaskModal,
}: TasksTabProps) {
  const [scope, setScope] = useState<DateScope>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskCategory>('all');

  // Inline composer state
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(getTodayISO());
  const [newPriority, setNewPriority] = useState<TaskPriority>('medium');
  const [newCategory, setNewCategory] = useState<TaskCategory>('Work');

  const todayISO = getTodayISO();
  const tomorrowISO = getTomorrowISO();

  const completedCount = tasks.filter((t) => t.completed).length;

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return tasks
      .filter((t) => {
        if (scope === 'completed') return t.completed;
        if (scope === 'all' && t.completed) return false;
        if (scope === 'today' && t.dueDate !== todayISO) return false;
        if (scope === 'tomorrow' && t.dueDate !== tomorrowISO) return false;
        if (scope === 'upcoming' && (t.dueDate <= todayISO || t.completed)) return false;

        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;

        if (q) {
          const hay = `${t.title} ${t.notes ?? ''} ${t.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        return (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99');
      });
  }, [tasks, scope, categoryFilter, searchQuery, todayISO, tomorrowISO]);

  const handleInlineAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onQuickCreateTask(trimmed, newDate, newPriority, newCategory);
    setNewTitle('');
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F4F6F8]">
            Tasks
          </h1>
          <p className="mt-1 text-sm text-[#A0AAB8] tabular-nums">
            {tasks.filter((t) => !t.completed).length} open across today and upcoming days
            <span aria-hidden="true"> · </span>
            <span className="text-[#52F29D]">{completedCount} verified</span>
          </p>
        </div>

        {completedCount > 0 && (
          <button
            type="button"
            onClick={onClearCompleted}
            className="self-start rounded-lg border border-[#2A303A] bg-[#191C21] px-3 py-1.5 text-xs font-medium text-[#A0AAB8] transition-colors hover:bg-[#20242B] hover:text-[#F4F6F8] cursor-pointer"
          >
            Clear completed ({completedCount})
          </button>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#191C21] p-1 border border-[#2A303A]">
          {SCOPES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setScope(s.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scope === s.id
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#A0AAB8] hover:text-[#F4F6F8]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#717B8A]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              className="w-full rounded-lg border border-[#2A303A] bg-[#191C21] py-1.5 pl-8 pr-3 text-xs text-[#F4F6F8] placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | TaskCategory)}
            className="rounded-lg border border-[#2A303A] bg-[#191C21] px-3 py-1.5 text-xs font-medium text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
          >
            <option value="all">All categories</option>
            <option value="Work">Work</option>
            <option value="Personal">Personal</option>
            <option value="Health">Health</option>
            <option value="Errands">Errands</option>
          </select>
        </div>
      </div>

      {/* Main Task Container */}
      <div className="rounded-xl border border-[#2A303A] bg-[#191C21]">
        {/* Inline Task Composer */}
        <form
          onSubmit={handleInlineAdd}
          className="flex flex-col gap-2.5 border-b border-[#2A303A] p-4 sm:flex-row sm:items-center"
        >
          <div className="flex flex-1 items-center gap-2.5">
            <Plus className="h-4 w-4 shrink-0 text-[#717B8A]" aria-hidden="true" />
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Add a task (press Enter to save)..."
              className="w-full bg-transparent text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              type="date"
              aria-label="Due date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="rounded-md border border-[#2A303A] bg-[#121417] px-2.5 py-1 text-xs text-[#F4F6F8] tabular-nums focus:border-[#3B82F6] focus:outline-none"
            />
            <select
              aria-label="Category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as TaskCategory)}
              className="rounded-md border border-[#2A303A] bg-[#121417] px-2.5 py-1 text-xs text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
            >
              <option value="Work">Work</option>
              <option value="Personal">Personal</option>
              <option value="Health">Health</option>
              <option value="Errands">Errands</option>
            </select>
            <select
              aria-label="Priority"
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
              className="rounded-md border border-[#2A303A] bg-[#121417] px-2.5 py-1 text-xs text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <button
              type="submit"
              className="rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Add Task
            </button>
          </div>
        </form>

        {/* Task List */}
        <div className="divide-y divide-[#2A303A]">
          {filteredTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <p className="text-sm font-medium text-[#F4F6F8]">No tasks match this view</p>
              <p className="mt-1 text-xs text-[#A0AAB8]">
                Try switching filters or add a new task for today or tomorrow.
              </p>
              <button
                type="button"
                onClick={onOpenNewTaskModal}
                className="mt-4 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Create Task
              </button>
            </div>
          ) : (
            filteredTasks.map((task) => {
              const isOverdue = !task.completed && task.dueDate < todayISO;
              return (
                <div
                  key={task.id}
                  className="group flex items-start justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#20242B]/70"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => onRequestToggleTask(task)}
                      aria-label={
                        task.completed
                          ? `Mark "${task.title}" incomplete`
                          : `Verify "${task.title}" with camera`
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
                        className={`text-sm font-medium ${
                          task.completed ? 'text-[#717B8A] line-through' : 'text-[#F4F6F8]'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.notes && (
                        <p className="mt-0.5 text-xs text-[#A0AAB8] line-clamp-1">{task.notes}</p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#A0AAB8] tabular-nums">
                        <span className={isOverdue ? 'font-medium text-red-400' : 'text-[#F4F6F8]'}>
                          {formatFriendlyDate(task.dueDate, todayISO)}
                          {isOverdue ? ' (Overdue)' : ''}
                        </span>
                        {task.dueTime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{task.dueTime}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === 'high' && !task.completed
                              ? 'font-medium text-amber-400'
                              : undefined
                          }
                        >
                          {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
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
                              <span>View proof</span>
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
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
