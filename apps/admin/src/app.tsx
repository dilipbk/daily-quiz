import { Admin, Resource } from 'react-admin';
import { AuditLog } from './audit/list.tsx';
import { authProvider } from './auth-provider.ts';
import { dataProvider } from './data-provider.ts';
import { i18nProvider } from './messages.ts';
import { Queue } from './review/queue.tsx';
import { Review } from './review/review.tsx';

/** The console on React Admin's stock layout (ADR 0068, ADR 0112). */
export const App = () => (
  <Admin
    authProvider={authProvider}
    dataProvider={dataProvider}
    i18nProvider={i18nProvider}
    requireAuth
    disableTelemetry
  >
    <Resource name="review-queue" list={Queue} show={Review} />
    <Resource name="audit-log" list={AuditLog} />
  </Admin>
);
