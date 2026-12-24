import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyClinicStaffRequest } from "@/lib/firebase/admin";
import {
  computeBillingTotals,
  PAYMENT_METHODS,
  roundMoney,
  type PaymentMethod,
} from "@/lib/billing";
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

  const hasBillUpdate = typeof body.billAmount === "number";
  const billAmountInput =
    typeof body.billAmount === "number" && Number.isFinite(body.billAmount)
      ? roundMoney(body.billAmount)
      : undefined;

  const hasNewPayment =
    typeof body.paymentAmount === "number" &&
    Number.isFinite(body.paymentAmount) &&
    body.paymentAmount > 0;
  const paymentAmount = hasNewPayment
    ? roundMoney(Number(body.paymentAmount))
    : 0;
  const paymentMethodRaw = typeof body.paymentMethod === "string"
    ? body.paymentMethod.trim()
    : "";
  const paymentNote = typeof body.paymentNote === "string"
    ? body.paymentNote.trim().slice(0, 200)
    : "";

  const validVisitStatus =
    !visitStatus ||
    VISIT_STATUSES.includes(visitStatus as (typeof VISIT_STATUSES)[number]);
  const validFollowUpStatus =
    !followUpStatus ||
    FOLLOW_UP_STATUSES.includes(followUpStatus as (typeof FOLLOW_UP_STATUSES)[number]);
  const updatesFollowUp = typeof followUpRequired === "boolean";
  const validPaymentMethod =
    !hasNewPayment ||
    PAYMENT_METHODS.includes(paymentMethodRaw as PaymentMethod);

  if (typeof body.paymentAmount === "number" && body.paymentAmount < 0) {
    return NextResponse.json(
      { error: "Payment amount cannot be negative." },
      { status: 400, headers: NO_STORE },
    );
  }
  if (typeof body.billAmount === "number" && body.billAmount < 0) {
    return NextResponse.json(
      { error: "Bill amount cannot be negative." },
      { status: 400, headers: NO_STORE },
    );
  }
  if (!validPaymentMethod) {
    return NextResponse.json(
      { error: "Choose a valid payment method (Cash, UPI, Card, or Other)." },
      { status: 400, headers: NO_STORE },
    );
  }

  if (
    !validVisitStatus ||
    !validFollowUpStatus ||
    (followUpStatus && (followUpRequired === false || updatesFollowUp)) ||
    (updatesFollowUp &&
      followUpRequired &&
      (!isValidIsoDate(nextVisitDate) ||
        nextVisitDate < clinicTodayIso())) ||
    followUpInstructions.length > 500 ||
    (!visitStatus && !updatesFollowUp && !followUpStatus && !hasBillUpdate && !hasNewPayment)
  ) {
    return NextResponse.json(
      { error: "Check the visit, follow-up, and billing details." },
      { status: 400, headers: NO_STORE },
    );
  }

  const nowIso = new Date().toISOString();
  const db = getAdminDb();
  const visitRef = db.collection("visits").doc(visitId);
  const paymentCounterRef = db.collection("counters").doc("paymentsReadableIds");

  try {
    const result = await db.runTransaction(async (transaction) => {
      const visitSnap = await transaction.get(visitRef);
      if (!visitSnap.exists) return { error: "Visit not found.", status: 404 };
      const current = visitSnap.data()!;
      const patientId = String(current.patientId || "");
      const patientRef = db.collection("patients").doc(patientId);

      // Perform all reads before any writes
      const patientSnap = patientId ? await transaction.get(patientRef) : null;
      const allVisitsSnap =
        (hasBillUpdate || hasNewPayment) && patientId
          ? await transaction.get(db.collection("visits").where("patientId", "==", patientId))
          : null;
      const paymentCounterSnap = hasNewPayment
        ? await transaction.get(paymentCounterRef)
        : null;

      if (followUpStatus) {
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

      const updates: Record<string, unknown> = {
        updatedBy: auditName(access.user),
        updatedAt: FieldValue.serverTimestamp(),
      };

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

      let createdPayment: Record<string, unknown> | null = null;

      if (hasBillUpdate || hasNewPayment) {
        const previousOutstanding = roundMoney(
          Number(current.previousOutstanding) || 0,
        );
        const existingBill = roundMoney(Number(current.billAmount) || 0);
        const existingPaid = roundMoney(Number(current.paidAmount) || 0);

        const nextBill = billAmountInput !== undefined ? billAmountInput : existingBill;
        const nextTotalPayable = roundMoney(previousOutstanding + nextBill);

        if (hasNewPayment && roundMoney(existingPaid + paymentAmount) > nextTotalPayable) {
          return {
            error: `Payment exceeds the remaining unpaid balance of ₹${roundMoney(Math.max(0, nextTotalPayable - existingPaid))}.`,
            status: 400,
          };
        }

        const nextPaid = hasNewPayment
          ? roundMoney(existingPaid + paymentAmount)
          : existingPaid;
        const billing = computeBillingTotals({
          previousOutstanding,
          billAmount: nextBill,
          paidAmount: nextPaid,
        });

        updates.previousOutstanding = billing.previousOutstanding;
        updates.billAmount = billing.billAmount;
        updates.totalPayable = billing.totalPayable;
        updates.paidAmount = billing.paidAmount;
        updates.balanceAmount = billing.balanceAmount;
        updates.paymentStatus = billing.paymentStatus;

        if (hasNewPayment) {
          const paymentMethod = paymentMethodRaw as PaymentMethod;
          updates.lastPaymentMethod = paymentMethod;
          updates.lastPaymentAt = nowIso;

          const nextPaymentNumber = Number(paymentCounterSnap?.get("lastNumber") || 100) + 1;
          const receiptNumber = `R${String(nextPaymentNumber).padStart(4, "0")}`;
          const paymentRef = db.collection("payments").doc();
          const paymentDoc = {
            receiptNumber,
            patientId,
            patientCode: String(patientSnap?.get("patientCode") || ""),
            patientName: String(patientSnap?.get("fullName") || ""),
            visitId,
            visitCode: String(current.visitCode || visitId),
            treatment: String(current.treatment || ""),
            amount: paymentAmount,
            paymentMethod,
            previousOutstanding: billing.previousOutstanding,
            currentVisitBill: billing.billAmount,
            totalPayable: billing.totalPayable,
            totalPaidBefore: existingPaid,
            totalPaidAfter: billing.paidAmount,
            remainingUnpaid: billing.balanceAmount,
            paymentStatus: billing.paymentStatus,
            ...(paymentNote ? { note: paymentNote } : {}),
            recordedBy: {
              uid: access.user.uid,
              name: auditName(access.user),
              email: access.user.email || "",
              role: access.role,
            },
            createdAtIso: nowIso,
            createdAt: FieldValue.serverTimestamp(),
          };
          transaction.set(paymentCounterRef, { lastNumber: nextPaymentNumber }, { merge: true });
          transaction.create(paymentRef, paymentDoc);
          createdPayment = { id: paymentRef.id, ...paymentDoc, createdAt: nowIso };
        }

        // Recalculate patient's overall outstanding balance cleanly (no double-counting)
        if (patientSnap?.exists && allVisitsSnap) {
          let totalBilled = 0;
          let totalPaid = 0;
          for (const doc of allVisitsSnap.docs) {
            if (doc.id === visitId) {
              totalBilled += billing.billAmount;
              totalPaid += billing.paidAmount;
            } else {
              totalBilled += Number(doc.get("billAmount")) || 0;
              totalPaid += Number(doc.get("paidAmount")) || 0;
            }
          }
          const patientOutstanding = roundMoney(Math.max(0, totalBilled - totalPaid));
          transaction.update(patientRef, {
            outstandingBalance: patientOutstanding,
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      }

      transaction.update(visitRef, updates);
      return { updated: true as const, payment: createdPayment };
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
        updatedAt: nowIso,
        ...(result.payment ? { payment: result.payment } : {}),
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
