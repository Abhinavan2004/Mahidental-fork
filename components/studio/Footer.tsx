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

const POPULAR_TREATMENTS = [
  "Dental Implants",
  "Root Canal Treatment",
  "Teeth Whitening",
  "Braces & Aligners",
  "Smile Designing",
  "Pediatric Dentistry",
];

export function Footer({ go }: { go: (id: string) => void }) {
  const [phone1, setPhone1] = useState<string>(CLINIC_INFO.phones[0]);
  const [phone2, setPhone2] = useState<string>(CLINIC_INFO.phones[1]);
  const [hours, setHours] = useState<string>(CLINIC_INFO.workingHours);
  const [address, setAddress] = useState<string>(CLINIC_INFO.address);
  const [isOpenIst, setIsOpenIst] = useState<boolean | null>(null);

  useEffect(() => {
    const checkIstOpen = () => {
      const istHour = Number(
        new Intl.DateTimeFormat("en-US", {
          timeZone: "Asia/Kolkata",
          hour: "numeric",
          hour12: false,
        }).format(new Date()),
      );
      setIsOpenIst(istHour >= 9 && istHour < 21);
    };
    checkIstOpen();
    const timer = setInterval(checkIstOpen, 60_000);
    return () => clearInterval(timer);
  }, []);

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
            <p className="footer-intro" style={{ marginTop: "8px", fontSize: "13px", lineHeight: 1.5 }}>
              Providing comprehensive dental care in Pileru with a commitment to patient comfort, personalized treatments and healthy, confident smiles.
            </p>
            <div className="footer-hours" style={{ padding: "10px 14px", gap: "3px" }}>
              <h2 className="footer-heading">Clinic Hours</h2>
              <strong>Monday – Sunday</strong>
              <span>{hours}</span>
              {isOpenIst !== null && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    marginTop: "6px",
                    fontSize: "12px",
                    fontWeight: 600,
                    color: isOpenIst ? "#4ade80" : "#f87171",
                  }}
                >
                  <span
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      backgroundColor: isOpenIst ? "#4ade80" : "#f87171",
                    }}
                  />
                  {isOpenIst ? "Open Now · Closes at 9:00 PM" : "Closed · Opens at 9:00 AM"}
                </span>
              )}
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

          <nav className="footer-links" aria-label="Popular Treatments">
            <h2 className="footer-heading">Popular Treatments</h2>
            <div>
              {POPULAR_TREATMENTS.map((name) => (
                <a key={name} href="/treatments">
                  {name}
                </a>
              ))}
              <a href="/treatments" style={{ fontWeight: 600 }}>
                View All Treatments →
              </a>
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
                {[phone1].filter(Boolean).map((phone, index) => (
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
            <div style={{ display: "flex", gap: "14px", marginTop: "8px", fontSize: "13px", flexWrap: "wrap" }}>
              <a
                href={CLINIC_INFO.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: "inline-flex", alignItems: "center", gap: "4px", whiteSpace: "nowrap" }}
              >
                Google Reviews <ArrowUpRight size={13} aria-hidden="true" />
              </a>
              <a
                href={CLINIC_INFO.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: "inline-flex", alignItems: "center", gap: "4px", whiteSpace: "nowrap" }}
              >
                Write a Review <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </div>
          </section>
        </div>

        <div
          className="footer-bottom"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            textAlign: "center",
            width: "100%",
          }}
        >
          <span>
            © {new Date().getFullYear()} {CLINIC_INFO.name}. All Rights Reserved. ·{" "}
            <a href="/privacy" style={{ color: "inherit", textDecoration: "underline" }}>
              Privacy Policy
            </a>
          </span>
          <small style={{ fontSize: "12px", opacity: 0.78, width: "100%", textAlign: "center" }}>
            Medical Disclaimer: Information on this website is for educational purposes only and does not replace an in-clinic dental consultation.
          </small>
        </div>
      </div>
    </footer>
  );
}
