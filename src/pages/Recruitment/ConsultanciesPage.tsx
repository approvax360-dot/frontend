import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

export default function ConsultanciesPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [isHr, setIsHr] = useState(false);
  const [form, setForm] = useState({ name: '', contactPerson: '', email: '', phone: '', specialization: '', notes: '' });
  const [error, setError] = useState('');

  const load = async () => {
    const [meta, list] = await Promise.all([api.get('/recruitment/meta'), api.get('/recruitment/consultancies')]);
    setIsHr(!!meta.data.isHr);
    setRows(list.data || []);
  };

  useEffect(() => {
    load().catch((e) => setError(e?.response?.data?.error || 'Failed to load consultancies'));
  }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/recruitment/consultancies', form);
      setForm({ name: '', contactPerson: '', email: '', phone: '', specialization: '', notes: '' });
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save consultancy');
    }
  };

  const field = 'mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900';

  return (
    <div className="h-full overflow-auto bg-slate-50 p-4 dark:bg-slate-900 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Consultancies</h1>
          <Link to="/recruitment" className="text-sm text-indigo-700">Back</Link>
        </div>
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
        {isHr && (
          <form onSubmit={save} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800 sm:grid-cols-2">
            <input className={field} placeholder="Consultancy name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input className={field} placeholder="Contact person" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
            <input className={field} placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input className={field} placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <input className={field} placeholder="Specialization" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
            <input className={field} placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            <button className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white sm:col-span-2">Add consultancy</button>
          </form>
        )}
        <ul className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
          {rows.map((row) => (
            <li key={row.id} className="border-b border-slate-100 px-4 py-3 text-sm last:border-b-0 dark:border-slate-700">
              <div className="font-medium">{row.name}</div>
              <div className="text-xs text-slate-500">{row.contactPerson} · {row.email} · {row.specialization} · {row.status}</div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
