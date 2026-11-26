import { LogOut, Plus } from 'lucide-react';
import type { ActiveTab } from '../types';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  activeTab: ActiveTab;
  userName: string;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenNewEntry: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'chat', label: 'AI Chat' },
];

export function TopBar({
  activeTab,
  userName,
  onSelectTab,
  onOpenNewEntry,
  onLogout,
}: TopBarProps) {
  return (
    <header className="border-b border-[#2A303A] bg-[#191C21]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Brand Wordmark + Uploaded Logo */}
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6] rounded-md cursor-pointer"
        >
          <BrandLogo size="sm" />
          <span className="font-display text-lg font-bold tracking-tight text-[#F4F6F8]">
            Striv
          </span>
        </button>

        {/* Zone 2: Primary Text Navigation Tabs (Desktop) */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6] rounded-sm ${
                  isActive
                    ? 'text-[#F4F6F8]'
                    : 'text-[#A0AAB8] hover:text-[#F4F6F8]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#3B82F6]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action & Account Sign Out */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onLogout}
            title={`Signed in as ${userName}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A303A] bg-[#20242B] px-3 py-2 text-xs font-medium text-[#A0AAB8] transition-colors hover:text-[#F4F6F8] hover:border-[#3A4250] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Log out</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewEntry}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Entry</span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Row */}
      <nav
        aria-label="Mobile Primary"
        className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-[#2A303A] px-4 py-2 sm:px-6"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive ? 'text-[#F4F6F8]' : 'text-[#A0AAB8] hover:text-[#F4F6F8]'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-2 h-[2px] bg-[#3B82F6]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
