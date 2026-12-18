"use client";
import { buildWhatsAppUrl } from "@/lib/clinicInfo";
import { WhatsAppIcon } from "./WhatsAppIcon";

export function WhatsAppFloat() {
  return (
    <a
      href={buildWhatsAppUrl()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp with Mahi Dental Care"
      style={{
        position: "fixed",
        right: "22px",
        bottom: "76px",
        zIndex: 60,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "48px",
        height: "48px",
        borderRadius: "50%",
        backgroundColor: "#25D366",
        color: "#ffffff",
        boxShadow: "0 10px 25px rgba(0, 0, 0, 0.25)",
        textDecoration: "none",
      }}
    >
      <WhatsAppIcon size={24} />
    </a>
  );
}
