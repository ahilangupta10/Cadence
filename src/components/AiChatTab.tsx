import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, Copy, RotateCcw } from 'lucide-react';
import type { ChatMessage, FitnessGoals, Task, Workout } from '../types';
import {
  formatFriendlyDate,
  getCurrentTimeHHMM,
  getTodayISO,
  getTomorrowISO,
  getWeekDatesMonToSun,
} from '../utils/date';
import { MarkdownMessage } from './MarkdownMessage';

interface AiChatTabProps {
  authToken: string | null;
  tasks: Task[];
  workouts: Workout[];
  goals: FitnessGoals;
  messages: ChatMessage[];
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
  onUpdateMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onClearChat: () => void;
}

const STARTER_PROMPTS = [
  'What does my upcoming day look like?',
  'Help me time-block my remaining tasks around today’s workout',
  'How is my weekly workout volume trending against my targets?',
  'Are there any scheduling conflicts or recovery notes for tomorrow?',
];

export function AiChatTab({
  authToken,
  tasks,
  workouts,
  goals,
  messages,
  pendingPrompt,
  onConsumePendingPrompt,
  onUpdateMessages,
  onClearChat,
}: AiChatTabProps) {
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const todayISO = getTodayISO();
  const tomorrowISO = getTomorrowISO();
  const weekISOSet = new Set(getWeekDatesMonToSun(todayISO).map((d) => d.iso));

  const todayOpenTasks = tasks.filter((t) => t.dueDate === todayISO && !t.completed);
  const todayDoneTasks = tasks.filter((t) => t.dueDate === todayISO && t.completed);
  const tomorrowTasks = tasks.filter((t) => t.dueDate === tomorrowISO && !t.completed);
  const todayWorkouts = workouts.filter((w) => w.date === todayISO);
  const tomorrowWorkouts = workouts.filter((w) => w.date === tomorrowISO);
  const weeklyCompletedMinutes = workouts
    .filter((w) => w.status === 'completed' && weekISOSet.has(w.date))
    .reduce((sum, w) => sum + w.durationMinutes, 0);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    const now = new Date();
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: trimmed,
      createdAt: now.toISOString(),
    };

    const assistantId = `msg-${Date.now()}-m`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'model',
      content: '',
      createdAt: now.toISOString(),
    };

    const historyForServer = [...messages, userMsg]
      .filter((m) => !m.error && m.content.trim().length > 0)
      .map((m) => ({ role: m.role, content: m.content }));

    onUpdateMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
    setInput('');
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StrivApp',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          messages: historyForServer,
          context: {
            todayISO,
            tomorrowISO,
            currentTime: getCurrentTimeHHMM(now),
            weekdayName: now.toLocaleDateString('en-US', { weekday: 'long' }),
            tasks,
            workouts,
            goals,
          },
        }),
      });

      if (!response.ok) {
        let errMessage = `Request failed (${response.status})`;
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson.error) errMessage = errJson.error;
        } catch {
          // ignore parse failure
        }
        throw new Error(errMessage);
      }

      if (!response.body) {
        throw new Error('No response stream returned from server.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const eventChunk of events) {
          const lines = eventChunk.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const payloadStr = line.slice(6).trim();
            if (!payloadStr) continue;

            const parsed = JSON.parse(payloadStr) as {
              text?: string;
              done?: boolean;
              error?: string;
            };

            if (parsed.error) {
              throw new Error(parsed.error);
            }

            if (parsed.text) {
              onUpdateMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: m.content + parsed.text } : m
                )
              );
            }
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const errText =
        err instanceof Error ? err.message : 'Unable to reach the assistant right now.';
      onUpdateMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: errText,
                error: true,
              }
            : m
        )
      );
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  useEffect(() => {
    if (pendingPrompt && !isStreaming) {
      const promptToSend = pendingPrompt;
      onConsumePendingPrompt();
      void sendMessage(promptToSend);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Main Chat Pane */}
      <section className="flex flex-col rounded-xl border border-[#2A303A] bg-[#191C21] lg:col-span-8 h-[calc(100vh-170px)] min-h-[540px] max-h-[760px]">
        <div className="flex items-center justify-between border-b border-[#2A303A] px-6 py-4">
          <div>
            <h1 className="font-display text-base font-semibold text-[#F4F6F8]">
              Striv AI Planner
            </h1>
            <p className="text-xs text-[#A0AAB8]">
              Ask about your tasks, workout schedule, or upcoming day.
            </p>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              disabled={isStreaming}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A303A] bg-[#20242B] px-3 py-1.5 text-xs font-medium text-[#A0AAB8] transition-colors hover:text-[#F4F6F8] disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New chat</span>
            </button>
          )}
        </div>

        {/* Message Scroll Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col justify-center max-w-xl mx-auto">
              <h2 className="font-display text-lg font-semibold text-[#F4F6F8]">
                Ready when you are
              </h2>
              <p className="mt-1.5 text-sm text-[#A0AAB8] leading-relaxed">
                I have your current tasks, workout log, and tomorrow&apos;s schedule in view. Ask a question or pick a prompt below.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-xl border border-[#2A303A] bg-[#121417] p-3.5 text-left text-xs font-medium text-[#F4F6F8] leading-relaxed transition-colors hover:border-[#3B82F6] hover:bg-[#20242B] cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#2563EB] px-4 py-2.5 text-sm text-white leading-relaxed">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="group relative max-w-[92%] space-y-2">
                      {msg.error ? (
                        <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-200">
                          <p className="font-medium">Unable to generate response</p>
                          <p className="mt-1 leading-relaxed">{msg.content}</p>
                          {!isStreaming && (
                            <button
                              type="button"
                              onClick={() => {
                                const msgIdx = messages.findIndex((m) => m.id === msg.id);
                                const prevUser = [...messages]
                                  .slice(0, msgIdx)
                                  .reverse()
                                  .find((m) => m.role === 'user');
                                if (!prevUser) return;
                                onUpdateMessages((prev) =>
                                  prev.filter((m) => m.id !== msg.id && m.id !== prevUser.id)
                                );
                                void sendMessage(prevUser.content);
                              }}
                              className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-red-400/40 bg-[#191C21] px-2.5 py-1 text-xs font-medium text-red-200 hover:bg-red-950/60 cursor-pointer"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>Retry</span>
                            </button>
                          )}
                        </div>
                      ) : msg.content.length === 0 && isStreaming ? (
                        <div className="py-1 text-xs text-[#A0AAB8]">Thinking...</div>
                      ) : (
                        <div className="py-0.5">
                          <MarkdownMessage content={msg.content} />
                        </div>
                      )}

                      {!msg.error && msg.content.length > 0 && !isStreaming && (
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#717B8A] hover:text-[#F4F6F8] cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3 w-3 text-[#52F29D]" />
                              <span className="text-[#52F29D]">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Input Composer */}
        <div className="border-t border-[#2A303A] p-4">
          <div className="flex items-end gap-2 rounded-xl border border-[#2A303A] bg-[#121417] p-2 focus-within:border-[#3B82F6] transition-colors">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your tasks, workouts, or tomorrow's plan..."
              className="max-h-32 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:outline-none"
            />
            <button
              type="button"
              disabled={!input.trim() || isStreaming}
              onClick={() => void sendMessage(input)}
              aria-label="Send message"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white transition-colors hover:bg-[#1D4ED8] disabled:bg-[#2A303A] disabled:text-[#717B8A] cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Right Context Summary */}
      <aside className="rounded-xl border border-[#2A303A] bg-[#191C21] lg:col-span-4">
        <div className="border-b border-[#2A303A] px-5 py-4">
          <h2 className="font-display text-sm font-semibold text-[#F4F6F8]">
            Live Schedule Context
          </h2>
          <p className="mt-0.5 text-xs text-[#A0AAB8]">
            Automatically shared with each message.
          </p>
        </div>

        <div className="divide-y divide-[#2A303A] text-xs">
          <div className="px-5 py-4">
            <div className="flex items-center justify-between text-[#A0AAB8]">
              <span className="font-medium text-[#F4F6F8]">Today</span>
              <span className="font-mono tabular-nums">{todayISO}</span>
            </div>
            <p className="mt-1.5 text-[#A0AAB8] tabular-nums">
              {todayOpenTasks.length} open · <span className="text-[#52F29D]">{todayDoneTasks.length} verified</span> tasks
            </p>
            {todayWorkouts.length > 0 && (
              <p className="mt-1 text-[#A0AAB8]">
                Workout: {todayWorkouts[0].title} ({todayWorkouts[0].status})
              </p>
            )}
          </div>

          <div className="px-5 py-4">
            <div className="flex items-center justify-between text-[#A0AAB8]">
              <span className="font-medium text-[#F4F6F8]">Upcoming Day</span>
              <span className="font-mono tabular-nums">{formatFriendlyDate(tomorrowISO, todayISO)}</span>
            </div>
            <p className="mt-1.5 text-[#A0AAB8] tabular-nums">
              {tomorrowTasks.length} scheduled {tomorrowTasks.length === 1 ? 'task' : 'tasks'}
            </p>
            {tomorrowWorkouts.length > 0 && (
              <p className="mt-1 text-[#60A5FA]">
                Workout: {tomorrowWorkouts[0].title} ({tomorrowWorkouts[0].durationMinutes}m)
              </p>
            )}
          </div>

          <div className="px-5 py-4">
            <p className="font-medium text-[#F4F6F8]">Weekly Fitness Progress</p>
            <p className="mt-1.5 text-[#A0AAB8] tabular-nums">
              {weeklyCompletedMinutes} / {goals.weeklyMinutesTarget} active min
            </p>
            <p className="mt-1 text-[#A0AAB8] tabular-nums">
              Hydration: {goals.waterLoggedTodayMl} ml · Steps: {goals.dailyStepsToday.toLocaleString()}
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
