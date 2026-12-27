"use client";

import Link from "next/link";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background: "#f8fafc",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "400px",
          width: "100%",
          background: "#ffffff",
          borderRadius: "24px",
          padding: "40px 28px",
          textAlign: "center",
          border: "1px solid rgba(15, 23, 42, 0.08)",
          boxShadow: "0 20px 50px rgba(15, 23, 42, 0.08)",
        }}
      >
        <img
          src="/mahi-ai-orbit.webp?v=2"
          alt="Mahi Dental Care"
          width={56}
          height={56}
          style={{
            borderRadius: "50%",
            margin: "0 auto 18px",
            display: "block",
          }}
        />
        <h1
          style={{
            fontSize: "22px",
            fontWeight: 800,
            color: "#0f172a",
            marginBottom: "6px",
          }}
        >
          Something went wrong.
        </h1>
        <p
          style={{
            fontSize: "15px",
            color: "#64748b",
            marginBottom: "24px",
          }}
        >
          Please try again.
        </p>
        <div
          style={{
            display: "flex",
            gap: "12px",
            justifyContent: "center",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            onClick={() => reset()}
            style={{
              padding: "10px 22px",
              borderRadius: "9999px",
              border: "none",
              background: "linear-gradient(135deg, #ea580c 0%, #c2410c 100%)",
              color: "#ffffff",
              fontSize: "14px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Try Again
          </button>
          <Link
            href="/"
            style={{
              fontSize: "14px",
              fontWeight: 600,
              color: "#c2410c",
              textDecoration: "none",
            }}
          >
            Go Home
          </Link>
        </div>
      </div>
    </main>
  );
}
