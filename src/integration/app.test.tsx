import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppRoutes } from "../App";
import { createDictionary } from "../services/slang/slangRepository";
import { realFiles, realVerification } from "../test/fixtures";
import { HISTORY_KEY } from "../history";
import { QUIZ_SESSION_KEY } from "../quiz";

vi.setConfig({ testTimeout: 60_000 });

vi.mock("../services/slang/slangRepository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/slang/slangRepository")>();
  let dictionary: ReturnType<typeof actual.createDictionary> | undefined;
  return { ...actual, loadDictionary: async () => (dictionary ??= actual.createDictionary((await import("../test/fixtures")).realFiles, (await import("../test/fixtures")).realVerification)) };
});

const dictionary = createDictionary(realFiles, realVerification);

/** Reduced motion: no intro overlay and no animated waits, so these tests exercise the app, not the animation. */
function useReducedMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({ matches: reduce && query.includes("prefers-reduced-motion"), media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
}

const renderApp = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );

let errors: unknown[][] = [];
beforeEach(() => {
  useReducedMotion(true);
  errors = [];
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => void errors.push(args));
  vi.spyOn(console, "warn").mockImplementation((...args: unknown[]) => void errors.push(args));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const nav = () => within(screen.getByRole("navigation", { name: "Main" }));

const ROUTES: Array<[string, RegExp]> = [
  ["/", /Speak Internet/],
  ["/translator", /^Translator$/],
  ["/dictionary", /^Dictionary$/],
  ["/dictionary/rizz", /^rizz$/],
  ["/dfa-lab", /Interactive DFA Visualizer/],
  ["/regex-lab", /^Regex Lab$/],
  ["/quiz", /Slang Quiz/],
  ["/history", /Search history/],
  ["/about", /^About$/],
  ["/not-a-page", /This page is not it/],
  ["/dictionary/not-an-entry", /Term not found/],
];

describe("every route renders and is accessible", () => {
  it.each(ROUTES)("%s", async (path, heading) => {
    renderApp(path);
    const h1 = await screen.findByRole("heading", { level: 1, name: heading }, { timeout: 20_000 });
    expect(h1).toBeTruthy();

    // Exactly one page title, and the standard landmarks.
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
    expect(screen.getByRole("contentinfo")).toBeTruthy();

    // Every button and link has an accessible name; every form control has a label.
    for (const el of [...document.querySelectorAll("button, a[href]")]) {
      const name = (el.getAttribute("aria-label") ?? el.getAttribute("aria-labelledby") ?? el.textContent ?? "").trim();
      expect(name.length, `${path}: <${el.tagName.toLowerCase()}> ${el.outerHTML.slice(0, 80)} has no accessible name`).toBeGreaterThan(0);
    }
    for (const el of document.querySelectorAll("input:not([type=hidden]), textarea, select")) {
      const id = el.getAttribute("id");
      const labelled = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || (id && document.querySelector(`label[for="${id}"]`)) || el.closest("label");
      expect(!!labelled, `${path}: ${el.outerHTML.slice(0, 80)} has no label`).toBe(true);
    }

    // No duplicate ids, and every aria reference points at something that exists.
    const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i), `${path}: duplicate ids`).toEqual([]);
    for (const el of document.querySelectorAll("[aria-labelledby], [aria-describedby]")) {
      for (const attr of ["aria-labelledby", "aria-describedby"]) {
        for (const ref of (el.getAttribute(attr) ?? "").split(/\s+/).filter(Boolean)) expect(document.getElementById(ref), `${path}: ${attr}="${ref}" has no target`).not.toBeNull();
      }
    }
    // No positive tabindex (it breaks the natural keyboard order).
    expect([...document.querySelectorAll("[tabindex]")].filter((e) => Number(e.getAttribute("tabindex")) > 0)).toEqual([]);

    // No React warnings (keys, invalid DOM nesting, act) and no errors were logged.
    // (The test itself forces reduced motion, which makes Motion print an advisory; that line is not an app problem.)
    const output = errors.filter((e) => !String(e[0]).includes("Reduced Motion enabled"));
    expect(output, `${path}: console output`).toEqual([]);
  });
});

