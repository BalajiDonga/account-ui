"use client";

import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";

import { paymentStatuses, type Payment, type PaymentStatus } from "@/types/payments";

const emptyForm = {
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

export type CreatePaymentFormState = typeof emptyForm;

export type AlertMessage = {
  type: "success" | "error";
  text: string;
} | null;

export type StatusOption = {
  value: PaymentStatus;
  label: PaymentStatus;
};

export function usePaymentsDashboard() {
  const searchParams = useSearchParams();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<CreatePaymentFormState>({ ...emptyForm });
  const [alert, setAlert] = useState<AlertMessage>(null);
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

  const handleLoginRedirect = useCallback(() => {
    if (typeof window !== "undefined") {
      window.location.href = "/auth/login";
    }
  }, []);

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
    setStatusSelections((previous) => ({
      ...previous,
      [paymentId]: status,
    }));
  };

  const handleStatusUpdate = async (payment: Payment) => {
    if (!authenticated) {
      setAlert({ type: "error", text: "Please sign in to update the payment." });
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

  const statusOptions: StatusOption[] = useMemo(
    () => paymentStatuses.map((status) => ({ value: status, label: status })),
    []
  );

  return {
    payments,
    loading,
    submitting,
    form,
    alert,
    sessionLoading,
    authenticated,
    authenticating,
    scopes,
    statusSelections,
    statusSubmitting,
    statusOptions,
    canRead,
    canWrite,
    statusTooltip,
    handleLoginRedirect,
    handleLogout,
    handleInputChange,
    handleCurrencyBlur,
    handleSubmit,
    handleStatusSelection,
    handleStatusUpdate,
    loadPayments,
  };
}
