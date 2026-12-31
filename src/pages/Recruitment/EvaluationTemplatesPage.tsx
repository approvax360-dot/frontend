import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { detailPage } from '../../components/detail/styles';
import { TEMPLATE_1, type EvaluationTemplate } from './evaluationTemplate';

export default function EvaluationTemplatesPage() {
  const [meta, setMeta] = useState<any>(null);
  const [templates, setTemplates] = useState<EvaluationTemplate[]>([TEMPLATE_1]);
  const [defaultTemplateId, setDefaultTemplateId] = useState(TEMPLATE_1.id);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savingId, setSavingId] = useState('');

  const load = () => {
    Promise.all([api.get('/recruitment/meta'), api.get('/recruitment/evaluation-templates')])
      .then(([m, t]) => {
        setMeta(m.data);
        setTemplates(t.data.templates?.length ? t.data.templates : [TEMPLATE_1]);
        setDefaultTemplateId(t.data.defaultTemplateId || TEMPLATE_1.id);
      })
      .catch((e) => setError(e?.response?.data?.error || 'Failed to load evaluation templates'));
  };

  useEffect(() => {
    load();
  }, []);

  const makeDefault = async (templateId: string) => {
    setSavingId(templateId);
    setError('');
    setNotice('');
    try {
      const res = await api.put('/recruitment/evaluation-templates/default', { templateId });
      setTemplates(res.data.templates?.length ? res.data.templates : templates);
      setDefaultTemplateId(res.data.defaultTemplateId || templateId);
      setNotice('Default evaluation template saved. New interview pipelines and evaluation forms will use it.');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save default template');
    } finally {
      setSavingId('');
    }
  };

  const canEdit = !!meta?.isHr;

  return (
    <div className="h-full overflow-auto bg-slate-50 p-4 dark:bg-slate-900 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">Evaluation templates</h1>
            <p className="text-sm text-slate-500">Interview rounds, scoring, and the candidate evaluation sheet used after each interview.</p>
          </div>
          <Link to="/recruitment" className="text-sm text-indigo-700">Back</Link>
        </div>
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
        {notice && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>}
        {templates.map((template) => {
          const isDefault = template.id === defaultTemplateId;
          return (
            <section key={template.id} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className={detailPage.sectionLabel}>{isDefault ? 'Default template' : 'Available template'}</p>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{template.name}</h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{template.description}</p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    className={isDefault ? detailPage.btnSecondary : detailPage.btnPrimary}
                    disabled={isDefault || savingId === template.id}
                    onClick={() => makeDefault(template.id)}
                  >
                    {isDefault ? 'Default for recruitment' : savingId === template.id ? 'Saving…' : 'Make default'}
                  </button>
                )}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Rating scale: 5 Outstanding, 4 Good, 3 Acceptable, 2 Weak, 1 Poor. Grand total {template.totalMarks}. Final decision: {template.finalDecision.strongHireMin}+ Strong hire, {template.finalDecision.hireMin}–{template.finalDecision.strongHireMin - 1} Hire, below {template.finalDecision.hireMin} Do not hire.
              </p>
              <div className="space-y-3">
                {template.rounds.map((round) => (
                  <div key={round.key} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{round.order}. {round.name}</p>
                    <p className="text-xs text-slate-500">Interviewer: {round.interviewerRole} · Max {round.maxMarks} · Pass mark {round.passMark}</p>
                    <ul className="mt-2 space-y-1 text-sm text-slate-700 dark:text-slate-200">
                      {round.criteria.map((item) => (
                        <li key={item.key}>
                          <span className="font-medium">{item.name}</span>
                          <span className="text-slate-500"> · {item.lookFor} · Max {item.maxMarks}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
