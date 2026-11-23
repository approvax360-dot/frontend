import { FormEvent, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { detailPage } from '../detail/styles';
import type { NotePermission, NoteShareRole } from '../../types/notes';

interface OrgUser {
  id: string;
  name: string;
  email: string;
  departmentId?: string | null;
}

interface ShareNoteModalProps {
  noteId: string;
  noteTitle: string;
  isOwner: boolean;
  onClose: () => void;
}

export default function ShareNoteModal({
  noteId,
  noteTitle,
  isOwner,
  onClose,
}: ShareNoteModalProps) {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<OrgUser[]>([]);
  const [permissions, setPermissions] = useState<NotePermission[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [role, setRole] = useState<NoteShareRole>('viewer');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [revokingUserId, setRevokingUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [usersRes, sharesRes] = await Promise.all([
          api.get('/users'),
          api.notes.listShares(noteId),
        ]);
        if (cancelled) return;
        setUsers(usersRes.data || []);
        setPermissions(sharesRes.data?.permissions || []);
      } catch (err: any) {
        console.error('Failed to load note shares', err);
        if (!cancelled) setError(err.response?.data?.error || 'Could not load sharing options.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [noteId]);

  const sharedUserIds = useMemo(
    () => new Set(permissions.map((permission) => permission.userId)),
    [permissions],
  );

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter((user) => {
      if (user.id === currentUser?.id) return false;
      if (sharedUserIds.has(user.id)) return false;
      if (!query) return true;
      return (
        user.name.toLowerCase().includes(query) || user.email.toLowerCase().includes(query)
      );
    });
  }, [users, searchQuery, currentUser?.id, sharedUserIds]);

  const toggleUser = (userId: string) => {
    setSelectedUserIds((current) => {
      const next = new Set(current);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleShare = async (event: FormEvent) => {
    event.preventDefault();
    if (!isOwner || selectedUserIds.size === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await api.notes.share(noteId, {
        userIds: Array.from(selectedUserIds),
        role,
      });
      const created = (response.data?.permissions || []) as NotePermission[];
      setPermissions((current) => {
        const byUser = new Map(current.map((entry) => [entry.userId, entry]));
        created.forEach((entry) => byUser.set(entry.userId, entry));
        return Array.from(byUser.values());
      });
      setSelectedUserIds(new Set());
      setSearchQuery('');
    } catch (err: any) {
      console.error('Failed to share note', err);
      setError(err.response?.data?.error || 'Could not share this note.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (userId: string) => {
    if (!isOwner) return;
    setRevokingUserId(userId);
    setError(null);
    try {
      await api.notes.revokeShare(noteId, userId);
      setPermissions((current) => current.filter((entry) => entry.userId !== userId));
    } catch (err: any) {
      console.error('Failed to revoke note share', err);
      setError(err.response?.data?.error || 'Could not remove access.');
    } finally {
      setRevokingUserId(null);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-lg bg-white shadow-xl dark:bg-slate-800">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Share note</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Within your organization ·{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {noteTitle.trim() || 'Untitled'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            aria-label="Close"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && (
            <div className="mb-4 rounded-md bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-400">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-10">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" />
            </div>
          ) : (
            <>
              <div className="mb-5">
                <p className={`${detailPage.sectionLabel} mb-2`}>People with access</p>
                {permissions.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Not shared with anyone yet.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {permissions.map((permission) => (
                      <li
                        key={permission.id}
                        className="flex items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2 dark:border-slate-700"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {permission.user.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">{permission.user.email}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs uppercase tracking-wide text-slate-500">
                            {permission.role}
                          </span>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => void handleRevoke(permission.userId)}
                              disabled={revokingUserId === permission.userId}
                              className={`${detailPage.btnGhost} text-xs`}
                            >
                              {revokingUserId === permission.userId ? 'Removing…' : 'Remove'}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {isOwner ? (
                <form onSubmit={handleShare} className="space-y-4 border-t border-slate-100 pt-4 dark:border-slate-700">
                  <div>
                    <label className={detailPage.fieldLabel} htmlFor="note-share-role">
                      Access
                    </label>
                    <select
                      id="note-share-role"
                      value={role}
                      onChange={(event) => setRole(event.target.value as NoteShareRole)}
                      className={`${detailPage.fieldSelect} mt-1`}
                    >
                      <option value="viewer">Can view</option>
                      <option value="editor">Can edit</option>
                    </select>
                  </div>

                  <div>
                    <label className={detailPage.fieldLabel} htmlFor="note-share-search">
                      Add people
                    </label>
                    <input
                      id="note-share-search"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Search by name or email"
                      className={`${detailPage.fieldInput} mt-1`}
                    />
                  </div>

                  <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2 dark:border-slate-700">
                    {filteredUsers.length === 0 ? (
                      <p className="px-2 py-4 text-center text-sm text-slate-500">
                        {searchQuery ? 'No matching people' : 'Everyone available is already shared'}
                      </p>
                    ) : (
                      filteredUsers.map((user) => {
                        const selected = selectedUserIds.has(user.id);
                        return (
                          <button
                            key={user.id}
                            type="button"
                            onClick={() => toggleUser(user.id)}
                            className={`flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left transition-colors ${
                              selected
                                ? 'bg-accent-muted text-ink-primary'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-700/60'
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                                {user.name}
                              </span>
                              <span className="block truncate text-xs text-slate-500">{user.email}</span>
                            </span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                selected
                                  ? 'border-slate-700 bg-slate-700 text-white dark:border-slate-200 dark:bg-slate-200 dark:text-slate-900'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                              aria-hidden
                            >
                              {selected && (
                                <svg className="h-2.5 w-2.5" viewBox="0 0 20 20" fill="currentColor">
                                  <path
                                    fillRule="evenodd"
                                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                    clipRule="evenodd"
                                  />
                                </svg>
                              )}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </form>
              ) : (
                <p className="border-t border-slate-100 pt-4 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  Only the owner can change who this note is shared with.
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 dark:border-slate-700">
          <span className="text-sm text-slate-500">
            {isOwner && selectedUserIds.size > 0
              ? `${selectedUserIds.size} selected`
              : ''}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={detailPage.btnSecondary}>
              Done
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={(event) => void handleShare(event)}
                disabled={selectedUserIds.size === 0 || submitting || loading}
                className={detailPage.btnPrimary}
              >
                {submitting ? 'Sharing…' : 'Share'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
