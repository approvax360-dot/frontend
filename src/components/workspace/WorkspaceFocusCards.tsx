import type { FocusPreset } from '../../stores/filterStore';
import type { WorkspaceFocusDto } from '../../hooks/useWorkspaceFocusQuery';
import FocusMetric, { type FocusMetricTone } from '../ui/FocusMetric';

type CardDef = {
  preset: FocusPreset;
  key: keyof WorkspaceFocusDto;
  title: string;
  subtitle: string;
  tone: FocusMetricTone;
};

const CARDS: CardDef[] = [
  {
    preset: 'needsAttention',
    key: 'needsAttention',
    title: 'My Focus',
    subtitle: 'Needs attention',
    tone: 'attention',
  },
  {
    preset: 'dueToday',
    key: 'dueToday',
    title: 'Due Today',
    subtitle: 'Due today',
    tone: 'neutral',
  },
  {
    preset: 'overdue',
    key: 'overdue',
    title: 'Overdue',
    subtitle: 'Take action',
    tone: 'critical',
  },
  {
    preset: 'inProgress',
    key: 'inProgress',
    title: 'In Progress',
    subtitle: 'On track',
    tone: 'neutral',
  },
  {
    preset: 'completedMonth',
    key: 'completedThisMonth',
    title: 'Completed',
    subtitle: 'This month',
    tone: 'neutral',
  },
];

interface WorkspaceFocusCardsProps {
  data?: WorkspaceFocusDto;
  loading?: boolean;
  activePreset: FocusPreset;
  onSelect: (preset: FocusPreset) => void;
}

export default function WorkspaceFocusCards({
  data,
  loading,
  activePreset,
  onSelect,
}: WorkspaceFocusCardsProps) {
  return (
    <section className="border-b border-border-subtle bg-surface-sunken px-4 py-1">
      <div className="grid grid-cols-2 divide-x divide-border-subtle sm:grid-cols-3 lg:grid-cols-5">
        {CARDS.map((card) => {
          const active = activePreset === card.preset;
          const value = data?.[card.key] ?? 0;
          return (
            <FocusMetric
              key={card.preset}
              title={card.title}
              subtitle={card.subtitle}
              value={value}
              active={active}
              loading={loading}
              tone={active ? card.tone : 'neutral'}
              onClick={() => onSelect(active ? 'none' : card.preset)}
            />
          );
        })}
      </div>
    </section>
  );
}
