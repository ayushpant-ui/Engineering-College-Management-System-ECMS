export const PHONE_PATTERN = /^\d{10}$/;

// ── Symbol numbers: the exam year followed by a 4-digit sequence, e.g. 20270001 ──
// Change both functions together if your college uses another format.
const SYMBOL_PREFIX_LENGTH = 4;

export const formatSymbolNumber = (year: number, sequence: number) =>
  `${year}${String(sequence).padStart(4, "0")}`;

export function symbolSequence(symbol: string | null) {
  if (!symbol) return 0;
  const n = Number(symbol.slice(SYMBOL_PREFIX_LENGTH));
  return Number.isFinite(n) ? n : 0;
}

export const roundMoney = (amount: number) => Math.round(amount * 100) / 100;

// What a student or admin sees about payment, derived from the payment attempts
export type PaymentState = "PAID" | "PENDING" | "UNPAID";

export function paymentState(payments: { status: string; verifiedAt: Date | null; createdAt: Date }[]) {
  const complete = payments.find((p) => p.status === "COMPLETE");
  if (complete) return { status: "PAID" as PaymentState, paidAt: complete.verifiedAt ?? complete.createdAt };

  // A payment that is waiting for the gateway, or needs an admin's review
  const waiting = payments.some((p) => p.status === "PENDING" || p.status === "REVIEW_REQUIRED");
  return { status: (waiting ? "PENDING" : "UNPAID") as PaymentState, paidAt: null };
}