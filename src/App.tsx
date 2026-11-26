import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AiChatTab } from './components/AiChatTab';
import { AuthScreen } from './components/AuthScreen';
import { BrandLogo } from './components/BrandLogo';
import { CameraVerifyModal, type CameraVerifyTarget } from './components/CameraVerifyModal';
import { FitnessTab } from './components/FitnessTab';
import { LeaderboardTab } from './components/LeaderboardTab';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OverviewTab } from './components/OverviewTab';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuickAddModal, type ModalEntryMode } from './components/QuickAddModal';
import { TasksTab } from './components/TasksTab';
import { TopBar } from './components/TopBar';
import { XpVerificationPopup } from './components/XpVerificationPopup';
import {
  INITIAL_GOALS,
  createInitialTasks,
  createInitialWorkouts,
} from './data/initialData';
import type {
  ActiveTab,
  AuthUser,
  ChatMessage,
  FitnessGoals,
  LeaderboardEntry,
  Task,
  TaskCategory,
  TaskPriority,
  UserProfile,
  VerificationProof,
  Workout,
  XpPopupNotification,
} from './types';
import { calculateXPBreakdown, evaluateAchievements } from './utils/xp';

const OFFLINE_USER_KEY = 'striv_offline_profile_v1';

function userStorageKey(userId: string, slice: string): string {
  return `striv_${userId}_${slice}_v1`;
}

