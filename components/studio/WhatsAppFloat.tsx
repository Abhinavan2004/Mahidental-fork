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
      className="whatsapp-float"
    >
      <WhatsAppIcon size={24} />
    </a>
  );
}
