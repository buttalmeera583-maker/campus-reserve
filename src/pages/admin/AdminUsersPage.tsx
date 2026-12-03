import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppLayout } from '../../components/AppLayout';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../lib/formatters';
import { requireSupabase, supabase } from '../../lib/supabase';
import { formatDatePKT } from '../../lib/timezone';
import type { Profile, UserRole } from '../../types';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    profile: Profile;
    newRole: UserRole;
  } | null>(null);
  const [updating, setUpdating] = useState(false);

  const fetchUsers = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, university_id, role, created_at')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setUsers(data as Profile[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleConfirmRoleChange = async () => {
    if (!pendingRoleChange) return;
    setUpdating(true);
    try {
      const client = requireSupabase();
      const { error } = await client
        .from('profiles')
        .update({ role: pendingRoleChange.newRole })
        .eq('id', pendingRoleChange.profile.id);

      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) =>
          u.id === pendingRoleChange.profile.id
            ? { ...u, role: pendingRoleChange.newRole }
            : u
        )
      );
      toast.success(
        `Updated ${pendingRoleChange.profile.full_name} to ${ROLE_LABELS[pendingRoleChange.newRole]}.`
      );
      setPendingRoleChange(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update user role.');
    } finally {
      setUpdating(false);
    }
  };

  const filtered = users.filter((u) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return `${u.full_name} ${u.email} ${u.university_id} ${u.role}`.toLowerCase().includes(q);
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Manage Users
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            View registered campus accounts and assign Student, Staff, or Admin roles.
          </p>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search name, email, or Reg No..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {filtered.length} users
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Full Name</th>
                  <th className="px-5 py-3.5">University ID</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Joined</th>
                  <th className="px-5 py-3.5">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                      Loading users...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                          {u.full_name}
                          {isSelf && (
                            <span className="ml-2 text-xs text-slate-400">(You)</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {u.university_id || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">{u.email}</td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {formatDatePKT(u.created_at)}
                        </td>
                        <td className="px-5 py-3.5">
                          <select
                            aria-label={`Role for ${u.full_name}`}
                            value={u.role}
                            disabled={isSelf}
                            onChange={(e) =>
                              setPendingRoleChange({
                                profile: u,
                                newRole: e.target.value as UserRole,
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                          >
                            <option value="student">Student</option>
                            <option value="staff">Staff</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingRoleChange)}
        title="Change user role?"
        description={
          pendingRoleChange
            ? `Change ${pendingRoleChange.profile.full_name}'s role from ${ROLE_LABELS[pendingRoleChange.profile.role]} to ${ROLE_LABELS[pendingRoleChange.newRole]}?`
            : ''
        }
        confirmLabel="Update Role"
        cancelLabel="Cancel"
        variant="primary"
        loading={updating}
        onConfirm={handleConfirmRoleChange}
        onCancel={() => setPendingRoleChange(null)}
      />
    </AppLayout>
  );
}
