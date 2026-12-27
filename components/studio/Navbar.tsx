"use client";
import { useState } from "react";
import { Bot, CalendarDays, Menu, Phone, X } from "lucide-react";
import { CLINIC_INFO, buildTelUrl } from "@/lib/clinicInfo";

const NAV_LINKS: [string, string][] = [
  ["Home", "/#overview"],
  ["3D Explorer", "/#explorer"],
  ["Treatments", "/treatments"],
  ["About", "/about"],
  ["Contact", "/#contact"],
];

export function Logo() {
  return (
    <div className="brand">
      <img src="/mahi-ai-orbit.webp?v=3" alt="Mahi Dental Care" />
      <span>
        <span style={{ color: "#fb923c" }}>MAHIDENTAL</span>{" "}
        <b style={{ color: "#ffffff" }}>CARE</b>
      </span>
    </div>
  );
}

export function Navbar({
  route,
  go,
}: {
  route: string;
  go: (id: string) => void;
}) {
  const [menu, menuOpen] = useState(false);

  const handleAction = (target: string) => {
    menuOpen(false);
    go(target);
  };

  return (
    <header className="nav-shell">
      <div className="wrap nav">
        <a
          className="brand-link"
          aria-label="MAHIDENTAL CARE home"
          href="#overview"
        >
          <Logo />
        </a>
        <nav aria-label="Main navigation">
          {NAV_LINKS.map(([name, href]) => {
            const key = href.replace(/^\/?#/, "");
            if (name === "Contact") {
              return (
                <a
                  key={href}
                  href="#book"
                  onClick={(e) => {
                    e.preventDefault();
                    handleAction("book");
                  }}
                >
                  {name}
                </a>
              );
            }
            if (name === "3D Explorer") {
              return (
                <a
                  key={href}
                  className={route === "explorer" ? "selected" : ""}
                  href={href}
                  onClick={(event) => {
                    event.preventDefault();
                    handleAction("explorer");
                  }}
                >
                  {name}
                </a>
              );
            }
            return (
              <a
                key={href}
                className={
                  (!route && key === "overview") || route === key ? "selected" : ""
                }
                href={href}
              >
                {name}
              </a>
            );
          })}
        </nav>
        <div className="nav-right">
          <button
            type="button"
            onClick={() => {
              document
                .querySelector<HTMLButtonElement>(".assistant-logo-launch")
                ?.click();
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "10px",
              border: "1px solid rgba(249, 115, 22, 0.55)",
              background: "rgba(249, 115, 22, 0.08)",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <Bot size={16} aria-hidden="true" color="#fdba74" />
            Ask MAHI AI
          </button>
          <a
            href={buildTelUrl(CLINIC_INFO.phones[0])}
            aria-label={`Call ${CLINIC_INFO.phones[0]}`}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "10px",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              background: "rgba(255, 255, 255, 0.06)",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 600,
              textDecoration: "none",
              whiteSpace: "nowrap",
            }}
          >
            <Phone size={16} />
            Call
          </a>
          <button
            type="button"
            onClick={() => handleAction("book")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 16px",
              borderRadius: "10px",
              border: "none",
              background: "linear-gradient(135deg, #c2410c 0%, #9a3412 100%)",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <CalendarDays size={16} />
            Book Appointment
          </button>
          <button
            className="nav-menu"
            aria-label="Toggle navigation"
            aria-expanded={menu}
            onClick={() => menuOpen(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {menu && (
        <nav className="mobile-menu" aria-label="Mobile navigation">
          {NAV_LINKS.map(([s, href]) =>
            s === "Contact" || s === "3D Explorer" ? (
              <a
                key={href}
                href={s === "Contact" ? "#book" : href}
                onClick={(e) => {
                  e.preventDefault();
                  handleAction(s === "Contact" ? "book" : "explorer");
                }}
              >
                {s}
              </a>
            ) : (
              <a key={href} href={href} onClick={() => menuOpen(false)}>
                {s}
              </a>
            ),
          )}
          <a href={buildTelUrl(CLINIC_INFO.phones[0])} onClick={() => menuOpen(false)}>
            Call {CLINIC_INFO.phones[0]}
          </a>
          <a
            href="#ask-mahi-ai"
            onClick={(e) => {
              e.preventDefault();
              menuOpen(false);
              document
                .querySelector<HTMLButtonElement>(".assistant-logo-launch")
                ?.click();
            }}
          >
            <Bot size={16} aria-hidden="true" style={{ marginRight: "6px" }} />
            Ask MAHI AI
          </a>
          <a
            href="#book"
            onClick={(e) => {
              e.preventDefault();
              handleAction("book");
            }}
          >
            Book Appointment
          </a>
        </nav>
      )}
    </header>
  );
}
