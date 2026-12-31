import { FormEvent } from 'react';
import { detailPage } from '../../components/detail/styles';
import {
  candidateSource,
  type EvaluationRound,
  type EvaluationTemplate,
} from './evaluationTemplate';

export type EvalFormState = {
  scheduleId: string;
  recommendation: string;
  strengths: string;
  improvements: string;
  remarks: string;
  ratings: Record<string, number>;
  notes: Record<string, string>;
};

export function emptyEvalForm(round?: EvaluationRound | null): EvalFormState {
  const ratings: Record<string, number> = {};
  const notes: Record<string, string> = {};
  (round?.criteria || []).forEach((item) => {
    ratings[item.key] = 3;
    notes[item.key] = '';
  });
  return {
    scheduleId: '',
    recommendation: 'proceed',
    strengths: '',
    improvements: '',
    remarks: '',
    ratings,
    notes,
  };
}

function ScorePicker({
  label,
  hint,
  labels,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  labels: string[];
  value: number;
  onChange: (score: number) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</p>
      <p className="mt-0.5 text-xs text-slate-500">{hint}</p>
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((score) => (
          <button
            key={score}
            type="button"
            onClick={() => onChange(score)}
            className={`rounded-lg border px-1 py-2 text-center transition-colors ${
              value === score
                ? 'border-indigo-500 bg-indigo-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <span className="block text-sm font-semibold">{score}</span>
            <span className={`mt-0.5 block text-[10px] ${value === score ? 'text-indigo-100' : 'text-slate-400'}`}>{labels[score - 1]}</span>
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500">Score {value} / 5 · {labels[value - 1] || 'Select 1 to 5'}</p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className={detailPage.fieldLabel}>{label}</p>
      <p className="mt-0.5 text-sm text-slate-800 dark:text-slate-100">{value === 0 ? 0 : value || '—'}</p>
    </div>
  );
}

export default function CandidateEvaluationForm({
  template,
  round,
  requisition,
  application,
  form,
  onChange,
  onClose,
  onSubmit,
}: {
  template: EvaluationTemplate;
  round: EvaluationRound;
  requisition: any;
  application: any;
  form: EvalFormState;
  onChange: (next: EvalFormState) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const candidate = application?.candidate || {};
  const roundTotal = round.criteria.reduce((sum, item) => sum + Number(form.ratings[item.key] || 0), 0);
  const passed = roundTotal >= round.passMark;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Close feedback drawer" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div>
            <p className={detailPage.sectionLabel}>{template.name}</p>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{round.order}. {round.name}</h2>
            <p className="mt-1 text-xs text-slate-500">Rate each criterion 1–5. Score equals the rating. Pass mark {round.passMark} / {round.maxMarks}.</p>
          </div>
          <button type="button" className={detailPage.btnGhost} onClick={onClose}>Close</button>
        </div>
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-auto px-5 py-4">
            <section className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <p className={detailPage.fieldLabel}>Candidate details</p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <Detail label="Candidate name" value={candidate.name} />
                <Detail label="Position / department" value={[requisition?.jobTitle, requisition?.department?.name].filter(Boolean).join(' · ')} />
                <Detail label="Total / relevant exp. (yrs)" value={candidate.totalExperience} />
                <Detail label="Current location / commute" value={candidate.location} />
                <Detail label="Current CTC" value={candidate.currentCtc} />
                <Detail label="Expected CTC" value={candidate.expectedCtc} />
                <Detail label="Notice period" value={candidate.noticePeriod} />
                <Detail label="Source" value={candidateSource(application)} />
              </div>
            </section>

            {round.criteria.map((item) => (
              <div key={item.key} className="space-y-2">
                <ScorePicker
                  label={`${item.name} · Max ${item.maxMarks}`}
                  hint={item.lookFor}
                  labels={template.scoreLabels}
                  value={form.ratings[item.key] || 3}
                  onChange={(rating) => onChange({ ...form, ratings: { ...form.ratings, [item.key]: rating } })}
                />
                <textarea
                  className={detailPage.fieldTextarea}
                  placeholder={`Evidence / notes for ${item.name}`}
                  value={form.notes[item.key] || ''}
                  onChange={(e) => onChange({ ...form, notes: { ...form.notes, [item.key]: e.target.value } })}
                />
              </div>
            ))}

            <section className={`rounded-xl border px-3 py-3 text-sm ${passed ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
              Round {round.order} total · {roundTotal} / {round.maxMarks} · Pass mark {round.passMark}
              <span className="mt-1 block text-xs">
                {passed ? 'This round meets the pass mark. The candidate can proceed.' : 'This round is below the pass mark. The candidate proceeds only if the round score reaches 60%.'}
              </span>
            </section>

            <label className={detailPage.fieldLabel}>
              Result
              <select className={`${detailPage.fieldSelect} mt-1`} value={form.recommendation} onChange={(e) => onChange({ ...form, recommendation: e.target.value })}>
                <option value="proceed">Proceed</option>
                <option value="hold">Hold</option>
                <option value="reject">Reject</option>
              </select>
            </label>
            <textarea className={detailPage.fieldTextarea} placeholder="Strengths" value={form.strengths} onChange={(e) => onChange({ ...form, strengths: e.target.value })} />
            <textarea className={detailPage.fieldTextarea} placeholder="Improvements" value={form.improvements} onChange={(e) => onChange({ ...form, improvements: e.target.value })} />
            <textarea className={detailPage.fieldTextarea} placeholder="Remarks" value={form.remarks} onChange={(e) => onChange({ ...form, remarks: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-700">
            <button type="button" className={detailPage.btnSecondary} onClick={onClose}>Cancel</button>
            <button className={detailPage.btnPrimary}>Submit evaluation</button>
          </div>
        </form>
      </aside>
    </div>
  );
}
