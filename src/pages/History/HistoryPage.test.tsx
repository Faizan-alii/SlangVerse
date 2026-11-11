import { beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import HistoryPage from "./HistoryPage";
import { createHistoryStore, HISTORY_KEY, type HistoryStore } from "../../history";
import { setHistoryStoreForTests } from "../../hooks/useSearchHistory";

let tick = 0;
let n = 0;
const newStore = (): HistoryStore =>
  createHistoryStore(window.localStorage, { now: () => new Date(Date.UTC(2026, 4, 5, 9, tick++, 30)), createId: () => `id-${++n}`, eventTarget: null });

function seed(store: HistoryStore) {
  store.add({ originalText: "No cap, bro!", translatedText: "No lie, friend!", detectedSlang: ["no cap", "bro"], status: "translated" });
  store.add({ originalText: "I am studying today", translatedText: "I am studying today", status: "no_slang_found" });
  store.add({ originalText: "That is fire", translatedText: "That is amazing", detectedSlang: ["fire"], status: "translated" });
}

const renderPage = () =>
  render(
    <MemoryRouter>
      <HistoryPage />
    </MemoryRouter>,
  );
const cards = () => [...screen.getByRole("list", { name: "Searches" }).querySelectorAll<HTMLElement>("[data-history-id]")];

beforeEach(() => {
  tick = 0;
  n = 0;
});

describe("search history page", () => {
  it("shows an empty state when there are no searches", () => {
    setHistoryStoreForTests(newStore());
    renderPage();
    expect(screen.getByTestId("history-empty").textContent).toMatch(/No searches yet/);
    expect(screen.getByRole("link", { name: "Open the Translator" }).getAttribute("href")).toBe("/translator");
    expect((screen.getByRole("button", { name: "Clear all" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("lists searches newest first with text, translation, detected slang, time and status", () => {
    const store = newStore();
    seed(store);
    setHistoryStoreForTests(store);
    renderPage();
    const items = cards();
    expect(items).toHaveLength(3);
    expect(within(items[0]!).getByTestId("history-original").textContent).toBe("That is fire");
    expect(within(items[2]!).getByTestId("history-original").textContent).toBe("No cap, bro!");
    expect(within(items[2]!).getByTestId("history-translation").textContent).toBe("No lie, friend!");
    expect(within(within(items[2]!).getByRole("list", { name: "Detected slang" })).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["no cap", "bro"]);
    expect(within(items[1]!).getByText("No slang found")).toBeTruthy();
    expect(within(items[0]!).getByText("Translated")).toBeTruthy();
    const time = items[0]!.querySelector("time")!;
    expect(time.getAttribute("datetime")).toBe("2026-05-05T09:02:30.000Z");
    expect(time.textContent!.length).toBeGreaterThan(5);
    expect(screen.getByTestId("history-count").textContent).toMatch(/3 searches saved/);
  });

  it("opens a previous search in the Translator without saving it again", () => {
    const store = newStore();
    seed(store);
    setHistoryStoreForTests(store);
    renderPage();
    const open = within(cards()[2]!).getByRole("link", { name: "Open" });
    expect(open.getAttribute("href")).toBe(`/translator?q=${encodeURIComponent("No cap, bro!")}&from=history`);
  });

  it("deletes one search", () => {
    const store = newStore();
    seed(store);
    setHistoryStoreForTests(store);
    renderPage();
    fireEvent.click(within(cards()[1]!).getByRole("button", { name: /^Delete search: I am studying/ }));
    expect(cards().map((c) => within(c).getByTestId("history-original").textContent)).toEqual(["That is fire", "No cap, bro!"]);
    expect(JSON.parse(window.localStorage.getItem(HISTORY_KEY)!).items).toHaveLength(2);
  });

  it("clear all asks for confirmation first: cancelling keeps everything", () => {
    const store = newStore();
    seed(store);
    setHistoryStoreForTests(store);
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog.textContent).toMatch(/all 3 saved searches/);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(cards()).toHaveLength(3);
  });

  it("clear all deletes everything once confirmed, and the empty state appears", () => {
    const store = newStore();
    seed(store);
    setHistoryStoreForTests(store);
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Clear all" }));
    expect(screen.getByTestId("history-empty")).toBeTruthy();
    expect(JSON.parse(window.localStorage.getItem(HISTORY_KEY)!).items).toEqual([]);
  });

  it("filters by text, translation or slang, with its own empty state", () => {
    const store = newStore();
    seed(store);
    setHistoryStoreForTests(store);
    renderPage();
    fireEvent.change(screen.getByLabelText("Filter your searches"), { target: { value: "amazing" } });
    expect(cards()).toHaveLength(1);
    expect(screen.getByTestId("history-count").textContent).toMatch(/1 of 3 searches shown/);
    fireEvent.change(screen.getByLabelText("Filter your searches"), { target: { value: "zzzz" } });
    expect(screen.getByTestId("history-empty").textContent).toMatch(/No searches match/);
    fireEvent.change(screen.getByLabelText("Filter your searches"), { target: { value: "" } });
    expect(cards()).toHaveLength(3);
  });

  it("stays after a refresh: a new store and page read the same saved history", () => {
    seed(newStore());
    cleanup();
    setHistoryStoreForTests(newStore()); // a refresh builds a new store from storage
    renderPage();
    expect(cards()).toHaveLength(3);
  });

  it("tells the user when the browser will not save", () => {
    const failing = createHistoryStore({ getItem: () => null, setItem: () => { const e = new Error("full"); e.name = "QuotaExceededError"; throw e; }, removeItem: () => undefined }, { eventTarget: null });
    failing.add({ originalText: "x", status: "translated" });
    setHistoryStoreForTests(failing);
    renderPage();
    expect(screen.getByRole("alert").textContent).toMatch(/storage is full/);
    expect(cards()).toHaveLength(1);
  });

  it("states the retention limit", () => {
    setHistoryStoreForTests(newStore());
    renderPage();
    expect(screen.getByTestId("history-count").textContent).toMatch(/keeps your latest 100/);
  });
});
