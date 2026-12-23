import { NextRequest, NextResponse } from "next/server";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { getAdminDb, verifyClinicStaffRequest } from "@/lib/firebase/admin";
import {
  auditName,
  clinicTodayIso,
  GENDERS,
  isValidIsoDate,
  normalizeMobileNumber,
  serializeTimestamp,
} from "@/lib/patientRecords";

const NO_STORE = { "Cache-Control": "no-store" };

function serializePatient(id: string, data: DocumentData) {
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

export async function GET(req: NextRequest) {
  if (!(await verifyClinicStaffRequest(req))) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const query = (req.nextUrl.searchParams.get("q") || "").trim();
  const db = getAdminDb();
  try {
    if (/^MDC-\d{4,}$/i.test(query)) {
      const snapshot = await db
        .collection("patients")
        .where("patientCode", "==", query.toUpperCase())
        .limit(1)
        .get();
      const patient = snapshot.docs[0];
      return NextResponse.json(
        {
          patients: patient
            ? [serializePatient(patient.id, patient.data())]
            : [],
        },
        { headers: NO_STORE },
      );
    }

    if (/^\d{10}$/.test(normalizeMobileNumber(query))) {
      const mobileNumber = normalizeMobileNumber(query);
      const index = await db.collection("patientPhones").doc(mobileNumber).get();
      if (index.exists) {
        const patient = await db.collection("patients").doc(index.get("patientId")).get();
        if (patient.exists) {
          return NextResponse.json(
            { patients: [serializePatient(patient.id, patient.data()!)] },
            { headers: NO_STORE },
          );
        }
      }
    }

    if (query) {
      const normalizedQuery = query.toLowerCase();
      const snapshot = await db
        .collection("patients")
        .orderBy("searchName")
        .startAt(normalizedQuery)
        .endAt(`${normalizedQuery}\uf8ff`)
        .limit(100)
        .get();
      return NextResponse.json(
        {
          patients: snapshot.docs.map((doc) =>
            serializePatient(doc.id, doc.data()),
          ),
        },
        { headers: NO_STORE },
      );
    }

    const cursor = req.nextUrl.searchParams.get("cursor");
    const collection = db.collection("patients").orderBy("createdAt", "desc");
    const cursorDoc = cursor
      ? await db.collection("patients").doc(cursor).get()
      : null;
    const snapshot = await (cursorDoc?.exists
      ? collection.startAfter(cursorDoc).limit(100).get()
      : collection.limit(100).get());
    const patients = snapshot.docs.map((doc) =>
      serializePatient(doc.id, doc.data()),
    );
    return NextResponse.json(
      {
        patients,
        nextCursor: snapshot.size === 100
          ? snapshot.docs[snapshot.docs.length - 1].id
          : null,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to load patient records." },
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

  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const mobileNumber = typeof body.mobileNumber === "string"
    ? normalizeMobileNumber(body.mobileNumber)
    : "";
  const dateOfBirth = typeof body.dateOfBirth === "string" ? body.dateOfBirth.trim() : "";
  const gender = typeof body.gender === "string" ? body.gender.trim() : "";
  const address = typeof body.address === "string" ? body.address.trim() : "";
  const today = clinicTodayIso();

  if (!fullName || fullName.length > 100 || !/^\d{10}$/.test(mobileNumber)) {
    return NextResponse.json(
      { error: "Enter the patient's name and a valid 10-digit mobile number." },
      { status: 400, headers: NO_STORE },
    );
  }
  if (
    (dateOfBirth && (!isValidIsoDate(dateOfBirth) || dateOfBirth > today)) ||
    !GENDERS.includes(gender as (typeof GENDERS)[number]) ||
    address.length > 500
  ) {
    return NextResponse.json(
      { error: "Check the date of birth, gender, and address fields." },
      { status: 400, headers: NO_STORE },
    );
  }

  const db = getAdminDb();
  const patientRef = db.collection("patients").doc();
  const phoneRef = db.collection("patientPhones").doc(mobileNumber);
  const counterRef = db.collection("counters").doc("patients");
  try {
    const result = await db.runTransaction(async (transaction) => {
      const phone = await transaction.get(phoneRef);
      if (phone.exists) {
        const duplicateRef = db.collection("patients").doc(phone.get("patientId"));
        const duplicate = await transaction.get(duplicateRef);
        if (duplicate.exists) {
          return {
            duplicate: serializePatient(duplicate.id, duplicate.data()!),
          };
        }
      }

      const counter = await transaction.get(counterRef);
      const nextNumber = Number(counter.get("value") || 0) + 1;
      const patientCode = `MDC-${String(nextNumber).padStart(4, "0")}`;
      const patient = {
        patientCode,
        fullName,
        mobileNumber,
        searchName: fullName.toLowerCase(),
        ...(dateOfBirth ? { dateOfBirth } : {}),
        gender,
        ...(address ? { address } : {}),
        outstandingBalance: 0,
        createdBy: auditName(access.user),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      transaction.set(counterRef, { value: nextNumber }, { merge: true });
      transaction.create(patientRef, patient);
      transaction.set(phoneRef, { patientId: patientRef.id });
      return {
        patient: { id: patientRef.id, ...patient, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      };
    });

    if ("duplicate" in result) {
      return NextResponse.json(
        {
          error: "A patient with this mobile number already exists. Verify the record before continuing.",
          patient: result.duplicate,
        },
        { status: 409, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      { patient: result.patient },
      { status: 201, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "Could not register the patient." },
      { status: 500, headers: NO_STORE },
    );
  }
}
