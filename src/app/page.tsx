"use client";

import { Suspense } from "react";

import { AlertBanner } from "@/components/AlertBanner";
import { AuthHeader } from "@/components/AuthHeader";
import { CreatePaymentForm } from "@/components/CreatePaymentForm";
import { PaymentsTable } from "@/components/PaymentsTable";
import { SignInCard } from "@/components/SignInCard";
import { usePaymentsDashboard } from "@/hooks/usePaymentsDashboard";

function Dashboard() {
  const {
    payments,
    loading,
    submitting,
    form,
    alert,
    sessionLoading,
    authenticated,
    authenticating,
    canRead,
    canWrite,
    statusOptions,
    statusSelections,
    statusSubmitting,
    statusTooltip,
    handleLoginRedirect,
    handleLogout,
    handleInputChange,
    handleCurrencyBlur,
    handleSubmit,
    handleStatusSelection,
    handleStatusUpdate,
    loadPayments,
  } = usePaymentsDashboard();

  return (
    <main className="page">
      <div className="content">
        <AuthHeader
          authenticated={authenticated}
          authenticating={authenticating}
          onLogout={handleLogout}
          tooltip={statusTooltip}
        />

        <AlertBanner alert={alert} />

        {sessionLoading ? (
          <section className="card">
            <p>Checking login status...</p>
          </section>
        ) : !authenticated ? (
          <SignInCard onSignIn={handleLoginRedirect} disabled={sessionLoading} />
        ) : (
          <>
            <CreatePaymentForm
              form={form}
              submitting={submitting}
              canWrite={canWrite}
              onSubmit={handleSubmit}
              onChange={handleInputChange}
              onCurrencyBlur={handleCurrencyBlur}
            />

            <PaymentsTable
              payments={payments}
              loading={loading}
              canRead={canRead}
              canWrite={canWrite}
              statusOptions={statusOptions}
              statusSelections={statusSelections}
              statusSubmitting={statusSubmitting}
              onStatusChange={handleStatusSelection}
              onStatusUpdate={handleStatusUpdate}
              onRefresh={loadPayments}
            />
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
