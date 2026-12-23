export const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ["Paid", "Unpaid", "Partially Paid"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value * 100) / 100);
}

export function computePaymentStatus(
  totalPayable: number,
  paidAmount: number,
): PaymentStatus {
  const total = roundMoney(totalPayable);
  const paid = roundMoney(paidAmount);
  if (total <= 0) return paid > 0 ? "Paid" : "Unpaid";
  if (paid >= total) return "Paid";
  if (paid > 0) return "Partially Paid";
  return "Unpaid";
}

export function computeBillingTotals(params: {
  previousOutstanding: number;
  billAmount: number;
  paidAmount: number;
}) {
  const previousOutstanding = roundMoney(params.previousOutstanding);
  const billAmount = roundMoney(params.billAmount);
  const paidAmount = roundMoney(params.paidAmount);
  const totalPayable = roundMoney(previousOutstanding + billAmount);
  const balanceAmount = roundMoney(Math.max(0, totalPayable - paidAmount));
  const paymentStatus = computePaymentStatus(totalPayable, paidAmount);
  return {
    previousOutstanding,
    billAmount,
    totalPayable,
    paidAmount,
    balanceAmount,
    paymentStatus,
  };
}

export function formatInr(amount: number): string {
  const rounded = roundMoney(amount);
  return `₹${rounded.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
  })}`;
}

export type PaymentRecord = {
  id: string;
  receiptNumber: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  visitId: string;
  visitCode: string;
  treatment: string;
  amount: number;
  paymentMethod: PaymentMethod;
  previousOutstanding: number;
  currentVisitBill: number;
  totalPayable: number;
  totalPaidBefore: number;
  totalPaidAfter: number;
  remainingUnpaid: number;
  paymentStatus: PaymentStatus;
  note?: string;
  recordedBy?: {
    uid?: string;
    name?: string;
    email?: string;
    role?: string;
  };
  createdAt: string | null;
};
