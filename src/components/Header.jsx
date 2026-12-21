// SmartSpend AI - Header Component

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Bell, Menu, WalletCards, Plus, LogOut } from 'lucide-react';
import useAuth from '../context/useAuth';

export default function Header({ onMenuClick, onOpenAddModal }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [imageError, setImageError] = useState(false);

  const userName = user?.name || 'User';
  const userEmail = user?.email || '';
  const avatarLetter = userName.charAt(0).toUpperCase();
  const safeAvatarUrl =
    typeof user?.profilePicture === 'string' && /^https?:\/\//i.test(user.profilePicture)
      ? user.profilePicture
      : '';
  const showProfileImage = Boolean(safeAvatarUrl && !imageError);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 lg:hidden"
          aria-label="Toggle navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 lg:hidden">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <WalletCards className="h-4 w-4" />
          </div>
          <span className="text-base font-bold text-slate-900">SmartSpend AI</span>
        </div>

        <div className="relative hidden w-72 md:block lg:w-80">
          <label htmlFor="search-transactions" className="sr-only">
            Search transactions
          </label>
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <Search className="h-4 w-4" />
          </div>
          <input
            id="search-transactions"
            type="search"
            placeholder="Search transactions..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-4 pl-9 text-sm text-slate-800 placeholder-slate-400 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        {onOpenAddModal && (
          <button
            type="button"
            onClick={onOpenAddModal}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 hover:text-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
            aria-label="Quick add transaction"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Quick Add</span>
          </button>
        )}

        <button
          type="button"
          className="relative flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-indigo-600 ring-2 ring-white" />
        </button>

        <div className="h-6 w-px bg-slate-200" />

        {user && (
          <div className="flex items-center gap-2.5 pl-1">
            <div className="flex items-center gap-2.5">
              {showProfileImage ? (
                <img
                  key={safeAvatarUrl}
                  src={safeAvatarUrl}
                  alt={userName}
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover shadow-xs"
                />
              ) : (
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 font-semibold text-white shadow-xs"
                  aria-hidden="true"
                >
                  {avatarLetter}
                </div>
              )}
              <div className="hidden text-left sm:block max-w-[160px] lg:max-w-[200px]">
                <div className="truncate text-sm font-semibold text-slate-800 leading-tight">
                  {userName}
                </div>
                <div className="truncate text-[11px] font-medium text-slate-400">
                  {userEmail}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus:ring-2 focus:ring-rose-500 transition-colors"
              title="Log out"
              aria-label="Log out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
