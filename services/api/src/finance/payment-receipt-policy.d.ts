export type PaymentReceiptInput = {
  receiptId: string; paymentId: string; accountReference: string; receiptNumber: string;
  amountMinor: number; currency: string; settlementStatus: "settled"; settlementVerified: true;
  settledAt: string; issuedAt: string; providerReference: string; idempotencyKey: string;
};
export type PaymentReceipt = Readonly<Omit<PaymentReceiptInput, "settlementVerified"> & { schemaVersion: 1 }>;
export function createPaymentReceipt(input: PaymentReceiptInput): PaymentReceipt;