describe("navigation", () => {
  it("every navigation link leads to a page that renders", async () => {
    renderApp("/about");
    await screen.findByRole("heading", { level: 1, name: "About" });
    const links = nav().getAllByRole("link").filter((a) => a.getAttribute("href") !== "/");
    expect(links.map((a) => a.textContent)).toEqual(expect.arrayContaining(["Translator", "Dictionary", "DFA Lab", "Regex Lab", "Quiz", "History", "About"]));
    expect(new Set(links.map((a) => a.getAttribute("href"))).size).toBeGreaterThanOrEqual(7);
    // The Home link and the logo lead to the same page.
    expect(nav().getAllByRole("link", { name: /Home|SlangVerse home/ }).every((a) => a.getAttribute("href") === "/")).toBe(true);
  });

  it("every internal link in the code points at a real route", () => {
    const files = import.meta.glob(["/src/pages/**/*.tsx", "/src/components/**/*.tsx", "/src/data/siteContent.ts", "!/src/**/*.test.tsx"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const known = [/^\/$/, /^\/translator$/, /^\/dictionary$/, /^\/dictionary\/[^/]+$/, /^\/dfa-lab$/, /^\/regex-lab$/, /^\/quiz$/, /^\/history$/, /^\/about$/];
    const found = new Set<string>();
    for (const code of Object.values(files)) {
      for (const m of code.matchAll(/\bto=["']([^"']+)["']|\bto: "(\/[^"]*)"|href=["'](\/[^"']*)["']/g)) found.add((m[1] ?? m[2] ?? m[3])!.split(/[?#]/)[0]!);
    }
    const external = [...found].filter((p) => p.startsWith("/") && !known.some((re) => re.test(p)));
    expect(found.size).toBeGreaterThanOrEqual(8);
    expect(external).toEqual([]);
  });
});

describe("complete workflow: home → translator → history → dictionary", () => {
  it("translates a sentence, saves it, reopens it from the history and checks the meaning in the dictionary", async () => {
    renderApp("/");
    await screen.findByRole("heading", { level: 1, name: /Speak Internet/ });

    // 1–2. Open the translator from the navigation.
    fireEvent.click(nav().getByRole("link", { name: "Translator" }));
    await screen.findByRole("heading", { level: 1, name: "Translator" }, { timeout: 20_000 });

    // 3–7. Type a sentence and translate it with the real engines.
    const input = "No cap, rizz! That outfit is fire.";
    fireEvent.change(screen.getByRole("textbox"), { target: { value: input } });
    fireEvent.click(screen.getByRole("button", { name: /^Translate/ }));
    const translated = await screen.findByTestId("translated-text", undefined, { timeout: 20_000 });
    expect(translated.textContent).toBe("No lie, charm! That outfit is amazing.");
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe(input); // the original is untouched
    const cards = within(screen.getByRole("list", { name: "Detected slang" })).getAllByRole("listitem");
    expect(cards.map((c) => c.textContent)).toEqual(expect.arrayContaining([expect.stringContaining("DFA + Regex")]));
    expect(screen.getByRole("region", { name: "Slang recognised by the DFA" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Slang found by the Regex engine" })).toBeTruthy();

    // 8. The search was saved.
    const saved = JSON.parse(window.localStorage.getItem(HISTORY_KEY)!).items;
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ originalText: input, translatedText: "No lie, charm! That outfit is amazing.", status: "translated", detectedSlang: ["no cap", "rizz", "fire"] });

    // 9. Open it from the history.
    fireEvent.click(nav().getByRole("link", { name: "History" }));
    await screen.findByRole("heading", { level: 1, name: "Search history" }, { timeout: 20_000 });
    const item = await screen.findByTestId("history-original");
    expect(item.textContent).toBe(input);
    fireEvent.click(screen.getByRole("link", { name: "Open" }));
    expect((await screen.findByTestId("translated-text", undefined, { timeout: 20_000 })).textContent).toBe("No lie, charm! That outfit is amazing.");
    expect(JSON.parse(window.localStorage.getItem(HISTORY_KEY)!).items).toHaveLength(1); // opening does not add a copy

    // 10. Look the slang up in the dictionary and compare the meaning with the translation's source.
    fireEvent.click(nav().getByRole("link", { name: "Dictionary" }));
    await screen.findByRole("heading", { level: 1, name: "Dictionary" }, { timeout: 20_000 });
    fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "rizz" } });
    await screen.findAllByRole("link", { name: /^rizz/ }, { timeout: 20_000 });
    fireEvent.click(screen.getAllByRole("link", { name: /^rizz/ }).find((a) => a.getAttribute("href") === "/dictionary/rizz")!);
    await screen.findByRole("heading", { level: 1, name: "rizz" }, { timeout: 20_000 });
    expect(screen.getAllByText(dictionary.byId.get("rizz")!.meaning).length).toBeGreaterThan(0);
  });
});

