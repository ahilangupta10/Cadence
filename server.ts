import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const STORE_PATH = '/tmp/striv-store.json';
const SESSION_COOKIE_NAME = 'striv_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface IncomingChatMessage {
  role: 'user' | 'model';
  content: string;
}

interface TaskInput {
  id: string;
  title: string;
  notes?: string;
  dueDate: string;
  dueTime?: string;
  priority: string;
  category: string;
  estimatedMinutes?: number;
  completed: boolean;
}

interface WorkoutExerciseInput {
  name: string;
  sets?: number;
  reps?: string;
  weightKg?: number;
}

interface WorkoutInput {
  id: string;
  title: string;
  type: string;
  date: string;
  scheduledTime?: string;
  durationMinutes: number;
  distanceKm?: number;
  calories?: number;
  intensity: string;
  exercises?: WorkoutExerciseInput[];
  notes?: string;
  status: string;
}

interface GoalsInput {
  weeklyWorkoutTarget: number;
  weeklyMinutesTarget: number;
  dailyStepsTarget: number;
  dailyStepsToday: number;
  dailyWaterTargetMl: number;
  waterLoggedTodayMl: number;
}

interface PlannerContextInput {
  userName?: string;
  todayISO: string;
  tomorrowISO: string;
  currentTime: string;
  weekdayName: string;
  tasks: TaskInput[];
  workouts: WorkoutInput[];
  goals: GoalsInput;
}

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  region: string;
  country: string;
  createdAt: string;
}

interface PublicUser {
  id: string;
  name: string;
  email: string;
  region: string;
  country: string;
  createdAt: string;
}

interface UserWorkspaceData {
  tasks: unknown[];
  workouts: unknown[];
  goals: GoalsInput;
  challengers: unknown[];
}

interface ServerLeaderboardEntry {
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
}

interface PersistedStore {
  users: StoredUser[];
  userData: Record<string, UserWorkspaceData>;
  leaderboard: ServerLeaderboardEntry[];
}

function toPublicUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    region: u.region,
    country: u.country,
    createdAt: u.createdAt,
  };
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function signSessionToken(userId: string): string {
  const payload = {
    sub: userId,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!decoded.sub || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return decoded.sub;
  } catch {
    return null;
  }
}

