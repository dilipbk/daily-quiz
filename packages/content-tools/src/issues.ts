import type { BlockIssueCode } from '@repo/content-blocks';

/** `error` makes a file invalid, `pending` keeps it from ready, `warning` never changes its level. */
export type Severity = 'error' | 'pending' | 'warning';

export type Level = 'invalid' | 'draft' | 'ready';

/** Every code is stable: authors and tests refer to them. */
export type IssueCode =
  | 'file.empty'
  | 'file.unknown_kind'
  | 'file.name_mismatch'
  | 'file.not_utf8'
  | 'file.too_large'
  | 'file.unreadable'
  | 'yaml.syntax'
  | 'yaml.duplicate_key'
  | 'yaml.multiple_documents'
  | 'yaml.alias'
  | 'yaml.tag'
  | 'yaml.collection_key'
  | 'yaml.comment_cuts_text'
  | 'schema.unknown_field'
  | 'schema.missing_field'
  | 'schema.invalid_value'
  | 'schema.not_text'
  | `blocks.${BlockIssueCode}`
  | 'question.invalid'
  | 'locale.unsupported'
  | 'taxonomy.unknown_domain'
  | 'taxonomy.unknown_topic'
  | 'taxonomy.unknown_tag'
  | 'region.invalid_code'
  | 'source.missing'
  | 'source.not_https'
  | 'source.too_many'
  | 'source.tracking_parameter'
  | 'factcheck.checker_is_drafter'
  | 'factcheck.notes_missing'
  | 'factcheck.missing'
  | 'factcheck.not_pass'
  | 'factcheck.source_unchecked'
  | 'factcheck.source_tier'
  | 'factcheck.part_unchecked'
  | 'factcheck.date_in_future'
  | 'time.check_by'
  | 'length.over_limit'
  | 'length.over_aim'
  | 'code.over_limit'
  | 'text.invisible_character'
  | 'text.replacement_character'
  | 'text.bidi_control'
  | 'text.dated_wording'
  | 'text.looks_like_markup'
  | 'options.duplicate'
  | 'options.near_duplicate'
  | 'options.refers_to_others'
  | 'options.count'
  | 'ordering.not_four'
  | 'asset.licence_unrecorded'
  | 'typed.tolerance_forbidden'
  | 'typed.tolerance_too_short'
  | 'typed.too_many_near_misses'
  | 'typed.tolerance_note_missing'
  | 'typed.examples_missing'
  | 'typed.example_mismatch'
  | 'typed.rejected_not_exercised'
  | 'typed.accepted_rejected_by_article'
  | 'typed.accepted_outside_tolerance'
  | 'typed.accepted_grades_incorrect'
  | 'typed.near_neighbour'
  | 'typed.near_place'
  | 'typed.grouped_number_no_alias'
  | 'typed.initial_no_alias'
  | 'typed.and_form_missing'
  | 'typed.joined_form_missing'
  | 'typed.other_script'
  | 'typed.tolerance_unstated'
  | 'typed.number_too_long'
  | 'typed.aliases_alike'
  | 'typed.unit_full_stop'
  | 'id.duplicate'
  | 'id.contains_answer'
  | 'bank.same_answer'
  | 'set.missing_question'
  | 'set.repeated_question'
  | 'set.question_not_ready'
  | 'quiz.size'
  | 'quiz.types'
  | 'quiz.easiest_first'
  | 'quiz.off_domain'
  | 'quiz.shared_answer'
  | 'quiz.region_tagged'
  | 'collection.missing_quiz'
  | 'collection.repeated_quiz'
  | 'daily.pattern'
  | 'daily.domains'
  | 'daily.same_topic'
  | 'daily.region_tagged'
  | 'daily.time_sensitive'
  | 'daily.first_question'
  | 'daily.type_limits'
  | 'daily.shared_answer'
  | 'daily.reused_within_year'
  | 'daily.date_repeated';

export interface Issue {
  code: IssueCode;
  severity: Severity;
  /** Where in the item the problem is; empty for the whole file. */
  path: (string | number)[];
  message: string;
  /** Rule IDs from the spec and checklists, such as `EG-40`, `TA-08` or `L10N-06`. */
  rules: string[];
  line?: number;
  column?: number;
}

/** Any error makes the item invalid, else any pending issue makes it a draft; warnings never count. */
export const levelOf = (issues: readonly Issue[]): Level => {
  if (issues.some((issue) => issue.severity === 'error')) return 'invalid';
  if (issues.some((issue) => issue.severity === 'pending')) return 'draft';
  return 'ready';
};

/** How a message names what to use: `"en"`, or `one of "easy", "medium", "hard"`. */
export const oneOf = (values: readonly string[]): string => {
  const quoted = values.map((value) => `"${value}"`).join(', ');
  return values.length === 1 ? quoted : `one of ${quoted}`;
};
