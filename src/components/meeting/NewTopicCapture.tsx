import { RefObject } from 'react';
import SectionLabel from '../detail/SectionLabel';
import { detailPage } from '../detail/styles';

interface NewTopicCaptureProps {
  title: string;
  description: string;
  adding: boolean;
  titleRef?: RefObject<HTMLInputElement | null>;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onSubmit: () => void;
}

export default function NewTopicCapture({
  title,
  description,
  adding,
  titleRef,
  onTitleChange,
  onDescriptionChange,
  onSubmit,
}: NewTopicCaptureProps) {
  return (
    <section className="rounded-xl border border-dashed border-slate-200 bg-white/60 px-4 py-4 dark:border-slate-700 dark:bg-slate-900/20">
      <SectionLabel>New topic</SectionLabel>
      <p className="mt-1 text-xs text-slate-400">
        For items raised during the meeting that were not on the original agenda.
      </p>
      <input
        ref={titleRef}
        type="text"
        value={title}
        onChange={(e) => onTitleChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && title.trim() && !adding) {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder="Topic title"
        className={detailPage.input + ' mt-3'}
      />
      <textarea
        value={description}
        onChange={(e) => onDescriptionChange(e.target.value)}
        placeholder="Optional context"
        rows={2}
        className={detailPage.textarea + ' mt-2'}
      />
      <button
        type="button"
        onClick={onSubmit}
        disabled={!title.trim() || adding}
        className={detailPage.btnPrimary + ' mt-3'}
      >
        {adding ? 'Adding…' : 'Add topic'}
      </button>
    </section>
  );
}
