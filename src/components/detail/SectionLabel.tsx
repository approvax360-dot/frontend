import { cn } from '../../lib/cn';
import { detailPage } from './styles';

interface SectionLabelProps {
  children: React.ReactNode;
  className?: string;
  as?: 'p' | 'h2';
}

export default function SectionLabel({ children, className, as = 'p' }: SectionLabelProps) {
  const Tag = as;
  return <Tag className={cn(detailPage.sectionLabel, 'mb-4', className)}>{children}</Tag>;
}
