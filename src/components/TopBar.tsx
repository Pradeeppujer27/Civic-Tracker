import React from 'react';
import {
  Building2,
  Clock,
  LogIn,
  LogOut,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { AppUser } from '../services/civicLocalStore';

export type ActiveTab = 'explore' | 'map' | 'mine' | 'triage';

interface TopBarProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  onScrollToSection: (sectionId: string) => void;
  onQuickTrack: () => void;
  user: AppUser | null;
  isAdmin: boolean;
  onOpenAdminLogin: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onSignOut: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onChangeTab,
  onScrollToSection,
  onQuickTrack,
  user,
  isAdmin,
  onOpenAdminLogin,
  onOpenLogin,
  onOpenRegister,
  onSignOut,
}) => {
  const navLinkClass = (isActive: boolean) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
      isActive
        ? 'bg-blue-50 text-blue-700 font-semibold'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
    }`;

  return (
    <div id="top-portal">
      {/* Non-sticky Dark Civic Utility Strip (matches reference portal chrome) */}
      <div className="bg-[#0B1931] text-slate-200 border-b border-white/10 text-xs">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              <span>Official Citizen Grievance Redressal Portal</span>
            </span>
            <span className="hidden sm:inline text-slate-600" aria-hidden="true">
              |
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-300">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span>24x7 Digital Civic Support</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-slate-300 font-mono tabular-nums">
              <Phone className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span>Civic Helpline: <strong className="text-white">1902</strong></span>
            </span>
            <span className="hidden sm:inline text-slate-600" aria-hidden="true">
              |
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-300 font-mono tabular-nums">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
              <span>Emergency: <strong className="text-white">112</strong></span>
            </span>
            <span className="hidden md:inline text-slate-600" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              onClick={onQuickTrack}
              className="hidden md:inline-flex items-center gap-1 text-sky-300 hover:text-white font-medium transition-colors cursor-pointer"
            >
              <Search className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Quick Track</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Navigation Header */}
      <header className="sticky top-0 z-30 h-[56px] md:h-[64px] bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-4 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
        <div className="max-w-[1440px] w-full mx-auto flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          {/* Zone 1: Civic Tracker Brand Lockup */}
          <button
            type="button"
            onClick={() => {
              onChangeTab('explore');
              onScrollToSection('top-portal');
            }}
            className="flex items-center gap-2 sm:gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-blue-600 group-hover:bg-blue-700 transition-colors flex items-center justify-center text-white shadow-xs shrink-0">
              <Building2 className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
                Civic Tracker
              </span>
              <span className="text-[8px] sm:text-[9px] font-bold tracking-normal sm:tracking-wider uppercase text-blue-600 mt-0.5">
                Public Grievance System
              </span>
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => {
                onChangeTab('explore');
                onScrollToSection('top-portal');
              }}
              className={navLinkClass(activeTab === 'explore' || activeTab === 'map')}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeTab('explore');
                onScrollToSection('civic-workspace');
              }}
              className={navLinkClass(false)}
            >
              Live Map
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeTab('explore');
                onScrollToSection('services');
              }}
              className={navLinkClass(false)}
            >
              Services
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeTab('explore');
                onScrollToSection('how-it-works');
              }}
              className={navLinkClass(false)}
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('mine')}
              className={navLinkClass(activeTab === 'mine')}
            >
              My Reports
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('triage')}
              className={navLinkClass(activeTab === 'triage')}
            >
              {isAdmin ? 'Admin Dashboard' : 'Operations Queue'}
            </button>
          </nav>

          {/* Zone 3: Login & Register (or Signed-In Account) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                title={`Signed in as ${user.displayName || user.email}`}
              >
                {isAdmin && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase tracking-wide">
                    Admin
                  </span>
                )}
                <span className="max-w-[110px] sm:max-w-[160px] truncate">
                  {user.displayName || user.email || 'Account'}
                </span>
                <LogOut className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenAdminLogin}
                  aria-label="Admin Login"
                  title="Admin Login"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[40px] w-[38px] sm:w-auto sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-700 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Admin Login</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-medium text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Login</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Register</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>
    </div>
  );
};
