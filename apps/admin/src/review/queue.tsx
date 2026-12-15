import { taxonomy } from '@repo/content-tools';
import { Typography } from '@mui/material';
import {
  Datagrid,
  DateField,
  List,
  SelectField,
  SelectInput,
  TextField,
  useTranslate,
} from 'react-admin';

export const kindChoices = [
  { id: 'question', name: 'kinds.question' },
  { id: 'quiz', name: 'kinds.quiz' },
  { id: 'collection', name: 'kinds.collection' },
  { id: 'daily', name: 'kinds.daily' },
];

const filters = [
  <SelectInput key="kind" source="kind" alwaysOn choices={kindChoices} />,
  <SelectInput
    key="domain"
    source="domain"
    alwaysOn
    translateChoice={false}
    choices={taxonomy.domains.map(({ id, name }) => ({ id, name }))}
  />,
];

function Empty() {
  const translate = useTranslate();
  return <Typography sx={{ p: 2 }}>{translate('review.empty')}</Typography>;
}

/** The versions waiting for a decision, oldest first. A row opens the review screen. */
export const Queue = () => (
  <List
    filters={filters}
    perPage={25}
    sort={{ field: 'createdAt', order: 'ASC' }}
    exporter={false}
    empty={<Empty />}
  >
    <Datagrid rowClick="show" bulkActionButtons={false} empty={<Empty />}>
      <TextField source="slug" sortable={false} />
      <SelectField source="kind" choices={kindChoices} sortable={false} />
      <TextField source="domain" sortable={false} />
      <TextField source="questionType" sortable={false} />
      <TextField source="difficulty" sortable={false} />
      <DateField source="createdAt" showTime sortable={false} />
    </Datagrid>
  </List>
);
