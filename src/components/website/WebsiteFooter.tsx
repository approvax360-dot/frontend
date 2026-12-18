import { Link } from 'react-router-dom';
import { isPublicSignupEnabled, publicSignupPath } from '../../lib/publicRegistration';

export default function WebsiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-slate-950/60">
      <div className="mx-auto max-w-[1440px] px-3 py-10 sm:px-4">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          <div className="col-span-2 sm:col-span-1">
            <div className="text-sm font-semibold text-white">ApprovaX360</div>
            <p className="mt-2 text-sm text-slate-400">
              Backward accountability, system memory, and closure by design.
            </p>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Product</div>
            <div className="mt-3 space-y-2 text-sm">
              <Link className="block text-slate-300 hover:text-white" to="/features">
                Features
              </Link>
              <Link className="block text-slate-300 hover:text-white" to="/pricing">
                Pricing
              </Link>
              <a className="block text-slate-300 hover:text-white" href="/#download-apps">
                Download Android
              </a>
              <a className="block text-slate-300 hover:text-white" href="/#download-apps">
                Download iOS
              </a>
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Company</div>
            <div className="mt-3 space-y-2 text-sm">
              <Link className="block text-slate-300 hover:text-white" to="/manifesto">
                Manifesto
              </Link>
              <Link className="block text-slate-300 hover:text-white" to="/security">
                Security
              </Link>
              <Link className="block text-slate-300 hover:text-white" to="/contact">
                Contact
              </Link>
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Access</div>
            <div className="mt-3 space-y-2 text-sm">
              <Link className="block text-slate-300 hover:text-white" to="/login">
                Sign in
              </Link>
              <Link className="block text-slate-300 hover:text-white" to={publicSignupPath()}>
                {isPublicSignupEnabled() ? 'Create account' : 'Contact us'}
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-500">© {new Date().getFullYear()} ApprovaX360. All rights reserved.</div>
          <div className="text-xs text-slate-500">Built for speed. Designed for clarity.</div>
        </div>
      </div>
    </footer>
  );
}
















