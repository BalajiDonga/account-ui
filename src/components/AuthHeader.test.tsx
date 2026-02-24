import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AuthHeader } from "./AuthHeader";

describe("AuthHeader", () => {
  it("renders nothing actionable when not authenticated", () => {
    render(
      <AuthHeader authenticated={false} authenticating={false} onLogout={vi.fn()} />
    );

    expect(screen.queryByRole("button", { name: /sign out/i })).toBeNull();
  });

  it("shows a sign out button when authenticated", () => {
    const onLogout = vi.fn();
    render(
      <AuthHeader
        authenticated
        authenticating={false}
        onLogout={onLogout}
        tooltip="Signed in"
      />
    );

    const button = screen.getByRole("button", { name: /sign out/i });
    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute("title", "Signed in");
  });
});
