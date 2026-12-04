import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getSummary } from '../api/summary';
import { changePassword, deleteAccount, fetchProfile, updateUsername } from '../api/users';
import { getSettings, updateSettings } from '../api/settings';
import { ApiError } from '../api/client';
import { messageForCode } from '../utils/errors';
import { fullTime, monthString } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import SegmentedControl from '../components/SegmentedControl';
import PushSection from '../components/PushSection';
import TimePicker from '../components/TimePicker';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import Spinner from '../components/Spinner';
import ErrorBanner from '../components/ErrorBanner';

const PIE_COLORS = {
  done: '#16a34a',
  todo: '#3b82f6',
  cancelled: '#d4d4d8',
  postponed: '#f59e0b',
};

// Browser-provided IANA zone list, with a small fallback.
function timeZoneOptions() {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return ['Europe/Dublin', 'Asia/Shanghai', 'UTC', 'America/New_York', 'Europe/London'];
  }
}

// Me page: monthly stats (charts) plus profile / preferences / account.
// Note the backend quirks: username and password changes use query
// parameters, and the stored aiModel default 'default' cannot be saved
// back - only 'gpt' or 'deepseek' are accepted.
export default function Me() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') === 'account' ? 'account' : 'stats');

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Me</h1>
      <div className="mt-3">
        <SegmentedControl
          value={tab}
          onChange={(value) => {
            setTab(value);
            const next = new URLSearchParams(params);
            if (value === 'account') next.set('tab', 'account');
            else next.delete('tab');
            setParams(next, { replace: true });
          }}
          options={[
            { value: 'stats', label: 'Stats' },
            { value: 'account', label: 'Account' },
          ]}
        />
      </div>
      <div className="mt-5">{tab === 'stats' ? <StatsSection /> : <AccountSection />}</div>
    </div>
  );
}

