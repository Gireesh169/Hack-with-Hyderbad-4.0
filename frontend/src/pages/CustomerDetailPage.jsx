import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, Building2, Mail, Phone, Users } from 'lucide-react';
import { customersApi, extractErrorMessage } from '../services/api';
import {
  Card,
  DemoBadge,
  ErrorBanner,
  LoadingSpinner,
  StatusPill,
  formatCurrency,
  formatDate,
  formatDateTime,
} from '../components/common/UI';

export default function CustomerDetailPage() {
  const { id } = useParams();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    customersApi
      .get(id)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load customer details'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <LoadingSpinner label="Loading customer profile..." />;
  if (error) return <ErrorBanner message={error} />;
  if (!detail) return null;

  const { customer, deals, interactions } = detail;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/customers"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1324] px-3 py-1.5 text-xs text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Customers
        </Link>
      </div>

      <Card className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-blue-500/15 p-3.5 text-cyan-300 ring-1 ring-blue-500/25">
              <Building2 className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">{customer.name}</h1>
              <p className="text-sm text-slate-400">
                {customer.companyName || customer.name} · {customer.industry || 'Industry Unspecified'}
              </p>
              <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-500" />
                  {customer.email || '—'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-slate-500" />
                  {customer.contactNumber || '—'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-slate-500" />
                  {customer.stakeholderInfo || 'No stakeholders recorded'}
                </span>
              </div>
            </div>
          </div>
          <span className="text-xs text-slate-500">Customer since {formatDate(customer.createdAt)}</span>
        </div>

        {customer.preferences && (
          <div className="mt-5 rounded-xl border border-slate-800 bg-[#080f1e] p-4 text-xs text-slate-300">
            <span className="font-semibold uppercase tracking-wider text-cyan-400">Preferences: </span>
            {customer.preferences}
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Briefcase className="h-4 w-4 text-cyan-400" />
              Associated Deals ({deals.length})
            </h2>
          </div>
          {deals.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No deals associated with this customer.</p>
          ) : (
            <div className="space-y-3">
              {deals.map((deal) => (
                <Link
                  key={deal.id}
                  to={`/deals/${deal.id}`}
                  className="block rounded-xl border border-slate-800 bg-[#080f1e] p-4 transition hover:border-slate-700"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate font-semibold text-white text-sm">{deal.dealName}</span>
                      <DemoBadge text={deal.dealName} />
                    </div>
                    <StatusPill value={deal.stage} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between text-xs text-slate-400">
                    <span className="font-medium text-cyan-300">
                      {formatCurrency(deal.amount, deal.currency)} · {deal.probability}% prob
                    </span>
                    <StatusPill value={deal.riskLevel} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold text-white">
            Interaction History ({interactions.length})
          </h2>
          {interactions.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No interactions logged yet.</p>
          ) : (
            <div className="space-y-3">
              {interactions.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-800 bg-[#080f1e] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-cyan-300">{item.dealName}</span>
                    <div className="flex items-center gap-1.5">
                      <StatusPill value={item.interactionType} />
                      {item.sentiment && <StatusPill value={item.sentiment} />}
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-200">{item.notes}</p>
                  {item.extractedObjections && (
                    <p className="mt-2 text-[11px] text-amber-300">Objections: {item.extractedObjections}</p>
                  )}
                  <p className="mt-2 text-[10px] text-slate-500">
                    {formatDateTime(item.interactionDate)} · {item.userName} ·{' '}
                    {item.hindsightRetained ? 'Retained in Hindsight' : 'PostgreSQL only'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
