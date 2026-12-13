import { blockSchema, isHttpsUrl } from '@repo/content-blocks';
import type { Block, Inline } from '@repo/content-blocks';
import { typeMap } from '@repo/content-tools';
import type { QuestionFile } from '@repo/content-tools';
import { codeRenderingOf, mathRenderingOf } from '@repo/contracts';
import type { Renderings } from '@repo/contracts';
import { Box, Chip, Link, Typography } from '@mui/material';
import { useId } from 'react';
import type { ReactNode } from 'react';
import { useTranslate } from 'react-admin';
import { stringify } from 'yaml';

const none: Renderings = { media: [], math: [], code: [] };

const tokenColors: Record<string, string> = {
  keyword: 'primary.main',
  string: 'success.main',
  number: 'warning.main',
  comment: 'text.secondary',
};

/** A link a reviewer may follow: https only, whatever an unchecked file holds. */
function SafeLink({ href, children }: { href: string; children: ReactNode }) {
  if (!isHttpsUrl(href)) return <>{children}</>;
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </Link>
  );
}

const markTags = {
  bold: 'strong',
  italic: 'em',
  code: 'code',
  subscript: 'sub',
  superscript: 'sup',
} as const;

const marked = (text: string, marks: readonly (keyof typeof markTags)[] = []): ReactNode =>
  marks.reduce<ReactNode>((held, mark) => {
    const Tag = markTags[mark];
    return <Tag>{held}</Tag>;
  }, text);

const Inlines = ({ inlines }: { inlines: readonly Inline[] }) =>
  inlines.map((inline, at) =>
    inline.type === 'text' ? (
      <span key={at}>{marked(inline.text, inline.marks)}</span>
    ) : (
      <SafeLink key={at} href={inline.href}>
        {inline.children.map((span) => span.text).join('')}
      </SafeLink>
    ),
  );

/** YAML as written, for what has no drawing of its own. */
export const Raw = ({ value }: { value: unknown }) => (
  <Box component="pre" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', m: 0 }}>
    {stringify(value, { lineWidth: 0 })}
  </Box>
);

function BlockView({ block, renderings }: { block: Block; renderings: Renderings }) {
  const translate = useTranslate();
  switch (block.type) {
    case 'paragraph':
      return (
        <Typography>
          <Inlines inlines={block.children} />
        </Typography>
      );
    case 'quote':
      return (
        <Typography
          component="blockquote"
          sx={{ borderLeft: 4, borderColor: 'divider', pl: 2, mx: 0 }}
        >
          <Inlines inlines={block.children} />
        </Typography>
      );
    case 'list':
      return (
        <Box component={block.ordered ? 'ol' : 'ul'}>
          {block.items.map((item, at) => (
            <li key={at}>
              <Inlines inlines={item.children} />
            </li>
          ))}
        </Box>
      );
    case 'math': {
      const drawn = mathRenderingOf(block, renderings);
      if (drawn === undefined) return <code>{block.latex}</code>;
      return (
        // An image, never markup: nothing inside the SVG can run or load in the console's page.
        <Box
          component="img"
          src={`data:image/svg+xml,${encodeURIComponent(drawn.svg)}`}
          alt={drawn.speech ?? block.latex}
          sx={(theme) => ({
            display: 'block',
            width: `${String(drawn.widthEx)}ex`,
            height: `${String(drawn.heightEx)}ex`,
            maxWidth: '100%',
            // The SVG is drawn in currentColor, which is black inside an image.
            ...theme.applyStyles('dark', { filter: 'invert(1)' }),
          })}
        />
      );
    }
    case 'code': {
      const lines = codeRenderingOf(block, renderings)?.lines;
      return (
        <Box component="pre" sx={{ overflowX: 'auto' }}>
          <code>
            {lines === undefined
              ? block.source
              : lines.map((line, at) => (
                  <span key={at}>
                    {line.map((token, index) => (
                      <Box component="span" key={index} sx={{ color: tokenColors[token.kind] }}>
                        {token.text}
                      </Box>
                    ))}
                    {'\n'}
                  </span>
                ))}
          </code>
        </Box>
      );
    }
    // No original exists before the media bucket does (ADR 0109): the text alternative is shown.
    case 'image':
      return <Typography>{translate('review.image', block)}</Typography>;
    case 'audio':
      return <Typography>{translate('review.audio', block)}</Typography>;
  }
}

