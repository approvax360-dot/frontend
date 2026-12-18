import { Link, NavLink } from 'react-router-dom';
import BrandLogo from '../BrandLogo';
import ThemeToggle from '../ThemeToggle';
import { isPublicSignupEnabled, publicSignupPath } from '../../lib/publicRegistration';

const navItem =
  'text-sm font-semibold text-slate-300 hover:text-white transition-colors';

const navItemActive =
  'text-sm font-semibold text-white';

export default function WebsiteNavbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/60 backdrop-blur supports-[backdrop-filter]:bg-slate-950/40">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-3 py-3 sm:px-4">
        <div className="flex items-center gap-3">
          <BrandLogo />
        </div>

        <nav className="hidden md:flex items-center gap-6">
          <NavLink to="/manifesto" className={({ isActive }) => (isActive ? navItemActive : navItem)}>
            Manifesto
          </NavLink>
          <NavLink to="/features" className={({ isActive }) => (isActive ? navItemActive : navItem)}>
            Features
          </NavLink>
          <NavLink to="/pricing" className={({ isActive }) => (isActive ? navItemActive : navItem)}>
            Pricing
          </NavLink>
          <NavLink to="/security" className={({ isActive }) => (isActive ? navItemActive : navItem)}>
            Security
          </NavLink>
          <NavLink to="/contact" className={({ isActive }) => (isActive ? navItemActive : navItem)}>
            Contact
          </NavLink>
          <a href="/#download-apps" className={navItem}>
            Download app
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            to="/login"
            className="hidden sm:inline-flex items-center rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition"
          >
            Sign in
          </Link>
          <Link
            to={publicSignupPath()}
            className="inline-flex items-center rounded-lg bg-gradient-to-r from-indigo-500 to-cyan-500 px-3 py-2 text-sm font-semibold text-white shadow-[0_10px_30px_-15px_rgba(59,130,246,0.8)] hover:opacity-95 transition"
          >
            {isPublicSignupEnabled() ? 'Get started' : 'Contact us'}
          </Link>
        </div>
      </div>
    </header>
  );
}

