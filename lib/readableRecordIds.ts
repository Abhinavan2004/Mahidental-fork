import { randomUUID } from "node:crypto";
import {
  FieldValue,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
  type Firestore,
} from "firebase-admin/firestore";

type RecordCollection = "appointments" | "visits";

const FIRST_ID_NUMBER = 101;
const MIGRATION_LEASE_MS = 10 * 60 * 1000;
const MIGRATION_WAIT_ATTEMPTS = 120;

function sequenceRef(db: Firestore, collection: RecordCollection) {
  return db.collection("counters").doc(`${collection}ReadableIds`);
}

function codeField(collection: RecordCollection) {
  return collection === "appointments" ? "appointmentCode" : "visitCode";
}

function prefix(collection: RecordCollection) {
  return collection === "appointments" ? "A" : "V";
}

function recordTime(data: DocumentData, collection: RecordCollection) {
  const value = data.createdAt || (collection === "visits" ? data.visitDate : null);
  if (
    typeof value === "object" &&
    value !== null &&
    "toMillis" in value &&
    typeof value.toMillis === "function"
  ) {
    return value.toMillis();
  }
  if (typeof value === "string") {
    const time = Date.parse(value);
    if (Number.isFinite(time)) return time;
  }
  return 0;
}

async function waitForInitialization(
  db: Firestore,
  collection: RecordCollection,
) {
  for (let attempt = 0; attempt < MIGRATION_WAIT_ATTEMPTS; attempt += 1) {
    const state = await sequenceRef(db, collection).get();
    if (state.get("initialized") === true) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(
    `Readable ${collection} IDs are still initializing. Retry the request.`,
  );
}

export async function ensureReadableRecordIds(
  db: Firestore,
  collection: RecordCollection,
) {
  if (collection === "visits") {
    await ensureReadableRecordIds(db, "appointments");
  }

  const counter = sequenceRef(db, collection);
  const owner = randomUUID();
  const claim = await db.runTransaction(async (transaction) => {
    const state = await transaction.get(counter);
    if (state.get("initialized") === true) return "ready";

    const leaseUntil = Number(state.get("migrationLeaseUntil") || 0);
    if (state.get("migrationOwner") && leaseUntil > Date.now()) return "busy";

    transaction.set(
      counter,
      {
        migrationOwner: owner,
        migrationLeaseUntil: Date.now() + MIGRATION_LEASE_MS,
      },
      { merge: true },
    );
    return "claimed";
  });

  if (claim === "ready") return;
  if (claim === "busy") {
    await waitForInitialization(db, collection);
    return;
  }

  try {
    const snapshot = await db.collection(collection).get();
    const records = snapshot.docs.sort((a, b) => {
      const byCreatedTime =
        recordTime(a.data(), collection) - recordTime(b.data(), collection);
      return byCreatedTime || a.id.localeCompare(b.id);
    });

    let appointmentCodes: Map<string, string> | undefined;
    if (collection === "visits") {
      const appointments = await db.collection("appointments").get();
      appointmentCodes = new Map(
        appointments.docs.map((appointment) => [
          appointment.id,
          String(appointment.get("appointmentCode") || ""),
        ]),
      );
    }

    for (let offset = 0; offset < records.length; offset += 400) {
      const batch = db.batch();
      records.slice(offset, offset + 400).forEach((record, index) => {
        const number = FIRST_ID_NUMBER + offset + index;
        const fields: Record<string, unknown> = {
          [codeField(collection)]: `${prefix(collection)}${number}`,
        };
        if (collection === "visits") {
          const appointmentId = String(record.get("appointmentId") || "");
          const appointmentCode = appointmentCodes?.get(appointmentId);
          if (appointmentCode) fields.appointmentCode = appointmentCode;
        }
        batch.set(record.ref, fields, { merge: true });
      });
      await batch.commit();
    }

    await db.runTransaction(async (transaction) => {
      const state = await transaction.get(counter);
      if (state.get("migrationOwner") !== owner) {
        throw new Error(`Could not finalize readable ${collection} IDs.`);
      }
      transaction.set(
        counter,
        {
          lastNumber: FIRST_ID_NUMBER + records.length - 1,
          initialized: true,
          migrationOwner: FieldValue.delete(),
          migrationLeaseUntil: FieldValue.delete(),
        },
        { merge: true },
      );
    });
  } catch (error) {
    try {
      await db.runTransaction(async (transaction) => {
        const state = await transaction.get(counter);
        if (state.get("migrationOwner") === owner) {
          transaction.set(
            counter,
            {
              migrationOwner: FieldValue.delete(),
              migrationLeaseUntil: FieldValue.delete(),
            },
            { merge: true },
          );
        }
      });
    } catch (cleanupError) {
      console.error(`Failed to release ${collection} ID migration lock.`, cleanupError);
    }
    throw error;
  }
}

export function nextReadableRecordId(
  collection: RecordCollection,
  number: number,
) {
  return `${prefix(collection)}${number}`;
}

export function readableRecordCounter(
  db: Firestore,
  collection: RecordCollection,
) {
  return sequenceRef(db, collection);
}

export async function ensureReadableCodesForRecords(
  db: Firestore,
  collection: RecordCollection,
  records: readonly QueryDocumentSnapshot<DocumentData>[],
) {
  const codes = new Map<
    string,
    { recordCode: string; appointmentCode?: string }
  >();
  const field = codeField(collection);
  const sortedRecords = [...records].sort((a, b) => {
    const byCreatedTime =
      recordTime(a.data(), collection) - recordTime(b.data(), collection);
    return byCreatedTime || a.id.localeCompare(b.id);
  });

  for (let offset = 0; offset < sortedRecords.length; offset += 100) {
    const chunk = sortedRecords.slice(offset, offset + 100);
    const missingCodes = chunk.some(
      (record) =>
        !record.get(field) ||
        (collection === "visits" &&
          record.get("appointmentId") &&
          !record.get("appointmentCode")),
    );
    if (!missingCodes) {
      chunk.forEach((record) => {
        codes.set(record.id, {
          recordCode: String(record.get(field)),
          ...(record.get("appointmentCode")
            ? { appointmentCode: String(record.get("appointmentCode")) }
            : {}),
        });
      });
      continue;
    }

    const repairedCodes = await db.runTransaction(async (transaction) => {
      const recordCounter = sequenceRef(db, collection);
      const recordCounterSnapshot = await transaction.get(recordCounter);
      const appointmentCounter =
        collection === "visits" ? sequenceRef(db, "appointments") : null;
      const appointmentCounterSnapshot = appointmentCounter
        ? await transaction.get(appointmentCounter)
        : null;
      const recordSnapshots: DocumentSnapshot<DocumentData>[] = [];
      for (const record of chunk) {
        recordSnapshots.push(await transaction.get(record.ref));
      }

      const appointmentRefs = new Map<
        string,
        DocumentReference<DocumentData>
      >();
      if (collection === "visits") {
        recordSnapshots.forEach((record) => {
          const appointmentId = String(record.get("appointmentId") || "");
          if (appointmentId) {
            appointmentRefs.set(
              appointmentId,
              db.collection("appointments").doc(appointmentId),
            );
          }
        });
      }
      const appointmentSnapshots = new Map<
        string,
        DocumentSnapshot<DocumentData>
      >();
      for (const [id, ref] of appointmentRefs) {
        appointmentSnapshots.set(id, await transaction.get(ref));
      }

      let nextRecordNumber = Number(recordCounterSnapshot.get("lastNumber") || 100);
      let nextAppointmentNumber = Number(
        appointmentCounterSnapshot?.get("lastNumber") || 100,
      );
      let recordCounterChanged = false;
      let appointmentCounterChanged = false;
      const result = new Map<
        string,
        { recordCode: string; appointmentCode?: string }
      >();
      const appointmentCodes = new Map<string, string>();

      for (const [id, snapshot] of appointmentSnapshots) {
        if (!snapshot.exists) continue;
        const existingCode = String(snapshot.get("appointmentCode") || "");
        if (existingCode) {
          appointmentCodes.set(id, existingCode);
          continue;
        }
        const code = nextReadableRecordId("appointments", ++nextAppointmentNumber);
        appointmentCounterChanged = true;
        appointmentCodes.set(id, code);
        transaction.update(snapshot.ref, { appointmentCode: code });
      }

      recordSnapshots.forEach((snapshot) => {
        if (!snapshot.exists) return;
        const data = snapshot.data();
        if (!data) return;
        const existingCode = String(data[field] || "");
        const recordCode =
          existingCode ||
          nextReadableRecordId(collection, ++nextRecordNumber);
        const fields: Record<string, string> = {};
        if (!existingCode) {
          recordCounterChanged = true;
          fields[field] = recordCode;
        }

        const appointmentId = String(data.appointmentId || "");
        const appointmentCode =
          appointmentCodes.get(appointmentId) ||
          String(data.appointmentCode || "");
        if (
          collection === "visits" &&
          appointmentCode &&
          data.appointmentCode !== appointmentCode
        ) {
          fields.appointmentCode = appointmentCode;
        }
        if (Object.keys(fields).length) transaction.update(snapshot.ref, fields);
        result.set(snapshot.id, {
          recordCode,
          ...(appointmentCode ? { appointmentCode } : {}),
        });
      });

      if (recordCounterChanged) {
        transaction.set(
          recordCounter,
          { lastNumber: nextRecordNumber },
          { merge: true },
        );
      }
      if (appointmentCounterChanged && appointmentCounter) {
        transaction.set(
          appointmentCounter,
          { lastNumber: nextAppointmentNumber },
          { merge: true },
        );
      }
      return result;
    });

    repairedCodes.forEach((value, id) => codes.set(id, value));
  }

  return codes;
}
