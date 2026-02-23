"use client";

import {
  ChangeEvent,
  FormEvent,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";

const paymentStatuses = [
  "CREATED",
  "AUTHORIZED",
  "CAPTURED",
  "FAILED",
  "CANCELLED",
] as const;

type PaymentStatus = (typeof paymentStatuses)[number];

type Payment = {
  id: number;
  referenceId: string;
  description: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt?: string;
};

type CreatePaymentForm = {
  description: string;
  amount: string;
  currency: string;
};

type Alert = {
  type: "success" | "error";
  text: string;
} | null;

const emptyForm: CreatePaymentForm = {
  description: "",
  amount: "",
  currency: "USD",
};

const buildErrorMessage = (status: number) =>
  `Request failed with status ${status}. Please try again.`;

async function extractError(response: Response) {
  const raw = await response.text();
  if (!raw) {
    return buildErrorMessage(response.status);
  }

  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "string") {
      return parsed;
    }

    if (parsed?.message) {
      return parsed.message;
    }

    return JSON.stringify(parsed);
  } catch {
    return raw;
  }
}

function toNumber(value: string) {
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function formatAmount(amount: number, currency: string) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) {
    return `${amount} ${currency}`;
  }

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
    }).format(numeric);
  } catch {
    return `${numeric.toFixed(2)} ${currency}`;
  }
}

