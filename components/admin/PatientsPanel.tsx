"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  FilePlus2,
  Pencil,
  Plus,
  Receipt,
  Search,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react";
import {
  sendPasswordResetEmail,
  type User,
} from "firebase/auth";
import {
  computeBillingTotals,
  formatInr,
  PAYMENT_METHODS,
  roundMoney,
  type PaymentMethod,
  type PaymentRecord,
  type PaymentStatus,
} from "@/lib/billing";
import { PaymentReceiptModal } from "@/components/admin/PaymentReceiptModal";
import { CORE_TREATMENTS } from "@/lib/coreTreatments";
import { getFirebaseAuth } from "@/lib/firebase/client";

type Patient = {
  id: string;
  patientCode: string;
  fullName: string;
  mobileNumber: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
  outstandingBalance?: number;
  createdAt?: string | null;
};

type Visit = {
  id: string;
  visitCode?: string;
  patientId: string;
  appointmentId?: string;
  appointmentCode?: string;
  visitDate: string;
  visitType: "Walk-in" | "Appointment";
  treatment: string;
  treatmentOption?: string;
  visitNotes?: string;
  visitStatus: "Waiting" | "In Consultation" | "Completed" | "Cancelled";
  followUpRequired: boolean;
  nextVisitDate?: string;
  followUpInstructions?: string;
  followUpStatus?: "Scheduled" | "Visited" | "Missed" | "Cancelled" | null;
  previousOutstanding?: number;
  billAmount?: number;
  totalPayable?: number;
  paidAmount?: number;
  balanceAmount?: number;
  paymentStatus?: PaymentStatus;
  lastPaymentMethod?: PaymentMethod;
  lastPaymentAt?: string;
  patient?: Patient;
};

type StaffMember = {
  id: string;
  name: string;
  email: string;
  role: "receptionist";
  active: boolean;
};

type AppointmentCheckIn = {
  id: string;
  appointmentCode?: string;
  patientName: string;
  whatsappNumber: string;
  serviceName: string;
  preferredDate: string;
  preferredTime: string;
  status: string;
};

type PatientFormValues = {
  fullName: string;
  mobileNumber: string;
  dateOfBirth: string;
  age: string;
  gender: string;
  bloodGroup: string;
  medicalAlerts: string;
  address: string;
};

type ApiError = Error & { status?: number; data?: Record<string, unknown> };

const EMPTY_FORM: PatientFormValues = {
  fullName: "",
  mobileNumber: "",
  dateOfBirth: "",
  age: "",
  gender: "",
  bloodGroup: "",
  medicalAlerts: "",
  address: "",
};

const PANEL: React.CSSProperties = {
  backgroundColor: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: "16px",
  padding: "20px",
  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
};

const INPUT: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: "10px",
  border: "1px solid #cbd5e1",
  backgroundColor: "#ffffff",
  color: "#0f172a",
  fontSize: "14px",
};

const PRIMARY_BUTTON: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "7px",
  padding: "9px 14px",
  border: 0,
  borderRadius: "9px",
  background: "#5b46d9",
  color: "#ffffff",
  fontSize: "13px",
  fontWeight: 600,
  cursor: "pointer",
};

const SECONDARY_BUTTON: React.CSSProperties = {
  ...PRIMARY_BUTTON,
  border: "1px solid #cbd5e1",
  background: "#ffffff",
  color: "#334155",
};

async function requestJson<T>(
  user: User,
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      typeof data.error === "string" ? data.error : `Request failed (${response.status})`,
    ) as ApiError;
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data as T;
}

function mobileDigits(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length > 10 && digits.startsWith("91")
    ? digits.slice(-10)
    : digits;
}

