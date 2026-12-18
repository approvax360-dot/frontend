import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { appDownloadUrl, fetchPublicAppReleases, formatAppSize, type PublicAppRelease, type PublicAppReleases } from '../lib/appReleases';

const emptyForm = { version: '', notes: '', storeUrl: '' };

function PlatformCard({
  platform,
  title,
  accept,
  hint,
  current,
  onUploaded,
}: {
  platform: 'android' | 'ios';
  title: string;
  accept: string;
  hint: string;
  current: PublicAppRelease | null;
  onUploaded: () => Promise<void>;
}) {
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) {
      setError(`Choose the ${title} file first`);
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = new FormData();
      data.append('file', file);
      data.append('version', form.version);
      data.append('notes', form.notes);
      if (platform === 'ios' && form.storeUrl) data.append('storeUrl', form.storeUrl);
      await api.post(`/app-releases/${platform}`, data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setForm(emptyForm);
      setFile(null);
      setNotice(`${title} stable build is live. Landing page downloads now use this version.`);
      await onUploaded();
    } catch (err: any) {
      setError(err?.response?.data?.error || `Failed to upload ${title} app`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">{hint}</p>
        </div>
        {current && (
          <a className="text-sm font-medium text-indigo-600" href={appDownloadUrl(current)}>
            Download current
          </a>
        )}
      </div>
      <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-900">
        {current ? (
          <>
            <p className="font-medium text-slate-800 dark:text-slate-100">Current stable: {current.version}</p>
            <p className="mt-1 text-xs text-slate-500">
              {current.originalName}
              {current.size ? ` · ${formatAppSize(current.size)}` : ''}
              {current.uploadedAt ? ` · ${new Date(current.uploadedAt).toLocaleString()}` : ''}
            </p>
            {current.notes && <p className="mt-2 text-slate-600 dark:text-slate-300">{current.notes}</p>}
          </>
        ) : (
          <p className="text-slate-500">No stable {title} build uploaded yet.</p>
        )}
      </div>
      {error && <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
      {notice && <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>}
      <form className="mt-4 space-y-3" onSubmit={submit}>
        <label className="block text-sm text-slate-600 dark:text-slate-300">
          Stable version
          <input
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
            value={form.version}
            onChange={(e) => setForm({ ...form, version: e.target.value })}
            placeholder="1.0.0"
            required
          />
        </label>
        <label className="block text-sm text-slate-600 dark:text-slate-300">
          Notes
          <textarea
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
            rows={3}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="What changed in this stable build"
          />
        </label>
        {platform === 'ios' && (
          <label className="block text-sm text-slate-600 dark:text-slate-300">
            App Store or TestFlight link (optional)
            <input
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              value={form.storeUrl}
              onChange={(e) => setForm({ ...form, storeUrl: e.target.value })}
              placeholder="https://apps.apple.com/..."
            />
          </label>
        )}
        <label className="block text-sm text-slate-600 dark:text-slate-300">
          App file
          <input
            className="mt-1 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700"
            type="file"
            accept={accept}
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            required
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? 'Uploading…' : `Publish ${title} stable build`}
        </button>
      </form>
    </section>
  );
}

export default function AppUploadPage() {
  const [releases, setReleases] = useState<PublicAppReleases>({ android: null, ios: null });
  const [error, setError] = useState('');

  const load = async () => {
    const data = await fetchPublicAppReleases();
    setReleases(data);
  };

  useEffect(() => {
    load().catch((e) => setError(e?.message || 'Failed to load current app builds'));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 dark:bg-slate-900">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">App releases</p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">Upload Android and iOS apps</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              Publish a new stable Android APK and iOS IPA separately. As soon as a build is saved, the landing page download buttons use that version.
            </p>
          </div>
          <Link to="/" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
            View landing page
          </Link>
        </div>
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
        <div className="grid gap-4 lg:grid-cols-2">
          <PlatformCard
            platform="android"
            title="Android"
            accept=".apk,application/vnd.android.package-archive"
            hint="Upload the latest stable APK."
            current={releases.android}
            onUploaded={load}
          />
          <PlatformCard
            platform="ios"
            title="iOS"
            accept=".ipa,application/octet-stream"
            hint="Upload the latest stable IPA. Add a TestFlight or App Store link if people should open that instead."
            current={releases.ios}
            onUploaded={load}
          />
        </div>
      </div>
    </div>
  );
}
