import { NextRequest, NextResponse } from "next/server";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { CORE_TREATMENTS } from "@/lib/coreTreatments";
import { getAdminDb, verifyClinicStaffRequest } from "@/lib/firebase/admin";
import {
  auditName,
  FOLLOW_UP_STATUSES,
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

  if (
    !patientId ||
    !VISIT_TYPES.includes(visitType as (typeof VISIT_TYPES)[number]) ||
    !VALID_TREATMENTS.has(treatment) ||
    (treatment === "Other" && (!otherTreatment || otherTreatment.length > 120)) ||
    visitNotes.length > 500 ||
    (visitType === "Appointment" && !appointmentId) ||
    (visitType === "Walk-in" && appointmentId)
  ) {
    return NextResponse.json(
      { error: "Check the visit details and try again." },
      { status: 400, headers: NO_STORE },
    );
  }

  const db = getAdminDb();
  const visitRef = db.collection("visits").doc();
  const visitCounter = readableRecordCounter(db, "visits");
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

      const sequence = await transaction.get(visitCounter);
      const nextNumber = Number(sequence.get("lastNumber") || 100) + 1;
      const visitCode = nextReadableRecordId("visits", nextNumber);
      const visit = {
        visitCode,
        patientId,
        ...(appointmentId ? { appointmentId } : {}),
        ...(appointment?.exists && appointment.get("appointmentCode")
          ? { appointmentCode: appointment.get("appointmentCode") }
          : {}),
        visitDate: now,
        visitType,
        treatment: treatment === "Other" ? otherTreatment : treatment,
        ...(treatment === "Other" ? { treatmentOption: "Other" } : {}),
        ...(visitNotes ? { visitNotes } : {}),
        visitStatus: "Waiting",
        followUpRequired: false,
        followUpStatus: null,
        createdBy: {
          uid: access.user.uid,
          name: auditName(access.user),
          email: access.user.email || "",
        },
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      transaction.set(visitCounter, { lastNumber: nextNumber }, { merge: true });
      transaction.create(visitRef, visit);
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
      };
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      { visit: result.visit },
      { status: 201, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "Could not create the visit record." },
      { status: 500, headers: NO_STORE },
    );
  }
}
