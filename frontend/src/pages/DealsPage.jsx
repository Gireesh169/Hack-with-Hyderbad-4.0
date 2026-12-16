import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Briefcase,
  Kanban,
  List,
  Plus,
  Search,
} from 'lucide-react';
import { customersApi, dealsApi, extractErrorMessage } from '../services/api';
import {
  Card,
  DemoBadge,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  Modal,
  StatusPill,
  formatCurrency,
  formatDate,
} from '../components/common/UI';

const STAGES = ['LEAD', 'QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'CLOSED_WON', 'CLOSED_LOST'];

const EMPTY_DEAL = {
  customerId: '',
  dealName: '',
  amount: '',
  currency: 'USD',
  stage: 'LEAD',
  competitors: '',
  description: '',
  expectedCloseDate: '',
};

export default function DealsPage() {
  const [deals, setDeals] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [viewMode, setViewMode] = useState('kanban');
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_DEAL);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dealList, custList] = await Promise.all([
        dealsApi.list({
          search: search.trim() || undefined,
          riskLevel: riskFilter || undefined,
        }),
        customersApi.list(),
      ]);
      setDeals(dealList);
      setCustomers(custList);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load deals'));
    } finally {
      setLoading(false);
    }
  }, [search, riskFilter]);

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('dealmind:data-updated', handler);
    return () => window.removeEventListener('dealmind:data-updated', handler);
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.customerId || !form.dealName.trim() || !form.amount) {
      setError('Customer, deal name, and amount are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await dealsApi.create({
        ...form,
        amount: Number(form.amount),
        expectedCloseDate: form.expectedCloseDate || null,
      });
      setModalOpen(false);
      setForm(EMPTY_DEAL);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create deal'));
    } finally {
      setSaving(false);
    }
  };

  const handleStageChange = async (dealId, stage) => {
    setError('');
    try {
      await dealsApi.updateStage(dealId, stage);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update stage'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Deal Pipeline</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track opportunities across stages, spot stalled or high-risk deals, and drill into Hindsight intelligence.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex rounded-xl border border-slate-800 bg-[#0b1324] p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 ${
                viewMode === 'kanban' ? 'bg-blue-600/25 text-cyan-200' : 'text-slate-400'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 ${
                viewMode === 'list' ? 'bg-blue-600/25 text-cyan-200' : 'text-slate-400'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setForm({ ...EMPTY_DEAL, customerId: customers[0]?.id || '' });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
          >
            <Plus className="h-4 w-4" />
            New Deal
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search deals or customers..."
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="">All Risk Levels</option>
            <option value="LOW">LOW Risk</option>
            <option value="MEDIUM">MEDIUM Risk</option>
            <option value="HIGH">HIGH Risk</option>
            <option value="CRITICAL">CRITICAL Risk</option>
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingSpinner label="Loading deal pipeline..." />
      ) : deals.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No deals in pipeline"
          description="Create a customer first, then create a deal to start tracking interactions and Hindsight memory."
        />
      ) : viewMode === 'kanban' ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STAGES.map((stage) => {
            const columnDeals = deals.filter((d) => d.stage === stage);
            const columnValue = columnDeals.reduce((sum, d) => sum + Number(d.amount || 0), 0);
            return (
              <div
                key={stage}
                className="w-72 shrink-0 rounded-2xl border border-slate-800/80 bg-[#091020] p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-slate-200">
                      {stage.replace('_', ' ')}
                    </p>
                    <p className="text-[11px] text-slate-500">{formatCurrency(columnValue)}</p>
                  </div>
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-300">
                    {columnDeals.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {columnDeals.map((deal) => (
                    <Card key={deal.id} className="p-3.5 transition hover:border-blue-500/40">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/deals/${deal.id}`}
                          className="text-sm font-semibold text-white hover:text-cyan-300"
                        >
                          {deal.dealName}
                        </Link>
                        <DemoBadge text={deal.dealName} />
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{deal.customerName}</p>
                      <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="font-semibold text-cyan-300">
                          {formatCurrency(deal.amount, deal.currency)}
                        </span>
                        <StatusPill value={deal.riskLevel} />
                      </div>
                      {deal.stalled && (
                        <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                          <AlertTriangle className="h-3 w-3" />
                          Stalled (&gt;14d)
                        </div>
                      )}
                      <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-[11px]">
                        <span className="text-slate-500">Close {formatDate(deal.expectedCloseDate)}</span>
                        <select
                          value={deal.stage}
                          onChange={(e) => handleStageChange(deal.id, e.target.value)}
                          className="rounded-lg border border-slate-800 bg-[#060b16] px-1.5 py-1 text-[10px] text-slate-300 focus:outline-none"
                        >
                          {STAGES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-[#080f1e] text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3">Deal</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Value</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3">Close Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {deals.map((deal) => (
                <tr key={deal.id} className="hover:bg-slate-900/40">
                  <td className="px-4 py-3 font-medium text-white">
                    <div className="flex items-center gap-2">
                      <Link to={`/deals/${deal.id}`} className="hover:text-cyan-300">
                        {deal.dealName}
                      </Link>
                      <DemoBadge text={deal.dealName} />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-300">{deal.customerName}</td>
                  <td className="px-4 py-3 font-semibold text-cyan-300">
                    {formatCurrency(deal.amount, deal.currency)}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={deal.stage}
                      onChange={(e) => handleStageChange(deal.id, e.target.value)}
                      className="rounded-lg border border-slate-800 bg-[#080f1e] px-2 py-1 text-xs text-slate-200"
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill value={deal.riskLevel} />
                  </td>
                  <td className="px-4 py-3 text-slate-400">{formatDate(deal.expectedCloseDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Deal">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Customer *</label>
            <select
              required
              value={form.customerId}
              onChange={(e) => setForm({ ...form, customerId: e.target.value })}
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            >
              <option value="">Select customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Deal Name *</label>
            <input
              required
              value={form.dealName}
              onChange={(e) => setForm({ ...form, dealName: e.target.value })}
              placeholder="Enterprise Platform Expansion"
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Amount (USD) *</label>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="125000"
                className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Initial Stage</label>
              <select
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Expected Close Date</label>
              <input
                type="date"
                value={form.expectedCloseDate}
                onChange={(e) => setForm({ ...form, expectedCloseDate: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Known Competitors</label>
              <input
                value={form.competitors}
                onChange={(e) => setForm({ ...form, competitors: e.target.value })}
                placeholder="Competitor X"
                className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {saving ? 'Creating...' : 'Create Deal'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
