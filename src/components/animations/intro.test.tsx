import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppRoutes } from "../../App";
import { IntroProvider } from "./IntroProvider";
import { useIntro } from "./introContext";

vi.setConfig({ testTimeout: 30_000 });

function motion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({ matches: query.includes("prefers-reduced-motion") ? reduce : false, media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
}

function Probe() {
  const { phase, played } = useIntro();
  return <p data-testid="probe">{`${phase}|${played}`}</p>;
}
const probe = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <IntroProvider>
        <Probe />
      </IntroProvider>
    </MemoryRouter>,
  );

const skipButton = () => screen.queryByRole("button", { name: "Skip intro" });

beforeEach(() => vi.spyOn(console, "warn").mockImplementation(() => undefined));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("when the intro plays", () => {
  it("every load of Home plays it", () => {
    motion(false);
    probe("/");
    expect(screen.getByTestId("probe").textContent).toBe("intro|true");
  });

  it("an inner route, or reduced motion, plays none", () => {
    motion(false);
    probe("/dictionary");
    expect(screen.getByTestId("probe").textContent).toBe("done|false");
    cleanup();
    motion(true);
    probe("/");
    expect(screen.getByTestId("probe").textContent).toBe("done|false");
  });
});

describe("intro on the real Home page", () => {
  const renderHome = (path = "/") =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>,
    );

  it("shows the overlay and the skip button, and Skip leaves a normal page", async () => {
    motion(false);
    renderHome();
    const skip = await screen.findByRole("button", { name: "Skip intro" });
    fireEvent.click(skip);
    await waitFor(() => expect(skipButton()).toBeNull());
    expect(screen.getByRole("heading", { level: 1, name: /Speak Internet/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Start Translating" })).toBeTruthy();
  });

  it("any key ends it, and navigating away and back inside the app never replays it", async () => {
    motion(false);
    renderHome();
    await screen.findByRole("button", { name: "Skip intro" });
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(skipButton()).toBeNull());
    fireEvent.click(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Dictionary" }));
    await screen.findByRole("heading", { level: 1, name: "Dictionary" }, { timeout: 20_000 });
    fireEvent.click(screen.getAllByRole("link", { name: /Home/ })[0]!);
    await screen.findByRole("heading", { level: 1, name: /Speak Internet/ });
    expect(skipButton()).toBeNull();
  });

  it("opening an inner route directly shows no intro, and going Home from there does not start one", async () => {
    motion(false);
    renderHome("/about");
    await screen.findByRole("heading", { level: 1, name: "About" }, { timeout: 20_000 });
    expect(skipButton()).toBeNull();
    fireEvent.click(screen.getAllByRole("link", { name: /Home/ })[0]!);
    await screen.findByRole("heading", { level: 1, name: /Speak Internet/ });
    expect(skipButton()).toBeNull();
  });

  it("reduced motion: no overlay, and the page is complete at once", async () => {
    motion(true);
    renderHome();
    await screen.findByRole("heading", { level: 1, name: /Speak Internet/ });
    expect(skipButton()).toBeNull();
    expect(screen.getByRole("link", { name: "Start Translating" })).toBeTruthy();
  });
});
