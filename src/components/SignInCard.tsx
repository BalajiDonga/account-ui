import type { FC } from "react";

export type SignInCardProps = {
  onSignIn: () => void;
  disabled?: boolean;
};

export const SignInCard: FC<SignInCardProps> = ({ onSignIn, disabled }) => (
  <section className="card">
    <div className="section-heading">
      <h2>Sign in to manage payments</h2>
    </div>
    <p className="muted">
      Access the latest payments, create new transactions, and keep every status in
      sync once you&apos;re signed in.
    </p>
    <button type="button" className="primary" onClick={onSignIn} disabled={disabled}>
      Sign in
    </button>
  </section>
);
