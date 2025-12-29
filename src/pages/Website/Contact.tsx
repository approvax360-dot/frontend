export default function Contact() {
  return (
    <div className="mx-auto max-w-[1440px] px-3 py-14 sm:px-4">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Contact</div>
        <h1 className="mt-2 text-3xl font-semibold text-white">Talk to us.</h1>
        <p className="mt-3 text-sm text-slate-300">
          Tell us about your approval workflow and we'll help you set up a clean rollout.
        </p>
      </div>

      <div className="mt-10 max-w-3xl rounded-2xl border border-white/10 bg-white/5 p-6">
        <form className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-300">Name</label>
            <input
              className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950/40 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/40 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              placeholder="Your name"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300">Email</label>
            <input
              type="email"
              className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950/40 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/40 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              placeholder="you@company.com"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-300">Message</label>
            <textarea
              rows={5}
              className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950/40 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/40 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              placeholder="What are you trying to automate or approve?"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="button"
              className="inline-flex w-full items-center justify-center rounded-lg bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
              onClick={() => alert('Hook this to your backend/contact inbox when ready.')}
            >
              Send message
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
















