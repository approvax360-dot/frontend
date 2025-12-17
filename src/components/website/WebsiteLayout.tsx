import { Outlet } from 'react-router-dom';
import WebsiteNavbar from './WebsiteNavbar';
import WebsiteFooter from './WebsiteFooter';

export default function WebsiteLayout() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Background glow - softer and smoother */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/2 h-[600px] w-[600px] -translate-x-1/2 rounded-full bg-gradient-to-br from-indigo-500/8 via-indigo-500/4 to-transparent blur-[120px] animate-pulse" style={{ animationDuration: '8s' }} />
        <div className="absolute top-40 left-12 h-[450px] w-[450px] rounded-full bg-gradient-to-br from-cyan-500/6 via-cyan-500/3 to-transparent blur-[120px] animate-pulse" style={{ animationDuration: '10s', animationDelay: '-2s' }} />
        <div className="absolute top-96 right-10 h-[480px] w-[480px] rounded-full bg-gradient-to-br from-rose-500/5 via-rose-500/2 to-transparent blur-[120px] animate-pulse" style={{ animationDuration: '12s', animationDelay: '-4s' }} />
        {/* Additional subtle gradients for depth */}
        <div className="absolute bottom-40 left-1/4 h-[400px] w-[400px] rounded-full bg-gradient-to-br from-violet-500/4 via-transparent to-transparent blur-[100px]" />
        <div className="absolute bottom-20 right-1/3 h-[350px] w-[350px] rounded-full bg-gradient-to-br from-blue-500/3 via-transparent to-transparent blur-[100px]" />
      </div>

      <WebsiteNavbar />
      <main className="relative">
        <Outlet />
      </main>
      <WebsiteFooter />
    </div>
  );
}

