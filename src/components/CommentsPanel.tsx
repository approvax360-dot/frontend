import { useMemo, useState, useRef, useEffect } from 'react';
import { format } from 'date-fns';
import api from '../services/api';
import { confirmDelete } from './Common/confirmDelete';

interface User {
  id: string;
  name: string;
  email: string;
}

interface CommentsPanelProps {
  taskId: string;
  comments: Array<{
    id: string;
    /** Real comment id (the `id` may be a timeline key like `comment-<id>`). */
    commentId?: string;
    content: string;
    createdAt: string;
    editedAt?: string | null;
    user?: { id: string; name: string; role?: string };
  }>;
  commentValue: string;
  onChangeComment: (v: string) => void;
  onSubmit: (value: string, mentionedUserIds?: string[]) => void | Promise<void>;
  headerExtras?: React.ReactNode;
  isSubmitting?: boolean;
  /** When provided together with the handlers below, authors can edit/delete their own comments. */
  currentUserId?: string;
  onEditComment?: (commentId: string, content: string, mentionedUserIds?: string[]) => void | Promise<void>;
  onDeleteComment?: (commentId: string) => void | Promise<void>;
}

export default function CommentsPanel({
  comments,
  commentValue,
  onChangeComment,
  onSubmit,
  headerExtras,
  isSubmitting = false,
  taskId,
  currentUserId,
  onEditComment,
  onDeleteComment,
}: CommentsPanelProps) {
  const [users, setUsers] = useState<User[]>([]);
  // Inline edit / delete state for the user's own comments
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [busyCommentId, setBusyCommentId] = useState<string | null>(null);
  const [showMentionDropdown, setShowMentionDropdown] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionPosition, setMentionPosition] = useState({ top: 0, left: 0 });
  const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);
  // Track user IDs explicitly selected from the mention dropdown
  const [dropdownSelectedIds, setDropdownSelectedIds] = useState<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mentionDropdownRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Safe date formatter for comments
  const formatCommentDate = (dateString?: string | null): string => {
    if (!dateString) return '—';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return '—';
      return format(date, 'MMM dd, yyyy • HH:mm');
    } catch (error) {
      return '—';
    }
  };

  // Fetch users on mount
  useEffect(() => {
    api.get('/users')
      .then(res => setUsers(res.data))
      .catch(err => console.error('Failed to fetch users:', err));
  }, []);

  // Filter users based on mention query
  const filteredMentionUsers = useMemo(() => {
    if (!mentionQuery) return users.slice(0, 5);
    return users
      .filter(user =>
        user.name.toLowerCase().includes(mentionQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(mentionQuery.toLowerCase())
      )
      .slice(0, 5);
  }, [users, mentionQuery]);

  // Handle textarea input and detect @ mentions
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    onChangeComment(value);

    const cursorPosition = e.target.selectionStart;
    const textBeforeCursor = value.substring(0, cursorPosition);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');

    if (lastAtIndex !== -1) {
      const textAfterAt = textBeforeCursor.substring(lastAtIndex + 1);
      // Check if there's a space or newline after @ (meaning mention is complete)
      if (textAfterAt.includes(' ') || textAfterAt.includes('\n')) {
        setShowMentionDropdown(false);
        return;
      }

      // Get the mention query
      const query = textAfterAt;
      setMentionQuery(query);

      // Calculate dropdown position relative to textarea
      if (textareaRef.current && containerRef.current) {
        const textarea = textareaRef.current;
        const container = containerRef.current;
        const rect = textarea.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        
        // Simple position calculation - show below textarea
        setMentionPosition({
          top: rect.height + 5,
          left: 0,
        });
      }
      
      setShowMentionDropdown(true);
      setSelectedMentionIndex(0);
    } else {
      setShowMentionDropdown(false);
    }
  };

  // Handle mention selection
  const handleSelectMention = (user: User) => {
    if (!textareaRef.current) return;

    const value = commentValue;
    const cursorPosition = textareaRef.current.selectionStart;
    const textBeforeCursor = value.substring(0, cursorPosition);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');
    
    if (lastAtIndex !== -1) {
      const textAfterCursor = value.substring(cursorPosition);
      
      const newValue =
        value.substring(0, lastAtIndex) +
        `@${user.name} ` +
        textAfterCursor;
      
      onChangeComment(newValue);
      setShowMentionDropdown(false);

      // Record this user as explicitly selected so handleSubmit always includes them,
      // even if the regex extraction later misidentifies the token boundary.
      setDropdownSelectedIds((prev) =>
        prev.includes(user.id) ? prev : [...prev, user.id]
      );
      
      // Set cursor position after the mention
      setTimeout(() => {
        if (textareaRef.current) {
          const newCursorPos = lastAtIndex + user.name.length + 2; // +2 for @ and space
          textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
          textareaRef.current.focus();
        }
      }, 0);
    }
  };

  // Handle keyboard navigation in mention dropdown
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showMentionDropdown && filteredMentionUsers.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedMentionIndex(prev =>
          prev < filteredMentionUsers.length - 1 ? prev + 1 : prev
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedMentionIndex(prev => (prev > 0 ? prev - 1 : prev));
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSelectMention(filteredMentionUsers[selectedMentionIndex]);
      } else if (e.key === 'Escape') {
        setShowMentionDropdown(false);
      }
    }
  };

  // Extract @mentions from comment text.
  // Strategy: split on "@" and for each segment try to match the BEGINNING of
  // the segment against a known user name (longest match first).  This avoids
  // the greedy-regex problem where "@MVS any further instructions" gets captured
  // as a single token and fails to match any user.
  const extractMentionedUserIds = (text: string): string[] => {
    const seen = new Set<string>();
    const ids: string[] = [];

    // Sorted by name length descending so "John Doe" is tried before "John"
    const sortedUsers = [...users].sort(
      (a, b) => (b.name?.length ?? 0) - (a.name?.length ?? 0)
    );

    const parts = text.split('@');
    for (let i = 1; i < parts.length; i++) {
      const part = parts[i];

      // --- email match: segment contains "@" again (e.g. "user@example.com ...")
      const emailMatch = part.match(/^([\w.-]+@[\w.-]+\.\w+)/);
      if (emailMatch) {
        const emailToken = emailMatch[1].toLowerCase();
        const user = users.find((u) => u.email?.toLowerCase() === emailToken);
        if (user?.id && !seen.has(user.id)) {
          seen.add(user.id);
          ids.push(user.id);
        }
        continue;
      }

      // --- name match: find the longest user name that is a prefix of this segment
      let matched = false;
      for (const user of sortedUsers) {
        if (!user.name) continue;
        const nameLower = user.name.trim().toLowerCase();
        const partLower = part.toLowerCase();
        if (partLower.startsWith(nameLower)) {
          // The character immediately after the name must NOT be a word char
          // (prevents "@Jo" matching "John" when user only typed two letters)
          const charAfter = part[nameLower.length];
          if (!charAfter || !/\w/.test(charAfter)) {
            if (!seen.has(user.id)) {
              seen.add(user.id);
              ids.push(user.id);
            }
            matched = true;
            break;
          }
        }
      }

      // --- fallback: try the first word as a name prefix
      if (!matched) {
        const firstWord = part.split(/\s/)[0].replace(/[^\w]/g, '');
        if (firstWord) {
          const user = users.find(
            (u) => u.name?.trim().toLowerCase().startsWith(firstWord.toLowerCase())
          );
          if (user?.id && !seen.has(user.id)) {
            seen.add(user.id);
            ids.push(user.id);
          }
        }
      }
    }

    return ids;
  };

  // Submit: merge dropdown-selected IDs (guaranteed correct) with regex-extracted
  // IDs (catches manually typed mentions), then pass both to the backend.
  const handleSubmit = async () => {
    const extractedIds = extractMentionedUserIds(commentValue);
    const merged = Array.from(new Set([...dropdownSelectedIds, ...extractedIds]));
    setDropdownSelectedIds([]); // reset for next comment
    await onSubmit(commentValue, merged);
  };

  const startEditing = (commentId: string, content: string) => {
    setEditingCommentId(commentId);
    setEditValue(content);
  };

  const cancelEditing = () => {
    setEditingCommentId(null);
    setEditValue('');
  };

  const handleSaveEdit = async (commentId: string, originalContent: string) => {
    const next = editValue.trim();
    if (!onEditComment || !next) return;
    if (next === originalContent.trim()) {
      cancelEditing();
      return;
    }
    setBusyCommentId(commentId);
    try {
      await onEditComment(commentId, next, extractMentionedUserIds(next));
      cancelEditing();
    } catch {
      // Parent shows the error; keep the editor open so the text isn't lost.
    } finally {
      setBusyCommentId(null);
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!onDeleteComment) return;
    if (!(await confirmDelete({ title: 'Delete comment', mode: 'hold' }))) return;
    setBusyCommentId(commentId);
    try {
      await onDeleteComment(commentId);
      if (editingCommentId === commentId) cancelEditing();
    } catch {
      // Parent shows the error.
    } finally {
      setBusyCommentId(null);
    }
  };

  const placeholder = useMemo(
    () => 'Share progress, ask questions, or mention teammate (@name)',
    []
  );
  return (
    <section className="rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-800/40 p-2.5 transition-all duration-150">
      <header className="flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Comments</h3>
        <div className="ml-auto flex items-center gap-2">{headerExtras}</div>
      </header>
      <div className="mt-2 space-y-3">
        <div ref={containerRef} className="relative rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 px-2.5 py-1.5 focus-within:border-violet-300 dark:focus-within:border-violet-600 transition-colors">
          <textarea
            ref={textareaRef}
            aria-label="Add a comment"
            placeholder={placeholder}
            value={commentValue}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            rows={2}
            className="w-full resize-none bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          
          {/* Mention Dropdown */}
          {showMentionDropdown && filteredMentionUsers.length > 0 && (
            <div
              ref={mentionDropdownRef}
              className="absolute z-50 mt-1 max-h-48 w-64 overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
              style={{
                top: `${mentionPosition.top}px`,
                left: `${mentionPosition.left}px`,
              }}
            >
              <ul className="py-1">
                {filteredMentionUsers.map((user, index) => (
                  <li
                    key={user.id}
                    onClick={() => handleSelectMention(user)}
                    className={`cursor-pointer px-4 py-2 text-sm transition ${
                      index === selectedMentionIndex
                        ? 'bg-violet-50 dark:bg-violet-900/20'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <div className="font-medium text-slate-900 dark:text-slate-100">{user.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{user.email}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-1 flex items-center justify-between">
            <div className="text-[11px] text-slate-400 dark:text-slate-500">
              @ to mention · markdown supported
            </div>
            <button
              type="button"
              disabled={isSubmitting || !commentValue.trim()}
              onClick={handleSubmit}
              className="rounded-md bg-violet-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-violet-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Posting…' : 'Post'}
            </button>
          </div>
        </div>

        <ul className="space-y-2 max-h-[46vh] overflow-auto pr-1">
          {comments.length === 0 && (
            <li className="text-xs text-slate-500 dark:text-slate-400">No comments yet</li>
          )}
          {comments.map((c) => {
            const isReminderAck = c.content.startsWith('[Reminder #');
            const reminderMatch = isReminderAck ? c.content.match(/^\[Reminder #(\d+) Acknowledged\]\s*(.*)$/s) : null;
            const reminderNum = reminderMatch ? reminderMatch[1] : null;
            const reminderBody = reminderMatch ? reminderMatch[2] : null;

            const canModify =
              Boolean(currentUserId) &&
              Boolean(c.commentId) &&
              c.user?.id === currentUserId &&
              !isReminderAck &&
              Boolean(onEditComment || onDeleteComment);
            const isEditing = canModify && editingCommentId === c.commentId;
            const isBusy = busyCommentId === c.commentId;

            return (
              <li
                key={c.id}
                className={`group rounded-lg p-2.5 ${
                  isReminderAck
                    ? 'bg-amber-50/60 dark:bg-amber-900/10'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                } transition-colors`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold text-white ${
                      isReminderAck ? 'bg-amber-500' : 'bg-violet-600'
                    }`}>
                      {isReminderAck ? (
                        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                        </svg>
                      ) : (
                        c.user?.name?.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-200">
                        {c.user?.name}
                        {isReminderAck && reminderNum && (
                          <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-800/30 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            Reminder #{reminderNum} Acknowledged
                          </span>
                        )}
                        {!isReminderAck && c.user?.role && (
                          <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">{c.user.role}</span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-500">
                        {formatCommentDate(c.createdAt)}
                        {c.editedAt && (
                          <span
                            className="ml-1 italic"
                            title={`Edited ${formatCommentDate(c.editedAt)}`}
                          >
                            (edited)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  {canModify && !isEditing && (
                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                      {onEditComment && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEditing(c.commentId as string, c.content)}
                          className="rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                        >
                          Edit
                        </button>
                      )}
                      {onDeleteComment && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(c.commentId as string)}
                          className="rounded px-1.5 py-0.5 text-[11px] font-medium text-rose-500 transition hover:bg-rose-50 disabled:opacity-50 dark:hover:bg-rose-900/20"
                        >
                          {isBusy ? 'Deleting…' : 'Delete'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {isEditing ? (
                  <div className="mt-2">
                    <textarea
                      aria-label="Edit comment"
                      autoFocus
                      rows={3}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          cancelEditing();
                        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                          e.preventDefault();
                          handleSaveEdit(c.commentId as string, c.content);
                        }
                      }}
                      className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-sm text-slate-900 focus:border-violet-300 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-violet-600"
                    />
                    <div className="mt-1.5 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={cancelEditing}
                        disabled={isBusy}
                        className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-60 dark:text-slate-300 dark:hover:bg-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(c.commentId as string, c.content)}
                        disabled={isBusy || !editValue.trim()}
                        className="rounded-md bg-violet-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isBusy ? 'Saving…' : 'Save'}
                      </button>
                    </div>
                  </div>
                ) : (
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">
                  {(isReminderAck && reminderBody !== null ? reminderBody : c.content)
                    .split(/(@\w+(?:\s+\w+)*)/g)
                    .map((part: string, i: number) => {
                      if (part.startsWith('@')) {
                        return (
                          <span key={i} className="font-semibold text-violet-600 dark:text-violet-400">
                            {part}
                          </span>
                        );
                      }
                      return part;
                    })}
                </p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}


