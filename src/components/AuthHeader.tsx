import type { FC } from "react";

export type AuthHeaderProps = {
  authenticated: boolean;
  authenticating: boolean;
  onLogout: () => Promise<void> | void;
  tooltip?: string | null;
};

export const AuthHeader: FC<AuthHeaderProps> = ({
  authenticated,
  authenticating,
  onLogout,
  tooltip,
}) => {
  if (!authenticated) {
    return (
      <header>
        <div className="auth-actions compact" />
      </header>
    );
  }

  return (
    <header>
      <div className="auth-actions compact">
        <button
          type="button"
          className="ghost-button"
          onClick={onLogout}
          disabled={authenticating}
          title={tooltip ?? undefined}
        >
          {authenticating ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </header>
  );
};
