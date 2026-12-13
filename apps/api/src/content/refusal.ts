/** Why content was not imported or published, in words an author or a reviewer can act on. */
export class ContentRefusal extends Error {
  override name = 'ContentRefusal';
}
