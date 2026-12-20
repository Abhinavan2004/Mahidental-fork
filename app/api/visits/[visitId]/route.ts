import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyClinicStaffRequest } from "@/lib/firebase/admin";
import {
  auditName,
  clinicTodayIso,
  FOLLOW_UP_STATUSES,
  isValidIsoDate,
  VISIT_STATUSES,
} from "@/lib/patientRecords";

const NO_STORE = { "Cache-Control": "no-store" };
type RouteContext = { params: Promise<{ visitId: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const access = await verifyClinicStaffRequest(req);
  if (!access) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const { visitId } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON" },
      { status: 400, headers: NO_STORE },
    );
  }

  const visitStatus = typeof body.visitStatus === "string"
    ? body.visitStatus.trim()
    : "";
  const followUpRequired = body.followUpRequired;
  const nextVisitDate = typeof body.nextVisitDate === "string"
    ? body.nextVisitDate.trim()
    : "";
  const followUpInstructions = typeof body.followUpInstructions === "string"
    ? body.followUpInstructions.trim()
    : "";
  const followUpStatus = typeof body.followUpStatus === "string"
    ? body.followUpStatus.trim()
    : "";
  const validVisitStatus =
    !visitStatus ||
    VISIT_STATUSES.includes(visitStatus as (typeof VISIT_STATUSES)[number]);
  const validFollowUpStatus =
    !followUpStatus ||
    FOLLOW_UP_STATUSES.includes(followUpStatus as (typeof FOLLOW_UP_STATUSES)[number]);
  const updatesFollowUp = typeof followUpRequired === "boolean";
  const hasBillUpdate =
    typeof body.billAmount === "number" || typeof body.paidAmount === "number";
  const billAmount =
    typeof body.billAmount === "number" && Number.isFinite(body.billAmount)
      ? Math.max(0, body.billAmount)
      : undefined;
  const paidAmount =
    typeof body.paidAmount === "number" && Number.isFinite(body.paidAmount)
      ? Math.max(0, body.paidAmount)
      : undefined;

  if (
    !validVisitStatus ||
    !validFollowUpStatus ||
    (followUpStatus && (followUpRequired === false || updatesFollowUp)) ||
    (updatesFollowUp &&
      followUpRequired &&
      (!isValidIsoDate(nextVisitDate) ||
        nextVisitDate < clinicTodayIso())) ||
    followUpInstructions.length > 500 ||
    (!visitStatus && !updatesFollowUp && !followUpStatus && !hasBillUpdate)
  ) {
    return NextResponse.json(
      { error: "Check the visit and follow-up details." },
      { status: 400, headers: NO_STORE },
    );
  }

  const updates: Record<string, unknown> = {
    updatedBy: auditName(access.user),
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (billAmount !== undefined) updates.billAmount = billAmount;
  if (paidAmount !== undefined) updates.paidAmount = paidAmount;
  if (billAmount !== undefined || paidAmount !== undefined) {
    const b = billAmount ?? 0;
    const p = paidAmount ?? 0;
    updates.balanceAmount = Math.max(0, b - p);
  }
  if (visitStatus) updates.visitStatus = visitStatus;
  if (updatesFollowUp) {
    updates.followUpRequired = followUpRequired;
    updates.nextVisitDate = followUpRequired ? nextVisitDate : FieldValue.delete();
    updates.followUpInstructions = followUpRequired
      ? followUpInstructions
      : FieldValue.delete();
    updates.followUpStatus = followUpRequired ? "Scheduled" : FieldValue.delete();
  } else {
    if (followUpStatus) updates.followUpStatus = followUpStatus;
    if (followUpInstructions) updates.followUpInstructions = followUpInstructions;
  }

  try {
    const visitRef = getAdminDb().collection("visits").doc(visitId);
    const result = await getAdminDb().runTransaction(async (transaction) => {
      const visit = await transaction.get(visitRef);
      if (!visit.exists) return { error: "Visit not found.", status: 404 };
      if (followUpStatus) {
        const current = visit.data()!;
        if (
          current.followUpRequired !== true ||
          !["Scheduled", "Missed"].includes(String(current.followUpStatus))
        ) {
          return {
            error: "This visit does not have an active follow-up to update.",
            status: 409,
          };
        }
        if (followUpStatus === "Visited") {
          return {
            error: "Record the patient's return visit to mark this follow-up as visited.",
            status: 400,
          };
        }
        if (
          followUpStatus === "Missed" &&
          String(current.nextVisitDate || "") >= clinicTodayIso()
        ) {
          return {
            error: "A follow-up can be marked missed only after its scheduled date.",
            status: 400,
          };
        }
      }
      transaction.update(visitRef, updates);
      return { updated: true as const };
    });
    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      {
        id: visitId,
        updatedAt: new Date().toISOString(),
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "Could not update the visit record." },
      { status: 500, headers: NO_STORE },
    );
  }
}