function Dashboard() {
  const searchParams = useSearchParams();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<CreatePaymentForm>({ ...emptyForm });
  const [alert, setAlert] = useState<Alert>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [authenticating, setAuthenticating] = useState(false);
  const [scopes, setScopes] = useState<string[]>([]);
  const [statusSelections, setStatusSelections] = useState<
    Record<number, PaymentStatus>
  >({});
  const [statusSubmitting, setStatusSubmitting] = useState<Record<number, boolean>>({});
  const [statusTooltip, setStatusTooltip] = useState<string | null>(null);

  const canRead = authenticated && scopes.includes("payments.read");
  const canWrite = authenticated && scopes.includes("payments.write");

  const fetchSession = useCallback(async () => {
    setSessionLoading(true);
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      if (!response.ok) {
        throw new Error("Unable to verify session");
      }
      const data = (await response.json()) as {
        authenticated: boolean;
        expiresAt: number | null;
        scopes?: string[];
      };
      setAuthenticated(Boolean(data.authenticated));
      setScopes(Array.isArray(data.scopes) ? data.scopes : []);
    } catch {
      setAuthenticated(false);
      setScopes([]);
    } finally {
      setSessionLoading(false);
    }
  }, []);

  const loadPayments = useCallback(async () => {
    if (!canRead) {
      setPayments([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/payments", { cache: "no-store" });
      if (response.status === 401) {
        await fetchSession();
        setPayments([]);
        setAlert({
          type: "error",
          text: "Session expired. Please sign in again.",
        });
        return;
      }
      if (!response.ok) {
        throw new Error(await extractError(response));
      }
      const data = (await response.json()) as Payment[];
      setPayments(data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to load payments.";
      setAlert({ type: "error", text: message });
    } finally {
      setLoading(false);
    }
  }, [canRead, fetchSession]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  useEffect(() => {
    if (!sessionLoading) {
      loadPayments();
    }
  }, [loadPayments, sessionLoading]);

  useEffect(() => {
    const authStatus = searchParams.get("auth");
    if (!authStatus) {
      return;
    }
    const message = searchParams.get("message");
    if (authStatus === "success") {
      setStatusTooltip("Connected to your account.");
      setAlert(null);
    } else if (authStatus === "logged-out") {
      setAlert({ type: "success", text: "You have been logged out." });
    } else {
      setAlert({
        type: "error",
        text: message ?? "Authentication failed. Please try again.",
      });
    }

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("auth");
      url.searchParams.delete("message");
      window.history.replaceState(null, document.title, url.toString());
    }
  }, [searchParams]);

  useEffect(() => {
    if (!authenticated) {
      setStatusTooltip(null);
    }
  }, [authenticated]);

  const resetForm = useCallback(() => {
    setForm({ ...emptyForm });
  }, []);

  const handleLoginRedirect = () => {
    if (typeof window !== "undefined") {
      window.location.href = "/auth/login";
    }
  };

  const handleLogout = useCallback(async () => {
    setAlert(null);
    setAuthenticating(true);
    try {
      const response = await fetch("/auth/logout", { method: "POST" });
      if (!response.ok) {
        throw new Error("Logout failed");
      }
      await fetchSession();
      setPayments([]);
      resetForm();
      setStatusSelections({});
      setAlert({ type: "success", text: "Logged out." });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to log out.";
      setAlert({ type: "error", text: message });
    } finally {
      setAuthenticating(false);
    }
  }, [fetchSession, resetForm]);

  const handleInputChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  };

  const handleCurrencyBlur = () => {
    setForm((previous) => ({
      ...previous,
      currency: previous.currency.trim().toUpperCase(),
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setAlert(null);

    if (!authenticated) {
      setAlert({ type: "error", text: "Please sign in to create payments." });
      setSubmitting(false);
      return;
    }

    if (!canWrite) {
      setAlert({
        type: "error",
        text: "Your session is read-only. Request the payments.write scope to create payments.",
      });
      setSubmitting(false);
      return;
    }

    const description = form.description.trim();
    const amountValue = toNumber(form.amount);
    const currency = form.currency.trim().toUpperCase();

    if (!description) {
      setAlert({ type: "error", text: "Description is required." });
      setSubmitting(false);
      return;
    }

    if (amountValue === null || amountValue <= 0) {
      setAlert({ type: "error", text: "Enter a valid amount greater than zero." });
      setSubmitting(false);
      return;
    }

    if (!currency || currency.length !== 3) {
      setAlert({
        type: "error",
        text: "Currency must be a 3-letter ISO code.",
      });
      setSubmitting(false);
      return;
    }

    const payload = {
      description,
      amount: amountValue,
      currency,
    };

    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(await extractError(response));
      }

      await loadPayments();
      resetForm();
      setAlert({ type: "success", text: "Payment created successfully." });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to create the payment.";
      setAlert({ type: "error", text: message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusSelection = (paymentId: number, status: PaymentStatus) => {
    setStatusSelections((previous) => ({ ...previous, [paymentId]: status }));
  };

  const handleStatusUpdate = async (payment: Payment) => {
    if (!authenticated) {
      setAlert({ type: "error", text: "Please sign in to update payments." });
      return;
    }

    if (!canWrite) {
      setAlert({
        type: "error",
        text: "Updating a payment requires the payments.write scope.",
      });
      return;
    }

    const nextStatus = statusSelections[payment.id] ?? payment.status;
    if (nextStatus === payment.status) {
      setAlert({ type: "error", text: "Select a different status first." });
      return;
    }

    setStatusSubmitting((previous) => ({ ...previous, [payment.id]: true }));
    setAlert(null);
    try {
      const response = await fetch(`/api/payments/${payment.id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) {
        throw new Error(await extractError(response));
      }
      await loadPayments();
      setAlert({ type: "success", text: "Payment status updated." });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to update the payment status.";
      setAlert({ type: "error", text: message });
    } finally {
      setStatusSubmitting((previous) => ({ ...previous, [payment.id]: false }));
    }
  };

  const statusOptions = useMemo(
    () => paymentStatuses.map((status) => ({ value: status, label: status })),
    []
  );

  return (
    <main className="page">
      <div className="content">
        <header>
          {authenticated && (
            <div className="auth-actions compact">
              <button
                type="button"
                className="ghost-button"
                onClick={handleLogout}
                disabled={authenticating}
                title={statusTooltip ?? undefined}
              >
                {authenticating ? "Signing out..." : "Sign out"}
              </button>
            </div>
          )}
        </header>

        {alert && (
          <div className={`alert ${alert.type}`} role="status">
            {alert.text}
          </div>
        )}

        {sessionLoading ? (
          <section className="card">
            <p>Checking login status...</p>
          </section>
        ) : !authenticated ? (
          <section className="card">
            <div className="section-heading">
              <h2>Sign in to manage payments</h2>
            </div>
            <p className="muted">
              Access the latest payments, create new transactions, and keep every
              status in sync once you're signed in.
            </p>
            <button
              type="button"
              className="primary"
              onClick={handleLoginRedirect}
              disabled={sessionLoading}
            >
              Sign in
            </button>
          </section>
        ) : (
          <>
            <section className="card">
              <div className="section-heading">
                <h2>Create payment</h2>
              </div>
              <form className="form" onSubmit={handleSubmit}>
                <div className="form-grid">
                  <label className="span-2">
                    <span>Description *</span>
                    <textarea
                      name="description"
                      value={form.description}
                      onChange={handleInputChange}
                      placeholder="Summer campaign media buy"
                      rows={3}
                      required
                    />
                  </label>
                  <label>
                    <span>Amount *</span>
                    <input
                      name="amount"
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.amount}
                      onChange={handleInputChange}
                      placeholder="500.00"
                      required
                    />
                  </label>
                  <label>
                    <span>Currency *</span>
                    <input
                      name="currency"
                      value={form.currency}
                      onChange={handleInputChange}
                      onBlur={handleCurrencyBlur}
                      placeholder="USD"
                      maxLength={3}
                      required
                    />
                  </label>
                </div>
                {!canWrite ? (
                  <p className="muted info-text">
                    Your token only includes <code>payments.read</code>. Request the
                    <code>payments.write</code> scope to create or update payments.
                  </p>
                ) : null}
                <button
                  type="submit"
                  className="primary"
                  disabled={submitting || !canWrite}
                >
                  {!canWrite
                    ? "Request payments.write access"
                    : submitting
                      ? "Creating payment..."
                      : "Create payment"}
                </button>
              </form>
            </section>

            <section className="card">
              <div className="section-heading">
                <h2>Recent payments</h2>
                <button type="button" className="text" onClick={loadPayments}>
                  Refresh
                </button>
              </div>

              {!canRead ? (
                <p>
                  Your session does not include the <code>payments.read</code> scope.
                  Ask an administrator to grant it so you can browse payments.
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
                    const selectedStatus =
                      statusSelections[payment.id] ?? payment.status;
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
                        <td>
                          {formatAmount(Number(payment.amount), payment.currency)}
                        </td>
                        <td>
                          <span className={`pill ${payment.status === "FAILED" || payment.status === "CANCELLED" ? "muted" : "success"}`}>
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
                              handleStatusSelection(
                                payment.id,
                                event.target.value as PaymentStatus
                              )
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
                            onClick={() => handleStatusUpdate(payment)}
                            disabled={disableUpdate}
                            title={
                              !canWrite
                                ? "payments.write scope required"
                                : undefined
                            }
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
      </>
    )}
      </div>
    </main>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <Dashboard />
    </Suspense>
  );
}
