import { Outlet } from 'react-router-dom';
import WebsiteNavbar from './WebsiteNavbar';
import WebsiteFooter from './WebsiteFooter';

export default function WebsiteLayout() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-indigo-500/20 blur-[90px]" />
        <div className="absolute top-40 left-12 h-[380px] w-[380px] rounded-full bg-cyan-500/15 blur-[90px]" />
        <div className="absolute top-96 right-10 h-[420px] w-[420px] rounded-full bg-rose-500/10 blur-[90px]" />
      </div>

      <WebsiteNavbar />
      <main className="relative">
        <Outlet />
      </main>
      <WebsiteFooter />
    </div>
  );
}


