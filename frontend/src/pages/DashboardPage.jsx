import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  DollarSign,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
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
import { analyticsApi, demoApi, extractErrorMessage } from '../services/api';
import {
  Card,
  DemoBadge,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatCard,
  StatusPill,
  formatCurrency,
  formatDate,
  formatDateTime,
} from '../components/common/UI';

const PIE_COLORS = ['#10b981', '#f43f5e', '#38bdf8'];

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [seeding, setSeeding] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.dashboard();
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard analytics'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const handler = () => loadDashboard();
    window.addEventListener('dealmind:data-updated', handler);
    return () => window.removeEventListener('dealmind:data-updated', handler);
  }, [loadDashboard]);

  const handleSeed = async () => {
    setSeeding(true);
    setError('');
    try {
      await demoApi.seed();
      await loadDashboard();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to seed demo data'));
    } finally {
      setSeeding(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading Sales Intelligence Dashboard..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Sales Intelligence Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">
            Live pipeline performance, customer risk signals, and Hindsight-backed deal recommendations.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1324] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <Link
            to="/deals"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            Open Pipeline
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      {data && data.totalDeals === 0 && data.totalCustomers === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Your workspace has no CRM records yet"
          description="Seed the realistic hackathon dataset (5 customers, 6 deals including won/lost/negotiation, and Hindsight memories) or start creating customers manually."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2 text-sm font-semibold text-white"
              >
                <Sparkles className="h-4 w-4" />
                {seeding ? 'Seeding Demo Data...' : 'Load Demo Data into Hindsight & PostgreSQL'}
              </button>
              <Link
                to="/customers"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
              >
                Add First Customer
              </Link>
            </div>
          }
        />
      ) : null}

      {data && (
        <>
          {/* KPI Row */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Pipeline Value"
              value={formatCurrency(data.totalPipelineValue)}
              subtitle={`${data.activeDeals} active · ${data.negotiationDeals} in negotiation`}
              icon={DollarSign}
              accent="cyan"
            />
            <StatCard
              title="Overall Win Rate"
              value={`${data.winRate}%`}
              subtitle={`${data.wonDeals} won · ${data.lostDeals} lost (${formatCurrency(data.wonPipelineValue)} won)`}
              icon={TrendingUp}
              accent="emerald"
            />
            <StatCard
              title="Customers & Deals"
              value={`${data.totalCustomers} / ${data.totalDeals}`}
              subtitle={`Avg deal ${formatCurrency(data.averageDealValue)}`}
              icon={Users}
              accent="blue"
            />
            <StatCard
              title="High-Risk & Stalled"
              value={`${data.highRiskDeals}`}
              subtitle={`${data.stalledDeals} stalled (>14d inactive) · ${data.upcomingFollowUps.length} follow-ups`}
              icon={AlertTriangle}
              accent="rose"
            />
          </div>

          {/* Secondary Status Pills */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs text-slate-400">Active Deals</p>
                <p className="mt-1 text-lg font-semibold text-white">{data.activeDeals}</p>
              </div>
              <Briefcase className="h-5 w-5 text-cyan-400" />
            </Card>
            <Card className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs text-slate-400">Won Deals</p>
                <p className="mt-1 text-lg font-semibold text-emerald-300">{data.wonDeals}</p>
              </div>
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            </Card>
            <Card className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs text-slate-400">Lost Deals</p>
                <p className="mt-1 text-lg font-semibold text-rose-300">{data.lostDeals}</p>
              </div>
              <XCircle className="h-5 w-5 text-rose-400" />
            </Card>
            <Card className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs text-slate-400">Pending Follow-Ups</p>
                <p className="mt-1 text-lg font-semibold text-amber-300">{data.upcomingFollowUps.length}</p>
              </div>
              <CalendarClock className="h-5 w-5 text-amber-400" />
            </Card>
          </div>

          {/* Charts Row 1 */}
          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">Monthly Sales Performance</h2>
                  <p className="text-xs text-slate-400">Pipeline value vs closed-won revenue from PostgreSQL</p>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthlyPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0b1324', borderColor: '#1e293b', borderRadius: 12 }}
                    />
                    <Legend />
                    <Bar dataKey="pipelineValue" name="Total Value ($)" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="wonValue" name="Won Value ($)" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-white">Won vs Lost vs Active</h2>
              <p className="mb-4 text-xs text-slate-400">Deal outcome distribution</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.winLossDistribution}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={4}
                    >
                      {data.winLossDistribution.map((entry, idx) => (
                        <Cell key={entry.label} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0b1324', borderColor: '#1e293b', borderRadius: 12 }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Charts Row 2 */}
          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-white">Pipeline by Stage</h2>
              <p className="mb-4 text-xs text-slate-400">Deal count across sales stages</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.stageDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="stage" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0b1324', borderColor: '#1e293b', borderRadius: 12 }}
                    />
                    <Bar dataKey="count" name="Deals" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-white">Objection Trends</h2>
              <p className="mb-4 text-xs text-slate-400">Extracted from customer interactions</p>
              {data.objectionTrends.length === 0 ? (
                <p className="py-16 text-center text-xs text-slate-500">
                  No extracted objections recorded yet.
                </p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.objectionTrends} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis type="number" stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                      <YAxis type="category" dataKey="label" stroke="#94a3b8" fontSize={11} width={120} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0b1324', borderColor: '#1e293b', borderRadius: 12 }}
                      />
                      <Bar dataKey="count" name="Mentions" fill="#f59e0b" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-white">Competitor Mentions</h2>
              <p className="mb-4 text-xs text-slate-400">Competitive pressure across deals</p>
              {data.competitorMentions.length === 0 ? (
                <p className="py-16 text-center text-xs text-slate-500">
                  No competitor mentions recorded yet.
                </p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.competitorMentions}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0b1324', borderColor: '#1e293b', borderRadius: 12 }}
                      />
                      <Bar dataKey="count" name="Deals / Notes" fill="#6366f1" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Operational Lists */}
          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Upcoming Follow-Ups</h2>
                <Link to="/interactions" className="text-xs text-cyan-400 hover:underline">
                  View all
                </Link>
              </div>
              <div className="space-y-3">
                {data.upcomingFollowUps.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">No upcoming follow-ups.</p>
                ) : (
                  data.upcomingFollowUps.slice(0, 5).map((item) => (
                    <Link
                      key={item.interactionId}
                      to={`/deals/${item.dealId}`}
                      className="block rounded-xl border border-slate-800/80 bg-[#080f1e] p-3 transition hover:border-slate-700"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-white">{item.dealName}</span>
                        <span className="shrink-0 text-[11px] text-cyan-300">{formatDate(item.followUpDate)}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{item.commitment}</p>
                    </Link>
                  ))
                )}
              </div>
            </Card>

            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Recent Interactions</h2>
                <Link to="/interactions" className="text-xs text-cyan-400 hover:underline">
                  Log note
                </Link>
              </div>
              <div className="space-y-3">
                {data.recentInteractions.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">No interactions logged yet.</p>
                ) : (
                  data.recentInteractions.slice(0, 4).map((inter) => (
                    <Link
                      key={inter.id}
                      to={`/deals/${inter.dealId}`}
                      className="block rounded-xl border border-slate-800/80 bg-[#080f1e] p-3 transition hover:border-slate-700"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate text-xs font-semibold text-white">{inter.customerName}</span>
                          <DemoBadge text={inter.dealName} />
                        </div>
                        <StatusPill value={inter.sentiment || inter.interactionType} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-400">{inter.notes}</p>
                      <p className="mt-1.5 text-[10px] text-slate-500">
                        {formatDateTime(inter.interactionDate)} ·{' '}
                        {inter.hindsightRetained ? 'Retained in Hindsight' : 'Saved in PostgreSQL'}
                      </p>
                    </Link>
                  ))
                )}
              </div>
            </Card>

            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">AI Recommendations</h2>
                <Link to="/memory" className="text-xs text-cyan-400 hover:underline">
                  Memory Explorer
                </Link>
              </div>
              <div className="space-y-3">
                {data.recentRecommendations.length === 0 ? (
                  <div className="py-6 text-center">
                    <Brain className="mx-auto mb-2 h-6 w-6 text-slate-600" />
                    <p className="text-xs text-slate-500">
                      Open any deal to generate Hindsight-backed AI recommendations.
                    </p>
                  </div>
                ) : (
                  data.recentRecommendations.slice(0, 4).map((rec) => (
                    <Link
                      key={rec.id}
                      to={`/deals/${rec.dealId}`}
                      className="block rounded-xl border border-slate-800/80 bg-[#080f1e] p-3 transition hover:border-slate-700"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-white">{rec.dealName}</span>
                        <StatusPill value={rec.priority} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-300">{rec.recommendation}</p>
                    </Link>
                  ))
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
