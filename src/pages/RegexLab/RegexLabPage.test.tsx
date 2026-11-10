import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import RegexLabPage from "./RegexLabPage";
import { fixtureFiles } from "../../test/fixtures";

vi.mock("../../services/slang/slangRepository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/slang/slangRepository")>();
  // Built lazily (the imported fixture is not available while vi.mock is hoisted) and cached.
  let dictionary: ReturnType<typeof actual.createDictionary> | undefined;
  return { ...actual, loadDictionary: () => Promise.resolve((dictionary ??= actual.createDictionary(fixtureFiles))) };
});

const renderLab = () =>
  render(
    <MemoryRouter>
      <RegexLabPage />
    </MemoryRouter>,
  );

async function runSentence(text: string) {
  const box = await screen.findByRole("textbox");
  const button = screen.getByRole("button", { name: "Run Regex" }) as HTMLButtonElement;
  await vi.waitFor(() => expect(button.disabled).toBe(false));
  fireEvent.change(box, { target: { value: text } });
  fireEvent.click(button);
}

const value = (scope: HTMLElement, label: string) => within(scope).getByText(label).nextElementSibling?.textContent;

describe("Regex Lab", () => {
  it("shows real statistics and a real generated pattern", async () => {
    renderLab();
    const stats = await screen.findByLabelText("Registry statistics");
    expect(value(stats, "Dictionary entries")).toBe("8");
    expect(Number(value(stats, "Patterns"))).toBeGreaterThanOrEqual(8);
    expect(value(stats, "Invalid patterns")).toBe("0");
    expect(await screen.findByText(/no\\s\+cap/)).toBeTruthy();
  });

  it("runs the regexes and shows status, matches, counts and the raw match table", async () => {
    renderLab();
    await runSentence("No cap, rizz!");
    const result = await screen.findByRole("region", { name: "Result" });
    expect(await within(result).findByText("Match found")).toBeTruthy();
    expect(value(result, "Matches")).toBe("2");
    expect(value(result, "Tokens read")).toBe("3");
    expect(within(result).getByRole("list", { name: "Recognized slang" })).toBeTruthy();
    expect(within(result).getAllByRole("link").length).toBeGreaterThanOrEqual(2); // entry links

    const raw = screen.getByRole("region", { name: "Raw matches" });
    const rows = within(raw).getAllByRole("row").slice(1);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(within(rows[0]!).getAllByRole("cell")[2]!.textContent).toBe("No cap");
  });

  it("shows No match without inventing results", async () => {
    renderLab();
    await runSentence("I am going to university.");
    const result = await screen.findByRole("region", { name: "Result" });
    expect(await within(result).findByText("No match")).toBeTruthy();
    expect(value(result, "Matches")).toBe("0");
    expect(within(result).queryByRole("list", { name: "Recognized slang" })).toBeNull();
  });

  it("shows Empty input for blank text", async () => {
    renderLab();
    await runSentence("   ");
    const result = await screen.findByRole("region", { name: "Result" });
    expect(await within(result).findByText("Empty input")).toBeTruthy();
  });

  it("changes the overlap policy and re-runs", async () => {
    renderLab();
    await runSentence("No cap");
    const all = screen.getByRole("button", { name: "All matches" });
    fireEvent.click(all);
    expect(all.getAttribute("aria-pressed")).toBe("true");
    const result = await screen.findByRole("region", { name: "Result" });
    expect(value(result, "Matches")).toBeTruthy();
  });
});
