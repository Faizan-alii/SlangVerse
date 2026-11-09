import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { TranslatorPanel } from "./TranslatorPanel";

const typeAndSubmit = (text: string) => {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: /^Translate/ }));
};

describe("TranslatorPanel + preprocessing engine", () => {
  it("shows the real preprocessing output for the full Translator page", () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("BROOO!! No Cap, THAT outfit is FIRE!!!");

    const panel = screen.getByRole("region", { name: "Text preprocessing" });
    expect(within(panel).getByText("Success")).toBeTruthy();
    expect(within(panel).getByText("brooo no cap that outfit is fire")).toBeTruthy();

    const tokenList = within(panel).getByRole("list", { name: "Tokens" });
    expect(within(tokenList).getAllByRole("listitem").map((li) => li.textContent?.replace(/^\d+/, ""))).toEqual(["brooo", "no", "cap", "that", "outfit", "is", "fire"]);
    expect(within(panel).getByText("Unique tokens").nextElementSibling?.textContent).toBe("7");
  });

  it("highlights the exact original text and lists token positions", () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("Bro, No Cap!");
    const panel = screen.getByRole("region", { name: "Text preprocessing" });
    const marks = Array.from(panel.querySelectorAll("mark")).map((m) => m.textContent);
    expect(marks).toEqual(["Bro", "No", "Cap"]); // original capitalisation preserved
    expect(within(panel).getByText("[5, 7)")).toBeTruthy();
  });

  it("handles empty input gracefully", () => {
    render(<TranslatorPanel variant="full" />);
    fireEvent.click(screen.getByRole("button", { name: /^Translate/ }));
    const panel = screen.getByRole("region", { name: "Text preprocessing" });
    expect(within(panel).getByText("Empty input")).toBeTruthy();
    expect(within(panel).getByText("Input is empty or contains only whitespace.")).toBeTruthy();
  });

  it("shows warnings returned by the engine", () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("😭😭");
    expect(screen.getByText(/No word tokens were found/)).toBeTruthy();
  });

  it("clears the preprocessing panel when the text is edited or cleared", () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("no cap");
    expect(screen.queryByRole("region", { name: "Text preprocessing" })).not.toBeNull();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "no cap!" } });
    expect(screen.queryByRole("region", { name: "Text preprocessing" })).toBeNull();
  });

  it("keeps the existing sample translation working", async () => {
    render(<TranslatorPanel variant="full" />);
    typeAndSubmit("no cap that outfit is fire");
    // The result swaps in through AnimatePresence (mode="wait"), so it appears after the exit animation.
    expect(await screen.findByText("Honestly, that outfit is amazing!")).toBeTruthy();
  });

  it("leaves the compact home preview unchanged (no preprocessing panel)", () => {
    render(<TranslatorPanel variant="compact" />);
    typeAndSubmit("No cap");
    expect(screen.queryByRole("region", { name: "Text preprocessing" })).toBeNull();
  });
});
