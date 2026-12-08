import { Card } from '../components/ui/Card';

interface SectionPlaceholderProps {
  title: string;
  description: string;
  phase: string;
}

export function SectionPlaceholder({ title, description, phase }: SectionPlaceholderProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
          {title}
        </h1>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{description}</p>
      </div>
      <Card>
        <div className="flex flex-col items-start gap-2">
          <span className="inline-flex rounded-lg bg-[var(--color-primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--color-primary-text)]">
            {phase}
          </span>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Bu modül bir sonraki geliştirme fazında aktif hale getirilecektir.
          </p>
        </div>
      </Card>
    </div>
  );
}
