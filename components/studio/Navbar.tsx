"use client";
import { useState } from "react";
import { CalendarDays, Menu, Phone, X } from "lucide-react";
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
<<<<<<< HEAD
      <img src="/mahi-logo.png" alt="" />
=======
      <img src="/mahi-ai-orbit.png" alt="Mahi Dental Care" />
>>>>>>> acfdbfce757d578a63b762ca4135454c7130ea32
      <span>
        MAHIDENTAL <b>CARE</b>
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
          <a
            className="portal-link"
            href={buildTelUrl(CLINIC_INFO.phones[0])}
            aria-label={`Call ${CLINIC_INFO.phones[0]}`}
          >
            <Phone size={16} />
            Call
          </a>
          <button className="btn book" onClick={() => handleAction("book")}>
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