function indiaToday() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function PatientForm({
  values,
  saving,
  submitLabel,
  onChange,
  onSubmit,
  onCancel,
}: {
  values: PatientFormValues;
  saving: boolean;
  submitLabel: string;
  onChange: (values: PatientFormValues) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  const field = (
    key: keyof PatientFormValues,
    label: string,
    options: { required?: boolean; type?: string; maxLength?: number } = {},
  ) => (
    <label key={key} style={{ display: "grid", gap: "6px", color: "#334155", fontSize: "13px" }}>
      <span>{label}{options.required ? " *" : ""}</span>
      <input
        style={INPUT}
        type={options.type || "text"}
        required={options.required}
        maxLength={options.maxLength}
        max={key === "dateOfBirth" ? indiaToday() : undefined}
        value={values[key]}
        onChange={(event) => onChange({ ...values, [key]: event.target.value })}
      />
    </label>
  );

  return (
    <form onSubmit={onSubmit} style={{ ...PANEL, display: "grid", gap: "14px" }}>
      <div className="patient-form-grid">
        {field("fullName", "Full name", { required: true, maxLength: 100 })}
        <label style={{ display: "grid", gap: "6px", color: "#334155", fontSize: "13px" }}>
          <span>Mobile number *</span>
          <div className="phone-number">
            <span aria-hidden="true">+91</span>
            <input
              style={{ ...INPUT, flex: "1 1 0", width: "auto", minWidth: 0, border: 0, borderRadius: 0 }}
              type="tel"
              inputMode="numeric"
              pattern="[0-9]{10}"
              maxLength={10}
              required
              value={values.mobileNumber}
              onChange={(event) =>
                onChange({
                  ...values,
                  mobileNumber: mobileDigits(event.target.value).slice(0, 10),
                })
              }
            />
          </div>
          <small style={{ color: "#64748b" }}>Enter a maximum of 10 digits after +91.</small>
        </label>
        {field("dateOfBirth", "Date of birth (optional)", {
          required: false,
          type: "date",
        })}
        <label style={{ display: "grid", gap: "6px", color: "#334155", fontSize: "13px" }}>
          <span>Gender *</span>
          <select
            style={INPUT}
            required
            value={values.gender}
            onChange={(event) => onChange({ ...values, gender: event.target.value })}
          >
            <option value="">Select gender</option>
            <option>Female</option>
            <option>Male</option>
            <option>Other</option>
            <option>Prefer not to say</option>
          </select>
        </label>
        {field("age", "Age", { required: true, type: "number", maxLength: 3 })}
        <label style={{ display: "grid", gap: "6px", color: "#334155", fontSize: "13px" }}>
          <span>Blood group (optional)</span>
          <select
            style={INPUT}
            value={values.bloodGroup}
            onChange={(event) => onChange({ ...values, bloodGroup: event.target.value })}
          >
            <option value="">Select</option>
            {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
        </label>
        {field("medicalAlerts", "Allergies / Medical Alerts (optional)", {
          maxLength: 200,
        })}
        <label style={{ gridColumn: "1 / -1", display: "grid", gap: "6px", color: "#334155", fontSize: "13px" }}>
          <span>Address (optional)</span>
          <textarea
            style={INPUT}
            rows={2}
            maxLength={500}
            value={values.address}
            onChange={(event) => onChange({ ...values, address: event.target.value })}
          />
        </label>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
        <button type="submit" disabled={saving} style={PRIMARY_BUTTON}>
          <Check size={15} /> {saving ? "Saving…" : submitLabel}
        </button>
        <button type="button" onClick={onCancel} style={SECONDARY_BUTTON}>Cancel</button>
      </div>
    </form>
  );
}

function VisitCard({
  visit,
  user,
  onUpdated,
  onPaymentRecorded,
  notify,
}: {
  visit: Visit;
  user: User;
  onUpdated: () => void;
  onPaymentRecorded: (payment: PaymentRecord) => void;
  notify: (message: string, success?: boolean) => void;
}) {
  const [visitStatus, setVisitStatus] = useState(visit.visitStatus);
  const [followUpRequired, setFollowUpRequired] = useState(visit.followUpRequired);
  const [nextVisitDate, setNextVisitDate] = useState(visit.nextVisitDate || "");
  const [instructions, setInstructions] = useState(visit.followUpInstructions || "");
  const [followUpStatus, setFollowUpStatus] = useState(visit.followUpStatus || "Scheduled");
  const [billAmount, setBillAmount] = useState(
    typeof visit.billAmount === "number" ? String(visit.billAmount) : "",
  );
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [paymentNote, setPaymentNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setVisitStatus(visit.visitStatus);
    setFollowUpRequired(visit.followUpRequired);
    setNextVisitDate(visit.nextVisitDate || "");
    setInstructions(visit.followUpInstructions || "");
    setFollowUpStatus(visit.followUpStatus || "Scheduled");
    setBillAmount(typeof visit.billAmount === "number" ? String(visit.billAmount) : "");
    setPaymentAmount("");
    setPaymentNote("");
  }, [visit]);

  const previousOutstanding = roundMoney(Number(visit.previousOutstanding) || 0);
  const existingBill = roundMoney(Number(visit.billAmount) || 0);
  const alreadyPaid = roundMoney(Number(visit.paidAmount) || 0);

  const parsedBill = roundMoney(Number(billAmount) || 0);
  const parsedNewPayment = roundMoney(Number(paymentAmount) || 0);
  const previewBilling = computeBillingTotals({
    previousOutstanding,
    billAmount: parsedBill,
    paidAmount: alreadyPaid + parsedNewPayment,
  });
  const maxAllowedPayment = roundMoney(
    Math.max(0, previewBilling.totalPayable - alreadyPaid),
  );
  const isOverpaid = parsedNewPayment > 0 && parsedNewPayment > maxAllowedPayment;
  const overpaidBy = isOverpaid
    ? roundMoney(parsedNewPayment - maxAllowedPayment)
    : 0;

  const statusChanged = visitStatus !== visit.visitStatus;
  const followUpChanged =
    followUpRequired !== visit.followUpRequired ||
    (followUpRequired &&
      (nextVisitDate !== (visit.nextVisitDate || "") ||
        instructions !== (visit.followUpInstructions || "")));
  const followUpStatusChanged =
    !followUpChanged &&
    followUpRequired &&
    Boolean(visit.followUpStatus) &&
    followUpStatus !== visit.followUpStatus;
  const billChanged =
    (billAmount.trim() !== "" && parsedBill !== existingBill) ||
    (billAmount.trim() === "" && existingBill > 0);
  const paymentEntered = parsedNewPayment > 0;
  const hasAnyChange =
    statusChanged || followUpChanged || followUpStatusChanged || billChanged || paymentEntered;

  async function saveChanges() {
    if (!hasAnyChange) {
      notify("No changes to save.");
      return;
    }
    if (followUpRequired && !nextVisitDate) {
      notify("Choose the next visit date before saving follow-up.", false);
      return;
    }
    if (Number(paymentAmount) < 0) {
      notify("Payment amount cannot be negative.", false);
      return;
    }
    if (Number(billAmount) < 0) {
      notify("Bill amount cannot be negative.", false);
      return;
    }
    const maxAllowedPayment = roundMoney(Math.max(0, previewBilling.totalPayable - alreadyPaid));
    if (paymentEntered && parsedNewPayment > maxAllowedPayment) {
      notify(
        `Payment exceeds the remaining unpaid balance of ${formatInr(maxAllowedPayment)}.`,
        false,
      );
      return;
    }

    const payload: Record<string, unknown> = {};
    if (statusChanged) payload.visitStatus = visitStatus;
    if (followUpChanged) {
      payload.followUpRequired = followUpRequired;
      payload.nextVisitDate = followUpRequired ? nextVisitDate : "";
      payload.followUpInstructions = followUpRequired ? instructions : "";
    } else if (followUpStatusChanged) {
      payload.followUpStatus = followUpStatus;
    }
    if (billChanged) {
      payload.billAmount = parsedBill;
    }
    if (paymentEntered) {
      payload.paymentAmount = parsedNewPayment;
      payload.paymentMethod = paymentMethod;
      if (paymentNote.trim()) payload.paymentNote = paymentNote.trim();
    }

    setSaving(true);
    try {
      const response = await requestJson<{ payment?: PaymentRecord }>(
        user,
        `/api/visits/${encodeURIComponent(visit.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
      );
      if (response.payment) {
        notify(`Changes saved. Receipt ${response.payment.receiptNumber} generated.`);
        onPaymentRecorded(response.payment);
      } else {
        notify("Visit changes saved.");
      }
      setPaymentAmount("");
      setPaymentNote("");
      onUpdated();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save changes.", false);
    } finally {
      setSaving(false);
    }
  }

  const previewBadgeColors = isOverpaid
    ? { bg: "#fee2e2", fg: "#991b1b" }
    : previewBilling.paymentStatus === "Paid"
      ? { bg: "#dcfce7", fg: "#166534" }
      : previewBilling.paymentStatus === "Partially Paid"
        ? { bg: "#fef3c7", fg: "#92400e" }
        : { bg: "#fee2e2", fg: "#991b1b" };

  return (
    <article style={{ ...PANEL, display: "grid", gap: "14px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <strong>{new Date(visit.visitDate).toLocaleString()}</strong>
          <div className="visit-identifiers" style={{ marginTop: "5px", color: "#64748b", fontSize: "13px" }}>
            <span><strong>Visit ID</strong> {visit.visitCode || visit.id}</span>
            <i aria-hidden="true">|</i>
            <span><strong>{visit.visitType}</strong></span>
            <i aria-hidden="true">|</i>
            <span>{visit.treatment}</span>
            {visit.appointmentId && (
              <>
                <i aria-hidden="true">|</i>
                <span><strong>Appointment ID</strong> {visit.appointmentCode || visit.appointmentId}</span>
              </>
            )}
          </div>
          {visit.visitNotes && (
            <div style={{ marginTop: "5px", color: "#475569", fontSize: "13px" }}>
              Admin note: {visit.visitNotes}
            </div>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <span
            style={{
              padding: "3px 10px",
              borderRadius: "9999px",
              fontSize: "12px",
              fontWeight: 600,
              backgroundColor: previewBadgeColors.bg,
              color: previewBadgeColors.fg,
            }}
          >
            {isOverpaid ? "Overpaid" : previewBilling.paymentStatus}
          </span>
          <span style={{ color: "#64748b", fontSize: "12px" }}>
            Follow-up: {visit.followUpStatus || "Not required"}
          </span>
        </div>
      </div>

      {/* Visit Status & Follow-up */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px" }}>
        <label style={{ display: "grid", gap: "5px", color: "#334155", fontSize: "13px" }}>
          <span>Visit status</span>
          <select
            style={INPUT}
            value={visitStatus}
            onChange={(event) => setVisitStatus(event.target.value as typeof visitStatus)}
          >
            {visit.visitStatus === "In Consultation" && (
              <option value="In Consultation" disabled>
                In Consultation (legacy)
              </option>
            )}
            {["Waiting", "Completed", "Cancelled"].map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </label>
        <label style={{ display: "grid", gap: "5px", color: "#334155", fontSize: "13px" }}>
          <span>Doctor advised follow-up?</span>
          <select
            style={INPUT}
            value={followUpRequired ? "yes" : "no"}
            onChange={(event) => setFollowUpRequired(event.target.value === "yes")}
          >
            <option value="no">No follow-up required</option>
            <option value="yes">Follow-up required</option>
          </select>
        </label>
        {followUpRequired && (
          <>
            <label style={{ display: "grid", gap: "5px", color: "#334155", fontSize: "13px" }}>
              <span>Next visit date *</span>
              <input
                style={INPUT}
                type="date"
                min={indiaToday()}
                required
                value={nextVisitDate}
                onChange={(event) => setNextVisitDate(event.target.value)}
              />
            </label>
            <label style={{ display: "grid", gap: "5px", color: "#334155", fontSize: "13px" }}>
              <span>Follow-up instructions (optional)</span>
              <input
                style={INPUT}
                maxLength={500}
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
              />
            </label>
            {visit.followUpStatus && (
              <label style={{ display: "grid", gap: "5px", color: "#334155", fontSize: "13px" }}>
                <span>Follow-up status</span>
                <select
                  style={INPUT}
                  value={followUpStatus}
                  onChange={(event) => setFollowUpStatus(event.target.value as typeof followUpStatus)}
                  disabled={saving || followUpStatus === "Visited"}
                >
                  {["Scheduled", "Missed", "Cancelled", ...(followUpStatus === "Visited" ? ["Visited"] : [])].map((status) => (
                    <option
                      key={status}
                      disabled={
                        status === "Missed" &&
                        visit.followUpStatus !== "Missed" &&
                        Boolean(visit.nextVisitDate) &&
                        visit.nextVisitDate! >= indiaToday()
                      }
                    >
                      {status}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
      </div>

      {/* Billing & Payment Section */}
      <div
        style={{
          display: "grid",
          gap: "10px",
          paddingTop: "12px",
          borderTop: "1px dashed #cbd5e1",
        }}
      >
        <div style={{ fontSize: "12px", fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.04em" }}>
          Billing &amp; Payment
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
            gap: "10px",
            alignItems: "end",
          }}
        >
          <div style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
            <span style={{ color: "#64748b" }}>Previous Outstanding</span>
            <div style={{ ...INPUT, background: "#f8fafc", color: previousOutstanding > 0 ? "#b45309" : "#334155", fontWeight: 600 }}>
              {formatInr(previousOutstanding)}
            </div>
          </div>

          <label style={{ display: "grid", gap: "4px", color: "#334155", fontSize: "12px" }}>
            <span>Current Visit Bill (₹)</span>
            <input
              type="number"
              min="0"
              step="1"
              placeholder="0"
              style={INPUT}
              value={billAmount}
              onChange={(e) => setBillAmount(e.target.value)}
            />
          </label>

          <div style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
            <span style={{ color: "#64748b" }}>Total Payable</span>
            <div style={{ ...INPUT, background: "#eef2ff", color: "#3730a3", fontWeight: 700 }}>
              {formatInr(previewBilling.totalPayable)}
            </div>
          </div>

          <div style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
            <span style={{ color: "#64748b" }}>Already Paid</span>
            <div style={{ ...INPUT, background: "#f8fafc", color: "#166534", fontWeight: 600 }}>
              {formatInr(alreadyPaid)}
            </div>
          </div>

          <div style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
            <span style={{ color: "#64748b" }}>Remaining Unpaid</span>
            <div
              style={{
                ...INPUT,
                background: previewBilling.balanceAmount > 0 ? "#fef3c7" : "#dcfce7",
                color: previewBilling.balanceAmount > 0 ? "#92400e" : "#166534",
                fontWeight: 700,
              }}
            >
              {formatInr(previewBilling.balanceAmount)}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "10px",
            alignItems: "end",
          }}
        >
          <label style={{ display: "grid", gap: "4px", color: "#334155", fontSize: "12px" }}>
            <span>Paid Amount Received Now (₹)</span>
            <input
              type="number"
              min="0"
              step="1"
              placeholder="Enter amount paid"
              style={{
                ...INPUT,
                ...(isOverpaid
                  ? { borderColor: "#dc2626", backgroundColor: "#fef2f2", color: "#991b1b" }
                  : {}),
              }}
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
            />
            {isOverpaid && (
              <small style={{ color: "#dc2626", fontWeight: 600, fontSize: "11px" }}>
                Exceeds remaining unpaid balance of {formatInr(maxAllowedPayment)} by {formatInr(overpaidBy)}.
              </small>
            )}
          </label>

          <label style={{ display: "grid", gap: "4px", color: "#334155", fontSize: "12px" }}>
            <span>Payment Method</span>
            <select
              style={INPUT}
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>{method}</option>
              ))}
            </select>
          </label>

          <label style={{ display: "grid", gap: "4px", color: "#334155", fontSize: "12px" }}>
            <span>Payment Note (optional)</span>
            <input
              type="text"
              maxLength={200}
              placeholder="UPI ref / remark"
              style={INPUT}
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
            />
          </label>
        </div>
      </div>

      {/* Single Unified Save Button */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "center",
          gap: "10px",
          paddingTop: "10px",
          borderTop: "1px solid #f1f5f9",
          flexWrap: "wrap",
        }}
      >
        {maxAllowedPayment > 0 && (
          <button
            type="button"
            disabled={saving}
            style={{
              ...SECONDARY_BUTTON,
              borderColor: "#86efac",
              background: "#dcfce7",
              color: "#166534",
              fontWeight: 700,
              padding: "10px 16px",
            }}
            onClick={() => setPaymentAmount(String(maxAllowedPayment))}
          >
            {previousOutstanding > 0
              ? `Clear All Bills (${formatInr(maxAllowedPayment)})`
              : `Clear Bill (${formatInr(maxAllowedPayment)})`}
          </button>
        )}
        <button
          type="button"
          disabled={saving || !hasAnyChange}
          style={{
            ...PRIMARY_BUTTON,
            minWidth: "160px",
            padding: "10px 20px",
            opacity: saving || !hasAnyChange ? 0.6 : 1,
            cursor: saving || !hasAnyChange ? "not-allowed" : "pointer",
          }}
          onClick={() => void saveChanges()}
        >
          <Check size={15} />
          {saving ? "Saving…" : "Save Changes"}
        </button>
      </div>
    </article>
  );
}

export function PatientsPanel({
  user,
  canManageStaff,
  appointment,
  refreshKey = 0,
  onAppointmentHandled,
}: {
  user: User;
  canManageStaff: boolean;
  appointment: AppointmentCheckIn | null;
  refreshKey?: number;
  onAppointmentHandled: () => void;
}) {
  const [section, setSection] = useState<"directory" | "followups" | "staff">("directory");
  const [query, setQuery] = useState("");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<PaymentRecord | null>(null);
  const [followUps, setFollowUps] = useState<Visit[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [followUpFilter, setFollowUpFilter] = useState<"Today" | "Upcoming" | "Overdue / Missed" | "All">("Today");
  const [patientForm, setPatientForm] = useState<PatientFormValues>(EMPTY_FORM);
  const [editingPatient, setEditingPatient] = useState(false);
  const [showVisitEditors, setShowVisitEditors] = useState(false);
  const [showRegistration, setShowRegistration] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [visitFormOpen, setVisitFormOpen] = useState(false);
  const [visitTreatment, setVisitTreatment] = useState(CORE_TREATMENTS[0].title);
  const [visitOtherTreatment, setVisitOtherTreatment] = useState("");
  const [visitNotes, setVisitNotes] = useState("");
  const [newVisitStatus, setNewVisitStatus] = useState<"Waiting" | "Completed" | "Cancelled">("Waiting");
  const [newVisitFollowUpRequired, setNewVisitFollowUpRequired] = useState(false);
  const [newVisitNextDate, setNewVisitNextDate] = useState("");
  const [newVisitFollowUpInstructions, setNewVisitFollowUpInstructions] = useState("");
  const [newVisitBillAmount, setNewVisitBillAmount] = useState("");
  const [newVisitPaymentAmount, setNewVisitPaymentAmount] = useState("");
  const [newVisitPaymentMethod, setNewVisitPaymentMethod] = useState<PaymentMethod>("Cash");
  const [newVisitPaymentNote, setNewVisitPaymentNote] = useState("");
  const [visiting, setVisiting] = useState(false);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffLoading, setStaffLoading] = useState(false);

  const inform = (text: string, success = true) => setMessage({ text, error: !success });

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [message]);

  async function loadPatients(
    search = query,
    cursor?: string | null,
    append = false,
  ) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (cursor) params.set("cursor", cursor);
      const data = await requestJson<{ patients: Patient[] }>(
        user,
        `/api/patients${params.size ? `?${params}` : ""}`,
      );
      setPatients((current) => append ? [...current, ...data.patients] : data.patients);
      setNextCursor(
        "nextCursor" in data && typeof data.nextCursor === "string"
          ? data.nextCursor
          : null,
      );
    } catch (error) {
      inform(error instanceof Error ? error.message : "Could not load patients.", false);
    } finally {
      setLoading(false);
    }
  }

  async function openPatient(patient: Patient | string) {
    const id = typeof patient === "string" ? patient : patient.id;
    setLoading(true);
    setMessage(null);
    try {
      const data = await requestJson<{ patient: Patient; visits: Visit[]; payments?: PaymentRecord[] }>(
        user,
        `/api/patients/${encodeURIComponent(id)}`,
      );
      setSelectedPatient(data.patient);
      setVisits(data.visits);
      setPayments(data.payments || []);
      setEditingPatient(false);
      setShowRegistration(false);
      setVisitFormOpen(false);
      setSection("directory");
    } catch (error) {
      inform(error instanceof Error ? error.message : "Could not load patient profile.", false);
    } finally {
      setLoading(false);
    }
  }

  async function loadFollowUps() {
    setLoading(true);
    try {
      const data = await requestJson<{ visits: Visit[] }>(
        user,
        "/api/visits?view=followups",
      );
      setFollowUps(data.visits);
    } catch (error) {
      inform(error instanceof Error ? error.message : "Could not load follow-ups.", false);
    } finally {
      setLoading(false);
    }
  }

  async function loadStaff() {
    setStaffLoading(true);
    try {
      const data = await requestJson<{ staff: StaffMember[] }>(user, "/api/admin/staff");
      setStaff(data.staff);
    } catch (error) {
      inform(error instanceof Error ? error.message : "Could not load staff.", false);
    } finally {
      setStaffLoading(false);
    }
  }

  useEffect(() => {
    if (section !== "directory" || selectedPatient || showRegistration) return;
    const timer = window.setTimeout(() => void loadPatients(query), query ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [section, query, selectedPatient, showRegistration, user]);

  useEffect(() => {
    if (section === "followups") void loadFollowUps();
    if (section === "staff" && canManageStaff) void loadStaff();
  }, [section, canManageStaff, user]);

  useEffect(() => {
    if (!refreshKey) return;
    if (selectedPatient) {
      void openPatient(selectedPatient.id);
    } else if (section === "followups") {
      void loadFollowUps();
    } else if (section === "staff" && canManageStaff) {
      void loadStaff();
    } else if (section === "directory" && !showRegistration) {
      void loadPatients(query);
    }
  }, [refreshKey]);

  useEffect(() => {
    if (!appointment) return;
    setSection("directory");
    setSelectedPatient(null);
    setShowRegistration(false);
    setQuery(appointment.patientName.trim());
    setNextCursor(null);
    const appointmentTreatment = CORE_TREATMENTS.find(
      (treatment) => treatment.title === appointment.serviceName,
    );
    setVisitTreatment(appointmentTreatment ? appointment.serviceName : "Other");
    setVisitOtherTreatment(
      appointmentTreatment ? "" : appointment.serviceName.slice(0, 120),
    );
    setPatientForm({
      ...EMPTY_FORM,
      fullName: appointment.patientName,
      mobileNumber: mobileDigits(appointment.whatsappNumber),
    });
  }, [appointment]);

  async function savePatient(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    const method = editingPatient ? "PATCH" : "POST";
    const url = editingPatient && selectedPatient
      ? `/api/patients/${encodeURIComponent(selectedPatient.id)}`
      : "/api/patients";
    try {
      const data = await requestJson<{ patient?: Patient }>(user, url, {
        method,
        body: JSON.stringify({
          ...patientForm,
          mobileNumber: mobileDigits(patientForm.mobileNumber),
        }),
      });
      const patient = data.patient || selectedPatient;
      if (!patient) throw new Error("The patient was saved but could not be opened.");
      if (appointment && !editingPatient) {
        await createAppointmentVisit(patient.id);
        onAppointmentHandled();
      }
      inform(editingPatient ? "Patient details updated." : "Patient registered.");
      await openPatient(patient);
    } catch (error) {
      const apiError = error as ApiError;
      const possibleMatch = apiError.data?.patient as Patient | undefined;
      if (apiError.status === 409 && possibleMatch?.id) {
        setMessage({
          text: `${apiError.message} A possible match is shown below.`,
          error: true,
        });
        setPatients([possibleMatch]);
      } else {
        inform(error instanceof Error ? error.message : "Could not save patient.", false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function createAppointmentVisit(patientId: string) {
    if (!appointment) return;
    await requestJson(user, "/api/visits", {
      method: "POST",
      body: JSON.stringify({
        patientId,
        appointmentId: appointment.id,
        visitType: "Appointment",
        treatment: visitTreatment,
        otherTreatment: visitTreatment === "Other"
          ? (visitOtherTreatment || appointment.serviceName).slice(0, 120)
          : "",
      }),
    });
  }

  function resetNewVisitForm() {
    setVisitNotes("");
    setVisitOtherTreatment("");
    setNewVisitStatus("Waiting");
    setNewVisitFollowUpRequired(false);
    setNewVisitNextDate("");
    setNewVisitFollowUpInstructions("");
    setNewVisitBillAmount("");
    setNewVisitPaymentAmount("");
    setNewVisitPaymentMethod("Cash");
    setNewVisitPaymentNote("");
  }

  async function addVisit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPatient) return;

    const prevOutstanding = roundMoney(
      Math.max(
        0,
        visits.reduce((sum, v) => sum + (Number(v.billAmount) || 0), 0) -
          visits.reduce((sum, v) => sum + (Number(v.paidAmount) || 0), 0),
      ),
    );
    const billVal = roundMoney(Number(newVisitBillAmount) || 0);
    const payVal = roundMoney(Number(newVisitPaymentAmount) || 0);
    const maxPayable = roundMoney(prevOutstanding + billVal);

    if (newVisitFollowUpRequired && !newVisitNextDate) {
      inform("Choose the next visit date before saving follow-up.", false);
      return;
    }
    if (Number(newVisitBillAmount) < 0 || Number(newVisitPaymentAmount) < 0) {
      inform("Bill and payment amounts cannot be negative.", false);
      return;
    }
    if (payVal > maxPayable) {
      inform(
        `Payment exceeds the remaining unpaid balance of ${formatInr(maxPayable)}.`,
        false,
      );
      return;
    }

    setVisiting(true);
    try {
      let recordedPayment: PaymentRecord | undefined;
      if (appointment) {
        await createAppointmentVisit(selectedPatient.id);
        onAppointmentHandled();
      } else {
        const payload: Record<string, unknown> = {
          patientId: selectedPatient.id,
          visitType: "Walk-in",
          treatment: visitTreatment,
          otherTreatment: visitTreatment === "Other" ? visitOtherTreatment : "",
          visitNotes,
          visitStatus: newVisitStatus,
          followUpRequired: newVisitFollowUpRequired,
          ...(newVisitFollowUpRequired
            ? {
                nextVisitDate: newVisitNextDate,
                followUpInstructions: newVisitFollowUpInstructions,
              }
            : {}),
          ...(newVisitBillAmount.trim() !== "" ? { billAmount: billVal } : {}),
          ...(payVal > 0
            ? {
                paymentAmount: payVal,
                paymentMethod: newVisitPaymentMethod,
                ...(newVisitPaymentNote.trim()
                  ? { paymentNote: newVisitPaymentNote.trim() }
                  : {}),
              }
            : {}),
        };
        const res = await requestJson<{ payment?: PaymentRecord }>(
          user,
          "/api/visits",
          {
            method: "POST",
            body: JSON.stringify(payload),
          },
        );
        recordedPayment = res.payment;
      }
      inform(
        recordedPayment
          ? `Visit saved. Receipt ${recordedPayment.receiptNumber} generated.`
          : "Visit created.",
      );
      setVisitFormOpen(false);
      resetNewVisitForm();
      await openPatient(selectedPatient.id);
      if (recordedPayment) setActiveReceipt(recordedPayment);
    } catch (error) {
      inform(error instanceof Error ? error.message : "Could not create the visit.", false);
    } finally {
      setVisiting(false);
    }
  }

  async function markFollowUpMissed(visit: Visit) {
    try {
      await requestJson(user, `/api/visits/${encodeURIComponent(visit.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ followUpStatus: "Missed" }),
      });
      inform("Follow-up marked as missed.");
      await loadFollowUps();
    } catch (error) {
      inform(error instanceof Error ? error.message : "Could not update follow-up.", false);
    }
  }

  async function recordReturnVisit(visit: Visit) {
    if (!visit.patientId) return;
    setSelectedPatient(visit.patient || null);
    setVisitFormOpen(true);
    setVisitTreatment(CORE_TREATMENTS[0].title);
    setReturnVisit(visit);
    await openPatient(visit.patientId);
    setVisitFormOpen(true);
  }

  const [returnVisit, setReturnVisit] = useState<Visit | null>(null);

  async function addReturnVisit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPatient || !returnVisit) return;

    const prevOutstanding = roundMoney(
      Math.max(
        0,
        visits.reduce((sum, v) => sum + (Number(v.billAmount) || 0), 0) -
          visits.reduce((sum, v) => sum + (Number(v.paidAmount) || 0), 0),
      ),
    );
    const billVal = roundMoney(Number(newVisitBillAmount) || 0);
    const payVal = roundMoney(Number(newVisitPaymentAmount) || 0);
    const maxPayable = roundMoney(prevOutstanding + billVal);

    if (newVisitFollowUpRequired && !newVisitNextDate) {
      inform("Choose the next visit date before saving follow-up.", false);
      return;
    }
    if (Number(newVisitBillAmount) < 0 || Number(newVisitPaymentAmount) < 0) {
      inform("Bill and payment amounts cannot be negative.", false);
      return;
    }
    if (payVal > maxPayable) {
      inform(
        `Payment exceeds the remaining unpaid balance of ${formatInr(maxPayable)}.`,
        false,
      );
      return;
    }

    setVisiting(true);
    try {
      const payload: Record<string, unknown> = {
        patientId: selectedPatient.id,
        visitType: "Walk-in",
        treatment: visitTreatment,
        otherTreatment: visitTreatment === "Other" ? visitOtherTreatment : "",
        visitNotes,
        previousFollowUpVisitId: returnVisit.id,
        visitStatus: newVisitStatus,
        followUpRequired: newVisitFollowUpRequired,
        ...(newVisitFollowUpRequired
          ? {
              nextVisitDate: newVisitNextDate,
              followUpInstructions: newVisitFollowUpInstructions,
            }
          : {}),
        ...(newVisitBillAmount.trim() !== "" ? { billAmount: billVal } : {}),
        ...(payVal > 0
          ? {
              paymentAmount: payVal,
              paymentMethod: newVisitPaymentMethod,
              ...(newVisitPaymentNote.trim()
                ? { paymentNote: newVisitPaymentNote.trim() }
                : {}),
            }
          : {}),
      };
      const res = await requestJson<{ payment?: PaymentRecord }>(
        user,
        "/api/visits",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );
      inform(
        res.payment
          ? `Return visit recorded. Receipt ${res.payment.receiptNumber} generated.`
          : "Return visit recorded; the previous follow-up is now marked visited.",
      );
      setReturnVisit(null);
      setVisitFormOpen(false);
      resetNewVisitForm();
      await openPatient(selectedPatient.id);
      if (res.payment) setActiveReceipt(res.payment);
    } catch (error) {
      inform(error instanceof Error ? error.message : "Could not record the return visit.", false);
    } finally {
      setVisiting(false);
    }
  }

  async function createStaff(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStaffLoading(true);
    try {
      await requestJson(user, "/api/admin/staff", {
        method: "POST",
        body: JSON.stringify({ name: staffName, email: staffEmail }),
      });
      let resetSent = true;
      try {
        await sendPasswordResetEmail(getFirebaseAuth(), staffEmail.trim());
      } catch {
        resetSent = false;
      }
      setStaffName("");
      setStaffEmail("");
      inform(
        resetSent
          ? `Receptionist created. A password setup email was sent to ${staffEmail.trim()}.`
          : `Receptionist created, but the password setup email could not be sent. Use Send password setup email below.`,
        resetSent,
      );
      await loadStaff();
    } catch (error) {
      inform(error instanceof Error ? error.message : "Could not create receptionist.", false);
    } finally {
      setStaffLoading(false);
    }
  }

  async function toggleStaff(member: StaffMember) {
    setStaffLoading(true);
    try {
      await requestJson(user, "/api/admin/staff", {
        method: "PATCH",
        body: JSON.stringify({ id: member.id, active: !member.active }),
      });
      inform(member.active ? "Receptionist access disabled." : "Receptionist access enabled.");
      await loadStaff();
    } catch (error) {
      inform(error instanceof Error ? error.message : "Could not update staff access.", false);
    } finally {
      setStaffLoading(false);
    }
  }

  async function sendResetEmail(email: string) {
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email);
      inform(`Password setup email sent to ${email}.`);
    } catch (error) {
      inform(error instanceof Error ? error.message : `Could not send setup email to ${email}.`, false);
    }
  }

  const filteredFollowUps = useMemo(() => {
    const today = indiaToday();
    return followUps.filter((visit) => {
      const overdue = visit.followUpStatus === "Missed" ||
        (visit.followUpStatus === "Scheduled" && Boolean(visit.nextVisitDate) && visit.nextVisitDate! < today);
      if (followUpFilter === "Today") {
        return visit.followUpStatus === "Scheduled" && visit.nextVisitDate === today;
      }
      if (followUpFilter === "Upcoming") {
        return visit.followUpStatus === "Scheduled" && Boolean(visit.nextVisitDate) && visit.nextVisitDate! > today;
      }
      if (followUpFilter === "Overdue / Missed") return overdue;
      return true;
    });
  }, [followUps, followUpFilter]);

  function showPatientDetails(patient: Patient) {
    setPatientForm({
      fullName: patient.fullName || "",
      mobileNumber: patient.mobileNumber || "",
      dateOfBirth: patient.dateOfBirth || "",
      age: "",
      gender: patient.gender || "",
      bloodGroup: "",
      medicalAlerts: "",
      address: patient.address || "",
    });
    setEditingPatient(true);
  }

  function backToDirectory() {
    setSelectedPatient(null);
    setVisits([]);
    setPayments([]);
    setActiveReceipt(null);
    setEditingPatient(false);
    setVisitFormOpen(false);
    setReturnVisit(null);
    setShowRegistration(false);
    setMessage(null);
    if (appointment) setQuery(appointment.patientName.trim());
  }

  const patientKpis = useMemo(() => {
    const today = indiaToday();
    let todayFollowUps = 0;
    let upcomingFollowUps = 0;
    let overdueFollowUps = 0;
    for (const visit of followUps) {
      if (visit.followUpStatus === "Missed" || (visit.followUpStatus === "Scheduled" && Boolean(visit.nextVisitDate) && visit.nextVisitDate! < today)) {
        overdueFollowUps++;
      } else if (visit.followUpStatus === "Scheduled" && visit.nextVisitDate === today) {
        todayFollowUps++;
      } else if (visit.followUpStatus === "Scheduled" && Boolean(visit.nextVisitDate) && visit.nextVisitDate! > today) {
        upcomingFollowUps++;
      }
    }
    return {
      totalPatients: patients.length,
      todayFollowUps,
      upcomingFollowUps,
      overdueFollowUps,
    };
  }, [patients.length, followUps]);

  return (
    <section style={{ display: "grid", gap: "16px", minWidth: 0 }}>
      {/* Patients & Follow-up KPI Summary Card */}
      <div
        style={{
          ...PANEL,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
          gap: "12px",
          padding: "12px 18px",
        }}
      >
        {[
          { label: "Total Patients", val: patientKpis.totalPatients, color: "#6d28d9" },
          { label: "Today's Follow-ups", val: patientKpis.todayFollowUps, color: "#2563eb" },
          { label: "Upcoming Follow-ups", val: patientKpis.upcomingFollowUps, color: "#15803d" },
          { label: "Overdue / Missed", val: patientKpis.overdueFollowUps, color: "#b45309" },
        ].map((kpi) => (
          <div key={kpi.label} style={{ display: "grid", gap: "2px" }}>
            <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>{kpi.label}</span>
            <strong style={{ fontSize: "20px", color: kpi.color, lineHeight: 1.2 }}>{kpi.val}</strong>
          </div>
        ))}
      </div>

      <header style={{ ...PANEL, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "19px", color: "#0f172a" }}>Patients</h2>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {([
            ["directory", "Patient directory", UsersRound],
            ["followups", "Upcoming follow-ups", CalendarDays],
            ...(canManageStaff ? [["staff", "Staff access", UserPlus] as const] : []),
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSection(key);
                setSelectedPatient(null);
                setShowRegistration(false);
                setMessage(null);
              }}
              style={{
                ...((section === key) ? PRIMARY_BUTTON : SECONDARY_BUTTON),
                borderRadius: "999px",
              }}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
          {nextCursor && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadPatients("", nextCursor, true)}
              style={{ ...SECONDARY_BUTTON, justifySelf: "center" }}
            >
              {loading ? "Loading…" : "Load more patients"}
            </button>
          )}
        </div>
      </header>

      {message && (
        <div
          role={message.error ? "alert" : "status"}
          aria-live={message.error ? "assertive" : "polite"}
          style={{
            position: "fixed",
            top: "20px",
            right: "20px",
            zIndex: 120,
            maxWidth: "min(420px, calc(100vw - 32px))",
            padding: "13px 16px",
            borderRadius: "12px",
            border: `1px solid ${message.error ? "#f87171" : "#86efac"}`,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "12px",
            color: message.error ? "#991b1b" : "#166534",
            background: message.error ? "#fef2f2" : "#f0fdf4",
            boxShadow: "0 14px 34px rgba(15, 23, 42, 0.2)",
            fontSize: "13px",
            fontWeight: 600,
            lineHeight: 1.45,
          }}
        >
          <span>{message.text}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setMessage(null)}
            style={{
              display: "inline-grid",
              placeItems: "center",
              flexShrink: 0,
              width: "24px",
              height: "24px",
              border: 0,
              borderRadius: "6px",
              background: "transparent",
              color: "inherit",
              cursor: "pointer",
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {section === "directory" && (
        selectedPatient ? (
          <div style={{ display: "grid", gap: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
              <button type="button" style={SECONDARY_BUTTON} onClick={backToDirectory}>
                <ArrowLeft size={15} /> Back to patients
              </button>
              {!editingPatient && (
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {visits.length > 0 && (
                    <button
                      type="button"
                      style={SECONDARY_BUTTON}
                      onClick={() => setShowVisitEditors((open) => !open)}
                    >
                      <CalendarDays size={15} /> {showVisitEditors ? "Hide Follow-up" : "Update Follow-up"}
                    </button>
                  )}
                  {(visits.length === 0 || visits.length > 1 || visits[0]?.visitStatus === "Completed") && (
                  <button type="button" style={PRIMARY_BUTTON} onClick={() => {
                    setVisitFormOpen((open) => !open);
                    setReturnVisit(null);
                    if (appointment) {
                      const appointmentTreatment = CORE_TREATMENTS.find(
                        (treatment) => treatment.title === appointment.serviceName,
                      );
                      setVisitTreatment(appointmentTreatment ? appointment.serviceName : "Other");
                      setVisitOtherTreatment(
                        appointmentTreatment ? "" : appointment.serviceName.slice(0, 120),
                      );
                    } else {
                      setVisitTreatment(CORE_TREATMENTS[0].title);
                      setVisitOtherTreatment("");
                    }
                  }}>
                    <FilePlus2 size={15} /> Add new visit
                  </button>
                  )}
                </div>
              )}
            </div>

            {editingPatient ? (
              <PatientForm
                values={patientForm}
                saving={saving}
                submitLabel="Save patient details"
                onChange={setPatientForm}
                onSubmit={savePatient}
                onCancel={() => setEditingPatient(false)}
              />
            ) : (
              <>
                <article
                  style={{
                    background: "#5a42e3",
                    color: "#ffffff",
                    borderRadius: "12px",
                    border: "1px solid #4c38c2",
                    padding: "10px 16px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <span
                      style={{
                        background: "rgba(255, 255, 255, 0.18)",
                        color: "#ffffff",
                        fontSize: "11px",
                        fontWeight: 700,
                        letterSpacing: ".05em",
                        padding: "3px 8px",
                        borderRadius: "6px",
                      }}
                    >
                      {selectedPatient.patientCode}
                    </span>
                    <strong style={{ fontSize: "16px", color: "#ffffff" }}>
                      {selectedPatient.fullName}
                    </strong>
                    <span style={{ fontSize: "12px", color: "#e0e7ff" }}>
                      {[
                        selectedPatient.dateOfBirth
                          ? `${Math.max(
                              0,
                              Math.floor(
                                (Date.now() - new Date(selectedPatient.dateOfBirth).getTime()) /
                                  31557600000,
                              ),
                            )} yrs`
                          : null,
                        selectedPatient.gender || null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                  <a
                    href={`tel:+91${selectedPatient.mobileNumber}`}
                    style={{ color: "#ffffff", fontSize: "13px", fontWeight: 600, textDecoration: "none" }}
                  >
                    +91 {selectedPatient.mobileNumber}
                  </a>
                </article>

                {/* Patient Billing Summary */}
                {(() => {
                  const totalBilled = roundMoney(
                    visits.reduce((sum, v) => sum + (Number(v.billAmount) || 0), 0),
                  );
                  const totalPaid = roundMoney(
                    visits.reduce((sum, v) => sum + (Number(v.paidAmount) || 0), 0),
                  );
                  const overallOutstanding = roundMoney(Math.max(0, totalBilled - totalPaid));
                  return (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                        gap: "10px",
                      }}
                    >
                      <div style={{ ...PANEL, padding: "12px 16px" }}>
                        <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>Total Billed</div>
                        <strong style={{ fontSize: "18px", color: "#0f172a" }}>{formatInr(totalBilled)}</strong>
                      </div>
                      <div style={{ ...PANEL, padding: "12px 16px" }}>
                        <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>Total Paid</div>
                        <strong style={{ fontSize: "18px", color: "#166534" }}>{formatInr(totalPaid)}</strong>
                      </div>
                      <div
                        style={{
                          ...PANEL,
                          padding: "12px 16px",
                          background: overallOutstanding > 0 ? "#fffbeb" : "#f0fdf4",
                          borderColor: overallOutstanding > 0 ? "#fcd34d" : "#86efac",
                        }}
                      >
                        <div style={{ fontSize: "11px", color: overallOutstanding > 0 ? "#92400e" : "#166534", fontWeight: 600 }}>
                          Overall Outstanding Balance
                        </div>
                        <strong style={{ fontSize: "18px", color: overallOutstanding > 0 ? "#b45309" : "#166534" }}>
                          {formatInr(overallOutstanding)}
                        </strong>
                      </div>
                    </div>
                  );
                })()}

                {visitFormOpen && (() => {
                  const prevOutstanding = roundMoney(
                    Math.max(
                      0,
                      visits.reduce((sum, v) => sum + (Number(v.billAmount) || 0), 0) -
                        visits.reduce((sum, v) => sum + (Number(v.paidAmount) || 0), 0),
                    ),
                  );
                  const newBillVal = roundMoney(Number(newVisitBillAmount) || 0);
                  const newPayVal = roundMoney(Number(newVisitPaymentAmount) || 0);
                  const newBilling = computeBillingTotals({
                    previousOutstanding: prevOutstanding,
                    billAmount: newBillVal,
                    paidAmount: newPayVal,
                  });
                  const newIsOverpaid =
                    newPayVal > 0 && newPayVal > newBilling.totalPayable;
                  const newOverpaidBy = newIsOverpaid
                    ? roundMoney(newPayVal - newBilling.totalPayable)
                    : 0;
                  const newStatusColors = newIsOverpaid
                    ? { bg: "#fee2e2", fg: "#991b1b" }
                    : newBilling.paymentStatus === "Paid"
                      ? { bg: "#dcfce7", fg: "#166534" }
                      : newBilling.paymentStatus === "Partially Paid"
                        ? { bg: "#fef3c7", fg: "#92400e" }
                        : { bg: "#fee2e2", fg: "#991b1b" };

                  return (
                    <form onSubmit={returnVisit ? addReturnVisit : addVisit} style={{ ...PANEL, display: "grid", gap: "14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                        <strong style={{ fontSize: "15px" }}>
                          {appointment ? "Check in from appointment" : returnVisit ? "Record follow-up return visit" : "New walk-in visit"}
                        </strong>
                        {!appointment && (
                          <span
                            style={{
                              padding: "3px 10px",
                              borderRadius: "9999px",
                              fontSize: "12px",
                              fontWeight: 600,
                              backgroundColor: newStatusColors.bg,
                              color: newStatusColors.fg,
                            }}
                          >
                            {newIsOverpaid ? "Overpaid" : newBilling.paymentStatus}
                          </span>
                        )}
                      </div>
                      {appointment && (
                        <div style={{ padding: "10px 12px", borderRadius: "9px", background: "#f8fafc", color: "#475569", fontSize: "13px" }}>
                          {appointment.patientName} · {appointment.preferredDate} {appointment.preferredTime || "Anytime"} · {appointment.serviceName}
                        </div>
                      )}
                      <label style={{ display: "grid", gap: "6px", color: "#334155", fontSize: "13px" }}>
                        <span>Reason / treatment *</span>
                        <select
                          style={INPUT}
                          value={visitTreatment}
                          onChange={(event) => setVisitTreatment(event.target.value)}
                          required
                        >
                          {CORE_TREATMENTS.map((treatment) => <option key={treatment.title}>{treatment.title}</option>)}
                          <option value="Other">Other</option>
                        </select>
                      </label>
                      {visitTreatment === "Other" && (
                        <label style={{ display: "grid", gap: "6px", color: "#334155", fontSize: "13px" }}>
                          <span>Other reason *</span>
                          <input
                            style={INPUT}
                            maxLength={120}
                            required
                            value={visitOtherTreatment}
                            onChange={(event) => setVisitOtherTreatment(event.target.value)}
                          />
                        </label>
                      )}
                      <label style={{ display: "grid", gap: "6px", color: "#334155", fontSize: "13px" }}>
                        <span>Administrative note (optional; do not enter clinical details)</span>
                        <textarea
                          style={INPUT}
                          rows={2}
                          maxLength={500}
                          value={visitNotes}
                          onChange={(event) => setVisitNotes(event.target.value)}
                        />
                      </label>

                      {!appointment && (
                        <>
                          {/* Visit Status & Follow-up (Optional) */}
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px", paddingTop: "10px", borderTop: "1px dashed #cbd5e1" }}>
                            <label style={{ display: "grid", gap: "5px", color: "#334155", fontSize: "13px" }}>
                              <span>Visit status</span>
                              <select
                                style={INPUT}
                                value={newVisitStatus}
                                onChange={(e) => setNewVisitStatus(e.target.value as typeof newVisitStatus)}
                              >
                                {["Waiting", "Completed", "Cancelled"].map((s) => (
                                  <option key={s} value={s}>{s}</option>
                                ))}
                              </select>
                            </label>
                            <label style={{ display: "grid", gap: "5px", color: "#334155", fontSize: "13px" }}>
                              <span>Doctor advised follow-up?</span>
                              <select
                                style={INPUT}
                                value={newVisitFollowUpRequired ? "yes" : "no"}
                                onChange={(e) => setNewVisitFollowUpRequired(e.target.value === "yes")}
                              >
                                <option value="no">No follow-up required</option>
                                <option value="yes">Follow-up required</option>
                              </select>
                            </label>
                            {newVisitFollowUpRequired && (
                              <>
                                <label style={{ display: "grid", gap: "5px", color: "#334155", fontSize: "13px" }}>
                                  <span>Next visit date *</span>
                                  <input
                                    style={INPUT}
                                    type="date"
                                    min={indiaToday()}
                                    required
                                    value={newVisitNextDate}
                                    onChange={(e) => setNewVisitNextDate(e.target.value)}
                                  />
                                </label>
                                <label style={{ display: "grid", gap: "5px", color: "#334155", fontSize: "13px" }}>
                                  <span>Follow-up instructions (optional)</span>
                                  <input
                                    style={INPUT}
                                    maxLength={500}
                                    value={newVisitFollowUpInstructions}
                                    onChange={(e) => setNewVisitFollowUpInstructions(e.target.value)}
                                  />
                                </label>
                              </>
                            )}
                          </div>

                          {/* Billing & Payment (Optional) */}
                          <div style={{ display: "grid", gap: "10px", paddingTop: "10px", borderTop: "1px dashed #cbd5e1" }}>
                            <div style={{ fontSize: "12px", fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                              Billing &amp; Payment (optional)
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "10px", alignItems: "end" }}>
                              {visits.length > 0 && (
                                <div style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                                  <span style={{ color: "#64748b" }}>Previous Outstanding</span>
                                  <div style={{ ...INPUT, background: "#f8fafc", color: prevOutstanding > 0 ? "#b45309" : "#334155", fontWeight: 600 }}>
                                    {formatInr(prevOutstanding)}
                                  </div>
                                </div>
                              )}
                              <label style={{ display: "grid", gap: "4px", color: "#334155", fontSize: "12px" }}>
                                <span>Current Visit Bill (₹)</span>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  placeholder="0"
                                  style={INPUT}
                                  value={newVisitBillAmount}
                                  onChange={(e) => setNewVisitBillAmount(e.target.value)}
                                />
                              </label>
                              {visits.length > 0 && (
                                <div style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                                  <span style={{ color: "#64748b" }}>Total Payable</span>
                                  <div style={{ ...INPUT, background: "#eef2ff", color: "#3730a3", fontWeight: 700 }}>
                                    {formatInr(newBilling.totalPayable)}
                                  </div>
                                </div>
                              )}
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px", alignItems: "end" }}>
                              <label style={{ display: "grid", gap: "4px", color: "#334155", fontSize: "12px" }}>
                                <span>Paid Amount Received Now (₹)</span>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  placeholder="Enter amount paid"
                                  style={{
                                    ...INPUT,
                                    ...(newIsOverpaid
                                      ? { borderColor: "#dc2626", backgroundColor: "#fef2f2", color: "#991b1b" }
                                      : {}),
                                  }}
                                  value={newVisitPaymentAmount}
                                  onChange={(e) => setNewVisitPaymentAmount(e.target.value)}
                                />
                                {newIsOverpaid && (
                                  <small style={{ color: "#dc2626", fontWeight: 600, fontSize: "11px" }}>
                                    Exceeds remaining unpaid balance of {formatInr(newBilling.totalPayable)} by {formatInr(newOverpaidBy)}.
                                  </small>
                                )}
                              </label>
                              <div style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                                <span style={{ color: "#64748b" }}>Remaining Unpaid</span>
                                <div
                                  style={{
                                    ...INPUT,
                                    background: newIsOverpaid ? "#fee2e2" : newBilling.balanceAmount > 0 ? "#fef3c7" : "#dcfce7",
                                    color: newIsOverpaid ? "#991b1b" : newBilling.balanceAmount > 0 ? "#92400e" : "#166534",
                                    fontWeight: 700,
                                  }}
                                >
                                  {formatInr(newBilling.balanceAmount)}
                                </div>
                              </div>
                              <label style={{ display: "grid", gap: "4px", color: "#334155", fontSize: "12px" }}>
                                <span>Payment Method</span>
                                <select
                                  style={INPUT}
                                  value={newVisitPaymentMethod}
                                  onChange={(e) => setNewVisitPaymentMethod(e.target.value as PaymentMethod)}
                                >
                                  {PAYMENT_METHODS.map((m) => (
                                    <option key={m} value={m}>{m}</option>
                                  ))}
                                </select>
                              </label>
                              <label style={{ display: "grid", gap: "4px", color: "#334155", fontSize: "12px" }}>
                                <span>Payment Note (optional)</span>
                                <input
                                  type="text"
                                  maxLength={200}
                                  placeholder="UPI ref / remark"
                                  style={INPUT}
                                  value={newVisitPaymentNote}
                                  onChange={(e) => setNewVisitPaymentNote(e.target.value)}
                                />
                              </label>
                            </div>
                          </div>
                        </>
                      )}

                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          style={SECONDARY_BUTTON}
                          onClick={() => {
                            setVisitFormOpen(false);
                            setReturnVisit(null);
                            resetNewVisitForm();
                          }}
                        >
                          Cancel
                        </button>
                        <button type="submit" disabled={visiting} style={PRIMARY_BUTTON}>
                          <Check size={15} /> {visiting ? "Saving…" : appointment ? "Check in & create visit" : "Save Visit"}
                        </button>
                      </div>
                    </form>
                  );
                })()}

                <div style={{ display: "grid", gap: "10px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                    <h3 style={{ margin: "4px 0 0", color: "#0f172a" }}>Visit history ({visits.length})</h3>
                  </div>
                  {visits.length === 0 ? (
                    <div style={{ ...PANEL, color: "#64748b" }}>No visits recorded for this patient yet.</div>
                  ) : (
                    <>
                      <div style={{ overflowX: "auto", border: "1px solid #cbd5e1", borderRadius: "8px", backgroundColor: "#ffffff" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
                          <thead>
                            <tr style={{ backgroundColor: "#5b46d9", color: "#ffffff", fontSize: "12px", fontWeight: 700 }}>
                              <th style={{ padding: "8px 10px", border: "1px solid #4c38c2", width: "52px", textAlign: "center" }}>S.No</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2" }}>Date</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2" }}>Type</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2" }}>Treatment</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2" }}>Note</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2" }}>Visit Status</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2" }}>Follow-up</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2", textAlign: "right" }}>Prev. Due</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2", textAlign: "right" }}>Visit Bill</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2", textAlign: "right" }}>Total Payable</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2", textAlign: "right" }}>Paid</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2", textAlign: "right" }}>Unpaid</th>
                              <th style={{ padding: "8px 12px", border: "1px solid #4c38c2" }}>Payment</th>
                            </tr>
                          </thead>
                          <tbody>
                            {visits.map((v, idx) => {
                              const vsColors =
                                v.visitStatus === "Completed"
                                  ? { bg: "#dcfce7", fg: "#166534" }
                                  : v.visitStatus === "In Consultation"
                                    ? { bg: "#dbeafe", fg: "#1e40af" }
                                    : v.visitStatus === "Cancelled"
                                      ? { bg: "#fee2e2", fg: "#991b1b" }
                                      : { bg: "#eeecfb", fg: "#5b46d9" };
                              const fuColors = !v.followUpRequired
                                ? { bg: "#f1f5f9", fg: "#64748b" }
                                : v.followUpStatus === "Visited"
                                  ? { bg: "#dcfce7", fg: "#166534" }
                                  : v.followUpStatus === "Missed"
                                    ? { bg: "#fee2e2", fg: "#991b1b" }
                                    : v.followUpStatus === "Cancelled"
                                      ? { bg: "#f1f5f9", fg: "#64748b" }
                                      : { bg: "#cffafe", fg: "#0e7490" };
                              const billing = computeBillingTotals({
                                previousOutstanding: Number(v.previousOutstanding) || 0,
                                billAmount: Number(v.billAmount) || 0,
                                paidAmount: Number(v.paidAmount) || 0,
                              });
                              const hasBilling =
                                typeof v.billAmount === "number" ||
                                typeof v.paidAmount === "number" ||
                                typeof v.previousOutstanding === "number";
                              const payStatusColors =
                                billing.paymentStatus === "Paid"
                                  ? { bg: "#dcfce7", fg: "#166534" }
                                  : billing.paymentStatus === "Partially Paid"
                                    ? { bg: "#fef3c7", fg: "#92400e" }
                                    : { bg: "#fee2e2", fg: "#991b1b" };
                              return (
                                <tr key={v.id} style={{ backgroundColor: "#ffffff" }}>
                                  <td style={{ padding: "8px 10px", border: "1px solid #cbd5e1", textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                                    {idx + 1}
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", whiteSpace: "nowrap" }}>
                                    {new Date(v.visitDate).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1" }}>
                                    <span style={{ fontWeight: 600 }}>{v.visitType}</span>
                                    {(v.appointmentCode || v.appointmentId) && (
                                      <div style={{ fontSize: "11px", color: "#5b46d9", marginTop: "2px" }}>
                                        Appt: {v.appointmentCode || v.appointmentId?.slice(0, 8)}
                                      </div>
                                    )}
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", fontWeight: 600 }}>
                                    {v.treatment}
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", color: "#475569" }}>
                                    {v.visitNotes || "—"}
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1" }}>
                                    <span
                                      style={{
                                        display: "inline-block",
                                        padding: "3px 10px",
                                        borderRadius: "9999px",
                                        fontSize: "12px",
                                        fontWeight: 600,
                                        backgroundColor: vsColors.bg,
                                        color: vsColors.fg,
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {v.visitStatus}
                                    </span>
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1" }}>
                                    <span
                                      style={{
                                        display: "inline-block",
                                        padding: "3px 10px",
                                        borderRadius: "9999px",
                                        fontSize: "12px",
                                        fontWeight: 600,
                                        backgroundColor: fuColors.bg,
                                        color: fuColors.fg,
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {v.followUpRequired
                                        ? `${v.followUpStatus || "Scheduled"}${v.nextVisitDate ? ` · ${v.nextVisitDate}` : ""}`
                                        : "Not required"}
                                    </span>
                                    {v.followUpRequired && v.followUpInstructions && (
                                      <div style={{ fontSize: "12px", color: "#475569", marginTop: "4px" }}>
                                        {v.followUpInstructions}
                                      </div>
                                    )}
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", textAlign: "right", whiteSpace: "nowrap", color: billing.previousOutstanding > 0 ? "#b45309" : "#64748b" }}>
                                    {hasBilling ? formatInr(billing.previousOutstanding) : "—"}
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", textAlign: "right", whiteSpace: "nowrap" }}>
                                    {hasBilling ? formatInr(billing.billAmount) : "—"}
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", textAlign: "right", whiteSpace: "nowrap", fontWeight: 600 }}>
                                    {hasBilling ? formatInr(billing.totalPayable) : "—"}
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", textAlign: "right", whiteSpace: "nowrap", color: "#166534" }}>
                                    {hasBilling ? formatInr(billing.paidAmount) : "—"}
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", textAlign: "right", whiteSpace: "nowrap", fontWeight: 700, color: billing.balanceAmount > 0 ? "#92400e" : "#166534" }}>
                                    {hasBilling ? formatInr(billing.balanceAmount) : "—"}
                                  </td>
                                  <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", whiteSpace: "nowrap" }}>
                                    {hasBilling ? (
                                      <div style={{ display: "grid", gap: "2px", justifyItems: "start" }}>
                                        <span
                                          style={{
                                            display: "inline-block",
                                            padding: "2px 8px",
                                            borderRadius: "9999px",
                                            fontSize: "11px",
                                            fontWeight: 700,
                                            backgroundColor: payStatusColors.bg,
                                            color: payStatusColors.fg,
                                          }}
                                        >
                                          {billing.paymentStatus}
                                        </span>
                                        {v.lastPaymentMethod && (
                                          <small style={{ fontSize: "11px", color: "#64748b" }}>
                                            {v.lastPaymentMethod}
                                          </small>
                                        )}
                                      </div>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            {(() => {
                              const totalBill = roundMoney(
                                visits.reduce((sum, v) => sum + (Number(v.billAmount) || 0), 0),
                              );
                              const totalPaid = roundMoney(
                                visits.reduce((sum, v) => sum + (Number(v.paidAmount) || 0), 0),
                              );
                              const totalDue = roundMoney(Math.max(0, totalBill - totalPaid));
                              return (
                                <tr style={{ backgroundColor: "#f8fafc", fontWeight: 700, color: "#0f172a" }}>
                                  <td
                                    colSpan={8}
                                    style={{
                                      padding: "10px 12px",
                                      border: "1px solid #cbd5e1",
                                      textAlign: "left",
                                    }}
                                  >
                                    Overall Account Summary
                                  </td>
                                  <td
                                    style={{
                                      padding: "10px 12px",
                                      border: "1px solid #cbd5e1",
                                      textAlign: "right",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {formatInr(totalBill)}
                                  </td>
                                  <td
                                    style={{
                                      padding: "10px 12px",
                                      border: "1px solid #cbd5e1",
                                      textAlign: "right",
                                      whiteSpace: "nowrap",
                                      color: "#64748b",
                                    }}
                                  >
                                    —
                                  </td>
                                  <td
                                    style={{
                                      padding: "10px 12px",
                                      border: "1px solid #cbd5e1",
                                      textAlign: "right",
                                      whiteSpace: "nowrap",
                                      color: "#166534",
                                    }}
                                  >
                                    {formatInr(totalPaid)}
                                  </td>
                                  <td
                                    style={{
                                      padding: "10px 12px",
                                      border: "1px solid #cbd5e1",
                                      textAlign: "right",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    <span
                                      style={{
                                        display: "inline-block",
                                        padding: "2px 8px",
                                        borderRadius: "9999px",
                                        fontSize: "12px",
                                        fontWeight: 700,
                                        backgroundColor: totalDue > 0 ? "#fef3c7" : "#dcfce7",
                                        color: totalDue > 0 ? "#92400e" : "#166534",
                                      }}
                                    >
                                      {totalDue > 0 ? formatInr(totalDue) : "Paid"}
                                    </span>
                                  </td>
                                  <td
                                    style={{
                                      padding: "10px 12px",
                                      border: "1px solid #cbd5e1",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {totalDue > 0 ? (totalPaid > 0 ? "Partially Paid" : "Unpaid") : totalBill > 0 ? "Paid" : "—"}
                                  </td>
                                </tr>
                              );
                            })()}
                          </tfoot>
                        </table>
                      </div>
                      {showVisitEditors &&
                        visits.map((visit) => (
                          <VisitCard
                            key={visit.id}
                            visit={visit}
                            user={user}
                            onUpdated={() => void openPatient(selectedPatient)}
                            onPaymentRecorded={(payment) => setActiveReceipt(payment)}
                            notify={inform}
                          />
                        ))}
                    </>
                  )}
                </div>

                {/* Payment History & Receipts */}
                <div style={{ display: "grid", gap: "10px", marginTop: "6px" }}>
                  <h3 style={{ margin: 0, color: "#0f172a" }}>
                    Payment History &amp; Receipts ({payments.length})
                  </h3>
                  {payments.length === 0 ? (
                    <div style={{ ...PANEL, color: "#64748b" }}>
                      No payments recorded for this patient yet.
                    </div>
                  ) : (
                    <div style={{ overflowX: "auto", border: "1px solid #cbd5e1", borderRadius: "8px", backgroundColor: "#ffffff" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
                        <thead>
                          <tr style={{ backgroundColor: "#0f172a", color: "#ffffff", fontSize: "12px", fontWeight: 700 }}>
                            <th style={{ padding: "8px 12px", border: "1px solid #334155" }}>Receipt ID</th>
                            <th style={{ padding: "8px 12px", border: "1px solid #334155" }}>Date</th>
                            <th style={{ padding: "8px 12px", border: "1px solid #334155" }}>Visit ID</th>
                            <th style={{ padding: "8px 12px", border: "1px solid #334155" }}>Treatment</th>
                            <th style={{ padding: "8px 12px", border: "1px solid #334155" }}>Method</th>
                            <th style={{ padding: "8px 12px", border: "1px solid #334155", textAlign: "right" }}>Amount Paid</th>
                            <th style={{ padding: "8px 12px", border: "1px solid #334155", textAlign: "right" }}>Unpaid After</th>
                            <th style={{ padding: "8px 12px", border: "1px solid #334155" }}>Recorded By</th>
                            <th style={{ padding: "8px 12px", border: "1px solid #334155" }}>Receipt</th>
                          </tr>
                        </thead>
                        <tbody>
                          {payments.map((p) => (
                            <tr key={p.id} style={{ backgroundColor: "#ffffff" }}>
                              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", fontWeight: 700, color: "#5b46d9", whiteSpace: "nowrap" }}>
                                {p.receiptNumber}
                              </td>
                              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", whiteSpace: "nowrap" }}>
                                {p.createdAt
                                  ? new Date(p.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
                                  : "—"}
                              </td>
                              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", whiteSpace: "nowrap" }}>
                                {p.visitCode || p.visitId}
                              </td>
                              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1" }}>
                                {p.treatment}
                              </td>
                              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", fontWeight: 600 }}>
                                {p.paymentMethod}
                              </td>
                              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", textAlign: "right", fontWeight: 700, color: "#166534", whiteSpace: "nowrap" }}>
                                {formatInr(p.amount)}
                              </td>
                              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", textAlign: "right", fontWeight: 600, color: p.remainingUnpaid > 0 ? "#92400e" : "#166534", whiteSpace: "nowrap" }}>
                                {formatInr(p.remainingUnpaid)}
                              </td>
                              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", color: "#475569" }}>
                                {p.recordedBy?.name || p.recordedBy?.email || "—"}
                              </td>
                              <td style={{ padding: "6px 10px", border: "1px solid #cbd5e1" }}>
                                <button
                                  type="button"
                                  onClick={() => setActiveReceipt(p)}
                                  style={{
                                    ...SECONDARY_BUTTON,
                                    padding: "5px 10px",
                                    fontSize: "12px",
                                    borderRadius: "6px",
                                  }}
                                >
                                  <Receipt size={13} /> Receipt
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {activeReceipt && (
                  <PaymentReceiptModal
                    payment={activeReceipt}
                    patientMobile={selectedPatient.mobileNumber}
                    onClose={() => setActiveReceipt(null)}
                  />
                )}
              </>
            )}
          </div>
        ) : showRegistration ? (
          <div style={{ display: "grid", gap: "12px" }}>
            <button type="button" style={{ ...SECONDARY_BUTTON, justifySelf: "start" }} onClick={() => setShowRegistration(false)}>
              <ArrowLeft size={15} /> Back to directory
            </button>
            <div style={{ ...PANEL }}>
              <strong>{appointment ? "Register patient and check in" : "Register new patient"}</strong>
              <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: "13px" }}>
                Search by mobile or Patient ID first. A matching mobile number cannot be registered twice.
              </p>
            </div>
            <PatientForm
              values={patientForm}
              saving={saving}
              submitLabel={appointment ? "Register & check in" : "Register patient"}
              onChange={setPatientForm}
              onSubmit={savePatient}
              onCancel={() => setShowRegistration(false)}
            />
          </div>
        ) : (
          <div style={{ display: "grid", gap: "12px" }}>
            {appointment && (
              <div style={{ ...PANEL, display: "flex", gap: "10px", alignItems: "flex-start", background: "#eef2ff", borderColor: "#c7d2fe" }}>
                <CalendarDays size={18} color="#4f46e5" />
                <div>
                  <strong>Appointment check-in</strong>
                  <div style={{ marginTop: "4px", color: "#475569", fontSize: "13px" }}>
                    {appointment.patientName} · {appointment.whatsappNumber} · {appointment.preferredDate} at {appointment.preferredTime || "Anytime"}
                  </div>
                  <div style={{ marginTop: "4px", color: "#475569", fontSize: "13px" }}>
                    Search for the existing patient or register a new profile before creating the visit.
                  </div>
                </div>
              </div>
            )}
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <label style={{ position: "relative", flex: "1 1 260px" }}>
                <Search size={16} style={{ position: "absolute", left: "12px", top: "12px", color: "#64748b" }} />
                <input
                  type="search"
                  placeholder="Search name, 10-digit mobile, or Patient ID"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setNextCursor(null);
                  }}
                  style={{ ...INPUT, paddingLeft: "36px" }}
                />
              </label>
              {!appointment && (
                <button type="button" style={PRIMARY_BUTTON} onClick={() => {
                  setPatientForm(EMPTY_FORM);
                  setShowRegistration(true);
                }}>
                  <Plus size={16} /> Register new patient
                </button>
              )}
              {appointment && (
                <button type="button" style={PRIMARY_BUTTON} onClick={() => setShowRegistration(true)}>
                  <UserPlus size={16} /> Register &amp; check in
                </button>
              )}
            </div>
            {loading ? (
              <div style={{ ...PANEL, color: "#64748b" }}>Loading patients…</div>
            ) : patients.length === 0 ? (
              <div style={{ ...PANEL, color: "#64748b" }}>No patient records found.</div>
            ) : (
              <div
                style={{
                  maxHeight: "340px",
                  overflow: "auto",
                  border: "1px solid #cbd5e1",
                  borderRadius: "8px",
                  backgroundColor: "#ffffff",
                }}
              >
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
                  <thead>
                    <tr
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 2,
                        backgroundColor: "#5b46d9",
                        color: "#ffffff",
                        fontSize: "12px",
                        fontWeight: 700,
                      }}
                    >
                      <th style={{ padding: "9px 10px", border: "1px solid #4c38c2", width: "52px", textAlign: "center" }}>S.No</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Patient ID</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Full Name</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Mobile</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Gender</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>DOB</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patients.map((patient, idx) => (
                      <tr
                        key={patient.id}
                        style={{ backgroundColor: "#ffffff" }}
                      >
                        <td style={{ padding: "8px 10px", border: "1px solid #cbd5e1", textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                          {idx + 1}
                        </td>
                        <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", fontWeight: 600, color: "#5b46d9", whiteSpace: "nowrap" }}>
                          {patient.patientCode}
                        </td>
                        <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", fontWeight: 600, color: "#0f172a" }}>
                          {patient.fullName}
                        </td>
                        <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", color: "#334155", whiteSpace: "nowrap" }}>
                          +91 {patient.mobileNumber}
                        </td>
                        <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", color: "#334155" }}>
                          {patient.gender || "—"}
                        </td>
                        <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", color: "#334155", whiteSpace: "nowrap" }}>
                          {patient.dateOfBirth || "—"}
                        </td>
                        <td style={{ padding: "6px 10px", border: "1px solid #cbd5e1" }}>
                          <button
                            type="button"
                            onClick={() => void openPatient(patient)}
                            style={{
                              ...(appointment ? PRIMARY_BUTTON : SECONDARY_BUTTON),
                              padding: "5px 10px",
                              fontSize: "12px",
                              borderRadius: "6px",
                            }}
                          >
                            {appointment ? (
                              <>
                                <Check size={12} /> Select
                              </>
                            ) : (
                              "Open"
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      )}

      {section === "followups" && (
        <div style={{ display: "grid", gap: "12px" }}>
          <div style={{ ...PANEL, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
            <div>
              <strong>Follow-up register</strong>
              <div style={{ marginTop: "4px", color: "#64748b", fontSize: "13px" }}>
                Overdue visits remain Scheduled until staff verifies and marks them Missed.
              </div>
            </div>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {(["All", "Today", "Upcoming", "Overdue / Missed"] as const).map((filter) => (
                <button key={filter} type="button" onClick={() => setFollowUpFilter(filter)} style={{
                  ...((followUpFilter === filter) ? PRIMARY_BUTTON : SECONDARY_BUTTON),
                  borderRadius: "999px",
                }}>{filter}</button>
              ))}
            </div>
          </div>
          {loading ? (
            <div style={{ ...PANEL, color: "#64748b" }}>Loading follow-ups…</div>
          ) : filteredFollowUps.length === 0 ? (
            <div style={{ ...PANEL, color: "#64748b" }}>No follow-ups in this view.</div>
          ) : filteredFollowUps.map((visit) => {
            const overdue = visit.followUpStatus === "Missed" ||
              (visit.followUpStatus === "Scheduled" && Boolean(visit.nextVisitDate) && visit.nextVisitDate! < indiaToday());
            return (
              <article key={visit.id} style={{ ...PANEL, display: "grid", gap: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                  <div>
                    <strong>{visit.patient?.fullName || "Patient record unavailable"}</strong>
                    <div className="visit-identifiers" style={{ marginTop: "4px", color: "#64748b", fontSize: "13px" }}>
                      <span>{visit.patient?.patientCode || visit.patientId}</span>
                      <i aria-hidden="true">|</i>
                      <span>{visit.patient?.mobileNumber ? `+91 ${visit.patient.mobileNumber}` : "No mobile"}</span>
                    </div>
                  </div>
                  <strong style={{ color: overdue ? "#b91c1c" : "#4f46e5" }}>
                    {visit.nextVisitDate} · {visit.followUpStatus}{overdue && visit.followUpStatus === "Scheduled" ? " (Overdue)" : ""}
                  </strong>
                </div>
                <div style={{ color: "#475569", fontSize: "13px" }}>
                  <strong>Follow-up for:</strong> {visit.treatment}
                  {visit.followUpInstructions && (
                    <>
                      <i className="visit-meta-divider" aria-hidden="true">|</i>
                      <span>{visit.followUpInstructions}</span>
                    </>
                  )}
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button type="button" style={SECONDARY_BUTTON} onClick={() => {
                    if (visit.patient) void openPatient(visit.patient);
                    else inform("The linked patient record could not be found.", false);
                  }}>Open patient profile</button>
                  <button type="button" style={PRIMARY_BUTTON} onClick={() => void recordReturnVisit(visit)}>
                    <FilePlus2 size={15} /> Record return visit
                  </button>
                  {visit.followUpStatus === "Scheduled" && overdue && (
                    <button type="button" style={{ ...SECONDARY_BUTTON, color: "#b91c1c" }} onClick={() => void markFollowUpMissed(visit)}>
                      Mark missed
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {section === "staff" && canManageStaff && (
        <div style={{ display: "grid", gap: "14px" }}>
          <form onSubmit={createStaff} style={{ ...PANEL, display: "grid", gap: "12px", maxWidth: "680px" }}>
            <div>
              <strong>Create receptionist account</strong>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "10px" }}>
              <label style={{ display: "grid", gap: "5px", color: "#334155", fontSize: "13px" }}>
                <span>Name</span>
                <input style={INPUT} maxLength={100} required value={staffName} onChange={(event) => setStaffName(event.target.value)} />
              </label>
              <label style={{ display: "grid", gap: "5px", color: "#334155", fontSize: "13px" }}>
                <span>Email</span>
                <input style={INPUT} type="email" required value={staffEmail} onChange={(event) => setStaffEmail(event.target.value)} />
              </label>
            </div>
            <button type="submit" disabled={staffLoading} style={{ ...PRIMARY_BUTTON, justifySelf: "start" }}>
              <UserPlus size={15} /> {staffLoading ? "Creating…" : "Create receptionist"}
            </button>
          </form>
          <div style={{ display: "grid", gap: "8px" }}>
            <h3 style={{ margin: "4px 0 0", color: "#0f172a" }}>Receptionist accounts</h3>
            {staffLoading ? (
              <div style={{ ...PANEL, color: "#64748b" }}>Loading staff…</div>
            ) : staff.length === 0 ? (
              <div style={{ ...PANEL, color: "#64748b" }}>No receptionist accounts yet.</div>
            ) : staff.map((member) => (
              <article key={member.id} style={{ ...PANEL, display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <div>
                  <strong>{member.name}</strong>
                  <div style={{ marginTop: "5px", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", color: "#64748b", fontSize: "13px" }}>
                    <span>{member.email}</span>
                    <span
                      className={`staff-status-pill ${member.active ? "is-active" : "is-disabled"}`}
                    >
                      {member.active ? "Active" : "Access disabled"}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "7px", flexWrap: "wrap" }}>
                  <button type="button" style={SECONDARY_BUTTON} onClick={() => void sendResetEmail(member.email)}>
                    Send password setup email
                  </button>
                  <button type="button" disabled={staffLoading} style={{
                    ...SECONDARY_BUTTON,
                    color: member.active ? "#b91c1c" : "#166534",
                  }} onClick={() => void toggleStaff(member)}>
                    {member.active ? "Disable access" : "Enable access"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
