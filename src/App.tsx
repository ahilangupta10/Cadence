import { useEffect, useState } from 'react';
import { AiChatTab } from './components/AiChatTab';
import { FitnessTab } from './components/FitnessTab';
import { OverviewTab } from './components/OverviewTab';
import { QuickAddModal, type ModalEntryMode } from './components/QuickAddModal';
import { TasksTab } from './components/TasksTab';
import { TopBar } from './components/TopBar';
import {
  INITIAL_GOALS,
  createInitialTasks,
  createInitialWorkouts,
} from './data/initialData';
import type {
  ActiveTab,
  ChatMessage,
  FitnessGoals,
  Task,
  TaskCategory,
  TaskPriority,
  Workout,
} from './types';

const STORAGE_KEYS = {
  tasks: 'cadence_tasks_v1',
  workouts: 'cadence_workouts_v1',
  goals: 'cadence_goals_v1',
  chat: 'cadence_chat_v1',
};

function loadFromStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');

  const [tasks, setTasks] = useState<Task[]>(() =>
    loadFromStorage(STORAGE_KEYS.tasks, createInitialTasks)
  );
  const [workouts, setWorkouts] = useState<Workout[]>(() =>
    loadFromStorage(STORAGE_KEYS.workouts, createInitialWorkouts)
  );
  const [goals, setGoals] = useState<FitnessGoals>(() =>
    loadFromStorage(STORAGE_KEYS.goals, () => INITIAL_GOALS)
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    loadFromStorage(STORAGE_KEYS.chat, () => [])
  );

  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ModalEntryMode>('task');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
    } catch {
      // ignore storage quota errors
    }
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.workouts, JSON.stringify(workouts));
    } catch {
      // ignore storage quota errors
    }
  }, [workouts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.goals, JSON.stringify(goals));
    } catch {
      // ignore storage quota errors
    }
  }, [goals]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.chat, JSON.stringify(chatMessages));
    } catch {
      // ignore storage quota errors
    }
  }, [chatMessages]);

  const openNewEntryModal = (mode: ModalEntryMode = 'task') => {
    setEditingTask(null);
    setEditingWorkout(null);
    setModalMode(mode);
    setModalOpen(true);
  };

  const handleToggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? new Date().toISOString() : undefined,
            }
          : t
      )
    );
  };

  const handleQuickCreateTask = (
    title: string,
    dueDate: string,
    priority: TaskPriority = 'medium',
    category: TaskCategory = 'Work'
  ) => {
    const newTask: Task = {
      id: `task-${Date.now()}`,
      title,
      dueDate,
      priority,
      category,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [newTask, ...prev]);
  };

  const handleSaveTask = (
    taskData: Omit<Task, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (existingId) {
      setTasks((prev) =>
        prev.map((t) => (t.id === existingId ? { ...t, ...taskData } : t))
      );
    } else {
      const created: Task = {
        ...taskData,
        id: `task-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => [created, ...prev]);
    }
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleClearCompletedTasks = () => {
    setTasks((prev) => prev.filter((t) => !t.completed));
  };

  const handleToggleWorkoutStatus = (id: string) => {
    setWorkouts((prev) =>
      prev.map((w) =>
        w.id === id
          ? { ...w, status: w.status === 'completed' ? 'planned' : 'completed' }
          : w
      )
    );
  };

  const handleSaveWorkout = (
    workoutData: Omit<Workout, 'id'>,
    existingId?: string
  ) => {
    if (existingId) {
      setWorkouts((prev) =>
        prev.map((w) => (w.id === existingId ? { ...w, ...workoutData } : w))
      );
    } else {
      const created: Workout = {
        ...workoutData,
        id: `wo-${Date.now()}`,
      };
      setWorkouts((prev) => [created, ...prev]);
    }
  };

  const handleDeleteWorkout = (id: string) => {
    setWorkouts((prev) => prev.filter((w) => w.id !== id));
  };

  const handleAddWater = (deltaMl: number) => {
    setGoals((prev) => ({
      ...prev,
      waterLoggedTodayMl: Math.max(0, prev.waterLoggedTodayMl + deltaMl),
    }));
  };

  const handleAddSteps = (deltaSteps: number) => {
    setGoals((prev) => ({
      ...prev,
      dailyStepsToday: Math.max(0, prev.dailyStepsToday + deltaSteps),
    }));
  };

  const handleUpdateTargets = (patch: Partial<FitnessGoals>) => {
    setGoals((prev) => ({ ...prev, ...patch }));
  };

  const handleAskAiPrompt = (prompt: string) => {
    setPendingAiPrompt(prompt);
    setActiveTab('chat');
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenNewEntry={() =>
          openNewEntryModal(activeTab === 'fitness' ? 'workout' : 'task')
        }
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {activeTab === 'overview' && (
          <OverviewTab
            tasks={tasks}
            workouts={workouts}
            goals={goals}
            onToggleTask={handleToggleTask}
            onQuickAddTask={(title, dueDate) =>
              handleQuickCreateTask(title, dueDate, 'medium', 'Work')
            }
            onEditTask={(task) => {
              setEditingWorkout(null);
              setEditingTask(task);
              setModalOpen(true);
            }}
            onDeleteTask={handleDeleteTask}
            onToggleWorkoutStatus={handleToggleWorkoutStatus}
            onEditWorkout={(wo) => {
              setEditingTask(null);
              setEditingWorkout(wo);
              setModalOpen(true);
            }}
            onAddWater={handleAddWater}
            onAddSteps={handleAddSteps}
            onNavigateTab={setActiveTab}
            onAskAiPrompt={handleAskAiPrompt}
          />
        )}

        {activeTab === 'tasks' && (
          <TasksTab
            tasks={tasks}
            onToggleTask={handleToggleTask}
            onQuickCreateTask={handleQuickCreateTask}
            onEditTask={(task) => {
              setEditingWorkout(null);
              setEditingTask(task);
              setModalOpen(true);
            }}
            onDeleteTask={handleDeleteTask}
            onClearCompleted={handleClearCompletedTasks}
            onOpenNewTaskModal={() => openNewEntryModal('task')}
          />
        )}

        {activeTab === 'fitness' && (
          <FitnessTab
            workouts={workouts}
            goals={goals}
            onToggleWorkoutStatus={handleToggleWorkoutStatus}
            onEditWorkout={(wo) => {
              setEditingTask(null);
              setEditingWorkout(wo);
              setModalOpen(true);
            }}
            onDeleteWorkout={handleDeleteWorkout}
            onOpenNewWorkoutModal={() => openNewEntryModal('workout')}
            onAddWater={handleAddWater}
            onAddSteps={handleAddSteps}
            onUpdateTargets={handleUpdateTargets}
          />
        )}

        {activeTab === 'chat' && (
          <AiChatTab
            tasks={tasks}
            workouts={workouts}
            goals={goals}
            messages={chatMessages}
            pendingPrompt={pendingAiPrompt}
            onConsumePendingPrompt={() => setPendingAiPrompt(null)}
            onUpdateMessages={setChatMessages}
            onClearChat={() => setChatMessages([])}
          />
        )}
      </main>

      <QuickAddModal
        isOpen={modalOpen}
        initialMode={modalMode}
        editingTask={editingTask}
        editingWorkout={editingWorkout}
        onClose={() => {
          setModalOpen(false);
          setEditingTask(null);
          setEditingWorkout(null);
        }}
        onSaveTask={handleSaveTask}
        onSaveWorkout={handleSaveWorkout}
      />
    </div>
  );
}
