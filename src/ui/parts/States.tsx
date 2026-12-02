import type { ReactNode } from 'react';
import { Boo } from './Boo';

/** Friendly empty state with one clear next action. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="card text-center" data-testid="empty-state" aria-labelledby="empty-title">
      <div className="flex justify-center">
        <Boo state="LINGERING" size={72} label="Boo the ghost, waiting patiently" />
      </div>
      <h2 className="h2" id="empty-title">
        {title}
      </h2>
      <p className="muted">{children}</p>
      {action && <div className="flex flex-wrap justify-center gap-2">{action}</div>}
    </section>
  );
}

/** Themed error with actions. The message never blames the user. */
export function ErrorState({
  title = 'The spirits are confused',
  children,
  actions,
}: {
  title?: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <section className="card warn" data-testid="error-state" role="alert">
      <div className="flex justify-center">
        <Boo state="HAUNTING" size={72} label="Boo the ghost, looking puzzled" />
      </div>
      <h2 className="h2 text-center">{title}</h2>
      <p className="text-center">{children}</p>
      <div className="flex flex-wrap justify-center gap-2">{actions}</div>
    </section>
  );
}
