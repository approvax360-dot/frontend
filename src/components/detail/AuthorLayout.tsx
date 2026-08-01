import { cn } from '../../lib/cn';
import { detailPage } from './styles';

interface AuthorLayoutProps {
  /** Page intro (title, subtitle) — rendered above main sections */
  intro?: React.ReactNode;
  main: React.ReactNode;
  sidebar: React.ReactNode;
  /** Shown above main on small screens (e.g. progress rail) */
  mobileSidebar?: React.ReactNode;
  className?: string;
}

/**
 * Author operating mode — main form column + sticky progress sidebar.
 * Matches Task Detail grid rhythm (8/4) with Author-specific content slots.
 */
export default function AuthorLayout({
  intro,
  main,
  sidebar,
  mobileSidebar,
  className,
}: AuthorLayoutProps) {
  return (
    <div
      className={cn(
        detailPage.container,
        'grid grid-cols-12 gap-6 pb-12 pt-[100px] sm:pt-[88px]',
        className,
      )}
    >
      <div className="col-span-12 min-w-0 lg:col-span-8">
        {intro}
        {mobileSidebar && <div className="mb-6 lg:hidden">{mobileSidebar}</div>}
        <div className="flex flex-col gap-6">{main}</div>
      </div>
      <aside className="col-span-12 hidden print:hidden lg:col-span-4 lg:block">
        <div className="space-y-4 lg:sticky lg:top-[88px]">{sidebar}</div>
      </aside>
    </div>
  );
}
