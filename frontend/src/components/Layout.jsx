import { useEffect } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { syncPushSubscription } from '../utils/push';
import Logo from './Logo';
import Avatar from './Avatar';
import ReminderBell from './ReminderBell';
import TabBar from './TabBar';
import TaskDetailSheet from './TaskDetailSheet';
import CandidateReviewSheet from './CandidateReviewSheet';
import InstallPrompt from './InstallPrompt';

// App shell: centered mobile-app column, fixed bottom tab bar and
// global sheets (task detail / AI review) deep-linked with ?task= / ?doc=.
export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // Re-report an existing push subscription after login on this device.
  useEffect(() => {
    syncPushSubscription().catch(() => {});
  }, []);

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-2xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <Logo className="h-8 w-8" />
            <span className="text-lg font-bold tracking-tight text-zinc-900">LifeNote</span>
          </Link>
          <div className="flex items-center gap-2">
            <ReminderBell />
            <Link
              to="/me"
              className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white py-1 pl-1 pr-3 transition hover:bg-zinc-50"
            >
              <Avatar name={user?.username} className="h-7 w-7" />
              <span className="max-w-28 truncate text-sm font-medium text-zinc-700">
                {user?.username}
              </span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-800"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 2.5H4a1.5 1.5 0 0 0-1.5 1.5v10A1.5 1.5 0 0 0 4 15.5h3" />
                <path d="M11.5 12.5L15 9l-3.5-3.5M15 9H7" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-28 pt-6">
        <Outlet />
      </main>

      <TabBar />

      <TaskDetailSheet />
      <CandidateReviewSheet />

      <InstallPrompt />
    </div>
  );
}