function Blocks({ blocks, renderings }: { blocks: readonly unknown[]; renderings: Renderings }) {
  return blocks.map((block, at) => {
    const parsed = blockSchema.safeParse(block);
    return parsed.success ? (
      <BlockView key={at} block={parsed.data} renderings={renderings} />
    ) : (
      <Raw key={at} value={block} />
    );
  });
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <Box component="section" aria-labelledby={id} sx={{ mt: 3 }}>
      <Typography id={id} variant="h6" component="h2">
        {title}
      </Typography>
      {children}
    </Box>
  );
}

type Identity = QuestionFile['drafter'];
const nameOf = (identity: Identity): string =>
  'person' in identity ? identity.person : `${identity.ai.model} (${identity.ai.run})`;

/** A question as a reviewer reads it: what a player will see, then the key and the evidence. */
export function QuestionPreview({
  file,
  renderings,
}: {
  file: QuestionFile;
  renderings: Renderings | null;
}) {
  const translate = useTranslate();
  const drawn = renderings ?? none;
  const { question, factCheck } = file;
  const entries = typeMap[question.type].entries(question);
  // An entry the key names by its id is the key, whatever the type calls that field (ADR 0020).
  const keyed = Object.values(question.key as object);
  const optionsId = useId();
  return (
    <>
      <Section title={translate('review.labels')}>
        <Typography>
          {[
            file.locale,
            file.domain,
            file.topic,
            file.difficulty,
            question.type,
            ...(file.tags ?? []),
          ].join(' · ')}
        </Typography>
        <Typography>{translate('review.drafter', { who: nameOf(file.drafter) })}</Typography>
      </Section>
      <Section title={translate('review.prompt')}>
        <Blocks blocks={file.prompt} renderings={drawn} />
      </Section>
      {entries.length > 0 && (
        <Box component="section" sx={{ mt: 3 }}>
          <Typography id={optionsId} variant="h6" component="h2">
            {translate('review.options')}
          </Typography>
          <Box component="ul" aria-labelledby={optionsId} sx={{ pl: 3 }}>
            {entries.map((entry, at) => (
              <li key={entry.id ?? at}>
                <Blocks blocks={entry.blocks} renderings={drawn} />
                {keyed.includes(entry.id) && (
                  <Chip size="small" color="success" label={translate('review.key')} />
                )}
              </li>
            ))}
          </Box>
        </Box>
      )}
      <Section title={translate('review.key')}>
        <Raw value={question.key} />
      </Section>
      <Section title={translate('review.explanation')}>
        <Blocks blocks={file.explanation} renderings={drawn} />
      </Section>
      <Section title={translate('review.sources')}>
        <ul>
          {file.sources.map((source) => (
            <li key={source.url}>
              <SafeLink href={source.url}>{source.title}</SafeLink>
            </li>
          ))}
        </ul>
      </Section>
      <Section title={translate('review.fact_check')}>
        {factCheck === undefined ? (
          <Typography>{translate('review.fact_check_missing')}</Typography>
        ) : (
          <>
            <Typography>
              {translate('review.fact_check_summary', {
                result: translate(`review.results.${factCheck.result}`),
                who: nameOf(factCheck.checker),
                date: factCheck.checkedOn,
              })}
            </Typography>
            <ol>
              {factCheck.sources.map((source) => (
                <li key={source.url}>
                  <SafeLink href={source.url}>
                    {translate('review.fact_check_source', {
                      publisher: source.publisher,
                      tier: source.tier,
                      date: source.openedOn,
                    })}
                  </SafeLink>
                  <Typography component="blockquote">{source.quote}</Typography>
                </li>
              ))}
            </ol>
            <Typography>
              {factCheck.checked
                .map((entry) => translate('review.fact_check_part', entry))
                .join('; ')}
            </Typography>
            {factCheck.notes !== undefined && <Typography>{factCheck.notes}</Typography>}
          </>
        )}
      </Section>
    </>
  );
}