describe("complete workflow: quiz and DFA visualizer", () => {
  it("runs a quiz from the navigation to a scored result", async () => {
    renderApp("/");
    await screen.findByRole("heading", { level: 1, name: /Speak Internet/ });
    fireEvent.click(nav().getByRole("link", { name: "Quiz" }));
    fireEvent.click(await screen.findByRole("button", { name: /Start Quiz/ }, { timeout: 60_000 }));
    await screen.findByRole("progressbar", { name: "Quiz progress" });
    const session = JSON.parse(window.localStorage.getItem(QUIZ_SESSION_KEY)!);
    expect(session.questionIds).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: "Submit Quiz" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit anyway" }));
    expect(screen.getByTestId("score").textContent).toBe("0 / 10");
    expect(screen.getByTestId("percentage").textContent).toBe("Accuracy: 0%");
  });

  it("opens the DFA visualizer, runs an exact input and reaches the accepting state", async () => {
    renderApp("/");
    await screen.findByRole("heading", { level: 1, name: /Speak Internet/ });
    fireEvent.click(nav().getByRole("link", { name: "DFA Lab" }));
    await screen.findByRole("heading", { level: 1, name: /Interactive DFA Visualizer/ }, { timeout: 20_000 });
    fireEvent.click(await screen.findByRole("radio", { name: /^no cap/ }, { timeout: 20_000 }));
    fireEvent.click(screen.getByRole("radio", { name: /Exact tokens/ }));
    fireEvent.change(screen.getByLabelText(/^Input tokens/), { target: { value: "no cap" } });
    fireEvent.click(screen.getByRole("button", { name: "Step" }));
    fireEvent.click(screen.getByRole("button", { name: "Step" }));
    expect(screen.getByTestId("current-state").textContent).toBe("q2");
    expect(within(screen.getByTestId("final-result")).getByText("Accepted")).toBeTruthy();
  });
});

describe("storage failures never crash the app", () => {
  it("opens every storage-backed page when localStorage is unreadable or corrupt", async () => {
    window.localStorage.setItem(HISTORY_KEY, "{broken");
    window.localStorage.setItem(QUIZ_SESSION_KEY, "[1,2");
    window.localStorage.setItem("slangverse_quiz_recent_v1", "nope");
    for (const path of ["/history", "/quiz", "/translator"]) {
      const { unmount } = renderApp(path);
      await waitFor(() => expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1), { timeout: 60_000 });
      if (path === "/quiz") await screen.findByRole("button", { name: /Start Quiz/ }, { timeout: 60_000 });
      unmount();
    }
  });
});
