/** U.1 — Parent Portal: view a real child's past Pathway Guide sessions (row-scoped). */
import { NextRequest } from "next/server";
import { requireUser } from "@/lib/core/session";
import { ok, fail, handleError } from "@/lib/api/respond";
import { withTenant } from "@/lib/core/tenant-context";
import { tenantDb } from "@/lib/core/tenant-db";
import { scopeWhere } from "@/lib/services/student.service";
import { myGuideSessionsForStudent, isPathwayGuideInAppEnabled, PathwayGuideError } from "@/lib/services/pathway-guide.service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    if (!(await isPathwayGuideInAppEnabled())) {
      return fail("FORBIDDEN", "The NEYO Pathway Guide is temporarily unavailable. Please check back soon.", 403);
    }
    const studentId = req.nextUrl.searchParams.get("studentId") || "";
    if (!studentId) return fail("VALIDATION_ERROR", "studentId is required.", 422);

    // Row-scoped ownership check (same pattern as parent-portal.service.ts's
    // own private assertOwnChild — re-implemented here since that helper is
    // not exported, to avoid a cross-service import of a private function).
    await withTenant(user.tenantId, async () => {
      const scope = await scopeWhere(user);
      const child = await tenantDb().student.findFirst({ where: { AND: [{ id: studentId, deletedAt: null }, scope] }, select: { id: true } });
      if (!child) throw new PathwayGuideError("NOT_FOUND", "Student not found.");
    });

    return ok(await myGuideSessionsForStudent(user, studentId));
  } catch (e) {
    return handleError(e);
  }
}
