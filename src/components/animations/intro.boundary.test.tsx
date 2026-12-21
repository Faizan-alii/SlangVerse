import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppRoutes } from "../../App";

// The intro component itself fails while rendering: the website must still appear.
vi.mock("./CinematicIntro", () => ({
  CinematicIntro: () => {
    throw new Error("intro exploded");
  },
}));

afterEach(() => cleanup());

describe("an intro that crashes", () => {
  it("never hides the homepage", async () => {
    window.matchMedia = ((query: string) => ({ matches: false, media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("heading", { level: 1, name: /Speak Internet/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Start Translating" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Skip intro" })).toBeNull();
    spy.mockRestore();
  });
});
