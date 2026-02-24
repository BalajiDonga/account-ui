import type { FC } from "react";

import type { StatusOption } from "@/hooks/usePaymentsDashboard";
import type { Payment, PaymentStatus } from "@/types/payments";
import { formatAmount } from "@/lib/currency";

export type PaymentsTableProps = {
  payments: Payment[];
  loading: boolean;
  canRead: boolean;
  canWrite: boolean;
  statusOptions: StatusOption[];
  statusSelections: Record<number, PaymentStatus>;
  statusSubmitting: Record<number, boolean>;
  onStatusChange: (paymentId: number, status: PaymentStatus) => void;
  onStatusUpdate: (payment: Payment) => void;
  onRefresh: () => void;
};

export const PaymentsTable: FC<PaymentsTableProps> = ({
  payments,
  loading,
  canRead,
  canWrite,
  statusOptions,
  statusSelections,
  statusSubmitting,
  onStatusChange,
  onStatusUpdate,
  onRefresh,
}) => (
  <section className="card">
    <div className="section-heading">
      <h2>Recent payments</h2>
      <button type="button" className="text" onClick={onRefresh}>
        Refresh
      </button>
    </div>

    {!canRead ? (
      <p>
        Your session does not include the <code>payments.read</code> scope. Ask an
        administrator to grant it so you can browse payments.
      </p>
    ) : loading ? (
      <p>Loading payments...</p>
    ) : payments.length === 0 ? (
      <p>No payments captured yet. Use the form above to add one.</p>
    ) : (
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Reference</th>
              <th>Description</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Created</th>
              <th aria-label="actions"></th>
            </tr>
          </thead>
          <tbody>
            {payments.map((payment) => {
              const selectedStatus = statusSelections[payment.id] ?? payment.status;
              const isSubmitting = statusSubmitting[payment.id];
              const disableUpdate =
                !canWrite || selectedStatus === payment.status || Boolean(isSubmitting);

              return (
                <tr key={payment.id}>
                  <td>
                    <div className="reference-id">{payment.referenceId}</div>
                  </td>
                  <td>
                    <p className="muted">{payment.description}</p>
                  </td>
                  <td>{formatAmount(Number(payment.amount), payment.currency)}</td>
                  <td>
                    <span
                      className={`pill ${
                        payment.status === "FAILED" || payment.status === "CANCELLED"
                          ? "muted"
                          : "success"
                      }`}
                    >
                      {payment.status}
                    </span>
                  </td>
                  <td>
                    {payment.createdAt
                      ? new Date(payment.createdAt).toLocaleString()
                      : "—"}
                  </td>
                  <td className="actions">
                    <select
                      value={selectedStatus}
                      onChange={(event) =>
                        onStatusChange(payment.id, event.target.value as PaymentStatus)
                      }
                      disabled={!canWrite}
                    >
                      {statusOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onStatusUpdate(payment)}
                      disabled={disableUpdate}
                      title={!canWrite ? "payments.write scope required" : undefined}
                    >
                      {isSubmitting ? "Updating..." : "Update"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    )}
  </section>
);
