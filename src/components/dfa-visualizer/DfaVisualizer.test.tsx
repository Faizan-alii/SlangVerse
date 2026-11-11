import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { DfaVisualizer } from "./DfaVisualizer";
import { createDictionary } from "../../services/slang/slangRepository";
import { realFiles, realVerification } from "../../test/fixtures";

const dictionary = createDictionary(realFiles, realVerification);
const getExpression = (id: string) => {
  const e = dictionary.byId.get(id);
  return e ? { id: e.id, term: e.term, meaning: e.meaning } : undefined;
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const setup = () => render(<DfaVisualizer getExpression={getExpression} />);
const radio = (name: RegExp | string) => screen.getByRole("radio", { name });
const diagram = () => screen.getByTestId("dfa-diagram");
const type = (text: string) => fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const current = () => screen.getByTestId("current-state").textContent;

/** Selects the exact-tokens DFA for "no cap". */
function selectNoCapExact() {
  fireEvent.click(radio(/^no cap/));
  fireEvent.click(radio(/Exact tokens/));
}

describe("selection", () => {
  it("offers the supported expressions that are in the dictionary, with their meanings", () => {
    setup();
    for (const term of ["rizz", "sus", "no cap", "lowkey", "delulu", "let him cook", "main character energy"]) expect(radio(new RegExp(`^${term}`))).toBeTruthy();
    expect(within(radio(/^rizz/)).getByText(/Charm/)).toBeTruthy();
  });

  it("lists the three automata and says which are token-level and which character-level", () => {
    setup();
    expect(radio(/Sentence scanner/).textContent).toMatch(/Token-level · Phase 04/);
    expect(radio(/Exact tokens/).textContent).toMatch(/Token-level · educational/);
    expect(radio(/Exact letters/).textContent).toMatch(/Character-level/);
  });

  it("disables the letter-level automaton for multi-word expressions, with the reason", () => {
    setup();
    fireEvent.click(radio(/^no cap/));
    const letters = radio(/Exact letters/) as HTMLButtonElement;
    expect(letters.disabled).toBe(true);
    expect(letters.textContent).toMatch(/single words/);
  });

  it("updates the diagram, table, information and explanation together when another DFA is chosen", () => {
    setup();
    expect(diagram().dataset.model).toBe("rizz:token-scanner");
    fireEvent.click(radio(/^no cap/));
    expect(diagram().dataset.model).toBe("no-cap:token-scanner");
    expect(screen.getByText("DFA for “no cap”")).toBeTruthy();
    expect(screen.getByTestId("transition-table").querySelectorAll("tbody tr")).toHaveLength(9); // 3 states × (no, cap, ⊥)
    expect(screen.getByRole("heading", { name: "How This DFA Works" })).toBeTruthy();
    fireEvent.click(radio(/Exact tokens/));
    expect(diagram().dataset.model).toBe("no-cap:token-exact");
    expect(screen.getByTestId("transition-table").querySelectorAll("tbody tr")).toHaveLength(8); // 4 states × (no, cap)
  });
});

describe("diagram", () => {
  it("draws the exact no cap DFA: start arrow, double-circled accepting state, dashed dead state, directed labelled edges", () => {
    setup();
    selectNoCapExact();
    const svg = diagram();
    expect(within(svg).getByTestId("start-arrow")).toBeTruthy();
    expect([...svg.querySelectorAll("[data-state]")].map((n) => (n as HTMLElement).dataset.state)).toEqual(["q0", "q1", "q2", "qdead"]);
    expect(svg.querySelector('[data-state="q0"]')!.getAttribute("data-initial")).toBe("true");

    // Accepting: a second, inner circle. Normal and dead states have only one circle.
    expect(within(svg).getByTestId("inner-ring-q2")).toBeTruthy();
    expect(within(svg).queryByTestId("inner-ring-q1")).toBeNull();
    expect(within(svg).queryByTestId("inner-ring-qdead")).toBeNull();
    const dead = svg.querySelector('[data-state="qdead"]')!;
    expect(dead.getAttribute("data-dead")).toBe("true");
    expect(dead.getAttribute("data-accepting")).toBe("false");
    expect(dead.textContent).toBe("DEAD");

    // Every edge carries an arrowhead and the right label.
    const labels = Object.fromEntries([...svg.querySelectorAll("[data-edge]")].map((e) => [(e as HTMLElement).dataset.edge, e.querySelector("text")!.textContent]));
    expect(labels).toEqual({ "q0->q1": "no", "q0->qdead": "cap", "q1->q2": "cap", "q1->qdead": "no", "q2->qdead": "no, cap", "qdead->qdead": "no, cap" });
    for (const edge of svg.querySelectorAll("[data-edge]")) expect(edge.querySelector("path.edge-path")!.getAttribute("marker-end")).toMatch(/^url\(#dfa-arrow/);
  });

  it("the diagram, the table and the information panel show the same transition function", () => {
    setup();
    fireEvent.click(radio(/Exact letters/));
    const svg = diagram();
    const fromDiagram = [...svg.querySelectorAll("[data-edge]")]
      .flatMap((e) => {
        const [from, to] = (e as HTMLElement).dataset.edge!.split("->");
        return e.querySelector("text")!.textContent!.split(", ").map((symbol) => `${from}|${symbol}|${to}`);
      })
      .sort();
    const fromTable = [...screen.getByTestId("transition-table").querySelectorAll("tbody tr")].map((r) => `${(r as HTMLElement).dataset.from}|${(r as HTMLElement).dataset.symbol}|${(r as HTMLElement).dataset.to}`).sort();
    expect(fromDiagram).toEqual(fromTable);
    expect(fromTable).toHaveLength(6 * 3); // rizz: q0..q4 and the dead state × {r, i, z}
    expect(screen.getByLabelText("DFA definition").textContent).toContain("{ r, i, z }");
    expect(screen.getByTestId("validation-summary").textContent).toMatch(/9 of 9 formal checks pass/);
  });

  it("marks transitions into the dead state in the table and the diagram", () => {
    setup();
    selectNoCapExact();
    const toDead = [...screen.getByTestId("transition-table").querySelectorAll("tbody tr")].filter((r) => (r as HTMLElement).dataset.toDead === "true");
    expect(toDead).toHaveLength(6);
    expect(diagram().querySelector('[data-edge="q1->qdead"]')!.getAttribute("data-to-dead")).toBe("true");
  });

  it("shows a legend that matches what is drawn", () => {
    setup();
    selectNoCapExact();
    const legend = screen.getByRole("list", { name: "Legend" });
    for (const label of ["Start state", "Normal state", "Accepting state", "Dead state", "Active state", "Active transition"]) expect(within(legend).getByText(label)).toBeTruthy();
    fireEvent.click(radio(/Sentence scanner/));
    expect(within(screen.getByRole("list", { name: "Legend" })).queryByText("Dead state")).toBeNull(); // the scanner has none
  });

  it("zoom and fit controls change the view", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByTestId("zoom-level").textContent).toBe("125%");
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(screen.getByTestId("zoom-level").textContent).toBe("80%");
    fireEvent.click(screen.getByRole("button", { name: "Fit to screen" }));
    expect(screen.getByTestId("zoom-level").textContent).toBe("100%");
  });
});

describe("inspection", () => {
  it("clicking an arrow shows its formal notation and a plain-English reason", () => {
    setup();
    selectNoCapExact();
    fireEvent.click(diagram().querySelector('[data-edge="q0->q1"]')!);
    const panel = screen.getByTestId("inspector-edge");
    expect(panel.textContent).toContain("δ(q0, no) = q1");
    expect(panel.textContent).toMatch(/On receiving ‘no’ in q0, the automaton moves to q1 because 1 of 2 tokens/);
    fireEvent.click(diagram().querySelector('[data-edge="q2->qdead"]')!);
    expect(screen.getByTestId("inspector-edge").textContent).toContain("δ(q2, cap) = qdead");
  });

  it("clicking a state shows its type and every outgoing transition", () => {
    setup();
    selectNoCapExact();
    fireEvent.click(diagram().querySelector('[data-state="q2"]')!);
    const panel = screen.getByTestId("inspector-state");
    expect(within(panel).getByText("accepting")).toBeTruthy();
    expect(panel.textContent).toContain("δ(q2, no) = qdead");
    expect(panel.textContent).toContain("δ(q2, cap) = qdead");
    fireEvent.click(diagram().querySelector('[data-state="qdead"]')!);
    expect(within(screen.getByTestId("inspector-state")).getByText("dead")).toBeTruthy();
  });

  it("works from the keyboard and from a table row", () => {
    setup();
    selectNoCapExact();
    fireEvent.keyDown(diagram().querySelector('[data-edge="q1->q2"]')!, { key: "Enter" });
    expect(screen.getByTestId("inspector-edge").textContent).toContain("δ(q1, cap) = q2");
    fireEvent.click(screen.getByTestId("transition-table").querySelector('tr[data-from="q0"][data-symbol="cap"]')!);
    expect(screen.getByTestId("inspector-edge").textContent).toContain("δ(q0, cap) = qdead");
  });

  it("selecting a different DFA clears the selection", () => {
    setup();
    selectNoCapExact();
    fireEvent.click(diagram().querySelector('[data-state="q2"]')!);
    fireEvent.click(radio(/^sus/));
    expect(screen.getByTestId("inspector-empty")).toBeTruthy();
  });
});

describe("simulation", () => {
  it("Step moves one transition at a time, highlighting the current state and the edge, and accepts no cap", () => {
    setup();
    selectNoCapExact();
    expect(current()).toBe("q0");
    expect(diagram().querySelector('[data-state="q0"]')!.getAttribute("data-current")).toBe("true");
    type("no cap");

    click("Step");
    expect(current()).toBe("q1");
    expect(screen.getByTestId("current-symbol").textContent).toBe("no");
    expect(diagram().querySelector('[data-state="q1"]')!.getAttribute("data-current")).toBe("true");
    expect(diagram().querySelector('[data-state="q0"]')!.getAttribute("data-current")).toBe("false");
    expect(diagram().querySelector('[data-edge="q0->q1"]')!.getAttribute("data-active")).toBe("true");
    expect(screen.getByTestId("next-transition").textContent).toContain("δ(q1, cap) = q2");
    expect(screen.queryByTestId("final-result")).toBeNull();

    click("Step");
    expect(current()).toBe("q2");
    expect(screen.getByTestId("visited-states").textContent).toBe("q0 → q1 → q2");
    const result = screen.getByTestId("final-result");
    expect(within(result).getByText("Accepted")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Step" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("fills the execution trace from the real steps", () => {
    setup();
    selectNoCapExact();
    type("no cap");
    click("Step");
    click("Step");
    const rows = [...screen.getByTestId("trace-table").querySelectorAll("tbody tr")].map((r) => [...r.querySelectorAll("td")].map((c) => c.textContent));
    expect(rows.map((r) => r.slice(0, 4))).toEqual([
      ["0", "Start", "—", "q0"],
      ["1", "no", "q0", "q1"],
      ["2", "cap", "q1", "q2accepting"],
    ]);
    expect(rows[2]![4]).toBe("δ(q1, cap) = q2");
  });

  it("rejects an incomplete input and explains it", () => {
    setup();
    selectNoCapExact();
    type("no");
    click("Step");
    const result = screen.getByTestId("final-result");
    expect(within(result).getByText("Rejected")).toBeTruthy();
    expect(result.textContent).toMatch(/incomplete/);
  });

  it("shows the dead-state explanation when the machine enters it, and rejects", () => {
    setup();
    selectNoCapExact();
    type("cap no cap");
    click("Step");
    expect(current()).toBe("qdead");
    expect(screen.getByTestId("dead-state-note").textContent).toMatch(/entered a trap state/);
    expect(diagram().querySelector('[data-state="qdead"]')!.getAttribute("data-current")).toBe("true");
    click("Step");
    click("Step");
    expect(current()).toBe("qdead");
    expect(within(screen.getByTestId("final-result")).getByText("Rejected")).toBeTruthy();
  });

  it("does not execute empty input", () => {
    setup();
    selectNoCapExact();
    click("Run");
    expect(screen.getByTestId("current-state").textContent).toBe("q0");
    expect(screen.getByText(/There is no input to run/)).toBeTruthy();
    expect(screen.queryByTestId("final-result")).toBeNull();
    expect(screen.queryByTestId("trace-table")).toBeNull();
  });

  it("reports an invalid symbol instead of ignoring it, plays the valid part, then stops", () => {
    vi.useFakeTimers();
    setup();
    selectNoCapExact();
    type("no hello cap");
    click("Run");
    expect(screen.getByTestId("invalid-message").textContent).toMatch(/"hello" is not in Σ = \{ no, cap \}/); // shown at once
    act(() => void vi.advanceTimersByTime(900));
    expect(current()).toBe("q1"); // “no” was valid
    expect(within(screen.getByTestId("final-result")).getByText("Invalid input")).toBeTruthy();
    expect(screen.getByTestId("final-result").textContent).toMatch(/Stopped at symbol 2/);
  });

  it("Run plays every step on a timer and ends with the same result as stepping; Pause and Resume keep progress", () => {
    vi.useFakeTimers();
    setup();
    selectNoCapExact();
    type("no cap");
    click("Run");
    expect(current()).toBe("q0");
    act(() => void vi.advanceTimersByTime(900));
    expect(current()).toBe("q1");

    click("Pause");
    act(() => void vi.advanceTimersByTime(5000));
    expect(current()).toBe("q1"); // paused: no progress
    expect((screen.getByRole("button", { name: "Resume" }) as HTMLButtonElement).disabled).toBe(false);

    click("Resume");
    act(() => void vi.advanceTimersByTime(900));
    expect(current()).toBe("q2");
    expect(within(screen.getByTestId("final-result")).getByText("Accepted")).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0); // nothing left running
  });

  it("speed changes the delay between steps but never skips a step", () => {
    vi.useFakeTimers();
    setup();
    selectNoCapExact();
    type("no cap");
    fireEvent.click(screen.getByRole("button", { name: "Fast" }));
    click("Run");
    act(() => void vi.advanceTimersByTime(400));
    expect(current()).toBe("q1");
    act(() => void vi.advanceTimersByTime(400));
    expect(current()).toBe("q2");
  });

  it("Run → Reset returns to q0 and clears the trace, highlights and result", () => {
    vi.useFakeTimers();
    setup();
    selectNoCapExact();
    type("no cap");
    click("Run");
    act(() => void vi.advanceTimersByTime(900));
    click("Reset");
    expect(current()).toBe("q0");
    expect(diagram().querySelector('[data-edge="q0->q1"]')!.getAttribute("data-active")).toBe("false");
    expect(screen.queryByTestId("trace-table")).toBeNull();
    expect(screen.queryByTestId("final-result")).toBeNull();
    act(() => void vi.advanceTimersByTime(5000));
    expect(current()).toBe("q0"); // the old timer is gone
  });

  it("Replay after completion runs the same execution again from q0", () => {
    vi.useFakeTimers();
    setup();
    selectNoCapExact();
    type("no cap");
    click("Run");
    act(() => void vi.advanceTimersByTime(900));
    act(() => void vi.advanceTimersByTime(900));
    expect(current()).toBe("q2");
    click("Replay");
    expect(current()).toBe("q0");
    act(() => void vi.advanceTimersByTime(900));
    act(() => void vi.advanceTimersByTime(900));
    expect(current()).toBe("q2");
    expect(screen.getByTestId("visited-states").textContent).toBe("q0 → q1 → q2");
  });

  it("changing the DFA while running stops the old run and leaves no timer behind", () => {
    vi.useFakeTimers();
    setup();
    selectNoCapExact();
    type("no cap");
    click("Run");
    act(() => void vi.advanceTimersByTime(900));
    fireEvent.click(radio(/^sus/));
    expect(diagram().dataset.model).toBe("sus:token-exact"); // the chosen kind of automaton is kept
    expect(current()).toBe("q0");
    expect(screen.queryByTestId("trace-table")).toBeNull();
    act(() => void vi.advanceTimersByTime(10_000));
    expect(current()).toBe("q0");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("Clear empties the input and the run", () => {
    setup();
    selectNoCapExact();
    type("no cap");
    click("Step");
    click("Clear");
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("");
    expect(current()).toBe("q0");
  });

  it("the sentence scanner reads a whole sentence, reads unknown words as ⊥, and reports the match", () => {
    vi.useFakeTimers();
    setup();
    fireEvent.click(radio(/^no cap/));
    type("yo no cap bro");
    click("Run");
    for (let i = 0; i < 4; i++) act(() => void vi.advanceTimersByTime(900));
    expect(screen.getByTestId("visited-states").textContent).toBe("q0 → q0 → q1 → q2 → q0");
    const rows = [...screen.getByTestId("trace-table").querySelectorAll("tbody tr")].map((r) => r.querySelectorAll("td")[1]!.textContent);
    expect(rows).toEqual(["Start", "yo (read as ⊥)", "no", "cap", "bro (read as ⊥)"]);
    const result = screen.getByTestId("final-result");
    expect(within(result).getByText("Match found")).toBeTruthy();
    expect(result.textContent).toMatch(/step 3/);
  });
});

describe("motion", () => {
  const withMotionPreference = (reduce: boolean) => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: reduce && query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
    return () => {
      window.matchMedia = original;
    };
  };

  it("shows a travelling dot along the edge just taken", () => {
    const restore = withMotionPreference(false);
    setup();
    selectNoCapExact();
    expect(screen.queryByTestId("token-dot")).toBeNull();
    type("no cap");
    click("Step");
    expect(screen.getByTestId("token-dot")).toBeTruthy();
    restore();
  });

  it("respects prefers-reduced-motion: no moving dot, but the state and edge are still highlighted", () => {
    const restore = withMotionPreference(true);
    setup();
    selectNoCapExact();
    type("no cap");
    click("Step");
    expect(screen.queryByTestId("token-dot")).toBeNull();
    expect(current()).toBe("q1");
    expect(diagram().querySelector('[data-edge="q0->q1"]')!.getAttribute("data-active")).toBe("true");
    restore();
  });
});

describe("explanations", () => {
  it("explains the selected DFA in the order of the brief", () => {
    setup();
    selectNoCapExact();
    const panel = screen.getByRole("heading", { name: "How This DFA Works" }).closest("section")!;
    for (const title of ["What language is recognised?", "What is the alphabet?", "What does each state mean?", "What happens on a valid transition?", "What happens on an invalid sequence?", "Why does the machine enter the dead state?", "When is a string accepted?"]) {
      expect(within(panel).getByText(title)).toBeTruthy();
    }
    expect(panel.textContent).toContain("M = (Q, Σ, δ, q0, F)");
    expect(panel.textContent).toContain("Σ = { no, cap }");
  });

  it("the scanner explains why it has no dead state", () => {
    setup();
    fireEvent.click(radio(/^no cap/));
    expect(screen.getByText("Why is there no dead state?")).toBeTruthy();
    expect(screen.getByLabelText("DFA definition").textContent).toMatch(/Dead statenone/);
  });

  it("the information panel shows Q, Σ, q0, F and the language", () => {
    setup();
    selectNoCapExact();
    const def = screen.getByLabelText("DFA definition").textContent!;
    expect(def).toContain("{ q0, q1, q2, qdead }");
    expect(def).toContain("{ no, cap }");
    expect(def).toContain("q0");
    expect(def).toContain("{ q2 }");
    expect(def).toMatch(/exactly the token sequence “no cap”/);
  });
});
