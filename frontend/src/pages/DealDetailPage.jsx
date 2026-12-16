import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Brain,
  CheckCircle2,
  GitCompare,
  MessageSquarePlus,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  aiApi,
  dealsApi,
  extractErrorMessage,
  interactionsApi,
} from '../services/api';
import {
  Card,
  DemoBadge,
  ErrorBanner,
  LoadingSpinner,
  Modal,
  StatusPill,
  formatCurrency,
  formatDate,
  formatDateTime,
} from '../components/common/UI';

const STAGES = ['LEAD', 'QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'CLOSED_WON', 'CLOSED_LOST'];
const INTERACTION_TYPES = ['MEETING', 'CALL', 'EMAIL', 'DEMO', 'FEEDBACK', 'FOLLOW_UP'];

export default function DealDetailPage() {
  const { id } = useParams();
  const [timeline, setTimeline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Before vs After Memory Demo state
  const [recWithoutMemory, setRecWithoutMemory] = useState(null);
  const [recWithMemory, setRecWithMemory] = useState(null);
  const [recLoading, setRecLoading] = useState(null);

  // Risk Analysis state
  const [riskData, setRiskData] = useState(null);
  const [riskLoading, setRiskLoading] = useState(false);

  // Interaction modal/form
  const [interactionForm, setInteractionForm] = useState({
    interactionType: 'MEETING',
    notes: '',
    followUpCommitment: '',
    followUpDate: '',
  });
  const [submittingInteraction, setSubmittingInteraction] = useState(false);

  // Outcome modal
  const [outcomeOpen, setOutcomeOpen] = useState(false);
  const [outcomeForm, setOutcomeForm] = useState({
    outcome: 'CLOSED_WON',
    strategyUsed: '',
    feedback: '',
  });
  const [savingOutcome, setSavingOutcome] = useState(false);

  const loadTimeline = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await dealsApi.timeline(id);
      setTimeline(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load deal details'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTimeline();
  }, [loadTimeline]);

  const handleRecommend = async (useMemory) => {
    setRecLoading(useMemory ? 'with' : 'without');
    setError('');
    try {
      const res = await aiApi.recommend(id, useMemory);
      if (useMemory) {
        setRecWithMemory(res);
      } else {
        setRecWithoutMemory(res);
      }
      await loadTimeline();
    } catch (err) {
      setError(extractErrorMessage(err, 'Recommendation request failed'));
    } finally {
      setRecLoading(null);
    }
  };

  const handleRiskAnalysis = async () => {
    setRiskLoading(true);
    setError('');
    try {
      const res = await aiApi.riskAnalysis(id);
      setRiskData(res);
      await loadTimeline();
    } catch (err) {
      setError(extractErrorMessage(err, 'Risk analysis failed'));
    } finally {
      setRiskLoading(false);
    }
  };

  const handleAddInteraction = async (e) => {
    e.preventDefault();
    if (!interactionForm.notes.trim()) return;
    setSubmittingInteraction(true);
    setError('');
    try {
      await interactionsApi.create({
        dealId: id,
        interactionType: interactionForm.interactionType,
        notes: interactionForm.notes,
        followUpCommitment: interactionForm.followUpCommitment || null,
        followUpDate: interactionForm.followUpDate || null,
      });
      setInteractionForm({
        interactionType: 'MEETING',
        notes: '',
        followUpCommitment: '',
        followUpDate: '',
      });
      await loadTimeline();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to record interaction'));
    } finally {
      setSubmittingInteraction(false);
    }
  };

  const handleOutcomeSubmit = async (e) => {
    e.preventDefault();
    setSavingOutcome(true);
    setError('');
    try {
      await dealsApi.recordOutcome(id, outcomeForm);
      setOutcomeOpen(false);
      await loadTimeline();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to record deal outcome'));
    } finally {
      setSavingOutcome(false);
    }
  };

  const handleStageChange = async (stage) => {
    setError('');
    try {
      await dealsApi.updateStage(id, stage);
      await loadTimeline();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update deal stage'));
    }
  };

  if (loading) return <LoadingSpinner label="Loading deal intelligence..." />;
  if (!timeline) return <ErrorBanner message={error || 'Deal not found'} />;

  const { deal, events, outcomes } = timeline;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/deals"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1324] px-3 py-1.5 text-xs text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Pipeline
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={deal.stage}
            onChange={(e) => handleStageChange(e.target.value)}
            className="rounded-xl border border-slate-800 bg-[#0b1324] px-3 py-2 text-xs font-medium text-white"
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                Stage: {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOutcomeOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Record Outcome
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      {/* Deal Header */}
      <Card className="p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-white">{deal.dealName}</h1>
              <DemoBadge text={deal.dealName} />
              <StatusPill value={deal.stage} />
              <StatusPill value={deal.riskLevel} />
            </div>
            <p className="mt-1.5 text-sm text-slate-400">
              Customer:{' '}
              <Link to={`/customers/${deal.customerId}`} className="text-cyan-400 hover:underline">
                {deal.customerName}
              </Link>{' '}
              · Owner: {deal.assignedUserName} · Competitors: {deal.competitors || 'None'}
            </p>
            {deal.description && <p className="mt-2 text-xs text-slate-300">{deal.description}</p>}
          </div>

          <div className="grid grid-cols-3 gap-4 rounded-xl border border-slate-800 bg-[#080f1e] p-4 text-center">
            <div>
              <p className="text-[11px] text-slate-400">Deal Value</p>
              <p className="mt-1 text-base font-bold text-cyan-300">{formatCurrency(deal.amount, deal.currency)}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Risk Score</p>
              <p className="mt-1 text-base font-bold text-white">{deal.riskScore}/100</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Close Date</p>
              <p className="mt-1 text-xs font-semibold text-slate-200">{formatDate(deal.expectedCloseDate)}</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Self-Learning Before vs After Memory Comparison */}
      <Card className="p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <GitCompare className="h-5 w-5 text-cyan-400" />
              Self-Learning Recommendation Comparison (Before vs. After Hindsight Memory)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Compare generic baseline advice against Hindsight RECALL + REFLECT recommendations grounded in past interactions and verified outcomes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={recLoading !== null}
              onClick={() => handleRecommend(false)}
              className="rounded-xl border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              {recLoading === 'without' ? 'Running Baseline...' : '1. Without Memory'}
            </button>
            <button
              type="button"
              disabled={recLoading !== null}
              onClick={() => handleRecommend(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              <Brain className="h-3.5 w-3.5" />
              {recLoading === 'with' ? 'Recalling & Reflecting...' : '2. With Hindsight Memory'}
            </button>
          </div>
        </div>

        {(recWithoutMemory || recWithMemory) && (
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#080f1e] p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Baseline (No Historical Memory)
                </span>
                {recWithoutMemory && <StatusPill value={recWithoutMemory.priority} />}
              </div>
              {recWithoutMemory ? (
                <div className="space-y-3 text-xs text-slate-300">
                  <ul className="list-disc space-y-1 pl-4 text-slate-100">
                    {recWithoutMemory.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                  <p className="text-slate-400">
                    <strong className="text-slate-300">Reasoning:</strong> {recWithoutMemory.reasoning}
                  </p>
                  <p className="rounded-lg border border-slate-800 bg-[#060b16] p-2.5 text-amber-300/90">
                    {recWithoutMemory.historical_evidence_summary}
                  </p>
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-slate-500">
                  Click &ldquo;1. Without Memory&rdquo; to generate baseline advice.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-cyan-500/35 bg-[#081326] p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Hindsight Memory + Reflection
                </span>
                {recWithMemory && <StatusPill value={recWithMemory.priority} />}
              </div>
              {recWithMemory ? (
                <div className="space-y-3 text-xs text-slate-200">
                  <ul className="list-disc space-y-1 pl-4 text-white">
                    {recWithMemory.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                  <p className="text-slate-300">
                    <strong className="text-cyan-300">Evidence-Backed Reasoning:</strong> {recWithMemory.reasoning}
                  </p>
                  <div className="rounded-lg border border-cyan-500/25 bg-[#060d1b] p-2.5">
                    <p className="font-semibold text-cyan-300">
                      Recalled Hindsight Evidence ({recWithMemory.recalled_memories?.length || 0} memories)
                    </p>
                    <p className="mt-1 text-slate-300">{recWithMemory.historical_evidence_summary}</p>
                    {recWithMemory.recalled_memories?.slice(0, 3).map((mem, idx) => (
                      <p key={idx} className="mt-1.5 border-l-2 border-cyan-500/40 pl-2 text-[11px] text-slate-400">
                        {mem.text}
                      </p>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-slate-500">
                  Click &ldquo;2. With Hindsight Memory&rdquo; to recall past interactions & outcomes.
                </p>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Risk Analysis & Interaction Logger */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              Deal Risk Intelligence
            </h2>
            <button
              type="button"
              onClick={handleRiskAnalysis}
              disabled={riskLoading}
              className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
            >
              {riskLoading ? 'Analyzing Risk...' : 'Run Risk Analysis'}
            </button>
          </div>

          {riskData ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#080f1e] p-3">
                <span className="text-slate-400">Evaluated Risk Score</span>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold text-white">{riskData.risk_score}/100</span>
                  <StatusPill value={riskData.risk_level} />
                </div>
              </div>
              <div>
                <p className="font-semibold text-emerald-300">Verified Business Facts</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                  {riskData.verified_business_facts.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-amber-300">AI Risk Estimates</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                  {riskData.ai_risk_estimates.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-cyan-300">Recommended Mitigation</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-200">
                  {riskData.recommended_mitigation.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-500">
              <AlertTriangle className="mx-auto mb-2 h-6 w-6 text-slate-600" />
              Run AI Risk Analysis to evaluate delays, pricing objections, competitor pressure, and Hindsight risk evidence.
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <MessageSquarePlus className="h-4 w-4 text-cyan-400" />
            Log Interaction (PostgreSQL → OpenRouter → Hindsight RETAIN)
          </h2>
          <form onSubmit={handleAddInteraction} className="space-y-3">
            <select
              value={interactionForm.interactionType}
              onChange={(e) => setInteractionForm({ ...interactionForm, interactionType: e.target.value })}
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-xs text-white"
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
              value={interactionForm.notes}
              onChange={(e) => setInteractionForm({ ...interactionForm, notes: e.target.value })}
              placeholder="Record meeting notes, objections, competitor mentions, pricing feedback..."
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                value={interactionForm.followUpCommitment}
                onChange={(e) =>
                  setInteractionForm({ ...interactionForm, followUpCommitment: e.target.value })
                }
                placeholder="Follow-up commitment (optional)"
                className="rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-xs text-white placeholder-slate-500"
              />
              <input
                type="date"
                value={interactionForm.followUpDate}
                onChange={(e) => setInteractionForm({ ...interactionForm, followUpDate: e.target.value })}
                className="rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              disabled={submittingInteraction}
              className="w-full rounded-xl bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {submittingInteraction
                ? 'Saving, Analyzing & Retaining in Hindsight...'
                : 'Save Interaction & Retain Memory'}
            </button>
          </form>
        </Card>
      </div>

      {/* Deal Timeline & Outcomes */}
      <Card className="p-5">
        <h2 className="mb-4 text-sm font-semibold text-white">
          Deal Timeline ({events.length} events · {outcomes.length} verified outcome(s))
        </h2>
        <div className="space-y-3">
          {events.map((ev) => (
            <div key={`${ev.eventType}-${ev.id}`} className="rounded-xl border border-slate-800 bg-[#080f1e] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-cyan-300">{ev.title}</span>
                <span className="text-[11px] text-slate-500">
                  {formatDateTime(ev.timestamp)} · {ev.actorName}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-200 whitespace-pre-line">{ev.description}</p>
              {ev.metadataSummary && <p className="mt-1.5 text-[11px] text-slate-400">{ev.metadataSummary}</p>}
            </div>
          ))}
        </div>
      </Card>

      <Modal open={outcomeOpen} onClose={() => setOutcomeOpen(false)} title="Record Verified Deal Outcome">
        <form onSubmit={handleOutcomeSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Outcome</label>
            <select
              value={outcomeForm.outcome}
              onChange={(e) => setOutcomeForm({ ...outcomeForm, outcome: e.target.value })}
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white"
            >
              <option value="CLOSED_WON">CLOSED_WON</option>
              <option value="CLOSED_LOST">CLOSED_LOST</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Strategy Used</label>
            <textarea
              rows={2}
              value={outcomeForm.strategyUsed}
              onChange={(e) => setOutcomeForm({ ...outcomeForm, strategyUsed: e.target.value })}
              placeholder="e.g. Provided 12-month ROI breakdown and guided onboarding support"
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Verified Feedback</label>
            <textarea
              rows={2}
              value={outcomeForm.feedback}
              onChange={(e) => setOutcomeForm({ ...outcomeForm, feedback: e.target.value })}
              placeholder="Why the customer signed or chose a competitor"
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOutcomeOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingOutcome}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {savingOutcome ? 'Retaining Outcome...' : 'Save & Retain in Hindsight'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
