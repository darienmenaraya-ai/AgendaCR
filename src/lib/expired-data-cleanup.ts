import "server-only";

import { asc, inArray, lt } from "drizzle-orm";

const MAX_ROWS_PER_TABLE_PER_RUN = 500;
const RATE_LIMIT_RETENTION_MS = 24 * 60 * 60 * 1_000;
const INVITATION_RETENTION_AFTER_EXPIRY_MS = 90 * 24 * 60 * 60 * 1_000;

/** Best-effort, bounded cleanup for expired authentication and anti-abuse data. */
export async function cleanupExpiredData(now = new Date()): Promise<void> {
  const { db } = await import("@/db");
  const { rateLimit, session, staffInvitations, verification } =
    await import("@/db/schema");
  const rateLimitCutoff = now.getTime() - RATE_LIMIT_RETENTION_MS;
  const invitationCutoff = new Date(
    now.getTime() - INVITATION_RETENTION_AFTER_EXPIRY_MS,
  );

  await db.batch([
    db
      .delete(session)
      .where(
        inArray(
          session.id,
          db
            .select({ id: session.id })
            .from(session)
            .where(lt(session.expiresAt, now))
            .orderBy(asc(session.expiresAt))
            .limit(MAX_ROWS_PER_TABLE_PER_RUN),
        ),
      ),
    db
      .delete(verification)
      .where(
        inArray(
          verification.id,
          db
            .select({ id: verification.id })
            .from(verification)
            .where(lt(verification.expiresAt, now))
            .orderBy(asc(verification.expiresAt))
            .limit(MAX_ROWS_PER_TABLE_PER_RUN),
        ),
      ),
    db
      .delete(staffInvitations)
      .where(
        inArray(
          staffInvitations.id,
          db
            .select({ id: staffInvitations.id })
            .from(staffInvitations)
            .where(lt(staffInvitations.expiresAt, invitationCutoff))
            .orderBy(asc(staffInvitations.expiresAt))
            .limit(MAX_ROWS_PER_TABLE_PER_RUN),
        ),
      ),
    db
      .delete(rateLimit)
      .where(
        inArray(
          rateLimit.id,
          db
            .select({ id: rateLimit.id })
            .from(rateLimit)
            .where(lt(rateLimit.lastRequest, rateLimitCutoff))
            .orderBy(asc(rateLimit.lastRequest))
            .limit(MAX_ROWS_PER_TABLE_PER_RUN),
        ),
      ),
  ]);
}
