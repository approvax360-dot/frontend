import { RefObject } from 'react';
import SectionLabel from '../detail/SectionLabel';
import { detailPage } from '../detail/styles';

interface DecisionCaptureProps {
  value: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
  onBlur: () => void;
  disabled?: boolean;
}

export default function DecisionCapture({
  value,
  inputRef,
  onChange,
  onBlur,
  disabled,
}: DecisionCaptureProps) {
  return (
    <div className="mt-4">
      <SectionLabel>Decision</SectionLabel>
      <div className="mt-2 flex items-center gap-2">
        <span className="text-sm text-slate-400" aria-hidden>
          ✓
        </span>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          disabled={disabled}
          placeholder="What was decided?"
          className={detailPage.input}
        />
      </div>
    </div>
  );
}
