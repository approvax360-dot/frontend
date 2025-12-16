import { useState, useRef, useEffect } from 'react';

interface User {
  id: string;
  name: string;
  email: string;
}

interface SearchableUserSelectProps {
  users: User[];
  value: string | null;
  onChange: (userId: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export default function SearchableUserSelect({
  users,
  value,
  onChange,
  placeholder = 'Select user...',
  disabled = false,
  className = '',
}: SearchableUserSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Find selected user
  useEffect(() => {
    if (value) {
      const user = users.find(u => u.id === value);
      setSelectedUser(user || null);
      if (user) {
        setSearchQuery(user.name);
      }
    } else {
      setSelectedUser(null);
      setSearchQuery('');
    }
  }, [value, users]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter users based on search query
  const filteredUsers = users.filter(user =>
    user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelect = (user: User) => {
    setSelectedUser(user);
    setSearchQuery(user.name);
    onChange(user.id);
    setIsOpen(false);
  };

  const handleClear = () => {
    setSelectedUser(null);
    setSearchQuery('');
    onChange(null);
    setIsOpen(false);
  };

  const handleInputFocus = () => {
    setIsOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
    } else if (e.key === 'ArrowDown' && isOpen && filteredUsers.length > 0) {
      e.preventDefault();
      // Focus first item (you can enhance this with keyboard navigation)
    }
  };

  return (
    <div ref={containerRef} className={`relative ${isOpen ? 'z-[100]' : 'z-50'} ${className}`}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={handleInputFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pr-8 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-400"
        />
        {selectedUser && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
        {!selectedUser && (
          <svg
            className="absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 pointer-events-none"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        )}
      </div>

      {isOpen && !disabled && filteredUsers.length > 0 && (
        <div className="absolute z-[10000] mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-xl backdrop-blur-none dark:border-slate-700 dark:bg-slate-800" style={{ backgroundColor: 'white' }}>
          <ul className="py-1 bg-white dark:bg-slate-800">
            {filteredUsers.map((user) => (
              <li
                key={user.id}
                onClick={() => handleSelect(user)}
                className={`cursor-pointer px-4 py-2 text-sm transition hover:bg-slate-100 dark:hover:bg-slate-700 ${
                  selectedUser?.id === user.id ? 'bg-cyan-50 dark:bg-cyan-900/20' : ''
                }`}
              >
                <div className="font-medium text-slate-900 dark:text-slate-100">{user.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{user.email}</div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

