import { validateQuestion } from '@repo/content-tools';
import { adminApprove, adminReject, rejectionReasons } from '@repo/contracts/admin';
import type { Rejection } from '@repo/contracts/admin';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Loading,
  Title,
  useGetList,
  useGetOne,
  useNotify,
  useRedirect,
  useShowController,
  useStore,
  useTranslate,
} from 'react-admin';
import { ApiError, call } from '../api.ts';
import { recordId } from '../data-provider.ts';
import type { QueueRecord, VersionRecord } from '../data-provider.ts';
import { Editor, today } from './editor.tsx';
import { QuestionPreview, Raw } from './preview.tsx';

function RejectDialog({
  onClose,
  onReject,
}: {
  onClose: () => void;
  onReject: (rejection: Rejection) => void;
}) {
  const translate = useTranslate();
  const [reason, setReason] = useState<Rejection['reason']>();
  const [note, setNote] = useState('');
  const titleId = useId();
  const reasonId = useId();
  return (
    <Dialog open onClose={onClose} aria-labelledby={titleId}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (reason !== undefined)
            onReject({ reason, ...(note.trim() !== '' && { note: note.trim() }) });
        }}
      >
        <DialogTitle id={titleId}>{translate('review.reject_title')}</DialogTitle>
        <DialogContent>
          <FormControl>
            <FormLabel id={reasonId}>{translate('review.reason')}</FormLabel>
            <RadioGroup
              aria-labelledby={reasonId}
              value={reason ?? ''}
              onChange={(event) => {
                setReason(event.target.value as Rejection['reason']);
              }}
            >
              {rejectionReasons.map((value, at) => (
                <FormControlLabel
                  key={value}
                  value={value}
                  control={<Radio autoFocus={at === 0} />}
                  label={translate(`review.reasons.${value}`)}
                />
              ))}
            </RadioGroup>
          </FormControl>
          <TextField
            label={translate('review.note')}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
            }}
            slotProps={{ htmlInput: { maxLength: 500 } }}
            fullWidth
            multiline
            margin="normal"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{translate('ra.action.cancel')}</Button>
          <Button type="submit" variant="contained" color="error" disabled={reason === undefined}>
            {translate('review.reject_action')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function ReviewVersion({ version }: { version: VersionRecord }) {
  const translate = useTranslate();
  const notify = useNotify();
  const redirect = useRedirect();
  const [listParams] = useStore<{ filter?: object } | undefined>('review-queue.listParams');
  // Keyed by this version, so the list is read after the decision that led here.
  const queue = useGetList<QueueRecord>('review-queue', {
    pagination: { page: 1, perPage: 10 },
    filter: listParams?.filter ?? {},
    meta: { beside: version.id },
  });
  // The one after this in the queue, so an older item left undecided is not offered again. Past
  // the page's end, or for a waiting version not on it, that is unknown: the queue opens instead.
  // A version no longer waiting offers the oldest that is (index -1 + 1).
  const waiting = queue.data ?? [];
  const at = waiting.findIndex((item) => item.id === version.id);
  const next = at === -1 && version.status === 'in_review' ? undefined : waiting[at + 1];
  // Read ahead, so the next item is on screen as soon as this one is decided.
  useGetOne('review-queue', { id: next?.id ?? '' }, { enabled: next !== undefined });

  const [open, setOpen] = useState<'edit' | 'reject' | null>(null);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string>();
  const [shortcuts, setShortcuts] = useStore('review.shortcuts', true);
  const heading = useRef<HTMLHeadingElement>(null);
  // The next version opens at once, so the second press of a double-tap would decide it unread.
  const [openedAt] = useState(() => performance.now());
  const settling = () => performance.now() - openedAt < 500;
  // A screen reader starts each item at its heading.
  useEffect(() => heading.current?.focus(), []);

  const file = useMemo(
    () =>
      version.kind === 'question'
        ? validateQuestion(version.file, { today: today() }).file
        : undefined,
    [version],
  );
  const params = { kind: version.kind, id: version.slug, version: version.version };
  const idle = version.status === 'in_review' && !busy && !queue.isPending;
  const canApprove = idle && version.level === 'ready';
  const canEdit = idle && version.kind === 'question';

  const moveOn = () => {
    if (next === undefined) redirect('list', 'review-queue');
    else redirect('show', 'review-queue', next.id);
  };
  const decide = async (act: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setRefusal(undefined);
    setOpen(null);
    try {
      await act();
      notify(done, { type: 'success' });
      moveOn();
    } catch (error) {
      // Another reviewer decided it meanwhile: there is nothing left to do here.
      if (error instanceof ApiError && error.code === 'content_conflict') {
        notify(error.message, { type: 'warning' });
        moveOn();
      } else {
        setRefusal(error instanceof Error ? error.message : String(error));
        setBusy(false);
      }
    }
  };
  const approve = () => void decide(() => call(adminApprove, { params }), 'review.approved');
  const reject = (body: Rejection) =>
    void decide(() => call(adminReject, { params, body }), 'review.rejected');

  useEffect(() => {
    if (!shortcuts || open !== null) return;
    const onKey = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof Element &&
        event.target.closest('input, textarea, select, [contenteditable]') !== null;
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || typing || settling())
        return;
      const key = event.key.toLowerCase();
      if (key === 'a' && canApprove) approve();
      else if (key === 'e' && canEdit) setOpen('edit');
      else if (key === 'r' && idle) setOpen('reject');
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  });

  const decision = version.publication ?? version.rejection;
  return (
    <Box component="article" sx={{ p: 2, maxWidth: '80ch' }}>
      <Title title={version.slug} />
      <Typography variant="h5" component="h1" tabIndex={-1} ref={heading} sx={{ outline: 'none' }}>
        {translate('review.heading', { id: version.slug, version: version.version })}
      </Typography>
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{ alignItems: 'center', flexWrap: 'wrap', my: 1 }}
      >
        <Chip label={translate(`review.status.${version.status}`)} />
        {decision !== null && (
          <Typography>
            {translate('review.decided', {
              status: translate(`review.status.${version.status}`),
              reviewer: decision.reviewer,
            })}
          </Typography>
        )}
        {version.editedBy !== null && (
          <Typography>{translate('review.edited_by', { handle: version.editedBy })}</Typography>
        )}
        {queue.meta !== undefined && (
          <Typography>
            {translate('review.waiting', { count: (queue.meta as { waiting: number }).waiting })}
          </Typography>
        )}
      </Stack>
      {version.newestVersion > version.version && (
        <Alert
          severity="info"
          action={
            <Button
              onClick={() => {
                redirect(
                  'show',
                  'review-queue',
                  recordId(version.kind, version.slug, version.newestVersion),
                );
              }}
            >
              {translate('review.open_newest', { version: version.newestVersion })}
            </Button>
          }
        >
          {translate('review.newer')}
        </Alert>
      )}

      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{ alignItems: 'center', flexWrap: 'wrap', my: 2 }}
      >
        <Button
          variant="contained"
          color="success"
          loading={busy}
          disabled={!canApprove}
          aria-keyshortcuts="A"
          onClick={() => {
            if (!settling()) approve();
          }}
        >
          {translate('review.approve')}
        </Button>
        <Button
          variant="outlined"
          disabled={!canEdit}
          aria-keyshortcuts="E"
          onClick={() => {
            setOpen('edit');
          }}
        >
          {translate('review.edit')}
        </Button>
        <Button
          variant="outlined"
          color="error"
          disabled={!idle}
          aria-keyshortcuts="R"
          onClick={() => {
            setOpen('reject');
          }}
        >
          {translate('review.reject')}
        </Button>
        {version.status !== 'in_review' && next !== undefined && (
          <Button onClick={moveOn}>{translate('review.next')}</Button>
        )}
        <FormControlLabel
          control={
            <Switch
              checked={shortcuts}
              onChange={(event) => {
                setShortcuts(event.target.checked);
              }}
            />
          }
          label={translate('review.shortcuts')}
        />
      </Stack>
      {refusal !== undefined && (
        <Alert severity="error" sx={{ whiteSpace: 'pre-wrap' }}>
          {refusal}
        </Alert>
      )}
      {version.level !== 'ready' && (
        <Alert severity="warning">
          {translate('review.not_ready', { level: translate(`review.levels.${version.level}`) })}
        </Alert>
      )}
      {version.renderRefusal !== null && (
        <Alert severity="warning">
          {translate('review.no_preview', { reason: version.renderRefusal })}
        </Alert>
      )}
      {version.issues.length > 0 && (
        <Box component="ul" aria-label={translate('review.issues')}>
          {version.issues.map((issue, at) => (
            <li key={at}>
              {translate('review.issue', {
                ...issue,
                path: issue.path.join('.'),
                severity: translate(`review.severities.${issue.severity}`),
              })}
            </li>
          ))}
        </Box>
      )}

      {file === undefined ? (
        <Raw value={version.file} />
      ) : (
        <QuestionPreview file={file} renderings={version.renderings} />
      )}

      {open === 'edit' && (
        <Editor
          version={version}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
      {open === 'reject' && (
        <RejectDialog
          onClose={() => {
            setOpen(null);
          }}
          onReject={reject}
        />
      )}
    </Box>
  );
}

/** One version, with approve, edit and reject on A, E and R (ADM-01). */
export function Review() {
  const { record } = useShowController<VersionRecord>();
  // Opened from the queue, React Admin first answers the queue's row, which is no version yet.
  if (record === undefined || !('file' in record)) return <Loading />;
  return <ReviewVersion key={record.id} version={record} />;
}
