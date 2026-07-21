import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { useCalendarSyncActions, useCalendarSyncQuery } from '../../hooks/useCalendarSync';
import { cn } from '../../lib/cn';

interface CalendarSyncControlProps {
  compact?: boolean;
}

export default function CalendarSyncControl({ compact = false }: CalendarSyncControlProps) {
  const { data, isLoading } = useCalendarSyncQuery();
  const { connect, disconnect, backfill } = useCalendarSyncActions();
  const [open, setOpen] = useState(false);

  if (isLoading || !data?.configured) return null;

  if (!data.connected) {
    return (
      <button
        type="button"
        onClick={() => connect.mutate()}
        disabled={connect.isLoading}
        className={cn(
          'rounded-md border border-border-subtle text-caption text-ink-secondary transition-colors duration-fast hover:bg-surface-sunken hover:text-ink-primary',
          compact ? 'px-2 py-1' : 'px-2.5 py-1',
        )}
        title="Connect your Google account to sync meetings two-way"
      >
        {connect.isLoading ? 'Connecting…' : 'Sync with Google'}
      </button>
    );
  }

  const needsReauth = data.status === 'needs_reauth';
  const notReady = data.calendarReady === false;
  const lastSync = data.lastSyncedAt
    ? formatDistanceToNow(new Date(data.lastSyncedAt), { addSuffix: true })
    : null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-caption transition-colors duration-fast',
          needsReauth || notReady
            ? 'border-status-attention/40 bg-status-attention-muted text-status-attention'
            : 'border-border-subtle text-ink-secondary hover:bg-surface-sunken',
        )}
      >
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            needsReauth || notReady ? 'bg-status-attention' : 'bg-status-success',
          )}
        />
        Google synced
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute right-0 z-50 mt-1 w-64 rounded-md border border-border-subtle bg-surface-raised p-3 shadow-lg">
            <p className="text-caption font-medium text-ink-primary">Google Calendar</p>
            {data.accountEmail && (
              <p className="mt-0.5 truncate text-caption text-ink-caption">{data.accountEmail}</p>
            )}
            {needsReauth && (
              <p className="mt-2 text-caption text-status-attention">
                Reconnect to resume two-way sync.
              </p>
            )}
            {notReady && !needsReauth && (
              <p className="mt-2 text-caption text-status-attention">
                Finishing calendar setup… refresh in a moment or reconnect.
              </p>
            )}
            {lastSync && (
              <p className="mt-1 text-caption text-ink-caption">Last synced {lastSync}</p>
            )}
            <p className="mt-1 text-caption text-ink-caption">
              Events appear in your dedicated <strong>ApprovaX</strong> calendar in Google — enable
              it in Google Calendar&apos;s left sidebar if you don&apos;t see them on your main view.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => backfill.mutate()}
                disabled={backfill.isLoading}
                className="rounded-md bg-primary px-2 py-1 text-caption font-medium text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {backfill.isLoading ? 'Syncing…' : 'Sync all meetings'}
              </button>
              {needsReauth ? (
                <button
                  type="button"
                  onClick={() => connect.mutate()}
                  disabled={connect.isLoading}
                  className="rounded-md bg-primary px-2 py-1 text-caption font-medium text-white hover:bg-primary-hover"
                >
                  Reconnect
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  disconnect.mutate();
                  setOpen(false);
                }}
                disabled={disconnect.isLoading}
                className="rounded-md border border-border-subtle px-2 py-1 text-caption text-ink-secondary hover:bg-surface-sunken"
              >
                Disconnect
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
