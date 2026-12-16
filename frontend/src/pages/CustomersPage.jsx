import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Edit3, Plus, Search, Trash2, Users } from 'lucide-react';
import { customersApi, extractErrorMessage } from '../services/api';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  Modal,
  formatDate,
} from '../components/common/UI';

const EMPTY_FORM = {
  name: '',
  companyName: '',
  email: '',
  industry: '',
  contactNumber: '',
  stakeholderInfo: '',
  preferences: '',
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [industry, setIndustry] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await customersApi.list({
        search: search.trim() || undefined,
        industry: industry.trim() || undefined,
      });
      setCustomers(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load customers'));
    } finally {
      setLoading(false);
    }
  }, [search, industry]);

  useEffect(() => {
    loadCustomers();
    const handler = () => loadCustomers();
    window.addEventListener('dealmind:data-updated', handler);
    return () => window.removeEventListener('dealmind:data-updated', handler);
  }, [loadCustomers]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (customer) => {
    setEditing(customer);
    setForm({
      name: customer.name || '',
      companyName: customer.companyName || '',
      email: customer.email || '',
      industry: customer.industry || '',
      contactNumber: customer.contactNumber || '',
      stakeholderInfo: customer.stakeholderInfo || '',
      preferences: customer.preferences || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Customer name is required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await customersApi.update(editing.id, form);
      } else {
        await customersApi.create(form);
      }
      setModalOpen(false);
      await loadCustomers();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save customer'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (customer) => {
    if (!window.confirm(`Delete customer "${customer.name}"?`)) return;
    setError('');
    try {
      await customersApi.remove(customer.id);
      await loadCustomers();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to delete customer'));
    }
  };

  const industries = Array.from(new Set(customers.map((c) => c.industry).filter(Boolean)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Customers</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage customer organizations, stakeholder profiles, preferences, and interaction histories.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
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
              placeholder="Search by customer name, company, or email..."
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="">All Industries</option>
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingSpinner label="Loading customers..." />
      ) : customers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description="Create your first customer or adjust your search filters."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
            >
              Add Customer
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {customers.map((customer) => (
            <Card key={customer.id} className="flex flex-col justify-between p-5 transition hover:border-slate-700">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="rounded-xl bg-blue-500/15 p-2.5 text-cyan-300 ring-1 ring-blue-500/25">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <Link
                        to={`/customers/${customer.id}`}
                        className="block truncate text-base font-semibold text-white hover:text-cyan-300"
                      >
                        {customer.name}
                      </Link>
                      <p className="truncate text-xs text-slate-400">
                        {customer.companyName || customer.industry || 'Enterprise Account'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(customer)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      title="Edit customer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(customer)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                      title="Delete customer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-300">
                  <p className="truncate">
                    <span className="text-slate-500">Industry:</span> {customer.industry || '—'}
                  </p>
                  <p className="truncate">
                    <span className="text-slate-500">Email:</span> {customer.email || '—'}
                  </p>
                  <p className="truncate">
                    <span className="text-slate-500">Stakeholders:</span> {customer.stakeholderInfo || '—'}
                  </p>
                  <p className="line-clamp-2">
                    <span className="text-slate-500">Preferences:</span> {customer.preferences || '—'}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                <span className="text-slate-500">Added {formatDate(customer.createdAt)}</span>
                <Link to={`/customers/${customer.id}`} className="font-medium text-cyan-400 hover:underline">
                  View Profile →
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Customer' : 'Add Customer'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Customer Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="ABC Technologies"
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Legal / Company Name</label>
              <input
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="ABC Technologies Inc."
                className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Industry</label>
              <input
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder="FinTech"
                className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="cto@abctech.com"
                className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Phone</label>
              <input
                value={form.contactNumber}
                onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                placeholder="+1-555-0100"
                className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Key Stakeholders</label>
            <input
              value={form.stakeholderInfo}
              onChange={(e) => setForm({ ...form, stakeholderInfo: e.target.value })}
              placeholder="CTO, VP Engineering, Security Lead"
              className="w-full rounded-xl border border-slate-800 bg-[#080f1e] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Customer Preferences</label>
            <textarea
              rows={3}
              value={form.preferences}
              onChange={(e) => setForm({ ...form, preferences: e.target.value })}
              placeholder="Values guided onboarding, transparent ROI..."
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
              {saving ? 'Saving...' : editing ? 'Update Customer' : 'Create Customer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
