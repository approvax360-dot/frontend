import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { detailPage } from '../../components/detail/styles';
import OfferTemplateEditor from './OfferTemplateEditor';

export default function OfferTemplatePage() {
  const [meta, setMeta] = useState<any>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/recruitment/meta'), api.get('/recruitment/offer-template')])
      .then(([m, t]) => {
        setMeta(m.data);
        setSubject(t.data.subject || '');
        setBody(t.data.body || '');
      })
      .catch((e) => setError(e?.response?.data?.error || 'Failed to load offer template'));
  }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await api.put('/recruitment/offer-template', { subject, body });
      setSubject(res.data.subject || '');
      setBody(res.data.body || '');
      setNotice('Offer template saved. Every offer mail will use this template.');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save offer template');
    } finally {
      setSaving(false);
    }
  };

  const canEdit = !!meta?.isHr;

  return (
    <div className="h-full overflow-auto bg-slate-50 p-4 dark:bg-slate-900 sm:p-6">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">Offer template</h1>
            <p className="text-sm text-slate-500">Set this once. Offer letters for every candidate use this generic template.</p>
          </div>
          <Link to="/recruitment" className="text-sm text-indigo-700">Back</Link>
        </div>
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
        {notice && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>}
        <form className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800" onSubmit={save}>
          <OfferTemplateEditor
            subject={subject}
            body={body}
            onSubjectChange={setSubject}
            onBodyChange={setBody}
            disabled={!canEdit}
          />
          {canEdit && (
            <button className={detailPage.btnPrimary} disabled={saving}>
              {saving ? 'Saving…' : 'Save template'}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
