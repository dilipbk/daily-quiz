import { levelOf, readYaml, validateQuestion } from '@repo/content-tools';
import { adminEdit, adminGetVersion } from '@repo/contracts/admin';
import { parseLocalDate } from '@repo/game-rules';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material';
import { useId, useMemo, useState } from 'react';
import { useNotify, useRedirect, useRefresh, useTranslate } from 'react-admin';
import { stringify } from 'yaml';
import { ApiError, call } from '../api.ts';
import { recordId } from '../data-provider.ts';
import type { VersionRecord } from '../data-provider.ts';
import { QuestionPreview } from './preview.tsx';

/** The day the checks run on: UTC's, as the server's are. */
export const today = () => parseLocalDate(new Date().toISOString().slice(0, 10));

/** The checks the server will run on a save, run here on every change (ADR 0112). */
function checkFile(text: string) {
  const reading = readYaml(text);
  const checked =
    reading.value === undefined ? undefined : validateQuestion(reading.value, { today: today() });
  const issues = (checked?.issues ?? reading.issues).map((issue) => ({
    ...reading.locate(issue.path),
    ...issue,
  }));
  return {
    value: reading.value as Record<string, unknown> | undefined,
    file: checked?.file,
    issues,
    ready: checked?.file !== undefined && levelOf(issues) === 'ready',
  };
}

/** The version's file as YAML, checked as it is typed. Save stores it as the next version. */
export function Editor({ version, onClose }: { version: VersionRecord; onClose: () => void }) {
  const translate = useTranslate();
  const notify = useNotify();
  const redirect = useRedirect();
  const refresh = useRefresh();
  const written = useMemo(() => stringify(version.file, { lineWidth: 0 }), [version.file]);
  const [text, setText] = useState(written);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string>();
  const checked = useMemo(() => checkFile(text), [text]);
  const titleId = useId();
  const issuesId = useId();
  const params = { kind: version.kind, id: version.slug };
  const show = (number: number) => {
    onClose();
    redirect('show', 'review-queue', recordId(version.kind, version.slug, number));
  };

  const save = async () => {
    if (checked.value === undefined) return;
    setBusy(true);
    setRefusal(undefined);
    try {
      const saved = await call(adminEdit, {
        params,
        body: { file: checked.value, baseVersion: version.version },
      });
      notify(saved.added ? 'review.saved' : 'review.unchanged', { type: 'success' });
      show(saved.version);
    } catch (error) {
      // A conflict is a newer version, or an item retired meanwhile: only the first is reloaded.
      const newest =
        error instanceof ApiError && error.code === 'content_conflict'
          ? await call(adminGetVersion, { params: { ...params, version: version.version } }).then(
              (held) => held.newestVersion,
              () => version.version,
            )
          : version.version;
      if (newest > version.version) {
        notify('review.newer', { type: 'warning' });
        refresh();
        show(newest);
        return;
      }
      setRefusal(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      fullScreen
      aria-labelledby={titleId}
      // Escape closes only an untouched file, so a stray key never discards an edit.
      onClose={() => {
        if (text === written) onClose();
      }}
    >
      <DialogTitle id={titleId}>{translate('review.edit_title', { id: version.slug })}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
          <Box>
            <TextField
              label={translate('review.file')}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
              }}
              multiline
              fullWidth
              autoFocus
              minRows={20}
              margin="normal"
              slotProps={{
                htmlInput: {
                  spellCheck: false,
                  'aria-describedby': issuesId,
                  style: { fontFamily: 'monospace' },
                },
              }}
            />
            <Box
              component="ul"
              id={issuesId}
              aria-label={translate('review.issues')}
              aria-live="polite"
            >
              {checked.issues.slice(0, 50).map((issue, at) => (
                <li key={at}>
                  {translate('review.issue_at', {
                    ...issue,
                    severity: translate(`review.severities.${issue.severity}`),
                  })}
                </li>
              ))}
            </Box>
          </Box>
          <Box aria-label={translate('review.preview')} component="section">
            {checked.file !== undefined && (
              <QuestionPreview file={checked.file} renderings={version.renderings} />
            )}
          </Box>
        </Box>
        {refusal !== undefined && (
          <Alert severity="error" sx={{ whiteSpace: 'pre-wrap' }}>
            {refusal}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{translate('ra.action.cancel')}</Button>
        <Button variant="contained" disabled={busy || !checked.ready} onClick={() => void save()}>
          {translate('ra.action.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
