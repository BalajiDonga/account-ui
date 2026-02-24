export const paymentStatuses = [
  "CREATED",
  "AUTHORIZED",
  "CAPTURED",
  "FAILED",
  "CANCELLED",
] as const;

export type PaymentStatus = (typeof paymentStatuses)[number];

export type Payment = {
  id: number;
  referenceId: string;
  description: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt?: string;
};
