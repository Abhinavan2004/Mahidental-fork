"use client";
import { useState } from "react";
import { CalendarDays } from "lucide-react";
import {
  buildWhatsAppUrl,
  getClinicDateTime,
  isValidAppointmentDateTime,
} from "@/lib/clinicInfo";
import { treatments } from "@/lib/careTypes";

export function AppointmentForm() {
  const [patientName, setPatientName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [serviceName, setServiceName] = useState(treatments[0] || "General consultation");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clinicNow = getClinicDateTime();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);

    if (!isValidAppointmentDateTime(preferredDate, preferredTime)) {
      setError("Choose today or a later date, and a future time if selecting a time for today.");
      setBusy(false);
      return;
    }

    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientName,
          whatsappNumber,
          serviceName,
          preferredDate,
          preferredTime,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit appointment request.");
        return;
      }

      const waUrl = buildWhatsAppUrl({
        patientName,
        whatsappNumber,
        serviceName,
        preferredDate,
        preferredTime,
        message,
      });
      window.location.assign(waUrl);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="modal-body form-grid" onSubmit={handleSubmit}>
      <label>
        Patient name *
        <input
          type="text"
          required
          maxLength={100}
          value={patientName}
          onChange={(e) => setPatientName(e.target.value)}
          placeholder="Your full name"
        />
      </label>
      <label>
        WhatsApp number (+91) *
        <div className="phone-number">
          <span aria-hidden="true">+91</span>
          <input
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            required
            minLength={10}
            maxLength={10}
            pattern="[0-9]{10}"
            value={whatsappNumber}
            onChange={(e) =>
              setWhatsappNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
            }
            placeholder="9876543210"
          />
        </div>
      </label>
      <label className="span2">
        Treatment / service *
        <select
          required
          value={serviceName}
          onChange={(e) => setServiceName(e.target.value)}
        >
          {treatments.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label>
        Preferred date *
        <input
          type="date"
          required
          min={clinicNow.date}
          value={preferredDate}
          onChange={(e) => setPreferredDate(e.target.value)}
        />
      </label>
      <label>
        Preferred time (optional)
        <input
          type="time"
          min={
            preferredDate === clinicNow.date ? clinicNow.minTime : undefined
          }
          value={preferredTime}
          onChange={(e) => setPreferredTime(e.target.value)}
        />
      </label>
      <label className="span2">
        Message (optional)
        <textarea
          rows={3}
          maxLength={500}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Any preferred timing or note"
        />
      </label>
      {error && (
        <p className="fine span2" style={{ color: "#f87171" }}>
          {error}
        </p>
      )}
      <button
        type="submit"
        className="btn book appointment-submit span2"
        disabled={busy}
      >
        <CalendarDays size={16} />
        {busy ? "Saving and opening WhatsApp..." : "Request Appointment"}
      </button>
    </form>
  );
}