function parseCookies(headerValue: string | undefined): Record<string, string> {
  if (!headerValue) return {};
  const result: Record<string, string> = {};
  for (const part of headerValue.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string' && xfProto.split(',')[0].trim() === 'https') {
    return true;
  }
  return req.secure;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = isHttpsRequest(req);
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function buildPlannerSystemPrompt(ctx: PlannerContextInput): string {
  const formatTask = (t: TaskInput) => {
    const status = t.completed ? 'DONE' : 'OPEN';
    const time = t.dueTime ? ` at ${t.dueTime}` : '';
    const est = t.estimatedMinutes ? ` (~${t.estimatedMinutes}m)` : '';
    const notes = t.notes ? ` — Notes: ${t.notes}` : '';
    return `- [${status}] ${t.title} (${t.dueDate}${time}, ${t.category}, ${t.priority} priority${est})${notes}`;
  };

  const formatWorkout = (w: WorkoutInput) => {
    const time = w.scheduledTime ? ` at ${w.scheduledTime}` : '';
    const dist = w.distanceKm ? `, ${w.distanceKm} km` : '';
    const cal = w.calories ? `, ${w.calories} kcal` : '';
    const ex =
      w.exercises && w.exercises.length > 0
        ? ` | Exercises: ${w.exercises
            .map((e) => `${e.name}${e.sets ? ` ${e.sets}x${e.reps ?? ''}` : ''}${e.weightKg ? ` @ ${e.weightKg}kg` : ''}`)
            .join(', ')}`
        : '';
    const notes = w.notes ? ` — Notes: ${w.notes}` : '';
    return `- [${w.status.toUpperCase()}] ${w.title} (${w.type}, ${w.date}${time}, ${w.durationMinutes} min, ${w.intensity}${dist}${cal})${ex}${notes}`;
  };

  const todayTasks = ctx.tasks.filter((t) => t.dueDate === ctx.todayISO);
  const tomorrowTasks = ctx.tasks.filter((t) => t.dueDate === ctx.tomorrowISO);
  const otherTasks = ctx.tasks.filter(
    (t) => t.dueDate !== ctx.todayISO && t.dueDate !== ctx.tomorrowISO
  );

  const todayWorkouts = ctx.workouts.filter((w) => w.date === ctx.todayISO);
  const tomorrowWorkouts = ctx.workouts.filter((w) => w.date === ctx.tomorrowISO);
  const otherWorkouts = ctx.workouts.filter(
    (w) => w.date !== ctx.todayISO && w.date !== ctx.tomorrowISO
  );

  return `You are Striv, a calm, focused personal productivity and fitness assistant embedded in the user's Striv tracker ("Progress is a lifestyle.").
${ctx.userName ? `Active member: ${ctx.userName}` : ''}

Current local context:
- Today: ${ctx.weekdayName}, ${ctx.todayISO} (current local time: ${ctx.currentTime})
- Tomorrow (the upcoming day): ${ctx.tomorrowISO}

Daily & Weekly Fitness Snapshot:
- Weekly session target: ${ctx.goals.weeklyWorkoutTarget} sessions
- Weekly active minutes target: ${ctx.goals.weeklyMinutesTarget} min
- Today's steps: ${ctx.goals.dailyStepsToday} / ${ctx.goals.dailyStepsTarget}
- Today's hydration: ${ctx.goals.waterLoggedTodayMl} / ${ctx.goals.dailyWaterTargetMl} ml

TODAY'S TASKS (${todayTasks.length}):
${todayTasks.length > 0 ? todayTasks.map(formatTask).join('\n') : '- None scheduled'}

TOMORROW'S TASKS (${tomorrowTasks.length}):
${tomorrowTasks.length > 0 ? tomorrowTasks.map(formatTask).join('\n') : '- None scheduled'}

OTHER TASKS (${otherTasks.length}):
${otherTasks.length > 0 ? otherTasks.map(formatTask).join('\n') : '- None'}

TODAY'S WORKOUTS (${todayWorkouts.length}):
${todayWorkouts.length > 0 ? todayWorkouts.map(formatWorkout).join('\n') : '- None'}

TOMORROW'S WORKOUTS (${tomorrowWorkouts.length}):
${tomorrowWorkouts.length > 0 ? tomorrowWorkouts.map(formatWorkout).join('\n') : '- None'}

RECENT / OTHER WORKOUTS (${otherWorkouts.length}):
${otherWorkouts.length > 0 ? otherWorkouts.map(formatWorkout).join('\n') : '- None'}

Guidelines:
1. Ground every answer strictly in the user's real tasks, workouts, times, and targets shown above. Never invent tasks or workouts that are not listed.
2. When asked about the "upcoming day", focus primarily on tomorrow (${ctx.tomorrowISO}), while noting any uncompleted tasks from today (${ctx.todayISO}) that might carry over and how tonight's or tomorrow's training impacts recovery or scheduling.
3. Keep responses concise, structured, and easy to scan: use short paragraphs, crisp bullet lists, and exact times/durations when suggesting time blocks.
4. Highlight potential scheduling overlaps, tight transitions (e.g., workout right before or after an errand/meeting), or recovery considerations objectively.
5. Maintain a warm, calm, practical tone—no hype, no filler.`;
}

function loadStore(): {
  usersById: Map<string, StoredUser>;
  userIdByEmail: Map<string, string>;
  userDataById: Map<string, UserWorkspaceData>;
  leaderboard: Map<string, ServerLeaderboardEntry>;
} {
  const usersById = new Map<string, StoredUser>();
  const userIdByEmail = new Map<string, string>();
  const userDataById = new Map<string, UserWorkspaceData>();
  const leaderboard = new Map<string, ServerLeaderboardEntry>();

  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedStore>;
      if (Array.isArray(parsed.users)) {
        for (const u of parsed.users) {
          if (u && typeof u.id === 'string' && typeof u.email === 'string') {
            usersById.set(u.id, u);
            userIdByEmail.set(u.email.toLowerCase(), u.id);
          }
        }
      }
      if (parsed.userData && typeof parsed.userData === 'object') {
        for (const [uid, data] of Object.entries(parsed.userData)) {
          if (data && typeof data === 'object') {
            userDataById.set(uid, data);
          }
        }
      }
      if (Array.isArray(parsed.leaderboard)) {
        for (const entry of parsed.leaderboard) {
          if (entry && typeof entry.id === 'string') {
            leaderboard.set(entry.id, entry);
          }
        }
      }
    }
  } catch (err) {
    console.warn('Could not load persisted store; starting fresh:', err);
  }

  return { usersById, userIdByEmail, userDataById, leaderboard };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  const store = loadStore();

  const persistStore = () => {
    try {
      const payload: PersistedStore = {
        users: Array.from(store.usersById.values()),
        userData: Object.fromEntries(store.userDataById.entries()),
        leaderboard: Array.from(store.leaderboard.values()),
      };
      const tmpPath = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload), 'utf8');
      fs.renameSync(tmpPath, STORE_PATH);
    } catch (err) {
      console.warn('Failed to persist store:', err);
    }
  };

  const getSortedLeaderboard = (): ServerLeaderboardEntry[] =>
    Array.from(store.leaderboard.values()).sort(
      (a, b) =>
        b.xp - a.xp ||
        b.workoutMinutes - a.workoutMinutes ||
        b.tasksCompleted - a.tasksCompleted
    );

  interface AuthedRequest extends Request {
    authUser?: StoredUser;
    authViaCookie?: boolean;
  }

  const resolveAuth = (req: AuthedRequest): { user: StoredUser | null; viaCookie: boolean } => {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const userId = verifySessionToken(token);
      if (userId) {
        const user = store.usersById.get(userId) ?? null;
        if (user) return { user, viaCookie: false };
      }
    }

    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[SESSION_COOKIE_NAME];
    if (cookieToken) {
      const userId = verifySessionToken(cookieToken);
      if (userId) {
        const user = store.usersById.get(userId) ?? null;
        if (user) return { user, viaCookie: true };
      }
    }

    return { user: null, viaCookie: false };
  };

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const { user, viaCookie } = resolveAuth(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }

    const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
    if (viaCookie && isMutation) {
      const customHeader = req.headers['x-requested-with'];
      const origin = req.headers.origin;
      const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
      const originHost = (() => {
        if (!origin) return '';
        try {
          return new URL(origin).host;
        } catch {
          return '';
        }
      })();
      if (customHeader !== 'StrivApp' && (!originHost || originHost !== host)) {
        res.status(403).json({ error: 'Request origin check failed.' });
        return;
      }
    }

    req.authUser = user;
    req.authViaCookie = viaCookie;
    next();
  };

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // Authentication Routes (Pure JavaScript, no Firebase)
  app.post('/api/auth/signup', (req: Request, res: Response) => {
    const body = req.body as {
      name?: string;
      email?: string;
      password?: string;
      region?: string;
      country?: string;
    };

    const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 60) : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase().slice(0, 120) : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const region = typeof body?.region === 'string' ? body.region.trim().slice(0, 60) : '';
    const country = typeof body?.country === 'string' ? body.country.trim().slice(0, 60) : '';

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    if (store.userIdByEmail.has(email)) {
      res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
      return;
    }

    const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
    const newUser: StoredUser = {
      id,
      name,
      email,
      passwordHash: hashPassword(password),
      region,
      country,
      createdAt: new Date().toISOString(),
    };

    store.usersById.set(id, newUser);
    store.userIdByEmail.set(email, id);
    persistStore();

    const token = signSessionToken(id);
    setSessionCookie(req, res, token);
    res.status(201).json({ user: toPublicUser(newUser), token });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as { email?: string; password?: string };
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const userId = store.userIdByEmail.get(email);
    const user = userId ? store.usersById.get(userId) : undefined;
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(user.id);
    setSessionCookie(req, res, token);
    res.json({ user: toPublicUser(user), token });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req: AuthedRequest, res: Response) => {
    const { user } = resolveAuth(req);
    if (!user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as { name?: string; region?: string; country?: string };

    if (typeof body?.name === 'string' && body.name.trim().length >= 2) {
      user.name = body.name.trim().slice(0, 60);
    }
    if (typeof body?.region === 'string') {
      user.region = body.region.trim().slice(0, 60);
    }
    if (typeof body?.country === 'string') {
      user.country = body.country.trim().slice(0, 60);
    }

    store.usersById.set(user.id, user);

    const existingEntry = store.leaderboard.get(user.id);
    if (existingEntry) {
      store.leaderboard.set(user.id, {
        ...existingEntry,
        name: user.name,
        region: user.region,
        country: user.country,
        updatedAt: new Date().toISOString(),
      });
    }

    persistStore();
    res.json({ user: toPublicUser(user) });
  });

  // User Workspace Persistence (Tasks, Workouts, Goals, Local Challengers)
  app.get('/api/user/data', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const data = store.userDataById.get(user.id) ?? null;
    res.json({ data });
  });

  app.put('/api/user/data', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as Partial<UserWorkspaceData>;
    if (!body || !Array.isArray(body.tasks) || !Array.isArray(body.workouts) || !body.goals) {
      res.status(400).json({ error: 'Invalid workspace payload.' });
      return;
    }
    store.userDataById.set(user.id, {
      tasks: body.tasks,
      workouts: body.workouts,
      goals: body.goals,
      challengers: Array.isArray(body.challengers) ? body.challengers : [],
    });
    persistStore();
    res.json({ ok: true });
  });

  // Leaderboard Routes (Pure JavaScript, no Firebase)
  app.get('/api/leaderboard', (_req: Request, res: Response) => {
    res.json({ entries: getSortedLeaderboard() });
  });

  app.post('/api/leaderboard', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const payload = req.body as Partial<ServerLeaderboardEntry>;

    const toSafeInt = (val: unknown, max = 1_000_000) => {
      const n = typeof val === 'number' ? val : Number(val);
      if (!Number.isFinite(n) || n < 0) return 0;
      return Math.min(max, Math.floor(n));
    };

    const name =
      typeof payload?.name === 'string' && payload.name.trim()
        ? payload.name.trim().slice(0, 60)
        : user.name;

    const entry: ServerLeaderboardEntry = {
      id: user.id,
      name,
      region:
        typeof payload?.region === 'string' ? payload.region.trim().slice(0, 60) : user.region,
      country:
        typeof payload?.country === 'string' ? payload.country.trim().slice(0, 60) : user.country,
      xp: toSafeInt(payload?.xp, 10_000_000),
      level: Math.max(1, toSafeInt(payload?.level, 1000)),
      levelTitle:
        typeof payload?.levelTitle === 'string' && payload.levelTitle.trim()
          ? payload.levelTitle.trim().slice(0, 40)
          : 'Starter',
      tasksCompleted: toSafeInt(payload?.tasksCompleted, 100_000),
      workoutMinutes: toSafeInt(payload?.workoutMinutes, 1_000_000),
      streakDays: toSafeInt(payload?.streakDays, 10_000),
      updatedAt: new Date().toISOString(),
    };

    store.leaderboard.set(user.id, entry);
    persistStore();

    res.json({ entry, entries: getSortedLeaderboard() });
  });

  app.delete('/api/leaderboard/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id || id !== user.id) {
      res.status(403).json({ error: 'You can only remove your own leaderboard entry.' });
      return;
    }
    store.leaderboard.delete(id);
    persistStore();
    res.json({ entries: getSortedLeaderboard() });
  });

  // AI Chat Streaming Endpoint
  app.post('/api/chat', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      messages?: IncomingChatMessage[];
      context?: PlannerContextInput;
    };

    if (!body?.messages || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'At least one chat message is required.' });
      return;
    }

    if (!body.context || !body.context.todayISO) {
      res.status(400).json({ error: 'Planner context is required.' });
      return;
    }

    const contents = body.messages
      .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0)
      .slice(-16)
      .map((m) => ({
        role: m.role === 'model' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    if (contents.length === 0) {
      res.status(400).json({ error: 'Message content cannot be empty.' });
      return;
    }

    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    const isTransientGeminiError = (err: unknown): boolean => {
      const raw = err instanceof Error ? err.message : String(err ?? '');
      const status = (err as { status?: number; code?: number })?.status ??
        (err as { status?: number; code?: number })?.code;
      return (
        status === 503 ||
        status === 429 ||
        status === 500 ||
        /503|429|UNAVAILABLE|high demand|Service Unavailable|RESOURCE_EXHAUSTED|ECONNRESET|ETIMEDOUT/i.test(
          raw
        )
      );
    };

    const extractFriendlyErrorMessage = (err: unknown): string => {
      const raw = err instanceof Error ? err.message : String(err ?? '');
      if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED|403|401/i.test(raw)) {
        return 'The Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.';
      }
      if (/503|UNAVAILABLE|high demand|Service Unavailable/i.test(raw)) {
        return 'The AI service is temporarily experiencing high demand. Please retry in a few seconds.';
      }
      if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
        return 'Rate limit reached for the current Gemini API key. Please wait a moment or check your quota in Settings > Secrets.';
      }
      try {
        const outer = JSON.parse(raw) as { error?: { message?: string } };
        const innerMsg = outer?.error?.message;
        if (innerMsg) {
          try {
            const inner = JSON.parse(innerMsg) as { error?: { message?: string } };
            if (inner?.error?.message) return inner.error.message;
          } catch {
            return innerMsg;
          }
        }
      } catch {
        // not JSON
      }
      return raw || 'Unable to reach Gemini right now. Please try again.';
    };

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const attempts: { model: string; useLowThinking: boolean; delayBeforeMs: number }[] = [
      { model: 'gemini-4-hydrogen', useLowThinking: true, delayBeforeMs: 0 },
      { model: 'gemini-4-hydrogen', useLowThinking: true, delayBeforeMs: 900 },
      { model: 'gemini-3.1-flash-lite', useLowThinking: false, delayBeforeMs: 1400 },
    ];

    const systemInstruction = buildPlannerSystemPrompt({
      ...body.context,
      userName: req.authUser?.name,
    });
    let lastError: unknown = null;
    let emittedAnyChunk = false;

    for (const attempt of attempts) {
      if (attempt.delayBeforeMs > 0) {
        await sleep(attempt.delayBeforeMs);
      }

      try {
        const stream = await ai.models.generateContentStream({
          model: attempt.model,
          contents,
          config: {
            systemInstruction,
            ...(attempt.useLowThinking
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        });

        for await (const chunk of stream) {
          const text = chunk.text;
          if (text) {
            emittedAnyChunk = true;
            res.write(`data: ${JSON.stringify({ text })}\n\n`);
          }
        }

        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
        return;
      } catch (err: unknown) {
        lastError = err;
        console.warn(`Gemini attempt (${attempt.model}) failed:`, err instanceof Error ? err.message : err);
        if (emittedAnyChunk || !isTransientGeminiError(err)) {
          break;
        }
      }
    }

    const friendly = extractFriendlyErrorMessage(lastError);
    console.error('Gemini /api/chat error:', lastError);
    res.write(`data: ${JSON.stringify({ error: friendly })}\n\n`);
    res.end();
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Striv server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
