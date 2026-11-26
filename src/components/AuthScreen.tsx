import { useState } from 'react';
import { ArrowRight, Camera, Eye, EyeOff, Sparkles, Trophy } from 'lucide-react';
import type { AuthUser } from '../types';
import { BrandLogo } from './BrandLogo';

interface AuthScreenProps {
  onAuthSuccess: (user: AuthUser, token: string) => void;
}

type AuthMode = 'signup' | 'login';

export function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [region, setRegion] = useState('');
  const [country, setCountry] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const payload =
        mode === 'signup'
          ? { name, email, password, region, country }
          : { email, password };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'StrivApp',
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        user?: AuthUser;
        token?: string;
        error?: string;
      };

      if (!response.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Authentication failed. Please try again.');
      }

      onAuthSuccess(data.user, data.token);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to connect right now. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121417] text-[#F4F6F8] flex flex-col justify-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
        {/* Left Editorial Brand & Mechanism Column */}
        <section className="lg:col-span-6 space-y-8">
          <div className="flex items-center gap-4">
            <BrandLogo size="lg" />
            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-[#F4F6F8]">
                Striv
              </h1>
              <p className="text-sm font-medium text-[#52F29D]">
                Progress is a lifestyle.
              </p>
            </div>
          </div>

          <div className="space-y-3 max-w-lg">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F4F6F8] text-balance">
              Verify your effort, build momentum, and own every day.
            </h2>
            <p className="text-sm leading-relaxed text-[#A0AAB8]">
              Striv pairs your daily priorities and workouts with live camera verification, transparent XP progression, and an AI planner grounded in your real schedule.
            </p>
          </div>

          <div className="divide-y divide-[#2A303A] rounded-xl border border-[#2A303A] bg-[#191C21]">
            <div className="flex items-start gap-3.5 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0E2C22] border border-[#1B5E46] text-[#52F29D]">
                <Camera className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#F4F6F8]">
                  Camera-Verified Completion
                </p>
                <p className="mt-0.5 text-xs text-[#A0AAB8] leading-relaxed">
                  Record a quick video clip right from your desktop or Android camera to verify tasks and training sessions.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#172554] border border-[#2563EB]/40 text-[#60A5FA]">
                <Trophy className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#F4F6F8]">
                  Instant XP & Live Rankings
                </p>
                <p className="mt-0.5 text-xs text-[#A0AAB8] leading-relaxed">
                  Earn XP for every verified task, workout minute, and active streak across global, national, and regional boards.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#20242B] border border-[#2A303A] text-[#F4F6F8]">
                <Sparkles className="h-4 w-4 text-[#52F29D]" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#F4F6F8]">
                  AI Schedule Briefing
                </p>
                <p className="mt-0.5 text-xs text-[#A0AAB8] leading-relaxed">
                  Time-block tasks around training sessions and review recovery cues for tomorrow.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Sign Up / Log In Card */}
        <section className="lg:col-span-6">
          <div className="rounded-2xl border border-[#2A303A] bg-[#191C21] p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#2A303A]">
              <div className="flex items-center gap-3">
                <BrandLogo size="sm" />
                <div>
                  <p className="font-display text-base font-semibold text-[#F4F6F8]">
                    {mode === 'signup' ? 'Create your Striv account' : 'Welcome back to Striv'}
                  </p>
                  <p className="text-xs text-[#A0AAB8]">Progress is a lifestyle.</p>
                </div>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-[#121417] p-1 border border-[#2A303A]">
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg(null);
                }}
                className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#A0AAB8] hover:text-[#F4F6F8]'
                }`}
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                }}
                className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#A0AAB8] hover:text-[#F4F6F8]'
                }`}
              >
                Log In
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Alex Morgan"
                    className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3.5 py-2.5 text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3.5 py-2.5 text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                    className="w-full rounded-lg border border-[#2A303A] bg-[#121417] py-2.5 pl-3.5 pr-10 text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#717B8A] hover:text-[#F4F6F8] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === 'signup' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="auth-region" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                      City / Region (optional)
                    </label>
                    <input
                      id="auth-region"
                      type="text"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      placeholder="e.g., Bengaluru"
                      className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3.5 py-2.5 text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-country" className="block text-xs font-medium text-[#A0AAB8] mb-1.5">
                      Country (optional)
                    </label>
                    <input
                      id="auth-country"
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="e.g., India"
                      className="w-full rounded-lg border border-[#2A303A] bg-[#121417] px-3.5 py-2.5 text-sm text-[#F4F6F8] placeholder:text-[#717B8A] focus:border-[#3B82F6] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {isSubmitting
                    ? mode === 'signup'
                      ? 'Creating account...'
                      : 'Signing in...'
                    : mode === 'signup'
                      ? 'Create Account & Enter Dashboard'
                      : 'Log In to Dashboard'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