function loadUserSlice<T>(userId: string, slice: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(userStorageKey(userId, slice));
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function saveUserSlice(userId: string, slice: string, value: unknown): void {
  try {
    localStorage.setItem(userStorageKey(userId, slice), JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [goals, setGoals] = useState<FitnessGoals>(INITIAL_GOALS);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [challengers, setChallengers] = useState<LeaderboardEntry[]>([]);
  const [workspaceLoaded, setWorkspaceLoaded] = useState(false);

  const [serverEntries, setServerEntries] = useState<LeaderboardEntry[]>([]);
  const [isSyncingLeaderboard, setIsSyncingLeaderboard] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);

  // Modals & Popups
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ModalEntryMode>('task');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);

  const [verifyTarget, setVerifyTarget] = useState<CameraVerifyTarget | null>(null);
  const [xpPopup, setXpPopup] = useState<XpPopupNotification | null>(null);

  const syncTimerRef = useRef<number | null>(null);

  const buildAuthHeaders = useCallback(
    (includeJson = false): Record<string, string> => {
      const headers: Record<string, string> = {
        'X-Requested-With': 'StrivApp',
      };
      if (includeJson) {
        headers['Content-Type'] = 'application/json';
      }
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      return headers;
    },
    [authToken]
  );

  // Hydrate session on mount
  useEffect(() => {
    let active = true;
    const bootstrapAuth = async () => {
      try {
        const res = await fetch('/api/auth/me', {
          headers: { 'X-Requested-With': 'StrivApp' },
        });
        if (!active) return;
        if (res.ok) {
          const data = (await res.json()) as { user?: AuthUser };
          if (data.user) {
            setAuthUser(data.user);
            try {
              localStorage.setItem(OFFLINE_USER_KEY, JSON.stringify(data.user));
            } catch {
              // ignore
            }
          }
        } else {
          try {
            localStorage.removeItem(OFFLINE_USER_KEY);
          } catch {
            // ignore
          }
        }
      } catch {
        // Network offline fallback for installed PWA
        if (!active) return;
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          try {
            const raw = localStorage.getItem(OFFLINE_USER_KEY);
            if (raw) {
              setAuthUser(JSON.parse(raw) as AuthUser);
            }
          } catch {
            // ignore
          }
        }
      } finally {
        if (active) setAuthChecking(false);
      }
    };
    void bootstrapAuth();
    return () => {
      active = false;
    };
  }, []);

  // Load user's workspace data once authenticated
  useEffect(() => {
    if (!authUser) {
      setWorkspaceLoaded(false);
      return;
    }

    let active = true;
    const uid = authUser.id;

    // Immediate local hydration
    const localTasks = loadUserSlice(uid, 'tasks', createInitialTasks);
    const localWorkouts = loadUserSlice(uid, 'workouts', createInitialWorkouts);
    const localGoals = loadUserSlice(uid, 'goals', () => INITIAL_GOALS);
    const localChat = loadUserSlice(uid, 'chat', () => [] as ChatMessage[]);
    const localChallengers = loadUserSlice(uid, 'challengers', () => [] as LeaderboardEntry[]);

    setTasks(localTasks);
    setWorkouts(localWorkouts);
    setGoals(localGoals);
    setChatMessages(localChat);
    setChallengers(localChallengers);

    const fetchRemoteWorkspace = async () => {
      try {
        const res = await fetch('/api/user/data', {
          headers: buildAuthHeaders(false),
        });
        if (!active || !res.ok) {
          if (active) setWorkspaceLoaded(true);
          return;
        }
        const json = (await res.json()) as {
          data?: {
            tasks?: Task[];
            workouts?: Workout[];
            goals?: FitnessGoals;
            challengers?: LeaderboardEntry[];
          } | null;
        };
        if (json.data) {
          if (Array.isArray(json.data.tasks)) setTasks(json.data.tasks);
          if (Array.isArray(json.data.workouts)) setWorkouts(json.data.workouts);
          if (json.data.goals) setGoals(json.data.goals);
          if (Array.isArray(json.data.challengers)) setChallengers(json.data.challengers);
        }
      } catch {
        // offline - local hydration already applied
      } finally {
        if (active) setWorkspaceLoaded(true);
      }
    };

    void fetchRemoteWorkspace();

    return () => {
      active = false;
    };
  }, [authUser, buildAuthHeaders]);

  // Persist user slices to localStorage & server
  useEffect(() => {
    if (!authUser || !workspaceLoaded) return;
    saveUserSlice(authUser.id, 'tasks', tasks);
    saveUserSlice(authUser.id, 'workouts', workouts);
    saveUserSlice(authUser.id, 'goals', goals);
    saveUserSlice(authUser.id, 'challengers', challengers);

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = window.setTimeout(() => {
      void fetch('/api/user/data', {
        method: 'PUT',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({ tasks, workouts, goals, challengers }),
      }).catch(() => {});
    }, 350);

    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [authUser, workspaceLoaded, tasks, workouts, goals, challengers, buildAuthHeaders]);

  useEffect(() => {
    if (!authUser || !workspaceLoaded) return;
    saveUserSlice(authUser.id, 'chat', chatMessages);
  }, [authUser, workspaceLoaded, chatMessages]);

  const fetchServerLeaderboard = useCallback(async () => {
    try {
      const res = await fetch('/api/leaderboard');
      if (!res.ok) return;
      const data = (await res.json()) as { entries?: LeaderboardEntry[] };
      if (Array.isArray(data.entries)) {
        setServerEntries(data.entries);
      }
    } catch {
      // offline or unreachable
    }
  }, []);

  useEffect(() => {
    if (authUser) {
      void fetchServerLeaderboard();
    }
  }, [authUser, fetchServerLeaderboard]);

  const xpBreakdown = useMemo(
    () => calculateXPBreakdown(tasks, workouts, goals),
    [tasks, workouts, goals]
  );

  const achievements = useMemo(
    () => evaluateAchievements(tasks, workouts, goals, xpBreakdown),
    [tasks, workouts, goals, xpBreakdown]
  );

  const userProfile: UserProfile = useMemo(
    () => ({
      id: authUser?.id ?? '',
      name: authUser?.name ?? 'You',
      region: authUser?.region ?? '',
      country: authUser?.country ?? '',
    }),
    [authUser]
  );

  const handleAuthSuccess = (user: AuthUser, token: string) => {
    setAuthToken(token);
    setAuthUser(user);
    setActiveTab('overview');
    try {
      localStorage.setItem(OFFLINE_USER_KEY, JSON.stringify(user));
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: buildAuthHeaders(false),
      });
    } catch {
      // ignore
    }
    try {
      localStorage.removeItem(OFFLINE_USER_KEY);
    } catch {
      // ignore
    }
    setAuthUser(null);
    setAuthToken(null);
    setTasks([]);
    setWorkouts([]);
    setGoals(INITIAL_GOALS);
    setChatMessages([]);
    setChallengers([]);
    setWorkspaceLoaded(false);
    setXpPopup(null);
  };

  const handleUpdateProfile = async (patch: Partial<UserProfile>) => {
    if (!authUser) return;
    const updated: AuthUser = {
      ...authUser,
      name: patch.name ?? authUser.name,
      region: patch.region ?? authUser.region,
      country: patch.country ?? authUser.country,
    };
    setAuthUser(updated);
    try {
      localStorage.setItem(OFFLINE_USER_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    try {
      await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: buildAuthHeaders(true),
        body: JSON.stringify(patch),
      });
    } catch {
      // offline
    }
  };

  const handlePublishToServer = async () => {
    if (!authUser) return;
    setIsSyncingLeaderboard(true);
    setSyncNotice(null);
    try {
      const res = await fetch('/api/leaderboard', {
        method: 'POST',
        headers: buildAuthHeaders(true),
        body: JSON.stringify({
          name: authUser.name || 'You',
          region: authUser.region,
          country: authUser.country,
          xp: xpBreakdown.totalXp,
          level: xpBreakdown.level,
          levelTitle: xpBreakdown.levelTitle,
          tasksCompleted: xpBreakdown.tasksCompleted,
          workoutMinutes: xpBreakdown.workoutMinutes,
          streakDays: xpBreakdown.streakDays,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || 'Failed to publish score.');
      }
      const data = (await res.json()) as { entries?: LeaderboardEntry[] };
      if (Array.isArray(data.entries)) {
        setServerEntries(data.entries);
      }
      setSyncNotice('Score published to the Striv leaderboard.');
    } catch (err: unknown) {
      setSyncNotice(
        err instanceof Error ? err.message : 'Unable to reach leaderboard server.'
      );
    } finally {
      setIsSyncingLeaderboard(false);
    }
  };

  const openNewEntryModal = (mode: ModalEntryMode = 'task') => {
    setEditingTask(null);
    setEditingWorkout(null);
    setModalMode(mode);
    setModalOpen(true);
  };

  const handleRequestToggleTask = (task: Task) => {
    if (task.completed) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, completed: false, completedAt: undefined, verification: undefined }
            : t
        )
      );
      return;
    }

    setVerifyTarget({
      type: 'task',
      id: task.id,
      title: task.title,
      subtitle: `${task.category} · ${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority`,
    });
  };

  const handleViewTaskProof = (task: Task) => {
    if (!task.verification) return;
    setVerifyTarget({
      type: 'task',
      id: task.id,
      title: task.title,
      subtitle: `${task.category} · Completed`,
      existingProof: task.verification,
    });
  };

  const handleRequestToggleWorkout = (workout: Workout) => {
    if (workout.status === 'completed') {
      setWorkouts((prev) =>
        prev.map((w) =>
          w.id === workout.id ? { ...w, status: 'planned', verification: undefined } : w
        )
      );
      return;
    }

    setVerifyTarget({
      type: 'workout',
      id: workout.id,
      title: workout.title,
      subtitle: `${workout.type} · ${workout.durationMinutes} min · ${workout.intensity}`,
    });
  };

  const handleViewWorkoutProof = (workout: Workout) => {
    if (!workout.verification) return;
    setVerifyTarget({
      type: 'workout',
      id: workout.id,
      title: workout.title,
      subtitle: `${workout.type} · ${workout.durationMinutes} min`,
      existingProof: workout.verification,
    });
  };

  const handleConfirmVerification = (target: CameraVerifyTarget, proof: VerificationProof) => {
    const prevTotalXp = xpBreakdown.totalXp;

    if (target.type === 'task') {
      const targetTask = tasks.find((t) => t.id === target.id);
      const nextTasks = tasks.map((t) =>
        t.id === target.id
          ? {
              ...t,
              completed: true,
              completedAt: proof.verifiedAt,
              verification: proof,
            }
          : t
      );
      setTasks(nextTasks);

      const nextBreakdown = calculateXPBreakdown(nextTasks, workouts, goals);
      const fallbackItemXp =
        25 +
        (targetTask?.priority === 'high' ? 15 : targetTask?.priority === 'medium' ? 5 : 0);
      const earned = Math.max(fallbackItemXp, nextBreakdown.totalXp - prevTotalXp);

      setXpPopup({
        id: `xp-${Date.now()}`,
        userName: authUser?.name || 'You',
        xpEarned: earned,
        itemTitle: target.title,
        itemType: 'task',
        totalXp: nextBreakdown.totalXp,
        level: nextBreakdown.level,
      });
    } else {
      const targetWo = workouts.find((w) => w.id === target.id);
      const nextWorkouts = workouts.map((w) =>
        w.id === target.id
          ? {
              ...w,
              status: 'completed' as const,
              verification: proof,
            }
          : w
      );
      setWorkouts(nextWorkouts);

      const nextBreakdown = calculateXPBreakdown(tasks, nextWorkouts, goals);
      const fallbackItemXp =
        40 +
        (targetWo?.durationMinutes ?? 30) +
        (targetWo?.intensity === 'Vigorous' ? 30 : targetWo?.intensity === 'Moderate' ? 15 : 5);
      const earned = Math.max(fallbackItemXp, nextBreakdown.totalXp - prevTotalXp);

      setXpPopup({
        id: `xp-${Date.now()}`,
        userName: authUser?.name || 'You',
        xpEarned: earned,
        itemTitle: target.title,
        itemType: 'workout',
        totalXp: nextBreakdown.totalXp,
        level: nextBreakdown.level,
      });
    }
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

  const handleSaveWorkout = (
    workoutData: Omit<Workout, 'id'>,
    existingId?: string,
    requiresCameraVerify?: boolean
  ) => {
    let savedId = existingId;
    if (existingId) {
      setWorkouts((prev) =>
        prev.map((w) => (w.id === existingId ? { ...w, ...workoutData } : w))
      );
    } else {
      savedId = `wo-${Date.now()}`;
      const created: Workout = {
        ...workoutData,
        id: savedId,
      };
      setWorkouts((prev) => [created, ...prev]);
    }

    if (requiresCameraVerify && savedId) {
      setVerifyTarget({
        type: 'workout',
        id: savedId,
        title: workoutData.title,
        subtitle: `${workoutData.type} · ${workoutData.durationMinutes} min · ${workoutData.intensity}`,
      });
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

  const handleAddChallenger = (
    entry: Omit<LeaderboardEntry, 'id' | 'updatedAt'>
  ) => {
    const newEntry: LeaderboardEntry = {
      ...entry,
      id: `challenger-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    setChallengers((prev) => [...prev, newEntry]);
  };

  const handleRemoveChallenger = (id: string) => {
    setChallengers((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAskAiPrompt = (prompt: string) => {
    setPendingAiPrompt(prompt);
    setActiveTab('chat');
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#121417] text-[#F4F6F8] flex flex-col items-center justify-center gap-4 px-4">
        <BrandLogo size="lg" />
        <div className="text-center">
          <p className="font-display text-lg font-bold tracking-tight">Striv</p>
          <p className="mt-0.5 text-xs text-[#52F29D]">Progress is a lifestyle.</p>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen bg-[#121417] text-[#F4F6F8]">
      <TopBar
        activeTab={activeTab}
        userName={authUser.name}
        onSelectTab={setActiveTab}
        onOpenNewEntry={() =>
          openNewEntryModal(activeTab === 'fitness' ? 'workout' : 'task')
        }
        onLogout={() => void handleLogout()}
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <PWAInstallButton />

        {activeTab === 'overview' && (
          <OverviewTab
            userName={authUser.name}
            tasks={tasks}
            workouts={workouts}
            goals={goals}
            xpLevel={xpBreakdown.level}
            xpLevelTitle={xpBreakdown.levelTitle}
            totalXp={xpBreakdown.totalXp}
            onRequestToggleTask={handleRequestToggleTask}
            onViewTaskProof={handleViewTaskProof}
            onQuickAddTask={(title, dueDate) =>
              handleQuickCreateTask(title, dueDate, 'medium', 'Work')
            }
            onEditTask={(task) => {
              setEditingWorkout(null);
              setEditingTask(task);
              setModalOpen(true);
            }}
            onDeleteTask={handleDeleteTask}
            onRequestToggleWorkout={handleRequestToggleWorkout}
            onEditWorkout={(wo) => {
              setEditingTask(null);
              setEditingWorkout(wo);
              setModalOpen(true);
            }}
            onOpenNewWorkoutModal={() => openNewEntryModal('workout')}
            onOpenNewTaskModal={() => openNewEntryModal('task')}
            onAddWater={handleAddWater}
            onAddSteps={handleAddSteps}
            onNavigateTab={setActiveTab}
            onAskAiPrompt={handleAskAiPrompt}
          />
        )}

        {activeTab === 'tasks' && (
          <TasksTab
            tasks={tasks}
            onRequestToggleTask={handleRequestToggleTask}
            onViewTaskProof={handleViewTaskProof}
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
            onRequestToggleWorkout={handleRequestToggleWorkout}
            onViewWorkoutProof={handleViewWorkoutProof}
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

        {activeTab === 'leaderboard' && (
          <LeaderboardTab
            profile={userProfile}
            xp={xpBreakdown}
            achievements={achievements}
            challengers={challengers}
            serverEntries={serverEntries}
            isSyncing={isSyncingLeaderboard}
            syncNotice={syncNotice}
            onUpdateProfile={(patch) => void handleUpdateProfile(patch)}
            onAddChallenger={handleAddChallenger}
            onRemoveChallenger={handleRemoveChallenger}
            onPublishToServer={() => void handlePublishToServer()}
            onRefreshServer={() => void fetchServerLeaderboard()}
          />
        )}

        {activeTab === 'chat' && (
          <AiChatTab
            authToken={authToken}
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

      <OfflineIndicator />

      <XpVerificationPopup
        notification={xpPopup}
        onDismiss={() => setXpPopup(null)}
      />

      <CameraVerifyModal
        target={verifyTarget}
        onClose={() => setVerifyTarget(null)}
        onConfirmVerification={handleConfirmVerification}
      />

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
