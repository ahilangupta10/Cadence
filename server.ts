import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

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
  todayISO: string;
  tomorrowISO: string;
  currentTime: string;
  weekdayName: string;
  tasks: TaskInput[];
  workouts: WorkoutInput[];
  goals: GoalsInput;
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

  return `You are Cadence, a calm, minimalist personal productivity and fitness assistant embedded in the user's daily todo and fitness tracker.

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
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

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: buildPlannerSystemPrompt(body.context),
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach Gemini right now.';
      console.error('Gemini /api/chat error:', err);
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadence server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
