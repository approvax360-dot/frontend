import { useState } from 'react';
import { useChatStore } from '../../stores/chatStore';
import { useAuth } from '../../contexts/AuthContext';

const ChatHeader = () => {
  const { activeConversationId, conversations, setPanelOpen, snoozeConversation } = useChatStore();
  const { user } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const [showSnoozeMenu, setShowSnoozeMenu] = useState(false);

  // FALLBACK: If conversation not in list, try to use active ID to show *something* or nothing
  // Ideally, we should fetch it, but for now let's just be safe
  const conversation = conversations.find((c) => c.id === activeConversationId);
  
  if (!conversation) {
    // OPTIONAL: Show a loading header instead of null
    return (
      <div className="flex items-center justify-between border-b border-slate-700/50 bg-slate-800/50 p-4">
        <div className="flex items-center gap-3">
           <div className="h-10 w-10 rounded-full bg-slate-700 animate-pulse" />
           <div className="h-4 w-32 bg-slate-700 rounded animate-pulse" />
        </div>
        <button onClick={() => setPanelOpen(false)} className="text-slate-400">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
    );
  }

  const getConversationName = () => {
    if (conversation.type === 'group') return conversation.name || 'Group Chat';
    
    // Find the other participant (not the current user)
    const otherParticipant = conversation.participants.find((p) => {
      // Try both id formats
      return p.id !== user?.id && (p as any).userId !== user?.id;
    });
    
    if (!otherParticipant) {
      // If no other participant found, try to get any participant that's not the current user
      const anyOther = conversation.participants.find((p) => p.id !== user?.id);
      if (anyOther) {
        return anyOther.name || anyOther.email?.split('@')[0] || 'Unknown User';
      }
      // Last resort - show email or fallback
      return conversation.participants[0]?.email?.split('@')[0] || 'Unknown User';
    }
    
    // Try multiple ways to get the name
    return otherParticipant.name || 
           (otherParticipant as any)?.user?.name ||
           otherParticipant.email?.split('@')[0] ||
           'Unknown User';
  };

  const getConversationAvatar = () => {
    if (conversation.avatar) return conversation.avatar;
    if (conversation.type === 'group') return null;
    const otherParticipant = conversation.participants.find((p) => {
      // Try both id formats
      return p.id !== user?.id && (p as any).userId !== user?.id;
    }) || conversation.participants.find((p) => p.id !== user?.id);
    
    if (otherParticipant) {
      const name = otherParticipant.name || 
                   (otherParticipant as any)?.user?.name ||
                   otherParticipant.email?.split('@')[0];
      if (name) {
        return name
          .split(' ')
          .map((n) => n[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);
      }
    }
    return '?';
  };

  const handleSnooze = async (hours: number) => {
    if (activeConversationId) {
      await snoozeConversation(activeConversationId, hours);
      setShowSnoozeMenu(false);
    }
  };

  const avatar = getConversationAvatar();
  
  // Find the other participant (not the current user)
  const otherParticipant = conversation.type === 'direct' 
    ? (() => {
        // Try to find participant that's not the current user
        let found = conversation.participants.find((p) => {
          return p.id !== user?.id && (p as any).userId !== user?.id;
        });
        
        // If not found with strict check, try simple id check
        if (!found) {
          found = conversation.participants.find((p) => p.id !== user?.id);
        }
        
        // If still not found and we have participants, use the first one
        // (might happen if user ID format doesn't match)
        if (!found && conversation.participants.length > 0) {
          // If only one participant, it might be the other user
          if (conversation.participants.length === 1) {
            found = conversation.participants[0];
          } else {
            // Multiple participants - find one that's not current user by any means
            found = conversation.participants.find((p) => {
              const pId = p.id || (p as any).userId || (p as any).user?.id;
              return pId && pId !== user?.id;
            }) || conversation.participants[0];
          }
        }
        return found || null;
      })()
    : null;
  
  // Get participant info with fallbacks
  const participantName = otherParticipant?.name || 
                          (otherParticipant as any)?.user?.name ||
                          otherParticipant?.email?.split('@')[0] ||
                          (conversation.participants.length > 0 ? conversation.participants[0]?.name || conversation.participants[0]?.email?.split('@')[0] : 'Unknown User');
  const participantEmail = otherParticipant?.email || 
                           (otherParticipant as any)?.user?.email ||
                           (conversation.participants.length > 0 ? conversation.participants[0]?.email : '');

  return (
    <div className="flex items-center justify-between border-b border-slate-700/50 bg-slate-800/50 p-4">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {/* Back button to return to conversation list */}
        <button
          onClick={() => useChatStore.getState().selectConversation(null)}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition-colors"
          title="Back to conversations"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          <span className="hidden sm:inline text-xs font-medium">Back</span>
        </button>

        {/* Avatar with status indicator placeholder */}
        <div className="relative flex-shrink-0">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-indigo-600 text-sm font-semibold text-white">
            {avatar && typeof avatar === 'string' && avatar.length <= 2 ? (
              avatar
            ) : conversation.avatar ? (
              <img src={conversation.avatar} alt={getConversationName()} className="h-full w-full rounded-full object-cover" />
            ) : (
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
            )}
          </div>
          {/* Status indicator placeholder - can be enabled when backend supports it */}
          {/* <div className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-slate-900 bg-green-500" /> */}
        </div>

        {/* Name, email, and participants */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-slate-100 truncate" title={participantName || getConversationName()}>
              {participantName || getConversationName()}
            </h3>
            {/* Role badge placeholder - will show when backend includes role in participant data */}
            {/* {otherParticipant?.role && (
              <span className="rounded-full bg-cyan-600/20 px-2 py-0.5 text-xs text-cyan-300 flex-shrink-0">
                {otherParticipant.role}
              </span>
            )} */}
          </div>
          <div className="flex items-center gap-2 mt-1">
            {conversation.type === 'direct' && (
              <>
                {participantEmail && (
                  <p className="text-sm text-slate-300 truncate font-medium">{participantEmail}</p>
                )}
                
                {/* ENABLED STATUS */}
                <span className="text-xs text-slate-500 mx-1">•</span>
                <span className="text-xs text-slate-400">Offline</span>
              </>
            )}
            {conversation.type === 'group' && (
              <p className="text-sm text-slate-300 font-medium">
                {conversation.participants.length} {conversation.participants.length === 1 ? 'participant' : 'participants'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="relative flex items-center gap-2">
        {/* Snooze button */}
        <div className="relative">
          <button
            onClick={() => setShowSnoozeMenu(!showSnoozeMenu)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-slate-200"
            title="Snooze conversation"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </button>

          {showSnoozeMenu && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setShowSnoozeMenu(false)}
              />
              <div className="absolute right-0 z-20 mt-2 w-48 rounded-lg border border-slate-700 bg-slate-800 shadow-xl">
                <div className="p-2">
                  <div className="px-3 py-2 text-xs font-semibold text-slate-400 uppercase">Snooze for</div>
                  {[1, 2, 4, 8, 24].map((hours) => (
                    <button
                      key={hours}
                      onClick={() => handleSnooze(hours)}
                      className="w-full rounded px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-700"
                    >
                      {hours} {hours === 1 ? 'hour' : 'hours'}
                    </button>
                  ))}
                  <button
                    onClick={() => handleSnooze(0)}
                    className="w-full rounded px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-700"
                  >
                    Unsnooze
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Menu button */}
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition-colors"
          title="More options"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
          </svg>
        </button>

        {/* Close button */}
        <button
          onClick={() => setPanelOpen(false)}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition-colors"
          title="Close chat"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default ChatHeader;

