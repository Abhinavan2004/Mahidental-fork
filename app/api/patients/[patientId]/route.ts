import { NextRequest, NextResponse } from "next/server";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { getAdminDb, verifyClinicStaffRequest } from "@/lib/firebase/admin";
import { computeBillingTotals, roundMoney } from "@/lib/billing";
import {
  auditName,
  clinicTodayIso,
  GENDERS,
  isValidIsoDate,
  normalizeMobileNumber,
  serializeTimestamp,
} from "@/lib/patientRecords";
import {
  ensureReadableCodesForRecords,
  ensureReadableRecordIds,
} from "@/lib/readableRecordIds";

const NO_STORE = { "Cache-Control": "no-store" };
type RouteContext = { params: Promise<{ patientId: string }> };

function serialize(id: string, data: DocumentData) {
  return {
    id,
    ...data,
    patientCode: String(data.patientCode || ""),
    fullName: String(data.fullName || ""),
    mobileNumber: String(data.mobileNumber || ""),
    createdAt: serializeTimestamp(data.createdAt),
    updatedAt: serializeTimestamp(data.updatedAt),
  };
}

function serializeVisit(id: string, data: DocumentData) {
  return {
    id,
    ...data,
    visitDate: String(data.visitDate || ""),
    patientId: String(data.patientId || ""),
  };
}

export async function GET(req: NextRequest, context: RouteContext) {
  if (!(await verifyClinicStaffRequest(req))) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const { patientId } = await context.params;
  try {
    const db = getAdminDb();
    await ensureReadableRecordIds(db, "visits");
    const patientDoc = await db.collection("patients").doc(patientId).get();
    if (!patientDoc.exists) {
      return NextResponse.json(
        { error: "Patient not found." },
        { status: 404, headers: NO_STORE },
      );
    }
    const visitSnapshot = await db
      .collection("visits")
      .where("patientId", "==", patientId)
      .limit(200)
      .get();
    const codes = await ensureReadableCodesForRecords(
      db,
      "visits",
      visitSnapshot.docs,
    );
    const visits = visitSnapshot.docs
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
      .sort((a, b) => String(b.visitDate).localeCompare(String(a.visitDate)));

    const paymentSnapshot = await db
      .collection("payments")
      .where("patientId", "==", patientId)
      .limit(500)
      .get();
    const payments = paymentSnapshot.docs
      .map((doc) => {
        const d = doc.data();
        return {
          id: doc.id,
          ...d,
          createdAt: serializeTimestamp(d.createdAt) || String(d.createdAtIso || "") || null,
        };
      })
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

    const totalBilled = roundMoney(
      visitSnapshot.docs.reduce((sum, doc) => sum + (Number(doc.get("billAmount")) || 0), 0),
    );
    const totalPaid = roundMoney(
      visitSnapshot.docs.reduce((sum, doc) => sum + (Number(doc.get("paidAmount")) || 0), 0),
    );
    const computedOutstanding = roundMoney(Math.max(0, totalBilled - totalPaid));
    const serializedPatient = {
      ...serialize(patientDoc.id, patientDoc.data()!),
      outstandingBalance: computedOutstanding,
    };

    const visitsWithBilling = visits.map((v) => {
      const rec = v as Record<string, unknown>;
      const hasPrev = typeof rec.previousOutstanding === "number";
      const hasBill = typeof rec.billAmount === "number";
      const hasPaid = typeof rec.paidAmount === "number";
      if (!hasPrev && !hasBill && !hasPaid) return v;
      const totals = computeBillingTotals({
        previousOutstanding: hasPrev ? Number(rec.previousOutstanding) : 0,
        billAmount: hasBill ? Number(rec.billAmount) : 0,
        paidAmount: hasPaid ? Number(rec.paidAmount) : 0,
      });
      return {
        ...v,
        ...totals,
      };
    });

    return NextResponse.json(
      { patient: serializedPatient, visits: visitsWithBilling, payments },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to load patient profile." },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const access = await verifyClinicStaffRequest(req);
  if (!access) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const { patientId } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON" },
      { status: 400, headers: NO_STORE },
    );
  }

  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const mobileNumber = typeof body.mobileNumber === "string"
    ? normalizeMobileNumber(body.mobileNumber)
    : "";
  const dateOfBirth = typeof body.dateOfBirth === "string" ? body.dateOfBirth.trim() : "";
  const gender = typeof body.gender === "string" ? body.gender.trim() : "";
  const address = typeof body.address === "string" ? body.address.trim() : "";
  const today = clinicTodayIso();
  if (
    !fullName ||
    fullName.length > 100 ||
    !/^\d{10}$/.test(mobileNumber) ||
    (dateOfBirth && (!isValidIsoDate(dateOfBirth) || dateOfBirth > today)) ||
    !GENDERS.includes(gender as (typeof GENDERS)[number]) ||
    address.length > 500
  ) {
    return NextResponse.json(
      { error: "Check the patient details and try again." },
      { status: 400, headers: NO_STORE },
    );
  }

  const db = getAdminDb();
  const patientRef = db.collection("patients").doc(patientId);
  const newPhoneRef = db.collection("patientPhones").doc(mobileNumber);
  try {
    const result = await db.runTransaction(async (transaction) => {
      const patient = await transaction.get(patientRef);
      if (!patient.exists) return { notFound: true as const };
      const current = patient.data()!;
      const oldMobile = String(current.mobileNumber || "");
      const oldPhoneRef = db.collection("patientPhones").doc(oldMobile);
      const newPhone = await transaction.get(newPhoneRef);
      if (newPhone.exists && newPhone.get("patientId") !== patientId) {
        const duplicateRef = db.collection("patients").doc(newPhone.get("patientId"));
        const duplicate = await transaction.get(duplicateRef);
        return {
          duplicate: duplicate.exists ? serialize(duplicate.id, duplicate.data()!) : null,
        };
      }
      if (oldMobile !== mobileNumber) {
        const oldPhone = await transaction.get(oldPhoneRef);
        if (oldPhone.exists && oldPhone.get("patientId") === patientId) {
          transaction.delete(oldPhoneRef);
        }
        transaction.set(newPhoneRef, { patientId });
      }
      const updates = {
        fullName,
        searchName: fullName.toLowerCase(),
        mobileNumber,
        dateOfBirth: dateOfBirth || FieldValue.delete(),
        gender,
        address: address || FieldValue.delete(),
        updatedBy: auditName(access.user),
        updatedAt: FieldValue.serverTimestamp(),
      };
      transaction.update(patientRef, updates);
      return { updated: true as const };
    });
    if ("notFound" in result) {
      return NextResponse.json(
        { error: "Patient not found." },
        { status: 404, headers: NO_STORE },
      );
    }
    if ("duplicate" in result) {
      return NextResponse.json(
        {
          error: "Another patient already uses this mobile number.",
          patient: result.duplicate,
        },
        { status: 409, headers: NO_STORE },
      );
    }
    return NextResponse.json({ id: patientId }, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { error: "Could not update patient details." },
      { status: 500, headers: NO_STORE },
    );
  }
}
