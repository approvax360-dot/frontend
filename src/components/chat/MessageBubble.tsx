import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Message, useChatStore } from '../../stores/chatStore';
import { format } from 'date-fns';

interface MessageBubbleProps {
  message: Message;
  showAvatar: boolean;
  isOwn: boolean;
  isGroupChat?: boolean;
}

const MessageBubble = ({ message, showAvatar, isOwn, isGroupChat = false }: MessageBubbleProps) => {
  const [showReactions, setShowReactions] = useState(false);
  const { addReaction } = useChatStore();

  if (message.type === 'system') {
    return (
      <div className="flex items-center justify-center py-2">
        <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-400">
          {message.content}
        </span>
      </div>
    );
  }

  const senderInitials = message.sender?.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

  const handleReaction = (emoji: string) => {
    addReaction(message.id, emoji);
    setShowReactions(false);
  };

  const commonReactions = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
  const taskLink = message.taskMetadata?.link || (message.taskId ? `/tasks/${message.taskId}` : null);
  const taskTitle = message.taskMetadata?.title || 'Open task';

  return (
    <div className={`flex gap-2 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Avatar */}
      {showAvatar && !isOwn && (
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-indigo-600 text-xs font-semibold text-white">
          {senderInitials}
        </div>
      )}
      {showAvatar && isOwn && <div className="w-8" />}

      {/* Message content */}
      <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} max-w-[75%]`}>
        {/* Sender name - always show for clarity */}
        {!isOwn && message.sender && (
          <span className={`mb-1 text-xs font-semibold ${isGroupChat ? 'text-cyan-400' : 'text-slate-400'}`}>
            {message.sender.name}
          </span>
        )}
        {isOwn && (
          <span className="mb-1 text-xs font-semibold text-cyan-300">You</span>
        )}

        {/* Bubble */}
        <div
          className={`group relative rounded-2xl px-4 py-2 ${
            isOwn
              ? 'bg-cyan-600 text-white'
              : 'bg-slate-800 text-slate-100'
          }`}
        >
          {/* Reply preview */}
          {message.replyTo && (
            <div className="mb-2 border-l-2 border-cyan-400/50 pl-2 text-xs opacity-75">
              <div className="font-medium">{message.replyTo.sender?.name}</div>
              <div className="truncate">{message.replyTo.content}</div>
            </div>
          )}

          {/* Task mention card - @mention from task comment */}
          {(message.taskMetadata || message.taskId) && (
            <div className="mb-3 rounded-lg border border-cyan-500/30 bg-slate-800/80 p-3">
              <div className="flex items-center gap-2 mb-1">
                <svg className="h-4 w-4 text-cyan-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                <span className="text-xs font-medium text-cyan-400 uppercase tracking-wide">Task mention</span>
                {message.taskMetadata?.status && (
                  <span className="rounded-full bg-slate-700/80 px-2 py-0.5 text-[10px] text-slate-300 capitalize">
                    {message.taskMetadata.status.replace(/_/g, ' ')}
                  </span>
                )}
              </div>
              {taskLink && (
                <Link
                  to={taskLink}
                  className="block font-semibold text-cyan-300 hover:text-cyan-200 transition-colors truncate"
                  title={taskTitle}
                >
                  {taskTitle}
                </Link>
              )}
            </div>
          )}

          {/* File attachment */}
          {message.type === 'file' && message.fileUrl && (
            <div className="mb-2">
              {message.type === 'image' ? (
                <img
                  src={message.fileUrl}
                  alt={message.fileName || 'Image'}
                  className="max-h-48 rounded-lg"
                />
              ) : (
                <a
                  href={message.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-lg bg-slate-700/50 p-2.5 hover:bg-slate-700 transition-colors"
                >
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-medium block truncate">{message.fileName || 'File'}</span>
                    {message.fileSize && (
                      <span className="text-xs text-slate-400">
                        {(message.fileSize / 1024).toFixed(1)} KB
                      </span>
                    )}
                  </div>
                </a>
              )}
            </div>
          )}

          {/* Message content */}
          <p className="whitespace-pre-wrap break-words">{message.content}</p>

          {/* Timestamp and read receipt */}
          <div className={`mt-1 flex items-center gap-1.5 text-xs ${isOwn ? 'text-cyan-100' : 'text-slate-400'}`}>
            <span className="opacity-75" title={format(new Date(message.createdAt), 'PPpp')}>
              {format(new Date(message.createdAt), 'HH:mm')}
            </span>
            {isOwn && message.readBy && message.readBy.length > 0 && (
              <div className="flex items-center" title="Read">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
            )}
          </div>

          {/* Reactions */}
          {message.reactions && message.reactions.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {Object.entries(
                message.reactions.reduce((acc: any, r: any) => {
                  if (!acc[r.emoji]) acc[r.emoji] = [];
                  acc[r.emoji].push(r);
                  return acc;
                }, {})
              ).map(([emoji, users]: [string, any]) => (
                <button
                  key={emoji}
                  className="rounded-full bg-slate-700/50 px-2 py-0.5 text-xs hover:bg-slate-700"
                  title={users.map((u: any) => u.user.name).join(', ')}
                >
                  {emoji} {users.length}
                </button>
              ))}
            </div>
          )}

          {/* Reaction picker (on hover) */}
          <div className="absolute -bottom-8 left-0 hidden rounded-lg border border-slate-700 bg-slate-800 p-1 shadow-xl group-hover:flex">
            {commonReactions.map((emoji) => (
              <button
                key={emoji}
                onClick={() => handleReaction(emoji)}
                className="rounded p-1 text-lg hover:bg-slate-700"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;

