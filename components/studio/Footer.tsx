"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight, CalendarDays, MapPin, Phone } from "lucide-react";
import { CLINIC_INFO, buildTelUrl, buildWhatsAppUrl } from "@/lib/clinicInfo";
import { Logo } from "./Navbar";
import { WhatsAppIcon } from "./WhatsAppIcon";

const FOOTER_LINKS: [string, string][] = [
  ["Home", "/#overview"],
  ["3D Explorer", "/#explorer"],
  ["Treatments", "/treatments"],
  ["About", "/about"],
  ["Contact", "/#contact"],
];

export function Footer({ go }: { go: (id: string) => void }) {
  const [phone1, setPhone1] = useState<string>(CLINIC_INFO.phones[0]);
  const [phone2, setPhone2] = useState<string>(CLINIC_INFO.phones[1]);
  const [hours, setHours] = useState<string>(CLINIC_INFO.workingHours);
  const [address, setAddress] = useState<string>(CLINIC_INFO.address);

  useEffect(() => {
    fetch("/api/clinic-data")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const s = data?.settings;
        if (!s) return;
        if (s.phone1) setPhone1(s.phone1);
        if (s.phone2) setPhone2(s.phone2);
        if (s.workingHours) setHours(s.workingHours);
        if (s.address) setAddress(s.address);
      })
      .catch(() => {});
  }, []);

  return (
    <footer id="contact" className="site-footer">
      <div className="wrap footer-wrap">
        <div className="footer-main">
          <section className="footer-brand">
            <Logo />
            <p className="footer-intro">
              {CLINIC_INFO.category}.<br />
              <strong>{CLINIC_INFO.doctor.name}</strong>
              <br />
              <span className="footer-doctor-credentials">
                ({CLINIC_INFO.doctor.qualification}) ·{" "}
                {CLINIC_INFO.doctor.designation}
              </span>
            </p>
            <div className="footer-hours">
              <h2 className="footer-heading">Clinic Hours</h2>
              <strong>Monday – Sunday</strong>
              <span>{hours}</span>
            </div>
          </section>

          <nav className="footer-links" aria-label="Quick Links">
            <h2 className="footer-heading">Quick Links</h2>
            <div>
              {FOOTER_LINKS.map(([label, href]) =>
                label === "Contact" ? (
                  <a
                    key={href}
                    href="#book"
                    onClick={(e) => {
                      e.preventDefault();
                      go("book");
                    }}
                  >
                    {label}
                  </a>
                ) : (
                  <a key={href} href={href}>
                    {label}
                  </a>
                ),
              )}
            </div>
          </nav>

          <section className="footer-contact">
            <h2 className="footer-heading">Contact Details</h2>
            <a
              href={CLINIC_INFO.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-address"
            >
              <MapPin size={16} aria-hidden="true" />
              <span>{address}</span>
            </a>
            <div className="footer-phones">
              <Phone size={16} aria-hidden="true" />
              <div>
                {[phone1, phone2].filter(Boolean).map((phone, index) => (
                  <a key={phone} href={buildTelUrl(phone)}>
                    {phone}
                    {index === 0 && (
                      <span className="footer-direct-badge">Direct Access</span>
                    )}
                  </a>
                ))}
              </div>
            </div>
            <a
              href={buildWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-whatsapp"
            >
              <WhatsAppIcon size={16} />
              WhatsApp Appointment Desk
            </a>
            <button
              type="button"
              onClick={() => go("book")}
              className="footer-book"
            >
              <CalendarDays size={16} />
              Book Appointment
            </button>
          </section>

          <section className="footer-location">
            <div className="footer-map-heading">
              <h2 className="footer-heading">Location Map</h2>
              <a href={CLINIC_INFO.mapUrl} target="_blank" rel="noopener noreferrer">
                Open in Maps <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
            <div className="footer-map-frame">
              <iframe
                title="Mahi Dental Care Pileru Location"
                src="https://maps.google.com/maps?q=Mahi+Dental+Care+Reddy+Colony+Pileru+Andhra+Pradesh+517214&output=embed"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </section>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {CLINIC_INFO.name}. All Rights Reserved.
          </span>
        </div>
      </div>
    </footer>
  );
}
