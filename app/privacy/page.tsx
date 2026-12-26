import type { Metadata } from "next";
import Link from "next/link";
import { CLINIC_INFO } from "@/lib/clinicInfo";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Privacy Policy and Medical Disclaimer for Mahi Dental Care, Pileru, Andhra Pradesh.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <main
      style={{
        maxWidth: "760px",
        margin: "0 auto",
        padding: "110px 20px 64px",
        color: "#334155",
        lineHeight: 1.7,
      }}
    >
      <Link
        href="/"
        style={{ color: "#4f46e5", fontSize: "14px", fontWeight: 600, textDecoration: "none" }}
      >
        ← Back to Home
      </Link>
      <h1 style={{ fontSize: "30px", margin: "16px 0 12px", color: "#0f172a" }}>
        Privacy Policy &amp; Medical Disclaimer
      </h1>
      <p style={{ color: "#64748b", fontSize: "14px", marginBottom: "24px" }}>
        {CLINIC_INFO.name} · {CLINIC_INFO.address}
      </p>

      <section style={{ display: "grid", gap: "16px", fontSize: "15px" }}>
        <div>
          <h2 style={{ fontSize: "18px", color: "#0f172a", marginBottom: "6px" }}>
            1. Information We Collect
          </h2>
          <p>
            When you book an appointment or contact {CLINIC_INFO.name}, we
            collect only the details you provide (such as your name, phone
            number, preferred date/time, and treatment inquiry).
          </p>
        </div>

        <div>
          <h2 style={{ fontSize: "18px", color: "#0f172a", marginBottom: "6px" }}>
            2. How We Use Your Information
          </h2>
          <p>
            Your information is used strictly to schedule appointments,
            coordinate dental care, and send clinic follow-up reminders. We
            never sell, rent, or share your personal details with third-party
            marketers.
          </p>
        </div>

        <div>
          <h2 style={{ fontSize: "18px", color: "#0f172a", marginBottom: "6px" }}>
            3. Medical Disclaimer
          </h2>
          <p>
            Content on this website (including 3D tooth models, treatment
            descriptions, and Ask MAHI AI responses) is for general educational
            purposes only and does not replace an in-clinic dental examination
            or diagnosis.
          </p>
        </div>

        <div>
          <h2 style={{ fontSize: "18px", color: "#0f172a", marginBottom: "6px" }}>
            4. Contact Us
          </h2>
          <p>
            For any privacy or appointment questions, call us at{" "}
            {CLINIC_INFO.phones.join(" / ")}.
          </p>
        </div>
      </section>
    </main>
  );
}
