import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Brain, MessageSquareText, Plus } from 'lucide-react';
import { dealsApi, extractErrorMessage, interactionsApi } from '../services/api';
import {
  Card,
  DemoBadge,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusPill,
  formatDate,
  formatDateTime,
} from '../components/common/UI';

const INTERACTION_TYPES = ['MEETING', 'CALL', 'EMAIL', 'DEMO', 'FEEDBACK', 'FOLLOW_UP'];

export default function InteractionsPage() {
  const [interactions, setInteractions] = useState([]);
  const [deals, setDeals] = useState([]);
  const [dealFilter, setDealFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    dealId: '',
    interactionType: 'MEETING',
    notes: '',
    followUpCommitment: '',
    followUpDate: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [intList, dealList] = await Promise.all([
        interactionsApi.list({ dealId: dealFilter || undefined }),
        dealsApi.list(),
      ]);
      setInteractions(intList);
      setDeals(dealList);
      setForm((prev) => ({
        ...prev,
        dealId: prev.dealId || dealList[0]?.id || '',
      }));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load interactions'));
    } finally {
      setLoading(false);
    }
  }, [dealFilter]);

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('dealmind:data-updated', handler);
    return () => window.removeEventListener('dealmind:data-updated', handler);
  }, [loadData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.dealId || !form.notes.trim()) {
      setError('Select a deal and enter interaction notes.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await interactionsApi.create({
        dealId: form.dealId,
        interactionType: form.interactionType,
        notes: form.notes,
        followUpCommitment: form.followUpCommitment || null,
        followUpDate: form.followUpDate || null,
      });
      setForm((prev) => ({
        ...prev,
        notes: '',
        followUpCommitment: '',
        followUpDate: '',
      }));
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to record interaction'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Interaction Timeline</h1>
        <p className="mt-1 text-sm text-slate-400">
          Every recorded meeting, call, or email is saved to PostgreSQL, analyzed via OpenRouter, and retained in Hindsight.
        </p>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      <Card className="p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
          <Plus className="h-4 w-4 text-cyan-400" />
          Record Customer Interaction
        </h2>
        <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-2">
          <select
            required
            value={form.dealId}
            onChange={(e) => setForm({ ...form, dealId: e.target.value })}
            className="rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white"
          >
            <option value="">Select Deal...</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {d.dealName} ({d.customerName})
              </option>
            ))}
          </select>

          <select
            value={form.interactionType}
            onChange={(e) => setForm({ ...form, interactionType: e.target.value })}
            className="rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white"
          >
            {INTERACTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <textarea
            required
            rows={3}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Describe customer objections, pricing discussion, competitor mentions, buying signals..."
            className="rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white placeholder-slate-500 md:col-span-2"
          />

          <input
            value={form.followUpCommitment}
            onChange={(e) => setForm({ ...form, followUpCommitment: e.target.value })}
            placeholder="Follow-up commitment (optional)"
            className="rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white placeholder-slate-500"
          />

          <div className="flex gap-2">
            <input
              type="date"
              value={form.followUpDate}
              onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
              className="flex-1 rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              disabled={submitting || deals.length === 0}
              className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              {submitting ? 'Analyzing & Retaining...' : 'Record Interaction'}
            </button>
          </div>
        </form>
      </Card>

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">Recorded Interactions ({interactions.length})</h2>
        <select
          value={dealFilter}
          onChange={(e) => setDealFilter(e.target.value)}
          className="rounded-xl border border-slate-800 bg-[#0b1324] px-3 py-1.5 text-xs text-slate-200"
        >
          <option value="">All Deals</option>
          {deals.map((d) => (
            <option key={d.id} value={d.id}>
              {d.dealName}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading interaction timeline..." />
      ) : interactions.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title="No interactions logged yet"
          description="Record your first customer meeting, call, or email above to trigger OpenRouter analysis and Hindsight memory retention."
        />
      ) : (
        <div className="space-y-3">
          {interactions.map((item) => (
            <Card key={item.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/deals/${item.dealId}`} className="text-sm font-semibold text-white hover:text-cyan-300">
                    {item.dealName}
                  </Link>
                  <DemoBadge text={item.dealName} />
                  <span className="text-xs text-slate-400">· {item.customerName}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusPill value={item.interactionType} />
                  {item.sentiment && <StatusPill value={item.sentiment} />}
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      item.hindsightRetained
                        ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Brain className="h-3 w-3" />
                    {item.hindsightRetained ? 'Hindsight Retained' : 'PostgreSQL Saved'}
                  </span>
                </div>
              </div>

              <p className="mt-3 text-sm text-slate-200">{item.notes}</p>

              <div className="mt-3 grid gap-2 sm:grid-cols-3 text-xs">
                {item.extractedObjections && (
                  <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-2.5 text-amber-200">
                    <span className="font-semibold">Objections:</span> {item.extractedObjections}
                  </div>
                )}
                {item.extractedBuyingSignals && (
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2.5 text-emerald-200">
                    <span className="font-semibold">Buying Signals:</span> {item.extractedBuyingSignals}
                  </div>
                )}
                {item.extractedCompetitors && (
                  <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-2.5 text-rose-200">
                    <span className="font-semibold">Competitors:</span> {item.extractedCompetitors}
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between text-[11px] text-slate-500">
                <span>
                  {formatDateTime(item.interactionDate)} · Logged by {item.userName}
                </span>
                {item.followUpCommitment && (
                  <span className="text-cyan-300/90">
                    Follow-up: {item.followUpCommitment} ({formatDate(item.followUpDate)})
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
