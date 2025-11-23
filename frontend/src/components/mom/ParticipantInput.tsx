import { useState, useRef, useEffect } from 'react';

interface User {
  id: string;
  name: string;
  email: string;
}

interface Participant {
  userId?: string;
  role: 'attendee' | 'guest' | 'cc';
  name?: string;
  email?: string;
}

interface ParticipantInputProps {
  toParticipants: Participant[];
  ccParticipants: Participant[];
  onToChange: (participants: Participant[]) => void;
  onCcChange: (participants: Participant[]) => void;
  users: User[];
  required?: boolean;
}

const ParticipantInput = ({
  toParticipants,
  ccParticipants,
  onToChange,
  onCcChange,
  users,
  required = false,
}: ParticipantInputProps) => {
  const [toInputValue, setToInputValue] = useState('');
  const [ccInputValue, setCcInputValue] = useState('');
  const [showToDropdown, setShowToDropdown] = useState(false);
  const [showCcDropdown, setShowCcDropdown] = useState(false);
  const toInputRef = useRef<HTMLInputElement>(null);
  const ccInputRef = useRef<HTMLInputElement>(null);
  const toDropdownRef = useRef<HTMLDivElement>(null);
  const ccDropdownRef = useRef<HTMLDivElement>(null);

  // Filter users for autocomplete
  const getFilteredUsers = (inputValue: string) => {
    if (!inputValue.trim()) return [];
    const lowerInput = inputValue.toLowerCase();
    return users.filter(
      (user) =>
        user.name.toLowerCase().includes(lowerInput) ||
        user.email.toLowerCase().includes(lowerInput)
    );
  };

  // Check if email is valid
  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  // Check if participant already exists
  const participantExists = (
    participant: Participant,
    list: Participant[]
  ) => {
    if (participant.userId) {
      return list.some((p) => p.userId === participant.userId);
    }
    return list.some(
      (p) => p.email?.toLowerCase() === participant.email?.toLowerCase()
    );
  };

  // Add participant to list
  const addParticipant = (
    participant: Participant,
    isTo: boolean
  ) => {
    if (participantExists(participant, isTo ? toParticipants : ccParticipants)) {
      return;
    }

    if (isTo) {
      onToChange([...toParticipants, { ...participant, role: 'attendee' }]);
      setToInputValue('');
      setShowToDropdown(false);
    } else {
      onCcChange([...ccParticipants, { ...participant, role: 'cc' }]);
      setCcInputValue('');
      setShowCcDropdown(false);
    }
  };

  // Remove participant from list
  const removeParticipant = (index: number, isTo: boolean) => {
    if (isTo) {
      onToChange(toParticipants.filter((_, i) => i !== index));
    } else {
      onCcChange(ccParticipants.filter((_, i) => i !== index));
    }
  };

  // Handle input change for To field
  const handleToInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setToInputValue(value);
    setShowToDropdown(value.trim().length > 0);
  };

  // Handle input change for CC field
  const handleCcInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setCcInputValue(value);
    setShowCcDropdown(value.trim().length > 0);
  };

  // Handle key down for To field
  const handleToKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && toInputValue.trim()) {
      e.preventDefault();
      // Try to find matching user first
      const filtered = getFilteredUsers(toInputValue);
      if (filtered.length === 1) {
        addParticipant({ userId: filtered[0].id }, true);
      } else if (isValidEmail(toInputValue)) {
        // Extract name and email if format is "Name <email@example.com>"
        const match = toInputValue.match(/^(.+?)\s*<(.+?)>$/);
        if (match) {
          addParticipant(
            { name: match[1].trim(), email: match[2].trim() },
            true
          );
        } else {
          addParticipant({ email: toInputValue.trim() }, true);
        }
      }
    } else if (e.key === 'Backspace' && !toInputValue && toParticipants.length > 0) {
      removeParticipant(toParticipants.length - 1, true);
    }
  };

  // Handle key down for CC field
  const handleCcKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && ccInputValue.trim()) {
      e.preventDefault();
      const filtered = getFilteredUsers(ccInputValue);
      if (filtered.length === 1) {
        addParticipant({ userId: filtered[0].id }, false);
      } else if (isValidEmail(ccInputValue)) {
        const match = ccInputValue.match(/^(.+?)\s*<(.+?)>$/);
        if (match) {
          addParticipant(
            { name: match[1].trim(), email: match[2].trim() },
            false
          );
        } else {
          addParticipant({ email: ccInputValue.trim() }, false);
        }
      }
    } else if (e.key === 'Backspace' && !ccInputValue && ccParticipants.length > 0) {
      removeParticipant(ccParticipants.length - 1, false);
    }
  };

  // Handle user selection from dropdown
  const handleUserSelect = (user: User, isTo: boolean) => {
    addParticipant({ userId: user.id }, isTo);
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        toDropdownRef.current &&
        !toDropdownRef.current.contains(event.target as Node) &&
        toInputRef.current &&
        !toInputRef.current.contains(event.target as Node)
      ) {
        setShowToDropdown(false);
      }
      if (
        ccDropdownRef.current &&
        !ccDropdownRef.current.contains(event.target as Node) &&
        ccInputRef.current &&
        !ccInputRef.current.contains(event.target as Node)
      ) {
        setShowCcDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toFilteredUsers = getFilteredUsers(toInputValue);
  const ccFilteredUsers = getFilteredUsers(ccInputValue);

  const getParticipantDisplay = (participant: Participant) => {
    if (participant.userId) {
      const user = users.find((u) => u.id === participant.userId);
      return user ? `${user.name} (${user.email})` : 'Unknown User';
    }
    return participant.name
      ? `${participant.name} (${participant.email})`
      : participant.email || 'Unknown';
  };

  const isInternalUser = (participant: Participant) => !!participant.userId;

  return (
    <div className="space-y-4">
      {/* Attendees: Field */}
      <div>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
          Attendees {required && <span className="text-red-500">*</span>}
        </label>
        <div className="relative">
          <div
            className={`min-h-[44px] w-full rounded-lg border ${
              required && toParticipants.length === 0
                ? 'border-red-300 dark:border-red-500/50'
                : 'border-slate-300 dark:border-slate-600'
            } bg-white dark:bg-slate-800/60 px-3 py-2 flex flex-wrap items-center gap-2 focus-within:ring-2 focus-within:ring-indigo-500/50 focus-within:border-indigo-500 dark:focus-within:border-cyan-500/50 transition-colors`}
          >
            {toParticipants.map((participant, index) => (
              <span
                key={index}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                  isInternalUser(participant)
                    ? 'bg-indigo-100 text-indigo-700 dark:bg-gradient-to-r dark:from-indigo-900/40 dark:to-cyan-900/40 dark:text-indigo-200 dark:border dark:border-indigo-500/30'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="max-w-[200px] truncate">
                  {getParticipantDisplay(participant)}
                </span>
                <button
                  type="button"
                  onClick={() => removeParticipant(index, true)}
                  className="ml-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 p-0.5 transition-colors"
                  aria-label="Remove participant"
                >
                  <svg
                    className="h-3 w-3"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </span>
            ))}
            <input
              ref={toInputRef}
              type="text"
              value={toInputValue}
              onChange={handleToInputChange}
              onKeyDown={handleToKeyDown}
              onFocus={() => setShowToDropdown(toInputValue.trim().length > 0)}
              placeholder={toParticipants.length === 0 ? 'Type name or email...' : ''}
              className="flex-1 min-w-[120px] border-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none"
            />
          </div>
          {showToDropdown && toFilteredUsers.length > 0 && (
            <div
              ref={toDropdownRef}
              className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
            >
              {toFilteredUsers.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => handleUserSelect(user, true)}
                  className="w-full px-4 py-2 text-left text-sm text-slate-900 hover:bg-indigo-50 dark:text-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <div className="font-medium">{user.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {user.email}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* CC: Field */}
      <div>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
          CC
        </label>
        <div className="relative">
          <div className="min-h-[44px] w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/60 px-3 py-2 flex flex-wrap items-center gap-2 focus-within:ring-2 focus-within:ring-indigo-500/50 focus-within:border-indigo-500 dark:focus-within:border-cyan-500/50 transition-colors">
            {ccParticipants.map((participant, index) => (
              <span
                key={index}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                  isInternalUser(participant)
                    ? 'bg-indigo-100 text-indigo-700 dark:bg-gradient-to-r dark:from-indigo-900/40 dark:to-cyan-900/40 dark:text-indigo-200 dark:border dark:border-indigo-500/30'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="max-w-[200px] truncate">
                  {getParticipantDisplay(participant)}
                </span>
                <button
                  type="button"
                  onClick={() => removeParticipant(index, false)}
                  className="ml-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 p-0.5 transition-colors"
                  aria-label="Remove participant"
                >
                  <svg
                    className="h-3 w-3"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </span>
            ))}
            <input
              ref={ccInputRef}
              type="text"
              value={ccInputValue}
              onChange={handleCcInputChange}
              onKeyDown={handleCcKeyDown}
              onFocus={() => setShowCcDropdown(ccInputValue.trim().length > 0)}
              placeholder={ccParticipants.length === 0 ? 'Type name or email...' : ''}
              className="flex-1 min-w-[120px] border-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none"
            />
          </div>
          {showCcDropdown && ccFilteredUsers.length > 0 && (
            <div
              ref={ccDropdownRef}
              className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
            >
              {ccFilteredUsers.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => handleUserSelect(user, false)}
                  className="w-full px-4 py-2 text-left text-sm text-slate-900 hover:bg-indigo-50 dark:text-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <div className="font-medium">{user.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {user.email}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ParticipantInput;

