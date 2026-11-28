import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "@/components/status-badge";
import { ChangeIndicator } from "@/components/change-indicator";
import { EmptyState, ErrorState, NoConnectionState } from "@/components/states";

describe("StatusBadge", () => {
  it("labels live data as CANLI", () => {
    render(<StatusBadge status="live" />);
    expect(screen.getByLabelText(/^CANLI/)).toBeInTheDocument();
  });

  it("labels demo data as DEMO so it is never mistaken for live", () => {
    render(<StatusBadge status="demo" />);
    expect(screen.getByText("DEMO")).toBeInTheDocument();
    expect(screen.queryByText("CANLI")).toBeNull();
  });

  it("shows the delay in minutes for delayed quotes", () => {
    render(<StatusBadge status="delayed" delaySeconds={180} />);
    expect(screen.getByText("GECİKMELİ (3 dk)")).toBeInTheDocument();
  });

  it("uses a red stale marker after two minutes", () => {
    render(<StatusBadge status="stale" ageMs={150_000} />);
    const badge = screen.getByText("BAYAT");
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain("badge-stale");
  });

  it("surfaces the no-connection state", () => {
    render(<StatusBadge status="no_connection" />);
    expect(screen.getByText("BAĞLANTI YOK")).toBeInTheDocument();
  });
});

describe("ChangeIndicator", () => {
  it("renders a down arrow and negative tone for a fall", () => {
    render(<ChangeIndicator pct={-1.25} locale="tr" />);
    expect(screen.getByText("-%1,25")).toBeInTheDocument();
    expect(screen.getByText("▼")).toBeInTheDocument();
  });

  it("renders an up arrow for a rise", () => {
    render(<ChangeIndicator pct={0.5} locale="tr" />);
    expect(screen.getByText("+%0,50")).toBeInTheDocument();
    expect(screen.getByText("▲")).toBeInTheDocument();
  });

  it("renders a dash for a missing value", () => {
    render(<ChangeIndicator pct={null} locale="tr" />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});

describe("shared state components", () => {
  it("renders an empty state with title and description", () => {
    render(<EmptyState title="Kayıt yok" description="Liste boş." />);
    expect(screen.getByText("Kayıt yok")).toBeInTheDocument();
    expect(screen.getByText("Liste boş.")).toBeInTheDocument();
  });

  it("renders an error state with a retry button", () => {
    render(<ErrorState onRetry={() => undefined} />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tekrar dene/ })).toBeInTheDocument();
  });

  it("renders the no-connection state", () => {
    render(<NoConnectionState />);
    expect(screen.getByText("BAĞLANTI YOK")).toBeInTheDocument();
  });
});
