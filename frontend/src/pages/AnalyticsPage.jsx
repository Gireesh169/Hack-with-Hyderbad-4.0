import { useEffect, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { analyticsApi, extractErrorMessage } from '../services/api';
import {
  Card,
  ErrorBanner,
  LoadingSpinner,
  StatCard,
  formatCurrency,
} from '../components/common/UI';

const RISK_COLORS = ['#10b981', '#f59e0b', '#f97316', '#f43f5e'];

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.dashboard();
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load analytics'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingSpinner label="Computing database-backed sales analytics..." />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Deal & Revenue Analytics</h1>
          <p className="mt-1 text-sm text-slate-400">
            Real-time metrics computed from PostgreSQL deals, outcomes, and analyzed interactions.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1324] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-700"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Conversion Rate" value={`${data.winRate}%`} subtitle={`${data.wonDeals} won / ${data.wonDeals + data.lostDeals} closed`} icon={BarChart3} accent="emerald" />
            <StatCard title="Average Deal Value" value={formatCurrency(data.averageDealValue)} subtitle={`Across ${data.totalDeals} deals`} accent="cyan" />
            <StatCard title="Total Active Pipeline" value={formatCurrency(data.totalPipelineValue)} subtitle={`${data.activeDeals} open opportunities`} accent="blue" />
            <StatCard title="High-Risk Pipeline" value={`${data.highRiskDeals} deals`} subtitle={`${data.stalledDeals} stalled deals`} accent="rose" />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-white">Performance by Month</h2>
              <p className="mb-4 text-xs text-slate-400">Monthly pipeline and won revenue trend</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.monthlyPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip contentStyle={{ backgroundColor: '#0b1324', borderColor: '#1e293b', borderRadius: 12 }} />
                    <Legend />
                    <Area type="monotone" dataKey="pipelineValue" name="Pipeline ($)" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.18} />
                    <Area type="monotone" dataKey="wonValue" name="Won ($)" stroke="#10b981" fill="#10b981" fillOpacity={0.25} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-white">Sales Pipeline Value by Stage</h2>
              <p className="mb-4 text-xs text-slate-400">Dollar volume in each stage</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.stageDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="stage" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip contentStyle={{ backgroundColor: '#0b1324', borderColor: '#1e293b', borderRadius: 12 }} />
                    <Bar dataKey="totalValue" name="Stage Value ($)" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-white">Objection Frequency</h2>
              <p className="mb-4 text-xs text-slate-400">Most common blockers detected across interactions</p>
              {data.objectionTrends.length === 0 ? (
                <p className="py-20 text-center text-xs text-slate-500">No objection trends extracted yet.</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.objectionTrends} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis type="number" stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                      <YAxis type="category" dataKey="label" stroke="#94a3b8" fontSize={11} width={150} />
                      <Tooltip contentStyle={{ backgroundColor: '#0b1324', borderColor: '#1e293b', borderRadius: 12 }} />
                      <Bar dataKey="count" name="Occurrences" fill="#f59e0b" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-white">Deal Risk Distribution & Competitors</h2>
              <p className="mb-4 text-xs text-slate-400">Risk exposure across all deals</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.riskDistribution}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={42}
                        outerRadius={70}
                        paddingAngle={3}
                      >
                        {data.riskDistribution.map((entry, idx) => (
                          <Cell key={entry.label} fill={RISK_COLORS[idx % RISK_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: '#0b1324', borderColor: '#1e293b', borderRadius: 12 }} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 overflow-y-auto py-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Top Competitors</p>
                  {data.competitorMentions.length === 0 ? (
                    <p className="text-xs text-slate-500">None recorded yet.</p>
                  ) : (
                    data.competitorMentions.map((c) => (
                      <div key={c.label} className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-xs">
                        <span className="text-slate-200">{c.label}</span>
                        <span className="font-semibold text-cyan-300">{c.count}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
