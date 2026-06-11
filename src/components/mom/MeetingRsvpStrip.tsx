interface ParticipantRow {
  invitationStatus?: string;
  user?: { name?: string } | null;
  name?: string | null;
}

interface Props {
  participants?: ParticipantRow[];
}

export default function MeetingRsvpStrip({ participants = [] }: Props) {
  const accepted = participants.filter((p) => p.invitationStatus === 'accepted').length;
  const declined = participants.filter((p) => p.invitationStatus === 'declined').length;
  const pending = participants.filter(
    (p) => !p.invitationStatus || p.invitationStatus === 'pending'
  ).length;

  if (participants.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800/50">
      <span className="font-semibold text-slate-700 dark:text-slate-200">RSVP</span>
      <span className="text-emerald-700 dark:text-emerald-400">{accepted} accepted</span>
      <span className="text-amber-700 dark:text-amber-400">{pending} pending</span>
      {declined > 0 && (
        <span className="text-red-600 dark:text-red-400">{declined} declined</span>
      )}
    </div>
  );
}
