import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyClinicStaffRequest } from "@/lib/firebase/admin";
import { isValidAppointmentDateTime } from "@/lib/clinicInfo";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  ensureReadableCodesForRecords,
  ensureReadableRecordIds,
  nextReadableRecordId,
  readableRecordCounter,
} from "@/lib/readableRecordIds";

const NO_STORE = { "Cache-Control": "no-store" };
const VALID_STATUSES = ["Pending", "Confirmed", "Completed", "Cancelled"] as const;

export async function GET(req: NextRequest) {
  const staff = await verifyClinicStaffRequest(req);
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  try {
    const db = getAdminDb();
    await ensureReadableRecordIds(db, "appointments");
    const snap = await db
      .collection("appointments")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();
    const codes = await ensureReadableCodesForRecords(
      db,
      "appointments",
      snap.docs,
    );
    const appointments = snap.docs.map((d) => ({
      ...d.data(),
      id: d.id,
      appointmentCode:
        codes.get(d.id)?.recordCode || String(d.get("appointmentCode") || ""),
    }));
    return NextResponse.json({ appointments }, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { error: "Failed to load appointments" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(req: NextRequest) {
  if (!checkRateLimit(`appt:${getClientIp(req)}`, 5, 60_000)) {
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429, headers: NO_STORE },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400, headers: NO_STORE });
  }

  const patientName = String(body.patientName || "").trim();
  const whatsappNumber = String(body.whatsappNumber || "").trim();
  const serviceId = String(body.serviceId || "").trim();
  const serviceName = String(body.serviceName || "").trim();
  const preferredDate = String(body.preferredDate || "").trim();
  const preferredTime = String(body.preferredTime || "").trim();
  const message = String(body.message || "").trim().slice(0, 500);

  if (!/^\d{10}$/.test(whatsappNumber)) {
    return NextResponse.json(
      { error: "Enter exactly 10 digits for your WhatsApp number." },
      { status: 400, headers: NO_STORE },
    );
  }

  if (
    !patientName ||
    patientName.length > 100 ||
    !serviceName
  ) {
    return NextResponse.json(
      { error: "Please fill all required appointment fields" },
      { status: 400, headers: NO_STORE },
    );
  }

  if (!isValidAppointmentDateTime(preferredDate, preferredTime)) {
    return NextResponse.json(
      { error: "Choose today or a later date, and a future time if selecting a time for today." },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const db = getAdminDb();
    await ensureReadableRecordIds(db, "appointments");
    const appointmentRef = db.collection("appointments").doc();
    const counter = readableRecordCounter(db, "appointments");
    const appointmentCode = await db.runTransaction(async (transaction) => {
      const state = await transaction.get(counter);
      const nextNumber = Number(state.get("lastNumber") || 100) + 1;
      const code = nextReadableRecordId("appointments", nextNumber);
      transaction.set(counter, { lastNumber: nextNumber }, { merge: true });
      transaction.create(appointmentRef, {
        appointmentCode: code,
        patientName,
        whatsappNumber: `+91${whatsappNumber}`,
        serviceId,
        serviceName,
        preferredDate,
        preferredTime,
        message,
        status: "Pending",
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return code;
    });
    return NextResponse.json(
      { id: appointmentRef.id, appointmentCode, status: "Pending" },
      { status: 201, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "Could not save appointment" },
      { status: 503, headers: NO_STORE },
    );
  }
}

export async function PATCH(req: NextRequest) {
  const staff = await verifyClinicStaffRequest(req);
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  let body: { id?: unknown; status?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400, headers: NO_STORE });
  }

  const id = String(body.id || "").trim();
  const status = String(body.status || "").trim();
  if (!id || !VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
    return NextResponse.json({ error: "Invalid id or status" }, { status: 400, headers: NO_STORE });
  }

  try {
    await getAdminDb().collection("appointments").doc(id).update({
      status,
      updatedBy: {
        uid: staff.user.uid,
        role: staff.role,
        name: staff.user.name || staff.user.email || staff.user.uid,
      },
      updatedAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ id, status }, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { error: "Could not update appointment" },
      { status: 500, headers: NO_STORE },
    );
  }
}
