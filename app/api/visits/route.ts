import { NextRequest, NextResponse } from "next/server";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import {
  computeBillingTotals,
  PAYMENT_METHODS,
  roundMoney,
  type PaymentMethod,
} from "@/lib/billing";
import { CORE_TREATMENTS } from "@/lib/coreTreatments";
import { getAdminDb, verifyClinicStaffRequest } from "@/lib/firebase/admin";
import {
  auditName,
  clinicTodayIso,
  isValidIsoDate,
  serializeTimestamp,
  VISIT_STATUSES,
} from "@/lib/patientRecords";
import {
  ensureReadableCodesForRecords,
  ensureReadableRecordIds,
  nextReadableRecordId,
  readableRecordCounter,
} from "@/lib/readableRecordIds";

const NO_STORE = { "Cache-Control": "no-store" };
const VISIT_TYPES = ["Walk-in", "Appointment"] as const;
const VALID_TREATMENTS = new Set([
  ...CORE_TREATMENTS.map((treatment) => treatment.title),
  "Other",
]);

function serializeVisit(id: string, data: DocumentData) {
  return {
    id,
    ...data,
    patientId: String(data.patientId || ""),
    createdAt: serializeTimestamp(data.createdAt),
    updatedAt: serializeTimestamp(data.updatedAt),
    nextVisitDate: typeof data.nextVisitDate === "string"
      ? data.nextVisitDate
      : "",
  };
}

