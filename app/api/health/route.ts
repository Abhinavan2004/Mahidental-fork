import { NextResponse } from "next/server";

// TEMPORARY diagnostic route. Delete this file once booking works.
// It never prints secret values, only yes/no flags and error messages.
export const dynamic = "force-dynamic";

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms),
    ),
  ]);
}

export async function GET() {
  const env = process.env;
  const key = env.FIREBASE_PRIVATE_KEY || "";
  const steps: string[] = [];
  const info = {
    node: process.version,
    onNetlify: !!env.NETLIFY || !!env.NETLIFY_LOCAL,
    flags: {
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: !!env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      FIREBASE_CLIENT_EMAIL: !!env.FIREBASE_CLIENT_EMAIL,
      FIREBASE_PRIVATE_KEY: !!key,
      ADMIN_EMAILS: !!env.ADMIN_EMAILS,
      CLOUDINARY_CLOUD_NAME: !!env.CLOUDINARY_CLOUD_NAME,
      CLOUDINARY_API_KEY: !!env.CLOUDINARY_API_KEY,
      CLOUDINARY_API_SECRET: !!env.CLOUDINARY_API_SECRET,
      OPENAI_API_KEY: !!env.OPENAI_API_KEY,
      OPENAI_BASE_URL: !!env.OPENAI_BASE_URL,
    },
    privateKeyShape: {
      length: key.length,
      hasBeginHeader: key.includes("BEGIN PRIVATE KEY"),
      hasEndFooter: key.includes("END PRIVATE KEY"),
      hasEscapedBackslashN: key.includes("\\n"),
      hasRealNewlines: key.includes("\n"),
      startsWithQuote: key.startsWith('"') || key.startsWith("'"),
    },
  };

  try {
    steps.push("loading firebase-admin");
    const { getAdminDb } = await import("@/lib/firebase/admin");
    steps.push("connecting to Firestore");
    const db = getAdminDb();
    steps.push("reading clinicSettings/main");
    const snap = await withTimeout(
      db.collection("clinicSettings").doc("main").get(),
      7000,
      "Firestore read",
    );
    steps.push("done");
    return NextResponse.json({
      ok: true,
      firestoreDocExists: snap.exists,
      steps,
      ...info,
    });
  } catch (e) {
    const err = e as { message?: string; code?: unknown };
    return NextResponse.json({
      ok: false,
      failedAt: steps[steps.length - 1],
      error: String(err?.message || e).slice(0, 400),
      code: err?.code ?? null,
      steps,
      ...info,
    });
  }
}
