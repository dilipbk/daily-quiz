import { auditActions } from '@repo/contracts/admin';
import type { AuditEntry } from '@repo/contracts/admin';
import {
  Datagrid,
  DateField,
  FunctionField,
  List,
  SelectField,
  SelectInput,
  TextField,
  TextInput,
} from 'react-admin';
import { kindChoices } from '../review/queue.tsx';

const actionChoices = auditActions.map((action) => ({ id: action, name: `actions.${action}` }));

const filters = [
  <TextInput key="actor" source="actor" alwaysOn />,
  <SelectInput key="action" source="action" alwaysOn choices={actionChoices} />,
];

/** What staff did, newest first. The `admin` staff role only (ADR 0111). */
export const AuditLog = () => (
  <List filters={filters} perPage={50} sort={{ field: 'id', order: 'DESC' }} exporter={false}>
    <Datagrid rowClick={false} bulkActionButtons={false}>
      <DateField source="at" showTime sortable={false} />
      <TextField source="actor" sortable={false} />
      <SelectField source="action" choices={actionChoices} sortable={false} />
      <SelectField source="kind" choices={kindChoices} sortable={false} />
      <TextField source="itemId" sortable={false} />
      <TextField source="version" sortable={false} />
      <FunctionField<AuditEntry>
        source="detail"
        sortable={false}
        render={(entry) => (entry.detail === null ? '' : JSON.stringify(entry.detail))}
      />
    </Datagrid>
  </List>
);
