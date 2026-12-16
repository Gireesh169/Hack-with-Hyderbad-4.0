import { AlertCircle, Loader2, X } from 'lucide-react';

export function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border border-slate-800/90 bg-[#0b1324]/85 backdrop-blur-sm shadow-lg shadow-black/20 ${className}`}
    >
      {children}
    </div>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'blue' }) {
  const accentMap = {
    blue: 'bg-blue-500/15 text-blue-400 ring-blue-500/25',
    cyan: 'bg-cyan-500/15 text-cyan-300 ring-cyan-500/25',
    emerald: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/25',
    amber: 'bg-amber-500/15 text-amber-300 ring-amber-500/25',
    rose: 'bg-rose-500/15 text-rose-300 ring-rose-500/25',
  };

  return (
    <Card className="p-5 transition hover:border-slate-700/90">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-white">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`rounded-xl p-2.5 ring-1 ${accentMap[accent] || accentMap.blue}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </Card>
  );
}

export function StatusPill({ value }) {
  const normalized = String(value || 'UNKNOWN').toUpperCase();
  let cls = 'border-slate-700 bg-slate-800/80 text-slate-300';
  if (['UP', 'CONNECTED', 'WON', 'CLOSED_WON', 'LOW', 'POSITIVE', 'TRUE'].includes(normalized)) {
    cls = 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300';
  } else if (['MEDIUM', 'NEGOTIATION', 'PROPOSAL', 'NOT_CONFIGURED', 'DEGRADED', 'CONCERNED', 'NEUTRAL'].includes(normalized)) {
    cls = 'border-amber-500/30 bg-amber-500/15 text-amber-300';
  } else if (['HIGH', 'CRITICAL', 'LOST', 'CLOSED_LOST', 'DOWN', 'AUTH_ERROR', 'NEGATIVE'].includes(normalized)) {
    cls = 'border-rose-500/30 bg-rose-500/15 text-rose-300';
  } else if (['ACTIVE', 'LEAD', 'QUALIFICATION', 'OPENROUTER', 'HINDSIGHT'].includes(normalized)) {
    cls = 'border-cyan-500/30 bg-cyan-500/15 text-cyan-300';
  }

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${cls}`}>
      {normalized.replace(/_/g, ' ')}
    </span>
  );
}

export function DemoBadge({ text }) {
  if (!text || !String(text).includes('[Demo]')) return null;
  return (
    <span className="inline-flex items-center rounded-md border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-cyan-300">
      Demo
    </span>
  );
}

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-slate-400">
      <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="text-rose-300 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <Card className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-slate-400">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-medium text-white">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-slate-400">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </Card>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className={`w-full ${maxWidth} rounded-2xl border border-slate-800 bg-[#0b1324] shadow-2xl`}>
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <h3 className="text-base font-semibold text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[80vh] overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function formatCurrency(value, currency = 'USD') {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