function StatsSection() {
  const [month, setMonth] = useState(monthString(new Date()));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await getSummary(month));
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Failed to load the summary.');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = data?.counts || {};
  const pieData = [
    { name: 'Done', value: counts.done || 0, key: 'done' },
    { name: 'To do', value: counts.todo || 0, key: 'todo' },
    { name: 'Cancelled', value: counts.cancelled || 0, key: 'cancelled' },
    { name: 'Postponed', value: counts.postponed || 0, key: 'postponed' },
  ].filter((d) => d.value > 0);

  const dailyData = (data?.daily || []).map((d) => ({
    ...d,
    label: d.date.slice(8),
  }));

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">Counts are based on due dates within the month.</p>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-zinc-900 focus:outline-none"
        />
      </div>

      <div className="mt-3">
        <ErrorBanner message={error} onDismiss={() => setError('')} />
      </div>

      {loading ? (
        <Spinner />
      ) : data ? (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {[
              { label: 'Total', value: counts.total, accent: 'text-zinc-900' },
              { label: 'Done', value: counts.done, accent: 'text-ok-600' },
              { label: 'To do', value: counts.todo, accent: 'text-info-600' },
              { label: 'Cancelled', value: counts.cancelled, accent: 'text-zinc-400' },
              { label: 'Postponed', value: counts.postponed, accent: 'text-warn-600' },
              {
                label: 'Completion',
                value: `${Math.round((data.completionRate || 0) * 100)}%`,
                accent: 'text-zinc-900',
              },
              { label: 'Postpone actions', value: data.postponementCount, accent: 'text-zinc-900' },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm">
                <p className="text-xs text-zinc-400">{card.label}</p>
                <p className={`mt-1 text-2xl font-semibold ${card.accent}`}>{card.value ?? 0}</p>
              </div>
            ))}
          </div>

          {data.llmSummary && (
            <div className="mt-4 rounded-2xl border border-ai-100 bg-ai-50 p-5">
              <h2 className="text-sm font-semibold text-ai-700">AI overview</h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-700">{data.llmSummary}</p>
            </div>
          )}

          <div className="mt-4 space-y-4">
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-zinc-700">Daily volume</h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={2} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="total" name="Total" fill="#27272a" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="done" name="Done" fill="#22c55e" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-zinc-700">Status distribution</h2>
              <div className="mt-4 h-64">
                {pieData.length === 0 ? (
                  <p className="pt-10 text-center text-sm text-zinc-400">No tasks this month.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={2}
                      >
                        {pieData.map((entry) => (
                          <Cell key={entry.key} fill={PIE_COLORS[entry.key]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-zinc-700">Most postponed items</h2>
              {data.topPostponedItems && data.topPostponedItems.length > 0 ? (
                <ul className="mt-3 divide-y divide-zinc-100">
                  {data.topPostponedItems.map((item) => (
                    <li key={item.itemId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="text-zinc-700">{item.title}</span>
                      <span className="shrink-0 rounded-full bg-warn-50 px-2 py-0.5 text-xs font-medium text-warn-700">
                        {item.times} time(s)
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-zinc-400">Nothing was postponed this month.</p>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function AccountSection() {
  const navigate = useNavigate();
  const { user, setUser, logout, forceLogout } = useAuth();

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [profileMsg, setProfileMsg] = useState('');

  const [timeZone, setTimeZone] = useState('Europe/Dublin');
  const [eveningTime, setEveningTime] = useState('21:00');
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [aiModel, setAiModel] = useState('deepseek');
  const [settingsMsg, setSettingsMsg] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState('');

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      setError('');
      try {
        const [profile, settings] = await Promise.all([fetchProfile(), getSettings()]);
        setEmail(profile.email);
        setUsername(profile.username);
        setTimeZone(settings.timeZone || 'Europe/Dublin');
        setEveningTime(settings.eveningReminderTime ? settings.eveningReminderTime.slice(0, 5) : '21:00');
        setEmailEnabled(Boolean(settings.emailRemindersEnabled));
        // DeepSeek is the only configured provider right now; the GPT option
        // comes back when an OpenAI key is set on the server.
        setAiModel('deepseek');
      } catch (err) {
        setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Failed to load settings.');
      }
    }
    load();
  }, []);

  async function saveProfile(e) {
    e.preventDefault();
    setProfileMsg('');
    setError('');
    setBusy(true);
    try {
      const updated = await updateUsername(username.trim());
      setUser({ userId: updated.id, email: updated.email, username: updated.username });
      setProfileMsg('Profile updated.');
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Update failed.');
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings(e) {
    e.preventDefault();
    setSettingsMsg('');
    setError('');
    setBusy(true);
    try {
      await updateSettings({
        timeZone,
        // Backend expects 'HH:mm:ss' exactly.
        eveningReminderTime: fullTime(eveningTime),
        emailRemindersEnabled: emailEnabled,
        aiModel,
      });
      setSettingsMsg('Settings saved.');
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Save failed.');
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    setPasswordMsg('');
    setError('');
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      await changePassword(newPassword);
      setNewPassword('');
      setPasswordMsg('Password changed.');
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Change failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    setError('');
    try {
      await deleteAccount(deletePassword);
      forceLogout();
      navigate('/login');
    } catch (err) {
      setError(err instanceof ApiError ? messageForCode(err.code, err.message) : 'Delete failed.');
      setDeleteOpen(false);
      setBusy(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div>
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Profile card */}
      <div className="flex items-center gap-4 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
        <Avatar name={username || user?.username} className="h-14 w-14" />
        <div className="min-w-0">
          <p className="truncate text-lg font-bold text-zinc-900">{username}</p>
          <p className="truncate text-sm text-zinc-500">{email || user?.email}</p>
        </div>
      </div>

      <form onSubmit={saveProfile} className="mt-4 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-zinc-700">Profile</h2>
        <label className="mt-3 block text-sm font-medium text-zinc-700">
          Email
          <input
            type="email"
            value={email}
            readOnly
            disabled
            className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-500"
          />
        </label>
        <label className="mt-3 block text-sm font-medium text-zinc-700">
          Username (2-30 characters)
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            minLength={2}
            maxLength={30}
            className="mt-1.5 w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm shadow-sm focus:border-zinc-900 focus:outline-none"
          />
        </label>
        <div className="mt-4 flex items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-black disabled:opacity-50"
          >
            Save profile
          </button>
          {profileMsg && <span className="text-sm font-medium text-ok-600">{profileMsg}</span>}
        </div>
      </form>

      <form onSubmit={saveSettings} className="mt-4 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-zinc-700">Preferences</h2>

        <label className="mt-3 block text-sm font-medium text-zinc-700">
          Time zone
          <input
            type="text"
            list="timezones"
            value={timeZone}
            onChange={(e) => setTimeZone(e.target.value)}
            required
            placeholder="e.g. Asia/Shanghai"
            className="mt-1.5 w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm shadow-sm focus:border-zinc-900 focus:outline-none"
          />
          <datalist id="timezones">
            {timeZoneOptions().map((tz) => (
              <option key={tz} value={tz} />
            ))}
          </datalist>
        </label>

        <div className="mt-3">
          <TimePicker
            label="Evening reminder time"
            value={eveningTime}
            onChange={setEveningTime}
            optional={false}
          />
        </div>

        <label className="mt-4 flex items-center justify-between gap-2 text-sm font-medium text-zinc-700">
          Also send reminders by email
          <input
            type="checkbox"
            checked={emailEnabled}
            onChange={(e) => setEmailEnabled(e.target.checked)}
            className="h-5 w-5 rounded border-zinc-300 text-zinc-900"
          />
        </label>

        <label className="mt-3 block text-sm font-medium text-zinc-700">
          AI model
          <select
            value={aiModel}
            onChange={(e) => setAiModel(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm shadow-sm focus:border-zinc-900 focus:outline-none"
          >
            <option value="deepseek">DeepSeek</option>
          </select>
        </label>

        <div className="mt-4 flex items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-black disabled:opacity-50"
          >
            Save settings
          </button>
          {settingsMsg && <span className="text-sm font-medium text-ok-600">{settingsMsg}</span>}
        </div>
      </form>

      <PushSection />

      <form onSubmit={savePassword} className="mt-4 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-zinc-700">Change password</h2>
        <label className="mt-3 block text-sm font-medium text-zinc-700">
          New password (at least 8 characters)
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
            className="mt-1.5 w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm shadow-sm focus:border-zinc-900 focus:outline-none"
          />
        </label>
        <div className="mt-4 flex items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-black disabled:opacity-50"
          >
            Change password
          </button>
          {passwordMsg && <span className="text-sm font-medium text-ok-600">{passwordMsg}</span>}
        </div>
      </form>

      <button
        type="button"
        onClick={handleLogout}
        className="mt-4 w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-700 shadow-sm transition hover:bg-zinc-50"
      >
        Sign out
      </button>

      <div className="mt-4 rounded-2xl border border-danger-100 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-danger-700">Delete account</h2>
        <p className="mt-1 text-sm text-zinc-500">
          This removes your account, all tasks, documents and settings. It cannot be undone.
        </p>
        <div className="mt-3">
          <input
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="Confirm with your password"
            className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm shadow-sm focus:border-danger-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            disabled={!deletePassword}
            className="mt-2 w-full rounded-xl bg-danger-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-danger-700 disabled:opacity-50"
          >
            Delete my account
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete your account?"
        message="All data will be permanently removed. This action cannot be undone."
        confirmLabel="Delete forever"
        danger
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
