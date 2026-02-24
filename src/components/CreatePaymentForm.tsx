import type { FC, FormEvent, ChangeEvent } from "react";

import type { CreatePaymentFormState } from "@/hooks/usePaymentsDashboard";

export type CreatePaymentFormProps = {
  form: CreatePaymentFormState;
  submitting: boolean;
  canWrite: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onCurrencyBlur: () => void;
};

export const CreatePaymentForm: FC<CreatePaymentFormProps> = ({
  form,
  submitting,
  canWrite,
  onSubmit,
  onChange,
  onCurrencyBlur,
}) => (
  <section className="card">
    <div className="section-heading">
      <h2>Create payment</h2>
    </div>
    <form className="form" onSubmit={onSubmit}>
      <div className="form-grid">
        <label className="span-2">
          <span>Description *</span>
          <textarea
            name="description"
            value={form.description}
            onChange={onChange}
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
            onChange={onChange}
            placeholder="500.00"
            required
          />
        </label>
        <label>
          <span>Currency *</span>
          <input
            name="currency"
            value={form.currency}
            onChange={onChange}
            onBlur={onCurrencyBlur}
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
      <button type="submit" className="primary" disabled={submitting || !canWrite}>
        {!canWrite ? "Request payments.write access" : submitting ? "Creating payment..." : "Create payment"}
      </button>
    </form>
  </section>
);
