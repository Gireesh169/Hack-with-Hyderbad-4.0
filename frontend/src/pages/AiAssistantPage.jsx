import { useEffect, useState } from 'react';
import { Bot, Brain, Send, Sparkles, User } from 'lucide-react';
import { aiApi, customersApi, dealsApi, extractErrorMessage } from '../services/api';
import { Card, ErrorBanner, StatusPill } from '../components/common/UI';

const SUGGESTED_QUESTIONS = [
  'What objections has this customer raised?',
  'What happened in the previous meeting?',
  'Which competitors are they considering?',
  'What should I discuss in the next meeting?',
  'What strategies worked in similar deals?',
  'Why is this deal at risk?',
];

export default function AiAssistantPage() {
  const [deals, setDeals] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [selectedDealId, setSelectedDealId] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([dealsApi.list(), customersApi.list()])
      .then(([dealList, custList]) => {
        setDeals(dealList);
        setCustomers(custList);
        if (dealList[0]) setSelectedDealId(dealList[0].id);
      })
      .catch(() => {});
  }, []);

  const sendQuestion = async (text) => {
    const q = (text ?? question).trim();
    if (!q) return;
    setError('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    if (text === undefined) setQuestion('');
    setAsking(true);

    try {
      const res = await aiApi.assistant({
        question: q,
        dealId: selectedDealId || null,
        customerId: selectedCustomerId || null,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          hasEvidence: res.has_historical_evidence,
          memories: res.supporting_memories || [],
          reflection: res.reflection_context,
        },
      ]);
    } catch (err) {
      setError(extractErrorMessage(err, 'AI Assistant request failed'));
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">AI Deal Assistant</h1>
          <p className="mt-1 text-sm text-slate-400">
            Evidence-grounded sales intelligence powered by Hindsight RECALL/REFLECT and OpenRouter.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={selectedDealId}
            onChange={(e) => setSelectedDealId(e.target.value)}
            className="rounded-xl border border-slate-800 bg-[#0b1324] px-3 py-2 text-xs text-white"
          >
            <option value="">All Company Deals</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                Deal: {d.dealName}
              </option>
            ))}
          </select>

          <select
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            className="rounded-xl border border-slate-800 bg-[#0b1324] px-3 py-2 text-xs text-white"
          >
            <option value="">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                Customer: {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={asking}
            onClick={() => sendQuestion(q)}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-[#0b1324] px-3 py-1.5 text-xs text-slate-300 transition hover:border-cyan-500/40 hover:text-cyan-200 disabled:opacity-50"
          >
            <Sparkles className="h-3 w-3 text-cyan-400" />
            {q}
          </button>
        ))}
      </div>

      <Card className="flex h-[540px] flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/10 p-4 text-cyan-300">
                <Bot className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-white">Ask DealMind AI anything about your deals</h2>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                Before answering, the agent recalls Hindsight memories and cites historical evidence—never fabricating interactions.
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-3xl rounded-2xl px-4 py-3 text-sm ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-800 bg-[#080f1e] text-slate-200'
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>

                  {msg.role === 'assistant' && (
                    <div className="mt-3 border-t border-slate-800/80 pt-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <Brain className="h-3.5 w-3.5 text-cyan-400" />
                        <span className="font-medium text-cyan-300">
                          {msg.hasEvidence
                            ? `${msg.memories.length} Hindsight memory item(s) retrieved`
                            : 'No historical Hindsight memories matched'}
                        </span>
                        <StatusPill value={msg.hasEvidence ? 'CONNECTED' : 'NOT_CONFIGURED'} />
                      </div>

                      {msg.memories?.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          {msg.memories.slice(0, 4).map((m, i) => (
                            <div
                              key={i}
                              className="rounded-lg border border-slate-800 bg-[#060b16] p-2 text-[11px] text-slate-400"
                            >
                              {m.text}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))
          )}

          {asking && (
            <div className="flex items-center gap-2 text-xs text-cyan-300">
              <Brain className="h-4 w-4 animate-pulse" />
              Recalling Hindsight memories & synthesizing with OpenRouter...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion();
          }}
          className="flex gap-2 border-t border-slate-800 p-4"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about objections, competitors, meeting history, or next strategy..."
            className="flex-1 rounded-xl border border-slate-800 bg-[#080f1e] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Ask
          </button>
        </form>
      </Card>
    </div>
  );
}
