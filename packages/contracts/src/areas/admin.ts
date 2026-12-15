import * as z from 'zod';
import { defineEndpoint } from '../endpoint.ts';
import {
  countSchema,
  isoTimestampSchema,
  pageOf,
  pageQueryShape,
  slugSchema,
} from '../primitives.ts';
import { renderingsSchema } from '../published.ts';

// The admin console's endpoints (ADM-01, ADR 0111): staff sign-in, the review queue, the three
// decisions on a version, retiring and the audit log. They are a registry of their own, so the
// app's client never carries them. Who acts is the signed-in staff member: no body names one.

/** A staff member's handle: the same handle a content file names its drafter by (ADR 0082). */
export const staffHandleSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,38}$/);

export const staffRoles = ['reviewer', 'admin'] as const;
export const staffRoleSchema = z.enum(staffRoles);

export const staffSignInSchema = z.strictObject({
  handle: staffHandleSchema,
  password: z.string().min(1).max(200),
});

/** Who is signed in. The session itself is a cookie the page cannot read. */
export const staffSessionSchema = z.object({
  handle: staffHandleSchema,
  role: staffRoleSchema,
  expiresAt: isoTimestampSchema,
});

export const contentKindSchema = z.enum(['question', 'quiz', 'collection', 'daily']);

const itemParamsSchema = z.strictObject({ kind: contentKindSchema, id: slugSchema });
const versionParamsSchema = z.strictObject({
  kind: contentKindSchema,
  id: slugSchema,
  version: z.string().regex(/^[1-9]\d{0,8}$/),
});

export const reviewQueueQuerySchema = z.strictObject({
  ...pageQueryShape,
  kind: contentKindSchema.optional(),
  domain: slugSchema.optional(),
});

/** A version waiting for a decision: the newest of its item, neither published nor rejected. */
export const reviewQueueItemSchema = z.object({
  kind: contentKindSchema,
  id: slugSchema,
  version: z.int().min(1),
  createdAt: isoTimestampSchema,
  domain: z.string().nullable(),
  /** A question's type; `null` for a quiz. */
  questionType: z.string().nullable(),
  difficulty: z.string().nullable(),
});

export const reviewQueueSchema = pageOf(reviewQueueItemSchema).extend({
  /** How many versions wait under the same filters. */
  waiting: countSchema,
});

export const versionStatuses = [
  'in_review',
  'published',
  'rejected',
  'superseded',
  'retired',
] as const;

export const rejectionReasons = [
  'inaccurate',
  'unclear',
  'duplicate',
  'guidelines',
  'other',
] as const;

export const rejectionSchema = z.strictObject({
  reason: z.enum(rejectionReasons),
  note: z.string().min(1).max(500).optional(),
});

const decisionSchema = z.object({ reviewer: staffHandleSchema, at: isoTimestampSchema });

/** One version as a reviewer needs it: the file, the checks' findings and what was decided. */
export const contentVersionSchema = z.object({
  kind: contentKindSchema,
  id: slugSchema,
  version: z.int().min(1),
  newestVersion: z.int().min(1),
  createdAt: isoTimestampSchema,
  editedBy: staffHandleSchema.nullable(),
  status: z.enum(versionStatuses),
  /** The stored file: blocks, options, key, explanation, sources and the fact-check record. */
  file: z.record(z.string(), z.unknown()),
  level: z.enum(['invalid', 'draft', 'ready']),
  issues: z
    .array(
      z.object({
        path: z.array(z.union([z.string(), z.int()])),
        code: z.string(),
        severity: z.string(),
        message: z.string(),
      }),
    )
    .max(200),
  /** Math and code as a player will see them, or `null` with the reason in `renderRefusal`. */
  renderings: renderingsSchema.nullable(),
  renderRefusal: z.string().nullable(),
  publication: decisionSchema.nullable(),
  rejection: decisionSchema
    .extend({ reason: z.enum(rejectionReasons), note: z.string().nullable() })
    .nullable(),
  retiredAt: isoTimestampSchema.nullable(),
});

export const contentEditSchema = z.strictObject({
  file: z.record(z.string(), z.unknown()),
  /** The version the edit was made from: it must still be the item's newest. */
  baseVersion: z.int().min(1),
});

export const contentEditResultSchema = z.object({
  /** The item's newest version after the edit. */
  version: z.int().min(1),
  /** False when the file equals the newest version, and nothing was stored. */
  added: z.boolean(),
});

export const auditActions = [
  'sign_in_attempt',
  'sign_in',
  'sign_in_refused',
  'sign_out',
  'approve',
  'reject',
  'edit',
  'retire',
  'staff_add',
  'staff_disable',
  'staff_password',
] as const;

export const auditLogQuerySchema = z.strictObject({
  ...pageQueryShape,
  actor: staffHandleSchema.optional(),
  action: z.enum(auditActions).optional(),
});

export const auditEntrySchema = z.object({
  id: z.string(),
  at: isoTimestampSchema,
  /** A staff handle, or `cli` for the staff command. */
  actor: z.string(),
  action: z.enum(auditActions),
  kind: contentKindSchema.nullable(),
  itemId: z.string().nullable(),
  version: z.int().nullable(),
  detail: z.record(z.string(), z.unknown()).nullable(),
});

