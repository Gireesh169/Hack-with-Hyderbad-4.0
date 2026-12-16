import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Bot,
  Brain,
  Briefcase,
  CalendarClock,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { analyticsApi, demoApi, extractErrorMessage } from '../../services/api';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/deals', label: 'Deals', icon: Briefcase },
  { to: '/interactions', label: 'Interactions', icon: MessageSquareText },
  { to: '/assistant', label: 'AI Assistant', icon: Bot },
  { to: '/meeting-prep', label: 'Meeting Prep', icon: CalendarClock },
  { to: '/memory', label: 'Memory Explorer', icon: Brain },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [alerts, setAlerts] = useState({ highRiskDeals: 0, upcomingFollowUps: [] });
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState('');

  useEffect(() => {
    let active = true;
    analyticsApi
      .dashboard()
      .then((data) => {
        if (active) {
          setAlerts({
            highRiskDeals: data.highRiskDeals || 0,
            upcomingFollowUps: data.upcomingFollowUps || [],
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSeedDemo = async () => {
    setSeeding(true);
    setSeedNotice('');
    try {
      const res = await demoApi.seed();
      setSeedNotice(res.message || 'Demo data synced');
      window.dispatchEvent(new Event('dealmind:data-updated'));
    } catch (err) {
      setSeedNotice(extractErrorMessage(err, 'Failed to seed demo data'));
    } finally {
      setSeeding(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const alertCount = (alerts.highRiskDeals > 0 ? 1 : 0) + alerts.upcomingFollowUps.length;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#080f1e] px-3 py-5">
      <div>
        <div className="mb-6 flex items-center gap-3 px-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600/30 to-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/30">
            <Brain className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold tracking-tight text-white">DealMind AI</p>
            <p className="truncate text-[11px] text-cyan-400/80">Hindsight Memory Agent</p>
          </div>
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-blue-600/20 text-cyan-200 ring-1 ring-blue-500/35'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-800/80 pt-4">
        <div className="rounded-xl border border-slate-800 bg-[#0b1426] p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <Database className="h-3.5 w-3.5 text-cyan-400" />
            <span className="truncate">{user?.companyName || 'Workspace'}</span>
          </div>
          <p className="mt-1 truncate font-mono text-[10px] text-slate-500">
            Bank: {user?.hindsightBankId || '—'}
          </p>
        </div>

        <div className="flex items-center justify-between px-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-white">{user?.name}</p>
            <p className="truncate text-[11px] text-slate-400">{user?.role}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#060b16] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 border-r border-slate-800 bg-[#080f1e]">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close navigation"
            className="flex-1 bg-black/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-[#070d1b]/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-800 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <p className="text-xs font-medium text-cyan-400">
                Every Conversation Builds Intelligence. Every Deal Makes the Agent Smarter.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {seedNotice && (
              <span className="hidden rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-200 xl:inline-flex">
                {seedNotice}
              </span>
            )}

            <button
              type="button"
              onClick={handleSeedDemo}
              disabled={seeding}
              className="hidden items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-600/15 px-3 py-1.5 text-xs font-medium text-blue-200 transition hover:bg-blue-600/25 disabled:opacity-50 sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              {seeding ? 'Seeding...' : 'Seed Demo Data'}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative rounded-lg border border-slate-800 bg-[#0b1324] p-2 text-slate-300 transition hover:border-slate-700 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {alertCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-cyan-500 text-[10px] font-bold text-slate-950">
                    {alertCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-800 bg-[#0b1324] p-4 shadow-2xl">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Intelligence Alerts
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2 text-xs">
                    {alerts.highRiskDeals > 0 && (
                      <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-2.5 text-rose-200">
                        {alerts.highRiskDeals} active high-risk deal(s) require attention.
                      </div>
                    )}
                    {alerts.upcomingFollowUps.slice(0, 4).map((item) => (
                      <div
                        key={item.interactionId}
                        className="rounded-xl border border-slate-800 bg-[#080f1e] p-2.5 text-slate-300"
                      >
                        <p className="font-medium text-white">{item.dealName}</p>
                        <p className="mt-0.5 text-slate-400">{item.commitment}</p>
                      </div>
                    ))}
                    {alertCount === 0 && (
                      <p className="py-3 text-center text-slate-500">No pending alerts.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
