import { ReactNode, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from '../sidebar/Sidebar';
import BrandLogo from '../BrandLogo';
import ThemeToggle from '../ThemeToggle';
import NotificationBell from '../notifications/NotificationBell';
import FloatingChatButton from '../chat/FloatingChatButton';
import ChatPanel from '../chat/ChatPanel';
import BroadcastBanner from '../BroadcastBanner';
import GlobalTaskSearch from './GlobalTaskSearch';
import SpeedBadge from './SpeedBadge';
import { useControlTowerPrefetch } from '../../hooks/useControlTowerPrefetch';

interface AppShellProps {
  header?: ReactNode;
  sidebar?: ReactNode;
  children?: ReactNode;
}

const AppShell = ({ header, sidebar, children }: AppShellProps) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  useControlTowerPrefetch();
  const Content = () => <>{children ?? <Outlet />}</>;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getUserInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  const isControlTower = location.pathname.startsWith('/workspace/executive');

  const isFullBleedWorkspace =
    !isControlTower &&
    (location.pathname === '/workspace' ||
      location.pathname.startsWith('/workspace/') ||
      location.pathname.startsWith('/notes'));

  const onWorkspace =
    location.pathname === '/workspace' ||
    location.pathname.startsWith('/workspace/');

  return (
    <div className="flex h-[100dvh] max-h-[100dvh] w-full max-w-[100vw] flex-col overflow-hidden bg-surface text-ink-primary transition-colors duration-fast">
      <header className="sticky top-0 z-40 w-full shrink-0 border-b border-border-subtle bg-surface-raised/80 backdrop-blur supports-[backdrop-filter]:bg-surface-raised/60 dark:bg-slate-900/80 pt-[env(safe-area-inset-top)]">
        {/* Row 1: menu + brand + actions (full width, no side gutter) */}
        <div className="flex w-full items-center gap-1.5 px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
          <div className="flex min-w-0 shrink items-center gap-1 sm:gap-2">
            <button
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink-secondary transition-colors duration-fast hover:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/30 lg:hidden"
              aria-label="Open menu"
              onClick={() => setIsMobileSidebarOpen(true)}
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="min-w-0 origin-left scale-[0.88] sm:scale-100">
              {header ?? <BrandLogo />}
            </div>
          </div>

          {/* Desktop/tablet: search sits in the top row */}
          <div className="hidden min-w-0 flex-1 sm:block">
            <GlobalTaskSearch />
          </div>

          {/* Broadcast Ticker — desktop only */}
          <div className="hidden min-w-0 max-w-xs shrink xl:block">
            <BroadcastBanner />
          </div>

          {/* User Profile Section */}
          <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2">
            <SpeedBadge />
            <NotificationBell />
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <div className="relative">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-1.5 rounded-lg p-1.5 text-body transition-colors duration-fast hover:bg-surface sm:gap-2 sm:px-3 sm:py-2"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-caption font-semibold text-white">
                {user?.name ? getUserInitials(user.name) : 'U'}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-secondary text-ink-secondary">
                  {user?.name || 'User'}
                </p>
                <p className="text-caption text-ink-caption capitalize">
                  {user?.role || 'Member'}
                </p>
              </div>
              <svg
                className={`hidden h-4 w-4 text-slate-400 transition-transform sm:block ${
                  showUserMenu ? 'rotate-180' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {/* Dropdown Menu */}
            {showUserMenu && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setShowUserMenu(false)}
                />
                <div className="absolute right-0 z-20 mt-2 w-56 rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
                  <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-700">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {user?.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {user?.email}
                    </p>
                  </div>
                  <div className="p-2">
                    {user?.isSuperAdmin && (
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          navigate('/super-admin');
                        }}
                        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-body text-ink-secondary transition-colors duration-fast hover:bg-surface"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                        </svg>
                        Super Admin
                      </button>
                    )}
                    {user?.isSuperAdmin && (
                      <div className="border-t border-slate-200 dark:border-slate-700 my-1" />
                    )}
                    {user?.role === 'admin' && (
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          navigate('/admin');
                        }}
                        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        Admin Panel
                      </button>
                    )}
                    {user?.role === 'admin' && (
                      <div className="border-t border-slate-200 dark:border-slate-700 my-1" />
                    )}
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        navigate('/settings/profile');
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      Profile Settings
                    </button>
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        navigate('/settings/preferences');
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      Preferences
                    </button>
                    <div className="border-t border-slate-200 dark:border-slate-700 my-1 sm:hidden" />
                    <div className="px-3 py-2 sm:hidden">
                      <ThemeToggle />
                    </div>
                    <div className="border-t border-slate-200 dark:border-slate-700 my-1" />
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-700 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-300 dark:hover:bg-rose-900/20 dark:hover:text-rose-400"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                      </svg>
                      Logout
                    </button>
                  </div>
                </div>
              </>
            )}
            </div>
          </div>
        </div>

        {/* Row 2 (mobile only): full-width search — visible + easy to tap */}
        {onWorkspace && (
          <div className="w-full border-t border-border-subtle/70 px-2 pb-2 pt-1.5 sm:hidden">
            <GlobalTaskSearch />
          </div>
        )}
      </header>

      {/* Fills leftover viewport — header is taller on mobile (search row), so never use fixed 56px math. */}
      <div className="flex min-h-0 w-full max-w-[100vw] flex-1">
        <aside className="z-20 hidden h-full flex-shrink-0 border-r border-border-subtle bg-surface-raised/80 backdrop-blur supports-[backdrop-filter]:bg-surface-raised/60 dark:bg-slate-800/80 lg:flex">
          <div className="flex h-full w-full flex-col">
            {sidebar ?? <Sidebar />}
          </div>
        </aside>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div
            className={`min-h-0 w-full max-w-full flex-1 ${isFullBleedWorkspace ? 'overflow-hidden' : 'overflow-auto'}`}
          >
            <Content />
          </div>
        </main>
      </div>

      {/* Mobile Sidebar Drawer */}
      {isMobileSidebarOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          {/* Panel */}
          <div className="fixed inset-y-0 left-0 z-50 w-80 max-w-[85vw] transform bg-white shadow-xl transition-all dark:bg-slate-900 lg:hidden">
            <div className="flex h-12 items-center justify-between border-b border-slate-200 px-3 dark:border-slate-700">
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Menu</div>
              <button
                className="rounded p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Close menu"
                onClick={() => setIsMobileSidebarOpen(false)}
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="h-[calc(100%-48px)] overflow-y-auto">
              {/* Reuse the same sidebar content */}
              <Sidebar />
            </div>
          </div>
        </>
      )}

      {/* Floating Chat Button and Panel */}
      <FloatingChatButton />
      <ChatPanel />
    </div>
  );
};

export default AppShell;


