import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Brain,
  Building2,
  Database,
  RefreshCw,
  Server,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi, demoApi, extractErrorMessage, healthApi } from '../services/api';
import { Card, ErrorBanner, LoadingSpinner, StatusPill } from '../components/common/UI';

export default function SettingsPage() {
  const { user } = useAuth();
  const [backendHealth, setBackendHealth] = useState(null);
  const [aiHealth, setAiHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState('');

  const [team, setTeam] = useState([]);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'SALES_REPRESENTATIVE',
  });
  const [actionMessage, setActionMessage] = useState('');
  const [error, setError] = useState('');
  const [seeding, setSeeding] = useState(false);

  const loadDiagnostics = useCallback(async () => {
    setHealthLoading(true);
    setHealthError('');
    const [bRes, aRes] = await Promise.allSettled([healthApi.backend(), healthApi.ai()]);
    if (bRes.status === 'fulfilled') setBackendHealth(bRes.value);
    else setHealthError(bRes.reason?.message || 'Spring Boot backend unreachable');

    if (aRes.status === 'fulfilled') setAiHealth(aRes.value);
    else setHealthError((prev) => prev || aRes.reason?.message || 'FastAPI AI service unreachable');

    setHealthLoading(false);
  }, []);

  useEffect(() => {
    loadDiagnostics();
    if (user?.role === 'ADMIN') {
      authApi.listUsers().then(setTeam).catch(() => {});
    }
  }, [loadDiagnostics, user?.role]);

  const handleSeed = async () => {
    setSeeding(true);
    setError('');
    setActionMessage('');
    try {
      const res = await demoApi.seed();
      setActionMessage(res.message || 'Demo data seeded');
      window.dispatchEvent(new Event('dealmind:data-updated'));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to seed demo data'));
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    setActionMessage('');
    try {
      await authApi.createUser(newUser);
      setNewUser({ name: '', email: '', password: '', role: 'SALES_REPRESENTATIVE' });
      const updated = await authApi.listUsers();
      setTeam(updated);
      setActionMessage('Team member created');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create team member'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Settings & System Health</h1>
          <p className="mt-1 text-sm text-slate-400">
            Workspace profile, Hindsight tenant configuration, team access, and live platform diagnostics.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDiagnostics}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1324] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-700"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
          Refresh Health
        </button>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {healthError && <ErrorBanner message={healthError} onDismiss={() => setHealthError('')} />}
      {actionMessage && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          {actionMessage}
        </div>
      )}

      {/* Profile & Company Config */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
            <Users className="h-4 w-4 text-cyan-400" />
            User Profile
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <span className="text-slate-400">Name</span>
            <span className="text-right font-medium text-white">{user?.name}</span>
            <span className="text-slate-400">Email</span>
            <span className="text-right font-mono text-slate-200">{user?.email}</span>
            <span className="text-slate-400">Role</span>
            <span className="text-right">
              <StatusPill value={user?.role} />
            </span>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
            <Building2 className="h-4 w-4 text-cyan-400" />
            Company & Hindsight Tenant Isolation
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <span className="text-slate-400">Company</span>
            <span className="text-right font-medium text-white">{user?.companyName}</span>
            <span className="text-slate-400">Company ID</span>
            <span className="truncate text-right font-mono text-slate-300">{user?.companyId}</span>
            <span className="text-slate-400">Hindsight Bank ID</span>
            <span className="truncate text-right font-mono text-cyan-300">{user?.hindsightBankId}</span>
          </div>
          <div className="mt-4 border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {seeding ? 'Seeding...' : 'Seed Hackathon Demo Dataset'}
            </button>
          </div>
        </Card>
      </div>

      {/* Admin Team Management */}
      {user?.role === 'ADMIN' && (
        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
            <UserPlus className="h-4 w-4 text-cyan-400" />
            Company Team Members (Admin)
          </h2>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-2">
              {team.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-white">{member.name}</p>
                    <p className="text-slate-400">{member.email}</p>
                  </div>
                  <StatusPill value={member.role} />
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateUser} className="space-y-2.5">
              <input
                required
                placeholder="Rep Full Name"
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-xs text-white"
              />
              <input
                required
                type="email"
                placeholder="rep@company.com"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-xs text-white"
              />
              <div className="flex gap-2">
                <input
                  required
                  type="password"
                  placeholder="Password (min 6 chars)"
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  className="flex-1 rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-xs text-white"
                />
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                  className="rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-xs text-white"
                >
                  <option value="SALES_REPRESENTATIVE">SALES_REPRESENTATIVE</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Add Team Member
              </button>
            </form>
          </div>
        </Card>
      )}

      {/* System Health Diagnostics (Moved from Homepage) */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
          Platform Service & API Health
        </h2>
        {healthLoading ? (
          <LoadingSpinner label="Checking backend, PostgreSQL, OpenRouter, and Hindsight..." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Server className="h-4 w-4 text-cyan-400" />
                  Spring Boot API
                </span>
                <StatusPill value={backendHealth?.status || 'DOWN'} />
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Java {backendHealth?.javaVersion || '21'} · Port 8080
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Database className="h-4 w-4 text-cyan-400" />
                  PostgreSQL
                </span>
                <StatusPill value={backendHealth?.dependencies?.postgresql?.status || 'DOWN'} />
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Version {backendHealth?.dependencies?.postgresql?.version || '—'}
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Activity className="h-4 w-4 text-cyan-400" />
                  FastAPI + OpenRouter
                </span>
                <StatusPill value={aiHealth?.llm?.status || 'DOWN'} />
              </div>
              <p className="mt-2 truncate text-xs text-slate-400">
                Model: {aiHealth?.llm?.model || 'Not configured'}
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Brain className="h-4 w-4 text-cyan-400" />
                  Hindsight Cloud
                </span>
                <StatusPill value={aiHealth?.hindsight?.status || 'DOWN'} />
              </div>
              <p className="mt-2 truncate text-xs text-slate-400">
                {aiHealth?.hindsight?.base_url || '—'} (v{aiHealth?.hindsight?.api_version || '—'})
              </p>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
