import { useMemo, useState } from 'react';
import { Award, Check, Download, Plus, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import type {
  AchievementBadge,
  LeaderboardEntry,
  LeaderboardScope,
  UserProfile,
  XPBreakdown,
} from '../types';
import {
  downloadAchievementCertificate,
  filterLeaderboardByScope,
  getLevelInfo,
  sortAndRankLeaderboard,
} from '../utils/xp';

interface LeaderboardTabProps {
  profile: UserProfile;
  xp: XPBreakdown;
  achievements: AchievementBadge[];
  challengers: LeaderboardEntry[];
  serverEntries: LeaderboardEntry[];
  isSyncing: boolean;
  syncNotice: string | null;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onAddChallenger: (entry: Omit<LeaderboardEntry, 'id' | 'updatedAt'>) => void;
  onRemoveChallenger: (id: string) => void;
  onPublishToServer: () => void;
  onRefreshServer: () => void;
}

const SCOPES: { id: LeaderboardScope; label: string }[] = [
  { id: 'global', label: 'Global' },
  { id: 'national', label: 'National' },
  { id: 'regional', label: 'Regional' },
];

export function LeaderboardTab({
  profile,
  xp,
  achievements,
  challengers,
  serverEntries,
  isSyncing,
  syncNotice,
  onUpdateProfile,
  onAddChallenger,
  onRemoveChallenger,
  onPublishToServer,
  onRefreshServer,
}: LeaderboardTabProps) {
  const [scope, setScope] = useState<LeaderboardScope>('global');
  const [editingProfile, setEditingProfile] = useState(false);
  const [showAddChallenger, setShowAddChallenger] = useState(false);

  // Profile form state
  const [draftName, setDraftName] = useState(profile.name);
  const [draftRegion, setDraftRegion] = useState(profile.region);
  const [draftCountry, setDraftCountry] = useState(profile.country);

  // Challenger form state
  const [chName, setChName] = useState('');
  const [chRegion, setChRegion] = useState(profile.region);
  const [chCountry, setChCountry] = useState(profile.country);
  const [chXp, setChXp] = useState('0');
  const [chMinutes, setChMinutes] = useState('0');
  const [chTasks, setChTasks] = useState('0');

  const currentUserEntry: LeaderboardEntry = useMemo(
    () => ({
      id: profile.id,
      name: profile.name || 'You',
      region: profile.region,
      country: profile.country,
      xp: xp.totalXp,
      level: xp.level,
      levelTitle: xp.levelTitle,
      tasksCompleted: xp.tasksCompleted,
      workoutMinutes: xp.workoutMinutes,
      streakDays: xp.streakDays,
      updatedAt: new Date().toISOString(),
      isCurrentUser: true,
    }),
    [profile, xp]
  );

  const rankedEntries = useMemo(() => {
    const merged = new Map<string, LeaderboardEntry>();

    for (const sEntry of serverEntries) {
      if (sEntry.id !== profile.id) {
        merged.set(sEntry.id, sEntry);
      }
    }
    for (const cEntry of challengers) {
      if (cEntry.id !== profile.id) {
        merged.set(cEntry.id, cEntry);
      }
    }
    merged.set(profile.id, currentUserEntry);

    const scoped = filterLeaderboardByScope(Array.from(merged.values()), scope, profile);
    return sortAndRankLeaderboard(scoped);
  }, [serverEntries, challengers, currentUserEntry, scope, profile]);

  const myRank = rankedEntries.find((e) => e.id === profile.id)?.rank ?? 1;
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      name: draftName.trim() || 'You',
      region: draftRegion.trim(),
      country: draftCountry.trim(),
    });
    setEditingProfile(false);
  };

  const handleCreateChallenger = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = chName.trim();
    if (!cleanName) return;

    const safeXp = Math.max(0, Math.floor(Number(chXp) || 0));
    const safeMin = Math.max(0, Math.floor(Number(chMinutes) || 0));
    const safeTasks = Math.max(0, Math.floor(Number(chTasks) || 0));
    const levelInfo = getLevelInfo(safeXp);

    onAddChallenger({
      name: cleanName,
      region: chRegion.trim(),
      country: chCountry.trim(),
      xp: safeXp,
      level: levelInfo.level,
      levelTitle: levelInfo.levelTitle,
      tasksCompleted: safeTasks,
      workoutMinutes: safeMin,
      streakDays: 0,
    });

    setChName('');
    setChXp('0');
    setChMinutes('0');
    setChTasks('0');
    setShowAddChallenger(false);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F4F6F8]">
            XP & Leaderboard
          </h1>
          <p className="mt-1 text-sm text-[#A0AAB8] tabular-nums">
            Level {xp.level} ({xp.levelTitle})
            <span aria-hidden="true"> · </span>
            <span className="text-[#52F29D] font-medium">
              {xp.totalXp.toLocaleString()} XP
            </span>{' '}
            earned from camera-verified tasks, workouts, and daily check-ins
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadAchievementCertificate(profile, xp)}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[#2A303A] bg-[#191C21] px-3.5 py-2 text-xs font-medium text-[#F4F6F8] transition-colors hover:border-[#3B82F6] hover:bg-[#20242B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
          <span>Download Certificate</span>
        </button>
      </section>

      {/* Level Progress & XP Breakdown */}
      <section className="rounded-xl border border-[#2A303A] bg-[#191C21]">
        <div className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-[#A0AAB8]">Current Standing</p>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="font-display text-2xl font-semibold text-[#F4F6F8] tabular-nums">
                  Level {xp.level} — {xp.levelTitle}
                </span>
                <span className="font-mono text-sm font-medium text-[#60A5FA] tabular-nums">
                  Rank #{myRank}
                </span>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <p className="font-mono text-xl font-semibold text-[#52F29D] tabular-nums">
                {xp.totalXp.toLocaleString()} XP
              </p>
              <p className="mt-0.5 font-mono text-xs text-[#A0AAB8] tabular-nums">
                {xp.currentLevelXp} / {xp.nextLevelXpRequired} XP to Level {xp.level + 1}
              </p>
            </div>
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#121417]">
            <div
              style={{ width: `${xp.progressPct}%` }}
              className="h-full rounded-full bg-[#52F29D] transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 divide-y divide-[#2A303A] border-t border-[#2A303A] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-6 py-4">
            <p className="text-xs text-[#A0AAB8]">Verified Tasks</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#F4F6F8] tabular-nums">
              +{xp.tasksXp} XP
            </p>
            <p className="mt-0.5 text-xs text-[#717B8A] tabular-nums">
              25 XP + priority bonus
            </p>
          </div>

          <div className="px-6 py-4">
            <p className="text-xs text-[#A0AAB8]">Workouts</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#F4F6F8] tabular-nums">
              +{xp.workoutsXp} XP
            </p>
            <p className="mt-0.5 text-xs text-[#717B8A] tabular-nums">
              40 XP + 1/min + intensity
            </p>
          </div>

          <div className="px-6 py-4">
            <p className="text-xs text-[#A0AAB8]">Steps & Hydration</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#F4F6F8] tabular-nums">
              +{xp.movementXp} XP
            </p>
            <p className="mt-0.5 text-xs text-[#717B8A] tabular-nums">
              10 XP per 1k steps / 500 ml
            </p>
          </div>

          <div className="px-6 py-4">
            <p className="text-xs text-[#A0AAB8]">Streaks & Goals</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#52F29D] tabular-nums">
              +{xp.bonusXp} XP
            </p>
            <p className="mt-0.5 text-xs text-[#717B8A] tabular-nums">
              {xp.streakDays}-day active streak
            </p>
          </div>
        </div>
      </section>

      {/* Leaderboard Section */}
      <section className="rounded-xl border border-[#2A303A] bg-[#191C21]">
        <div className="flex flex-col gap-4 border-b border-[#2A303A] px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
              Rankings
            </h2>
            <p className="mt-0.5 text-xs text-[#A0AAB8]">
              {profile.name}
              {profile.region || profile.country
                ? ` · ${[profile.region, profile.country].filter(Boolean).join(', ')}`
                : ' · Set your region and country to filter National and Regional rankings'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-[#121417] p-1 border border-[#2A303A]">
              {SCOPES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScope(s.id)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    scope === s.id
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#A0AAB8] hover:text-[#F4F6F8]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setDraftName(profile.name);
                setDraftRegion(profile.region);
                setDraftCountry(profile.country);
                setEditingProfile((v) => !v);
              }}
              className="rounded-lg border border-[#2A303A] bg-[#20242B] px-3 py-1.5 text-xs font-medium text-[#F4F6F8] hover:border-[#3B82F6] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {editingProfile ? 'Cancel' : 'Edit Profile'}
            </button>

            <button
              type="button"
              onClick={() => setShowAddChallenger((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A303A] bg-[#20242B] px-3 py-1.5 text-xs font-medium text-[#F4F6F8] hover:border-[#3B82F6] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Challenger</span>
            </button>

            <button
              type="button"
              disabled={isSyncing}
              onClick={onPublishToServer}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Publish Score</span>
            </button>
          </div>
        </div>

        {/* Inline Profile Editor */}
        {editingProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="grid grid-cols-1 gap-3 border-b border-[#2A303A] bg-[#121417]/70 px-6 py-4 sm:grid-cols-4 sm:items-end"
          >
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-[#A0AAB8] mb-1">
                Display name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-lg border border-[#2A303A] bg-[#191C21] px-3 py-1.5 text-xs text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prof-region" className="block text-xs font-medium text-[#A0AAB8] mb-1">
                City / Region
              </label>
              <input
                id="prof-region"
                type="text"
                value={draftRegion}
                onChange={(e) => setDraftRegion(e.target.value)}
                placeholder="e.g., Bengaluru"
                className="w-full rounded-lg border border-[#2A303A] bg-[#191C21] px-3 py-1.5 text-xs text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prof-country" className="block text-xs font-medium text-[#A0AAB8] mb-1">
                Country
              </label>
              <input
                id="prof-country"
                type="text"
                value={draftCountry}
                onChange={(e) => setDraftCountry(e.target.value)}
                placeholder="e.g., India"
                className="w-full rounded-lg border border-[#2A303A] bg-[#191C21] px-3 py-1.5 text-xs text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              Save Profile
            </button>
          </form>
        )}

        {/* Inline Add Challenger */}
        {showAddChallenger && (
          <form
            onSubmit={handleCreateChallenger}
            className="grid grid-cols-1 gap-3 border-b border-[#2A303A] bg-[#121417]/70 px-6 py-4 sm:grid-cols-7 sm:items-end"
          >
            <div className="sm:col-span-2">
              <label htmlFor="ch-name" className="block text-xs font-medium text-[#A0AAB8] mb-1">
                Friend / Challenger Name
              </label>
              <input
                id="ch-name"
                type="text"
                required
                value={chName}
                onChange={(e) => setChName(e.target.value)}
                placeholder="Name"
                className="w-full rounded-lg border border-[#2A303A] bg-[#191C21] px-3 py-1.5 text-xs text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ch-region" className="block text-xs font-medium text-[#A0AAB8] mb-1">
                Region
              </label>
              <input
                id="ch-region"
                type="text"
                value={chRegion}
                onChange={(e) => setChRegion(e.target.value)}
                placeholder="City"
                className="w-full rounded-lg border border-[#2A303A] bg-[#191C21] px-3 py-1.5 text-xs text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ch-country" className="block text-xs font-medium text-[#A0AAB8] mb-1">
                Country
              </label>
              <input
                id="ch-country"
                type="text"
                value={chCountry}
                onChange={(e) => setChCountry(e.target.value)}
                placeholder="Country"
                className="w-full rounded-lg border border-[#2A303A] bg-[#191C21] px-3 py-1.5 text-xs text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ch-xp" className="block text-xs font-medium text-[#A0AAB8] mb-1">
                XP
              </label>
              <input
                id="ch-xp"
                type="number"
                min={0}
                value={chXp}
                onChange={(e) => setChXp(e.target.value)}
                className="w-full rounded-lg border border-[#2A303A] bg-[#191C21] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ch-min" className="block text-xs font-medium text-[#A0AAB8] mb-1">
                Active Min
              </label>
              <input
                id="ch-min"
                type="number"
                min={0}
                value={chMinutes}
                onChange={(e) => setChMinutes(e.target.value)}
                className="w-full rounded-lg border border-[#2A303A] bg-[#191C21] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#F4F6F8] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </form>
        )}

        {syncNotice && (
          <div className="flex items-center justify-between border-b border-[#2A303A] bg-[#0E2C22]/60 px-6 py-2.5 text-xs text-[#52F29D]">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={onRefreshServer}
              className="font-medium text-[#F4F6F8] underline underline-offset-2 hover:text-[#60A5FA] cursor-pointer"
            >
              Refresh board
            </button>
          </div>
        )}

        {/* Leaderboard Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#2A303A] text-xs font-medium text-[#A0AAB8]">
                <th className="py-3 pl-6 pr-3 w-16">Rank</th>
                <th className="py-3 px-3">Participant</th>
                <th className="py-3 px-3">Location</th>
                <th className="py-3 px-3 text-right">Level</th>
                <th className="py-3 px-3 text-right">Tasks</th>
                <th className="py-3 px-3 text-right">Active Min</th>
                <th className="py-3 pl-3 pr-6 text-right">XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A303A] text-sm">
              {rankedEntries.map((entry) => {
                const isMe = entry.id === profile.id;
                const isLocalChallenger = challengers.some((c) => c.id === entry.id);

                return (
                  <tr
                    key={entry.id}
                    className={isMe ? 'bg-[#0E2C22]/40' : 'hover:bg-[#20242B]/60'}
                  >
                    <td className="py-3.5 pl-6 pr-3 font-mono text-xs font-semibold text-[#60A5FA] tabular-nums">
                      #{entry.rank}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#F4F6F8]">
                          {entry.name}
                          {isMe ? ' (You)' : ''}
                        </span>
                        {isLocalChallenger && !isMe && (
                          <button
                            type="button"
                            onClick={() => onRemoveChallenger(entry.id)}
                            aria-label={`Remove ${entry.name}`}
                            className="text-[#717B8A] hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-[#A0AAB8]">
                      {[entry.region, entry.country].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs text-[#A0AAB8] tabular-nums">
                      Lv. {entry.level} · {entry.levelTitle}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs text-[#F4F6F8] tabular-nums">
                      {entry.tasksCompleted}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs text-[#F4F6F8] tabular-nums">
                      {entry.workoutMinutes}m
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right font-mono text-sm font-semibold text-[#52F29D] tabular-nums">
                      {entry.xp.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {rankedEntries.length === 1 && (
          <div className="border-t border-[#2A303A] px-6 py-4 text-xs text-[#A0AAB8]">
            No other participants on this board yet. Publish your score to share with others on this server, or use Add Challenger to track friends and teammates locally.
          </div>
        )}
      </section>

      {/* Achievements Grid */}
      <section className="rounded-xl border border-[#2A303A] bg-[#191C21]">
        <div className="flex items-center justify-between border-b border-[#2A303A] px-6 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
              Achievements
            </h2>
            <p className="mt-0.5 text-xs text-[#A0AAB8] tabular-nums">
              {unlockedCount} of {achievements.length} milestones unlocked
            </p>
          </div>
          <Award className="h-4 w-4 text-[#52F29D]" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-1 divide-y divide-[#2A303A] sm:grid-cols-2 sm:divide-x lg:grid-cols-4">
          {achievements.map((badge) => {
            const pct = Math.min(100, Math.round((badge.current / Math.max(1, badge.target)) * 100));
            return (
              <div key={badge.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <p
                    className={`text-sm font-medium ${
                      badge.unlocked ? 'text-[#F4F6F8]' : 'text-[#A0AAB8]'
                    }`}
                  >
                    {badge.title}
                  </p>
                  {badge.unlocked && (
                    <Check className="h-4 w-4 shrink-0 text-[#52F29D]" strokeWidth={2.5} />
                  )}
                </div>
                <p className="mt-1 text-xs text-[#717B8A] leading-relaxed">
                  {badge.description}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs text-[#A0AAB8] tabular-nums">
                  <span className="font-mono">
                    {badge.current.toLocaleString()} / {badge.target.toLocaleString()}
                  </span>
                  <span className="font-mono text-[#52F29D]">+{badge.xpReward} XP</span>
                </div>
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#121417]">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full transition-all ${
                      badge.unlocked ? 'bg-[#52F29D]' : 'bg-[#3B82F6]'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
