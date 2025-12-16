interface TypingIndicatorProps {
  userIds: string[];
}

const TypingIndicator = ({ userIds }: TypingIndicatorProps) => {
  if (userIds.length === 0) return null;

  return (
    <div className="flex items-center gap-2 px-4 py-2">
      <div className="flex gap-1">
        <div className="h-2 w-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '0ms' }} />
        <div className="h-2 w-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '150ms' }} />
        <div className="h-2 w-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
      <span className="text-xs text-slate-400">
        {userIds.length === 1 ? 'Someone is typing...' : `${userIds.length} people are typing...`}
      </span>
    </div>
  );
};

export default TypingIndicator;

