import { codeTokenKinds } from '@repo/contracts';
import type { CodeRendering, CodeTokenKind } from '@repo/contracts';
import { codeToTokensBase, createShikiPrimitive } from '@shikijs/primitive';
import { createJavaScriptRegexEngine } from '@shikijs/engine-javascript';
import bash from '@shikijs/langs/bash';
import c from '@shikijs/langs/c';
import css from '@shikijs/langs/css';
import html from '@shikijs/langs/html';
import java from '@shikijs/langs/java';
import javascript from '@shikijs/langs/javascript';
import json from '@shikijs/langs/json';
import python from '@shikijs/langs/python';
import sql from '@shikijs/langs/sql';
import typescript from '@shikijs/langs/typescript';
import { ContentRefusal } from './refusal.ts';

// TextMate scopes for each kind. A later row wins a tie, and a longer scope beats a shorter one.
const scopes: Record<Exclude<CodeTokenKind, 'plain'>, string[]> = {
  punctuation: ['punctuation', 'meta.brace'],
  variable: [
    'variable',
    'entity.other.attribute-name',
    'support.type.property-name',
    'meta.object-literal.key',
  ],
  operator: ['keyword.operator'],
  keyword: [
    'keyword',
    'storage',
    'entity.name.tag',
    'keyword.operator.new',
    'keyword.operator.expression',
    'keyword.operator.logical.python',
    'keyword.operator.wordlike',
  ],
  type: [
    'entity.name.type',
    'entity.name.class',
    'entity.other.inherited-class',
    'support.type',
    'support.class',
    'storage.type.primitive',
    'storage.type.built-in',
  ],
  function: ['entity.name.function', 'support.function', 'meta.function-call.generic'],
  constant: [
    'constant',
    'support.constant',
    'variable.other.constant',
    'variable.other.enummember',
  ],
  number: ['constant.numeric'],
  string: ['string', 'punctuation.definition.string', 'constant.character.escape'],
  comment: ['comment', 'punctuation.definition.comment'],
};

// Shiki speaks colours, so each kind gets a colour of its own and is read back from it.
const colourOf = (kind: CodeTokenKind): string =>
  `#0000${codeTokenKinds.indexOf(kind).toString(16).padStart(2, '0')}`;
const kindOf = new Map(codeTokenKinds.map((kind) => [colourOf(kind), kind]));

// The primitive, not @shikijs/core: core also builds HTML, and brings its tree's packages.
const highlighter = createShikiPrimitive({
  themes: [
    {
      name: 'kinds',
      type: 'dark',
      colors: { 'editor.foreground': colourOf('plain'), 'editor.background': '#ffffff' },
      tokenColors: Object.entries(scopes).map(([kind, scope]) => ({
        scope,
        settings: { foreground: colourOf(kind as CodeTokenKind) },
      })),
    },
  ],
  langs: [bash, c, css, html, java, javascript, json, python, sql, typescript],
  engine: createJavaScriptRegexEngine(),
});

/** A `code` block as lines of tokens, each with the kind the app has a colour for. */
export function renderCode({
  language,
  source,
}: {
  language: string;
  source: string;
}): CodeRendering {
  const languages = highlighter.getLoadedLanguages();
  if (!languages.includes(language)) {
    throw new ContentRefusal(
      `No grammar for the language "${language}". Use one of: ${[...languages].sort().join(', ')}.`,
    );
  }
  const lines = codeToTokensBase(highlighter, source, {
    lang: language,
    theme: 'kinds',
    tokenizeTimeLimit: 500,
  }).map((line) =>
    line
      .filter((token) => token.content !== '')
      .map((token) => ({
        text: token.content,
        kind: kindOf.get(token.color?.toLowerCase() ?? '') ?? 'plain',
      })),
  );
  return { language, source, lines };
}