export async function GET(req: NextRequest) {
  if (!(await verifyClinicStaffRequest(req))) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  if (req.nextUrl.searchParams.get("view") !== "followups") {
    return NextResponse.json(
      { error: "Invalid visit list." },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const db = getAdminDb();
    await ensureReadableRecordIds(db, "visits");
    const snapshot = await db
      .collection("visits")
      .where("followUpStatus", "in", ["Scheduled", "Missed"])
      .limit(500)
      .get();
    const codes = await ensureReadableCodesForRecords(
      db,
      "visits",
      snapshot.docs,
    );
    const visitData = snapshot.docs
      .map((doc) => {
        const code = codes.get(doc.id);
        return serializeVisit(doc.id, {
          ...doc.data(),
          ...(code?.recordCode ? { visitCode: code.recordCode } : {}),
          ...(code?.appointmentCode
            ? { appointmentCode: code.appointmentCode }
            : {}),
        });
      })
      .sort((a, b) =>
        String(a.nextVisitDate).localeCompare(String(b.nextVisitDate)),
      );
    const patientIds = [...new Set(visitData.map((visit) => String(visit.patientId)))];
    const patientDocs = await Promise.all(
      Array.from({ length: Math.ceil(patientIds.length / 100) }, (_, index) =>
        db.getAll(
          ...patientIds
            .slice(index * 100, index * 100 + 100)
            .map((patientId) => db.collection("patients").doc(patientId)),
        ),
      ),
    );
    const patients = new Map(
      patientDocs.flat().map((patient) => [
        patient.id,
        patient.exists
          ? {
              id: patient.id,
              patientCode: String(patient.get("patientCode") || ""),
              fullName: String(patient.get("fullName") || ""),
              mobileNumber: String(patient.get("mobileNumber") || ""),
            }
          : null,
      ]),
    );
    const visits = visitData.map((visit) => ({
      ...visit,
      patient: patients.get(String(visit.patientId)) || null,
    }));
    return NextResponse.json({ visits }, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { error: "Failed to load follow-ups." },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(req: NextRequest) {
  const access = await verifyClinicStaffRequest(req);
  if (!access) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON" },
      { status: 400, headers: NO_STORE },
    );
  }

  const patientId = typeof body.patientId === "string" ? body.patientId.trim() : "";
  const appointmentId = typeof body.appointmentId === "string"
    ? body.appointmentId.trim()
    : "";
  const previousFollowUpVisitId = typeof body.previousFollowUpVisitId === "string"
    ? body.previousFollowUpVisitId.trim()
    : "";
  const visitType = typeof body.visitType === "string" ? body.visitType.trim() : "";
  const treatment = typeof body.treatment === "string" ? body.treatment.trim() : "";
  const otherTreatment = typeof body.otherTreatment === "string"
    ? body.otherTreatment.trim()
    : "";
  const visitNotes = typeof body.visitNotes === "string" ? body.visitNotes.trim() : "";
  const visitStatusRaw = typeof body.visitStatus === "string" ? body.visitStatus.trim() : "";
  const visitStatus = visitStatusRaw || "Waiting";
  const followUpRequired = body.followUpRequired === true;
  const nextVisitDate = typeof body.nextVisitDate === "string" ? body.nextVisitDate.trim() : "";
  const followUpInstructions = typeof body.followUpInstructions === "string"
    ? body.followUpInstructions.trim()
    : "";

  const billAmountInput =
    typeof body.billAmount === "number" && Number.isFinite(body.billAmount)
      ? roundMoney(body.billAmount)
      : 0;
  const paymentAmountInput =
    typeof body.paymentAmount === "number" && Number.isFinite(body.paymentAmount)
      ? roundMoney(body.paymentAmount)
      : 0;
  const hasNewPayment = paymentAmountInput > 0;
  const paymentMethodRaw = typeof body.paymentMethod === "string"
    ? body.paymentMethod.trim()
    : "Cash";
  const paymentNote = typeof body.paymentNote === "string"
    ? body.paymentNote.trim().slice(0, 200)
    : "";

  if (
    !patientId ||
    !VISIT_TYPES.includes(visitType as (typeof VISIT_TYPES)[number]) ||
    !VALID_TREATMENTS.has(treatment) ||
    (treatment === "Other" && (!otherTreatment || otherTreatment.length > 120)) ||
    visitNotes.length > 500 ||
    followUpInstructions.length > 500 ||
    !VISIT_STATUSES.includes(visitStatus as (typeof VISIT_STATUSES)[number]) ||
    (followUpRequired && (!isValidIsoDate(nextVisitDate) || nextVisitDate < clinicTodayIso())) ||
    (typeof body.billAmount === "number" && body.billAmount < 0) ||
    (typeof body.paymentAmount === "number" && body.paymentAmount < 0) ||
    (hasNewPayment && !PAYMENT_METHODS.includes(paymentMethodRaw as PaymentMethod)) ||
    (visitType === "Appointment" && !appointmentId) ||
    (visitType === "Walk-in" && appointmentId)
  ) {
    return NextResponse.json(
      { error: "Check the visit, follow-up, and billing details and try again." },
      { status: 400, headers: NO_STORE },
    );
  }

  const db = getAdminDb();
  const visitRef = db.collection("visits").doc();
  const visitCounter = readableRecordCounter(db, "visits");
  const paymentCounterRef = db.collection("counters").doc("paymentsReadableIds");
  const patientRef = db.collection("patients").doc(patientId);
  const appointmentRef = appointmentId
    ? db.collection("appointments").doc(appointmentId)
    : null;
  const previousVisitRef = previousFollowUpVisitId
    ? db.collection("visits").doc(previousFollowUpVisitId)
    : null;
  const now = new Date().toISOString();
  try {
    await ensureReadableRecordIds(db, "visits");
    const result = await db.runTransaction(async (transaction) => {
      const patient = await transaction.get(patientRef);
      if (!patient.exists) return { error: "Patient not found.", status: 404 };

      const appointment = appointmentRef
        ? await transaction.get(appointmentRef)
        : null;
      if (appointmentRef && !appointment?.exists) {
        return { error: "Appointment not found.", status: 404 };
      }
      if (appointment?.exists) {
        const appointmentData = appointment.data()!;
        if (appointmentData.visitId) {
          return {
            error: "This appointment already has a visit record.",
            status: 409,
          };
        }
        if (["Completed", "Cancelled"].includes(String(appointmentData.status))) {
          return {
            error: "A completed or cancelled appointment cannot be checked in.",
            status: 409,
          };
        }
      }

      const previousVisit = previousVisitRef
        ? await transaction.get(previousVisitRef)
        : null;
      if (previousVisitRef) {
        const previousData = previousVisit?.data();
        if (
          !previousVisit?.exists ||
          previousData?.patientId !== patientId ||
          !["Scheduled", "Missed"].includes(String(previousData.followUpStatus))
        ) {
          return {
            error: "The selected follow-up is no longer available for this patient.",
            status: 409,
          };
        }
      }

      const existingVisitsSnap = await transaction.get(
        db.collection("visits").where("patientId", "==", patientId),
      );
      const sequence = await transaction.get(visitCounter);
      const paymentCounterSnap = hasNewPayment
        ? await transaction.get(paymentCounterRef)
        : null;

      const sumBill = roundMoney(
        existingVisitsSnap.docs.reduce((sum, doc) => sum + (Number(doc.get("billAmount")) || 0), 0),
      );
      const sumPaid = roundMoney(
        existingVisitsSnap.docs.reduce((sum, doc) => sum + (Number(doc.get("paidAmount")) || 0), 0),
      );
      const previousOutstanding = roundMoney(Math.max(0, sumBill - sumPaid));
      const totalPayablePreview = roundMoney(previousOutstanding + billAmountInput);

      if (hasNewPayment && paymentAmountInput > totalPayablePreview) {
        return {
          error: `Payment exceeds the remaining unpaid balance of ₹${totalPayablePreview}.`,
          status: 400,
        };
      }

      const initialBilling = computeBillingTotals({
        previousOutstanding,
        billAmount: billAmountInput,
        paidAmount: paymentAmountInput,
      });

      const nextNumber = Number(sequence.get("lastNumber") || 100) + 1;
      const visitCode = `V${String(nextNumber).padStart(4, "0")}`;
      const paymentMethod = paymentMethodRaw as PaymentMethod;
      const resolvedTreatment = treatment === "Other" ? otherTreatment : treatment;
      const visit = {
        visitCode,
        patientId,
        ...(appointmentId ? { appointmentId } : {}),
        ...(appointment?.exists && appointment.get("appointmentCode")
          ? { appointmentCode: appointment.get("appointmentCode") }
          : {}),
        visitDate: now,
        visitType,
        treatment: resolvedTreatment,
        ...(treatment === "Other" ? { treatmentOption: "Other" } : {}),
        ...(visitNotes ? { visitNotes } : {}),
        visitStatus,
        followUpRequired,
        ...(followUpRequired ? { nextVisitDate } : {}),
        ...(followUpRequired && followUpInstructions ? { followUpInstructions } : {}),
        followUpStatus: followUpRequired ? "Scheduled" : null,
        ...initialBilling,
        ...(hasNewPayment
          ? { lastPaymentMethod: paymentMethod, lastPaymentAt: now }
          : {}),
        createdBy: {
          uid: access.user.uid,
          name: auditName(access.user),
          email: access.user.email || "",
        },
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      const nextPatientOutstanding = roundMoney(
        Math.max(0, sumBill + initialBilling.billAmount - (sumPaid + initialBilling.paidAmount)),
      );

      let createdPayment: Record<string, unknown> | null = null;
      transaction.set(visitCounter, { lastNumber: nextNumber }, { merge: true });
      transaction.create(visitRef, visit);
      transaction.update(patientRef, {
        outstandingBalance: nextPatientOutstanding,
        updatedAt: FieldValue.serverTimestamp(),
      });

      if (hasNewPayment) {
        const nextPaymentNumber = Number(paymentCounterSnap?.get("lastNumber") || 100) + 1;
        const receiptNumber = `R${String(nextPaymentNumber).padStart(4, "0")}`;
        const paymentRef = db.collection("payments").doc();
        const paymentDoc = {
          receiptNumber,
          patientId,
          patientCode: String(patient.get("patientCode") || ""),
          patientName: String(patient.get("fullName") || ""),
          visitId: visitRef.id,
          visitCode,
          treatment: resolvedTreatment,
          amount: paymentAmountInput,
          paymentMethod,
          previousOutstanding: initialBilling.previousOutstanding,
          currentVisitBill: initialBilling.billAmount,
          totalPayable: initialBilling.totalPayable,
          totalPaidBefore: 0,
          totalPaidAfter: initialBilling.paidAmount,
          remainingUnpaid: initialBilling.balanceAmount,
          paymentStatus: initialBilling.paymentStatus,
          ...(paymentNote ? { note: paymentNote } : {}),
          recordedBy: {
            uid: access.user.uid,
            name: auditName(access.user),
            email: access.user.email || "",
            role: access.role,
          },
          createdAtIso: now,
          createdAt: FieldValue.serverTimestamp(),
        };
        transaction.set(paymentCounterRef, { lastNumber: nextPaymentNumber }, { merge: true });
        transaction.create(paymentRef, paymentDoc);
        createdPayment = { id: paymentRef.id, ...paymentDoc, createdAt: now };
      }

      if (appointmentRef) {
        transaction.update(appointmentRef, {
          patientId,
          visitId: visitRef.id,
          updatedBy: {
            uid: access.user.uid,
            role: access.role,
            name: auditName(access.user),
          },
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      if (previousVisitRef) {
        transaction.update(previousVisitRef, {
          followUpStatus: "Visited",
          updatedBy: auditName(access.user),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      return {
        visit: { id: visitRef.id, ...visit, createdAt: now, updatedAt: now },
        ...(createdPayment ? { payment: createdPayment } : {}),
      };
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      {
        visit: result.visit,
        ...(result.payment ? { payment: result.payment } : {}),
      },
      { status: 201, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "Could not create the visit record." },
      { status: 500, headers: NO_STORE },
    );
  }
}
