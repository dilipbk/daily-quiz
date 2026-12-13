// The staff module's public surface (ADR 0091, 0111): sign-in, sessions and the audit log.
export { staffHandlers, type StaffHandlers } from './handlers.ts';
export {
  StaffRefusal,
  addStaff,
  changeStaff,
  createStaffService,
  decisionTimes,
  recordAudit,
  type AuditRecord,
  type StaffDeps,
  type StaffService,
} from './service.ts';
