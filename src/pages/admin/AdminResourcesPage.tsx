import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Edit3, Loader2, Plus, Power, Search, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppLayout } from '../../components/AppLayout';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { RESOURCE_TYPES, RESOURCE_TYPE_LABELS } from '../../lib/formatters';
import { getBookingErrorMessage, requireSupabase, supabase } from '../../lib/supabase';
import type { Resource, ResourceType } from '../../types';

interface ResourceFormState {
  id?: string;
  name: string;
  type: ResourceType;
  capacity: string;
  location: string;
  description: string;
  is_active: boolean;
}

const EMPTY_FORM: ResourceFormState = {
  name: '',
  type: 'classroom',
  capacity: '40',
  location: '',
  description: '',
  is_active: true,
};

export default function AdminResourcesPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ResourceFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Resource | null>(null);
  const [deleteBlockedByBookings, setDeleteBlockedByBookings] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchResources = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('resources')
      .select('id, name, type, capacity, location, description, is_active, created_at')
      .order('name', { ascending: true });

    if (!error && data) {
      setResources(data as Resource[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchResources();
  }, [fetchResources]);

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (res: Resource) => {
    setForm({
      id: res.id,
      name: res.name,
      type: res.type,
      capacity: String(res.capacity),
      location: res.location,
      description: res.description,
      is_active: res.is_active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    const trimmedLocation = form.location.trim();
    const parsedCapacity = Number(form.capacity);

    if (!trimmedName) {
      toast.error('Resource name is required.');
      return;
    }
    if (!trimmedLocation) {
      toast.error('Location is required.');
      return;
    }
    if (!Number.isInteger(parsedCapacity) || parsedCapacity <= 0) {
      toast.error('Capacity must be a positive whole number.');
      return;
    }

    setSaving(true);
    try {
      const client = requireSupabase();
      const payload = {
        name: trimmedName,
        type: form.type,
        capacity: parsedCapacity,
        location: trimmedLocation,
        description: form.description.trim(),
        is_active: form.is_active,
      };

      if (form.id) {
        const { error } = await client.from('resources').update(payload).eq('id', form.id);
        if (error) throw error;
        toast.success(`Updated "${trimmedName}".`);
      } else {
        const { error } = await client.from('resources').insert(payload);
        if (error) throw error;
        toast.success(`Added "${trimmedName}".`);
      }

      setModalOpen(false);
      await fetchResources();
    } catch (err) {
      toast.error(getBookingErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (res: Resource) => {
    try {
      const client = requireSupabase();
      const nextActive = !res.is_active;
      const { error } = await client
        .from('resources')
        .update({ is_active: nextActive })
        .eq('id', res.id);

      if (error) throw error;
      setResources((prev) =>
        prev.map((item) => (item.id === res.id ? { ...item, is_active: nextActive } : item))
      );
      toast.success(nextActive ? `"${res.name}" activated.` : `"${res.name}" deactivated.`);
    } catch (err) {
      toast.error(getBookingErrorMessage(err));
    }
  };

  const requestDelete = async (res: Resource) => {
    setDeleteBlockedByBookings(false);
    setDeleteTarget(res);

    if (!supabase) return;
    const { count } = await supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('resource_id', res.id)
      .in('status', ['pending', 'approved'])
      .gt('end_time', new Date().toISOString());

    if ((count ?? 0) > 0) {
      setDeleteBlockedByBookings(true);
    }
  };

  const handleDeleteOrDeactivate = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const client = requireSupabase();

      if (deleteBlockedByBookings) {
        const { error } = await client
          .from('resources')
          .update({ is_active: false })
          .eq('id', deleteTarget.id);
        if (error) throw error;
        toast.success(`"${deleteTarget.name}" deactivated instead so existing bookings remain intact.`);
      } else {
        const { error } = await client.from('resources').delete().eq('id', deleteTarget.id);
        if (error) throw error;
        toast.success(`"${deleteTarget.name}" deleted.`);
      }

      setDeleteTarget(null);
      await fetchResources();
    } catch (err) {
      toast.error(getBookingErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = resources.filter((r) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return `${r.name} ${r.location} ${RESOURCE_TYPE_LABELS[r.type]}`.toLowerCase().includes(q);
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Manage Campus Resources
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Add, edit, activate, or deactivate rooms and facilities across Arid University.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-900 whitespace-nowrap dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <Plus className="h-4 w-4" />
            <span>Add Resource</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search resources..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {filtered.length} total
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Room Name</th>
                  <th className="px-5 py-3.5">Type</th>
                  <th className="px-5 py-3.5">Location</th>
                  <th className="px-5 py-3.5 text-right">Capacity</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                      Loading resources...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                      No matching resources found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((res) => (
                    <tr
                      key={res.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                        {res.name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                        {RESOURCE_TYPE_LABELS[res.type]}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                        {res.location}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {res.capacity}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${
                            res.is_active
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {res.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(res)}
                            title="Edit resource"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(res)}
                            title={res.is_active ? 'Deactivate' : 'Activate'}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Power className="h-3.5 w-3.5" />
                            <span>{res.is_active ? 'Deactivate' : 'Activate'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDelete(res)}
                            title="Delete resource"
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add / Edit Resource Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-lg dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {form.id ? 'Edit Resource' : 'Add New Resource'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="admin-res-name"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Resource Name
                </label>
                <input
                  id="admin-res-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Lab #3 (Block-B) & Store"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="admin-res-type"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Type
                  </label>
                  <select
                    id="admin-res-type"
                    value={form.type}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, type: e.target.value as ResourceType }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {RESOURCE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {RESOURCE_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-res-cap"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Capacity
                  </label>
                  <input
                    id="admin-res-cap"
                    type="number"
                    min={1}
                    required
                    value={form.capacity}
                    onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-res-loc"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Location
                </label>
                <input
                  id="admin-res-loc"
                  type="text"
                  required
                  value={form.location}
                  onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                  placeholder="Academic Block B, 2nd Floor"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-res-desc"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Description
                </label>
                <textarea
                  id="admin-res-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Equipment, projector details, seating layout..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-teal-800 focus:ring-teal-700"
                />
                <span>Active and available for booking</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{saving ? 'Saving...' : form.id ? 'Save Changes' : 'Create Resource'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteBlockedByBookings
            ? `Cannot delete "${deleteTarget?.name ?? 'resource'}"`
            : `Delete "${deleteTarget?.name ?? 'resource'}"?`
        }
        description={
          deleteBlockedByBookings
            ? 'This resource currently has upcoming pending or approved bookings. Deleting it is blocked to protect active reservations. Would you like to deactivate it instead so no new bookings can be placed?'
            : 'Deleting this resource permanently removes it from the system. Historical bookings linked to it will also be removed.'
        }
        confirmLabel={deleteBlockedByBookings ? 'Deactivate Instead' : 'Delete Resource'}
        cancelLabel="Close"
        variant={deleteBlockedByBookings ? 'primary' : 'danger'}
        loading={deleting}
        onConfirm={handleDeleteOrDeactivate}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppLayout>
  );
}
