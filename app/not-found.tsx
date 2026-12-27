import Link from "next/link";

export default function NotFound() {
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
        <p
          style={{
            fontSize: "40px",
            fontWeight: 800,
            lineHeight: 1,
            color: "#4c38c2",
            marginBottom: "8px",
          }}
        >
          404
        </p>
        <h1
          style={{
            fontSize: "20px",
            fontWeight: 700,
            color: "#0f172a",
            marginBottom: "24px",
          }}
        >
          Page not found.
        </h1>
        <div
          style={{
            display: "flex",
            gap: "12px",
            justifyContent: "center",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <Link
            href="/"
            style={{
              padding: "10px 22px",
              borderRadius: "9999px",
              background: "linear-gradient(135deg, #6d28d9 0%, #4c38c2 100%)",
              color: "#ffffff",
              fontSize: "14px",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            Go Home
          </Link>
          <Link
            href="/treatments"
            style={{
              fontSize: "14px",
              fontWeight: 600,
              color: "#4c38c2",
              textDecoration: "none",
            }}
          >
            View Treatments
          </Link>
        </div>
      </div>
    </main>
  );
}
