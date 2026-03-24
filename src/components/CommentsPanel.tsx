import { useMemo, useState, useRef, useEffect } from 'react';
import { format } from 'date-fns';
import api from '../services/api';

interface User {
  id: string;
  name: string;
  email: string;
}

interface CommentsPanelProps {
  taskId: string;
  comments: Array<{
    id: string;
    content: string;
    createdAt: string;
    user?: { id: string; name: string; role?: string };
  }>;
  commentValue: string;
  onChangeComment: (v: string) => void;
  onSubmit: (value: string, mentionedUserIds?: string[]) => void | Promise<void>;
  headerExtras?: React.ReactNode;
  isSubmitting?: boolean;
}

export default function CommentsPanel({
  comments,
  commentValue,
  onChangeComment,
  onSubmit,
  headerExtras,
  isSubmitting = false,
  taskId,
}: CommentsPanelProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [showMentionDropdown, setShowMentionDropdown] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionPosition, setMentionPosition] = useState({ top: 0, left: 0 });
  const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);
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

  // Extract @mentions from comment text - supports @Name and @email
  const extractMentionedUserIds = (text: string): string[] => {
    const ids: string[] = [];
    const seen = new Set<string>();
    // Match @Name (word chars and spaces) or @email@domain
    const namePattern = /@([\w]+(?:[\s]+[\w]+)*)/g;
    const emailPattern = /@([\w.-]+@[\w.-]+\.\w+)/g;
    const patterns = [namePattern, emailPattern];
    for (const regex of patterns) {
      for (const match of text.matchAll(regex)) {
        const token = match[1].trim();
        if (!token) continue;
        const user =
          users.find((u) => u.name?.trim().toLowerCase() === token.toLowerCase()) ||
          users.find((u) => u.email?.toLowerCase() === token.toLowerCase()) ||
          users.find((u) => u.name?.trim().toLowerCase().startsWith(token.toLowerCase()));
        if (user?.id && !seen.has(user.id)) {
          seen.add(user.id);
          ids.push(user.id);
        }
      }
    }
    return ids;
  };

  // Submit: pass content + mentionedUserIds (backend handles task-chat bridge)
  const handleSubmit = async () => {
    const mentionedUserIds = extractMentionedUserIds(commentValue);
    await onSubmit(commentValue, mentionedUserIds);
  };

  const placeholder = useMemo(
    () => 'Share progress, ask questions, or mention teammate (@name)',
    []
  );
  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-3 sm:p-6 backdrop-blur-sm shadow-lg dark:shadow-cyan-900/20 transition-all duration-200">
      <header className="flex items-center justify-between gap-2 sm:gap-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-200 leading-none">Comments</h3>
        <div className="ml-auto flex items-center gap-2">{headerExtras}</div>
      </header>
      <div className="mt-2 sm:mt-4 space-y-3 sm:space-y-4">
        <div ref={containerRef} className="relative rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 p-3">
          <textarea
            ref={textareaRef}
            aria-label="Add a comment"
            placeholder={placeholder}
            value={commentValue}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            rows={3}
            className="w-full resize-none bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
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
                        ? 'bg-cyan-50 dark:bg-cyan-900/20'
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

          <div className="mt-2 flex items-center justify-between">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Supports basic markdown: <b>bold</b>, <i>italic</i>. Type @ to mention users
            </div>
            <button
              type="button"
              disabled={isSubmitting || !commentValue.trim()}
              onClick={handleSubmit}
              className="rounded-md bg-indigo-600 dark:bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 dark:hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-400 dark:focus:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Posting…' : 'Post'}
            </button>
          </div>
        </div>

        <ul className="space-y-3 max-h-[36vh] overflow-auto pr-1">
          {comments.length === 0 && (
            <li className="text-xs text-slate-500 dark:text-slate-400">No comments yet</li>
          )}
          {comments.map((c) => (
            <li key={c.id} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-semibold text-white">
                    {c.user?.name?.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-200">
                      {c.user?.name} <span className="text-xs text-slate-500 dark:text-slate-400">{c.user?.role || ''}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-500">
                      {formatCommentDate(c.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {/* Owner actions (edit/delete) could be enabled later */}
                </div>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">
                {c.content.split(/(@\w+(?:\s+\w+)*)/g).map((part, i) => {
                  if (part.startsWith('@')) {
                    const name = part.substring(1);
                    const user = users.find(u => u.name === name);
                    return (
                      <span key={i} className="font-semibold text-cyan-600 dark:text-cyan-400">
                        {part}
                      </span>
                    );
                  }
                  return part;
                })}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}