export type StaffRole = z.infer<typeof staffRoleSchema>;
export type StaffSession = z.infer<typeof staffSessionSchema>;
export type ContentKind = z.infer<typeof contentKindSchema>;
export type ReviewQueue = z.infer<typeof reviewQueueSchema>;
export type ContentVersion = z.infer<typeof contentVersionSchema>;
export type Rejection = z.infer<typeof rejectionSchema>;
export type AuditAction = (typeof auditActions)[number];
export type AuditEntry = z.infer<typeof auditEntrySchema>;

const admin = { area: 'admin', query: null, idempotencyKey: false, caching: 'none' } as const;

export const adminSignIn = defineEndpoint({
  ...admin,
  id: 'admin.signIn',
  method: 'POST',
  path: '/admin/session',
  access: 'public',
  summary: 'Sign a staff member in. The session is set as a cookie.',
  params: null,
  body: staffSignInSchema,
  success: { status: 200, body: staffSessionSchema },
  errors: ['staff_credentials_invalid', 'forbidden'],
});

export const adminWhoAmI = defineEndpoint({
  ...admin,
  id: 'admin.whoAmI',
  method: 'GET',
  path: '/admin/session',
  access: 'admin',
  summary: 'The signed-in staff member.',
  params: null,
  body: null,
  success: { status: 200, body: staffSessionSchema },
  errors: [],
});

export const adminSignOut = defineEndpoint({
  ...admin,
  id: 'admin.signOut',
  method: 'DELETE',
  path: '/admin/session',
  access: 'admin',
  summary: 'End the staff session and clear its cookie.',
  params: null,
  body: null,
  success: { status: 204, body: null },
  errors: ['forbidden'],
});

export const adminReviewQueue = defineEndpoint({
  ...admin,
  id: 'admin.reviewQueue',
  method: 'GET',
  path: '/admin/review-queue',
  access: 'admin',
  summary: 'The versions waiting for review, oldest first.',
  params: null,
  query: reviewQueueQuerySchema,
  body: null,
  success: { status: 200, body: reviewQueueSchema },
  errors: [],
});

export const adminGetVersion = defineEndpoint({
  ...admin,
  id: 'admin.getVersion',
  method: 'GET',
  path: '/admin/content/:kind/:id/versions/:version',
  access: 'admin',
  summary: 'One version, with its checks and what was decided about it.',
  params: versionParamsSchema,
  body: null,
  success: { status: 200, body: contentVersionSchema },
  errors: ['not_found'],
});

export const adminApprove = defineEndpoint({
  ...admin,
  id: 'admin.approve',
  method: 'POST',
  path: '/admin/content/:kind/:id/versions/:version/approve',
  access: 'admin',
  summary: 'Approve a version, which publishes it under the signed-in reviewer.',
  params: versionParamsSchema,
  body: null,
  success: { status: 200, body: decisionSchema },
  errors: ['not_found', 'forbidden', 'content_conflict', 'reviewer_is_author', 'content_refused'],
});

export const adminReject = defineEndpoint({
  ...admin,
  id: 'admin.reject',
  method: 'POST',
  path: '/admin/content/:kind/:id/versions/:version/reject',
  access: 'admin',
  summary: 'Reject a version, with a reason.',
  params: versionParamsSchema,
  body: rejectionSchema,
  success: { status: 200, body: decisionSchema },
  errors: ['not_found', 'forbidden', 'content_conflict'],
});

export const adminEdit = defineEndpoint({
  ...admin,
  id: 'admin.edit',
  method: 'POST',
  path: '/admin/content/:kind/:id/versions',
  access: 'admin',
  summary: "Store an edited file as the item's next version.",
  params: itemParamsSchema,
  body: contentEditSchema,
  success: { status: 200, body: contentEditResultSchema },
  errors: ['not_found', 'forbidden', 'content_conflict', 'content_refused'],
});

export const adminRetire = defineEndpoint({
  ...admin,
  id: 'admin.retire',
  method: 'POST',
  path: '/admin/content/:kind/:id/retire',
  access: 'admin',
  summary: 'Retire an item for good. Only the admin role may.',
  params: itemParamsSchema,
  body: null,
  success: { status: 204, body: null },
  errors: ['not_found', 'forbidden'],
});

export const adminAuditLog = defineEndpoint({
  ...admin,
  id: 'admin.auditLog',
  method: 'GET',
  path: '/admin/audit-log',
  access: 'admin',
  summary: 'What staff did, newest first. Only the admin role may read it.',
  params: null,
  query: auditLogQuerySchema,
  body: null,
  success: { status: 200, body: pageOf(auditEntrySchema) },
  errors: ['forbidden'],
});

/** The admin console's registry. The API mounts it beside `endpoints`. */
export const adminEndpoints = {
  adminSignIn,
  adminWhoAmI,
  adminSignOut,
  adminReviewQueue,
  adminGetVersion,
  adminApprove,
  adminReject,
  adminEdit,
  adminRetire,
  adminAuditLog,
} as const;
