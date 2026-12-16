import { useCallback, useEffect, useState } from 'react';
import { Brain, Database, RefreshCw, Search, Sparkles } from 'lucide-react';
import { aiApi, customersApi, dealsApi, extractErrorMessage } from '../services/api';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusPill,
  formatDateTime,
} from '../components/common/UI';

export default function MemoryExplorerPage() {
  const [deals, setDeals] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [selectedDealId, setSelectedDealId] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');

  // Stored retained memories
  const [retainedMemories, setRetainedMemories] = useState([]);
  const [loadingMemories, setLoadingMemories] = useState(true);

  // Recalled memories
  const [recallQuery, setRecallQuery] = useState('objections pricing competitors onboarding');
  const [recalledMemories, setRecalledMemories] = useState(null);
  const [recalling, setRecalling] = useState(false);

  // Reflection conclusions
  const [reflectQuery, setReflectQuery] = useState(
    'Which sales strategies succeeded or failed across historical deals and why?'
  );
  const [reflectionResult, setReflectionResult] = useState(null);
  const [reflecting, setReflecting] = useState(false);

  const [error, setError] = useState('');

  const loadStoredMemories = useCallback(async () => {
    setLoadingMemories(true);
    setError('');
    try {
      const res = await aiApi.listMemories({
        customerId: selectedCustomerId || undefined,
        dealId: selectedDealId || undefined,
        limit: 50,
      });
      setRetainedMemories(res.items || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load Hindsight stored memories'));
    } finally {
      setLoadingMemories(false);
    }
  }, [selectedCustomerId, selectedDealId]);

  useEffect(() => {
    Promise.all([dealsApi.list(), customersApi.list()])
      .then(([dealList, custList]) => {
        setDeals(dealList);
        setCustomers(custList);
        if (dealList[0]) setSelectedDealId(dealList[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadStoredMemories();
  }, [loadStoredMemories]);

  const handleRecall = async (e) => {
    e.preventDefault();
    if (!selectedDealId) {
      setError('Select a deal to scope Hindsight RECALL.');
      return;
    }
    setRecalling(true);
    setError('');
    try {
      const res = await aiApi.recall(selectedDealId, recallQuery);
      setRecalledMemories(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Hindsight recall failed'));
    } finally {
      setRecalling(false);
    }
  };

  const handleReflect = async (e) => {
    e.preventDefault();
    if (!selectedDealId) {
      setError('Select a deal to run Hindsight REFLECT.');
      return;
    }
    setReflecting(true);
    setError('');
    try {
      const res = await aiApi.reflect(selectedDealId, reflectQuery);
      setReflectionResult(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Hindsight reflect failed'));
    } finally {
      setReflecting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Hindsight Memory Explorer</h1>
          <p className="mt-1 text-sm text-slate-400">
            Inspect company-isolated Hindsight memories across Stored Facts (RETAIN), Retrieved Context (RECALL), and AI Conclusions (REFLECT).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            className="rounded-xl border border-slate-800 bg-[#0b1324] px-3 py-2 text-xs text-white"
          >
            <option value="">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={selectedDealId}
            onChange={(e) => setSelectedDealId(e.target.value)}
            className="rounded-xl border border-slate-800 bg-[#0b1324] px-3 py-2 text-xs text-white"
          >
            <option value="">Select Deal...</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {d.dealName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadStoredMemories}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1324] px-3 py-2 text-xs text-slate-200 hover:border-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reload
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      {/* RECALL & REFLECT Side-by-Side */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
              <Search className="h-4 w-4" />
              2. Retrieved Memories (Hindsight RECALL)
            </h2>
            <StatusPill value="HINDSIGHT" />
          </div>
          <form onSubmit={handleRecall} className="flex gap-2">
            <input
              value={recallQuery}
              onChange={(e) => setRecallQuery(e.target.value)}
              placeholder="Semantic memory search query..."
              className="flex-1 rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              disabled={recalling || !selectedDealId}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {recalling ? 'Recalling...' : 'Recall'}
            </button>
          </form>

          <div className="mt-4 space-y-2.5 max-h-80 overflow-y-auto">
            {!recalledMemories ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Run Hindsight RECALL to inspect retrieved historical memories for the selected customer/deal.
              </p>
            ) : recalledMemories.results?.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No memories matched this recall query.
              </p>
            ) : (
              recalledMemories.results.map((item, idx) => (
                <div key={item.id || idx} className="rounded-xl border border-slate-800 bg-[#080f1e] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-cyan-300">
                      {item.metadata?.memory_category || item.type || 'memory'}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {formatDateTime(item.mentioned_at || item.metadata?.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-slate-200">{item.text}</p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    Source: {item.metadata?.source || 'hindsight'} · Doc: {item.document_id || '—'}
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <Sparkles className="h-4 w-4" />
              3. AI Conclusions (Hindsight REFLECT)
            </h2>
            <StatusPill value="HINDSIGHT" />
          </div>
          <form onSubmit={handleReflect} className="flex gap-2">
            <input
              value={reflectQuery}
              onChange={(e) => setReflectQuery(e.target.value)}
              placeholder="Ask Hindsight to reason across outcomes & patterns..."
              className="flex-1 rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              disabled={reflecting || !selectedDealId}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {reflecting ? 'Reflecting...' : 'Reflect'}
            </button>
          </form>

          <div className="mt-4 max-h-80 overflow-y-auto">
            {!reflectionResult ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Run Hindsight REFLECT to synthesize cross-deal patterns from retained facts and outcomes.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 text-slate-100 whitespace-pre-line">
                  {reflectionResult.reflection || 'No reflection generated.'}
                </div>
                {reflectionResult.facts?.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Supporting Facts ({reflectionResult.facts.length})
                    </p>
                    {reflectionResult.facts.map((f, i) => (
                      <div key={i} className="rounded-lg border border-slate-800 bg-[#080f1e] p-2.5 text-slate-300">
                        {f.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Stored Facts (RETAIN) */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Database className="h-4 w-4 text-blue-400" />
              1. Stored Facts & Retained Memories (Hindsight Bank)
            </h2>
            <p className="text-xs text-slate-400">
              Verified records retained in your company-scoped Hindsight memory bank.
            </p>
          </div>
          <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300">
            {retainedMemories.length} items
          </span>
        </div>

        {loadingMemories ? (
          <LoadingSpinner label="Fetching retained Hindsight memory units..." />
        ) : retainedMemories.length === 0 ? (
          <EmptyState
            icon={Brain}
            title="No Hindsight memories found for this filter"
            description="Record customer interactions, log deal outcomes, or click Seed Demo Data to populate Hindsight."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {retainedMemories.map((mem, idx) => (
              <div key={mem.id || idx} className="rounded-xl border border-slate-800 bg-[#080f1e] p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <StatusPill value={mem.metadata?.memory_category || mem.type || 'fact'} />
                  <span className="text-[10px] text-slate-500">
                    {formatDateTime(mem.mentioned_at || mem.metadata?.timestamp)}
                  </span>
                </div>
                <p className="mt-2 text-slate-200">{mem.text}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {mem.tags?.slice(0, 5).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-slate-800 bg-[#060b16] px-2 py-0.5 font-mono text-[10px] text-slate-400"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
