import { useEffect, useState } from 'react';
import { Brain, CalendarClock, CheckCircle2, HelpCircle, ShieldAlert } from 'lucide-react';
import { aiApi, dealsApi, extractErrorMessage } from '../services/api';
import { Card, EmptyState, ErrorBanner, LoadingSpinner } from '../components/common/UI';

export default function MeetingPrepPage() {
  const [deals, setDeals] = useState([]);
  const [selectedDealId, setSelectedDealId] = useState('');
  const [brief, setBrief] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    dealsApi
      .list()
      .then((list) => {
        setDeals(list);
        if (list[0]) setSelectedDealId(list[0].id);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load deals')));
  }, []);

  const handleGenerate = async () => {
    if (!selectedDealId) return;
    setLoading(true);
    setError('');
    try {
      const data = await aiApi.meetingPrep(selectedDealId);
      setBrief(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate meeting brief'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">AI Meeting Preparation</h1>
          <p className="mt-1 text-sm text-slate-400">
            Generate an executive meeting brief combining CRM history and recalled Hindsight memories.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={selectedDealId}
            onChange={(e) => setSelectedDealId(e.target.value)}
            className="rounded-xl border border-slate-800 bg-[#0b1324] px-3 py-2 text-xs text-white"
          >
            <option value="">Select Deal...</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {d.dealName} ({d.customerName})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!selectedDealId || loading}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            <CalendarClock className="h-4 w-4" />
            {loading ? 'Preparing Brief...' : 'Generate Meeting Brief'}
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      {loading && <LoadingSpinner label="Recalling Hindsight memories and generating brief with OpenRouter..." />}

      {!loading && !brief && (
        <EmptyState
          icon={CalendarClock}
          title="Select a deal to generate a meeting brief"
          description="DealMind AI pulls previous meetings, unresolved objections, competitor notes, promises, and suggested questions."
        />
      )}

      {!loading && brief && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-cyan-300">Customer Background</h2>
              <p className="mt-2 text-sm text-slate-200">{brief.customer_background}</p>
            </Card>
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-cyan-300">Previous Interaction Summary</h2>
              <p className="mt-2 text-sm text-slate-200">{brief.previous_interaction_summary}</p>
            </Card>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <BriefList title="Unresolved Objections" items={brief.unresolved_objections} tone="amber" />
            <BriefList title="Competitor Information" items={brief.competitor_information} tone="rose" />
            <BriefList title="Stakeholder Concerns" items={brief.stakeholder_concerns} tone="blue" />
            <BriefList title="Previous Promises" items={brief.previous_promises} tone="cyan" />
            <BriefList title="Pending Follow-Ups" items={brief.pending_follow_ups} tone="amber" />
            <BriefList title="Potential Risks" items={brief.potential_risks} tone="rose" icon={ShieldAlert} />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <BriefList title="Suggested Discovery Questions" items={brief.suggested_questions} tone="cyan" icon={HelpCircle} />
            <BriefList title="Recommended Talking Points" items={brief.recommended_talking_points} tone="emerald" icon={CheckCircle2} />
          </div>

          <Card className="border-cyan-500/35 bg-[#081326] p-5">
            <h2 className="text-sm font-semibold text-cyan-300">Suggested Next Action</h2>
            <p className="mt-1.5 text-sm text-white">{brief.suggested_next_action}</p>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Brain className="h-4 w-4 text-cyan-400" />
              Supporting Hindsight Memories ({brief.supporting_memories?.length || 0})
            </h2>
            {brief.supporting_memories?.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No historical Hindsight memories were matched for this deal.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {brief.supporting_memories.map((m, i) => (
                  <div key={i} className="rounded-xl border border-slate-800 bg-[#080f1e] p-3 text-xs text-slate-300">
                    {m.text}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

function BriefList({ title, items = [], tone = 'blue', icon: Icon }) {
  const borderTone = {
    amber: 'border-amber-500/20',
    rose: 'border-rose-500/20',
    cyan: 'border-cyan-500/20',
    emerald: 'border-emerald-500/20',
    blue: 'border-slate-800',
  }[tone];

  return (
    <Card className={`p-5 ${borderTone}`}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
        {Icon && <Icon className="h-4 w-4 text-cyan-400" />}
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">None recorded.</p>
      ) : (
        <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs text-slate-300">
          {items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}
