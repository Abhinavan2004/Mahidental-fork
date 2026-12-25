"use client";

import { Printer, X } from "lucide-react";
import { CLINIC_INFO } from "@/lib/clinicInfo";
import { formatInr, type PaymentRecord } from "@/lib/billing";

export function PaymentReceiptModal({
  payment,
  patientMobile,
  onClose,
}: {
  payment: PaymentRecord;
  patientMobile?: string;
  onClose: () => void;
}) {
  const statusStyle =
    payment.paymentStatus === "Paid"
      ? { background: "#dcfce7", color: "#166534", border: "1px solid #86efac" }
      : payment.paymentStatus === "Partially Paid"
        ? { background: "#fef3c7", color: "#92400e", border: "1px solid #fcd34d" }
        : { background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5" };

  return (
    <div
      className="receipt-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="receipt-modal receipt-print-area" style={{ position: "relative" }}>
        <button
          type="button"
          className="no-print"
          aria-label="Close receipt"
          onClick={onClose}
          style={{
            position: "absolute",
            top: "12px",
            right: "12px",
            width: "30px",
            height: "30px",
            borderRadius: "8px",
            border: "1px solid #e2e8f0",
            background: "#f8fafc",
            color: "#475569",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <X size={16} />
        </button>
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "12px",
            borderBottom: "2px solid #5b46d9",
            paddingBottom: "14px",
            paddingRight: "42px",
            marginBottom: "16px",
          }}
        >
          <div style={{ display: "grid", gap: "3px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <img
                src="/mahi-logo.png?v=2"
                alt=""
                width={28}
                height={28}
                style={{ borderRadius: "50%" }}
              />
              <h2
                id="receipt-modal-title"
                style={{ margin: 0, fontSize: "20px", fontWeight: 700, color: "#0f172a" }}
              >
                {CLINIC_INFO.name}
              </h2>
            </div>
            <div style={{ fontSize: "12px", color: "#475569" }}>
              {CLINIC_INFO.category} · {CLINIC_INFO.doctor.name} ({CLINIC_INFO.doctor.qualification})
            </div>
            <div style={{ fontSize: "11px", color: "#64748b", maxWidth: "360px", lineHeight: 1.4 }}>
              {CLINIC_INFO.address}
            </div>
            <div style={{ fontSize: "11px", color: "#64748b" }}>
              Ph: {CLINIC_INFO.phones.join(" / ")}
            </div>
          </div>
          <div style={{ textAlign: "right", display: "grid", gap: "6px" }}>
            <span
              style={{
                display: "inline-block",
                padding: "4px 10px",
                borderRadius: "6px",
                background: "#eeecfb",
                color: "#4c38c2",
                fontWeight: 700,
                fontSize: "12px",
                whiteSpace: "nowrap",
              }}
            >
              PAYMENT RECEIPT
            </span>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>
              {payment.receiptNumber}
            </div>
            <div style={{ fontSize: "11px", color: "#64748b" }}>
              {payment.createdAt
                ? new Date(payment.createdAt).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : "—"}
            </div>
          </div>
        </div>

        {/* Patient & Visit Details */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "10px 16px",
            fontSize: "13px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "10px",
            padding: "12px 14px",
            marginBottom: "16px",
          }}
        >
          <div>
            <div style={{ fontSize: "11px", color: "#64748b" }}>Patient Name</div>
            <div style={{ fontWeight: 600 }}>{payment.patientName || "—"}</div>
          </div>
          <div>
            <div style={{ fontSize: "11px", color: "#64748b" }}>Patient ID</div>
            <div style={{ fontWeight: 600, color: "#5b46d9" }}>{payment.patientCode || "—"}</div>
          </div>
          <div>
            <div style={{ fontSize: "11px", color: "#64748b" }}>Visit ID</div>
            <div style={{ fontWeight: 600 }}>{payment.visitCode || payment.visitId}</div>
          </div>
          <div>
            <div style={{ fontSize: "11px", color: "#64748b" }}>Treatment</div>
            <div style={{ fontWeight: 600 }}>{payment.treatment || "—"}</div>
          </div>
          <div>
            <div style={{ fontSize: "11px", color: "#64748b" }}>Payment Method</div>
            <div style={{ fontWeight: 600 }}>{payment.paymentMethod}</div>
          </div>
          <div>
            <div style={{ fontSize: "11px", color: "#64748b" }}>Mobile</div>
            <div style={{ fontWeight: 600 }}>{patientMobile ? `+91 ${patientMobile}` : "—"}</div>
          </div>
        </div>

        {/* Billing Breakdown */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "13px",
            marginBottom: "16px",
          }}
        >
          <tbody>
            <tr>
              <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", color: "#475569" }}>
                Previous Outstanding Amount
              </td>
              <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", textAlign: "right", fontWeight: 600 }}>
                {formatInr(payment.previousOutstanding)}
              </td>
            </tr>
            <tr>
              <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", color: "#475569" }}>
                Current Visit Bill Amount
              </td>
              <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", textAlign: "right", fontWeight: 600 }}>
                {formatInr(payment.currentVisitBill)}
              </td>
            </tr>
            <tr style={{ background: "#f8fafc" }}>
              <td style={{ padding: "9px 10px", borderBottom: "1px solid #cbd5e1", fontWeight: 700 }}>
                Total Payable Amount
              </td>
              <td style={{ padding: "9px 10px", borderBottom: "1px solid #cbd5e1", textAlign: "right", fontWeight: 700 }}>
                {formatInr(payment.totalPayable)}
              </td>
            </tr>
            {payment.totalPaidBefore > 0 && (
              <tr>
                <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", color: "#475569" }}>
                  Previously Paid (on this visit)
                </td>
                <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", textAlign: "right", color: "#475569" }}>
                  {formatInr(payment.totalPaidBefore)}
                </td>
              </tr>
            )}
            <tr style={{ background: "#f0fdf4" }}>
              <td style={{ padding: "10px", borderBottom: "1px solid #86efac", fontWeight: 700, color: "#166534" }}>
                Amount Paid Now ({payment.paymentMethod})
              </td>
              <td style={{ padding: "10px", borderBottom: "1px solid #86efac", textAlign: "right", fontWeight: 700, fontSize: "15px", color: "#166534" }}>
                {formatInr(payment.amount)}
              </td>
            </tr>
            <tr>
              <td style={{ padding: "9px 10px", fontWeight: 700, color: payment.remainingUnpaid > 0 ? "#92400e" : "#166534" }}>
                Remaining Unpaid Balance
              </td>
              <td style={{ padding: "9px 10px", textAlign: "right", fontWeight: 700, color: payment.remainingUnpaid > 0 ? "#92400e" : "#166534" }}>
                {formatInr(payment.remainingUnpaid)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Footer Meta */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            paddingTop: "10px",
            borderTop: "1px dashed #cbd5e1",
            fontSize: "12px",
            color: "#64748b",
          }}
        >
          <div style={{ display: "grid", gap: "2px" }}>
            <div>
              Recorded by: <strong>{payment.recordedBy?.name || payment.recordedBy?.email || "Clinic Staff"}</strong>
            </div>
            {payment.note && <div>Note: {payment.note}</div>}
          </div>
          <span
            style={{
              ...statusStyle,
              padding: "4px 12px",
              borderRadius: "9999px",
              fontWeight: 700,
              fontSize: "12px",
            }}
          >
            {payment.paymentStatus}
          </span>
        </div>

        <p style={{ margin: "14px 0 0", fontSize: "11px", color: "#94a3b8", textAlign: "center" }}>
          Thank you for visiting {CLINIC_INFO.name}. This is a computer-generated payment receipt.
        </p>

        {/* Actions (hidden when printing) */}
        <div
          className="receipt-no-print"
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "8px",
            marginTop: "18px",
          }}
        >
          <button
            type="button"
            onClick={() => window.print()}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 16px",
              borderRadius: "9px",
              border: 0,
              background: "#5b46d9",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Printer size={15} /> Print / Save PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 16px",
              borderRadius: "9px",
              border: "1px solid #b91c1c",
              background: "#dc2626",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
