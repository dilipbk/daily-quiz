/** What kind of refusal it is, which the admin endpoints answer with a code each (ADR 0111). */
export type RefusalReason = 'not_found' | 'conflict' | 'author' | 'refused';

/** Why content was not imported or published, in words an author or a reviewer can act on. */
export class ContentRefusal extends Error {
  override name = 'ContentRefusal';
  readonly reason: RefusalReason;

  constructor(message: string, reason: RefusalReason = 'refused') {
    super(message);
    this.reason = reason;
  }
}
