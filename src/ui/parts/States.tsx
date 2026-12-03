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

/**
 * Themed blocking error with actions. The message never blames the user. Only the title and message
 * sit inside the `role="alert"` region, so a screen reader reads the failure and not the buttons.
 */
export function ErrorState({
  title = 'Boo hit a snag',
  children,
  actions,
}: {
  title?: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <section className="card warn" data-testid="error-state">
      <div className="flex justify-center">
        <Boo state="HAUNTING" size={72} label="Boo the ghost, looking puzzled" />
      </div>
      <div role="alert" data-testid="error-alert">
        <h2 className="h2 text-center">{title}</h2>
        <p className="text-center">{children}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">{actions}</div>
    </section>
  );
}
