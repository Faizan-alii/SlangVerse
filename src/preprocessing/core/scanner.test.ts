import { describe, expect, it } from "vitest";
import { scanText } from "./punctuationProcessor";

/** Words found by the scanner as exact slices of the input. */
const words = (text: string) => scanText(text).words.map((w) => text.slice(w.start, w.end));
const emojis = (text: string) => scanText(text).emojis.map((e) => text.slice(e.start, e.end));

describe("words and punctuation", () => {
  it.each([
    ["No cap, bro!", ["No", "cap", "bro"]],
    ["That's fire!!!", ["That's", "fire"]],
    ["IYKYK...", ["IYKYK"]],
    ["WTF?!", ["WTF"]],
    ["rizz!", ["rizz"]],
    ["sus?", ["sus"]],
    ["(slay)", ["slay"]],
    ["!!!No???Cap,,,Bro!!!", ["No", "Cap", "Bro"]],
    ["I'm not gonna lie.", ["I'm", "not", "gonna", "lie"]],
    ["don't can't you're", ["don't", "can't", "you're"]],
  ])("%j", (input, expected) => expect(words(input)).toEqual(expected));

  it("splits on hyphens, slashes, underscores and dots (same rule as the dictionary)", () => {
    expect(words("no-cap")).toEqual(["no", "cap"]);
    expect(words("tl;dr")).toEqual(["tl", "dr"]);
    expect(words("a/s/l")).toEqual(["a", "s", "l"]);
    expect(words("snake_case")).toEqual(["snake", "case"]);
    expect(words("e.g.")).toEqual(["e", "g"]);
  });

  it("drops hashtags and mentions markers but keeps the word", () => {
    expect(words("#rizz @bro")).toEqual(["rizz", "bro"]);
  });

  it("keeps an apostrophe only between two letters or digits", () => {
    expect(words("'rizz'")).toEqual(["rizz"]);
    expect(words("dogs' bowl")).toEqual(["dogs", "bowl"]);
    expect(words("rock 'n' roll")).toEqual(["rock", "n", "roll"]);
    expect(words("a''b")).toEqual(["a", "b"]);
    expect(words("90's kid")).toEqual(["90's", "kid"]);
  });

  it("treats every apostrophe style as an apostrophe", () => {
    expect(words("don’t")).toEqual(["don’t"]);
    expect(words("donʼt")).toEqual(["donʼt"]);
    expect(words("don`t")).toEqual(["don`t"]);
  });

  it("keeps numbers as ordinary tokens", () => {
    expect(words("2k 24 5g")).toEqual(["2k", "24", "5g"]);
    expect(words("3.14")).toEqual(["3", "14"]);
    expect(words("1,000")).toEqual(["1", "000"]);
  });

  it("works across scripts and keeps combining accents inside the word", () => {
    expect(words("Café is amazing")).toEqual(["Café", "is", "amazing"]);
    expect(words("café")).toEqual(["café"]);
    expect(words("你好 world")).toEqual(["你好", "world"]);
    expect(words("Привет, мир")).toEqual(["Привет", "мир"]);
    expect(words("مرحبا بالعالم")).toEqual(["مرحبا", "بالعالم"]);
  });

  it("does not start a word on a lone combining mark", () => {
    expect(words("́abc")).toEqual(["abc"]);
  });

  it("returns nothing for punctuation-only or empty input", () => {
    expect(words("!!!???")).toEqual([]);
    expect(words("")).toEqual([]);
  });
});

describe("separator counts", () => {
  it("counts whitespace, punctuation and other characters separately", () => {
    const { counts } = scanText("No cap,\tbro!!​");
    expect(counts).toEqual({ whitespace: 2, punctuation: 3, other: 1 });
  });
  it("does not count an apostrophe inside a word as punctuation", () => {
    expect(scanText("don't").counts.punctuation).toBe(0);
  });
  it("counts control and zero-width characters as other", () => {
    expect(scanText("a\u0000b​c­d").counts.other).toBe(3);
  });
  it("treats an unpaired surrogate as a separator without crashing", () => {
    const text = "a\uD83Db";
    expect(words(text)).toEqual(["a", "b"]);
    expect(scanText(text).counts.other).toBe(1);
  });
});

describe("emoji", () => {
  it.each([
    ["🔥", ["🔥"]],
    ["❤️", ["❤️"]],
    ["😂😭", ["😂", "😭"]],
    ["👍🏽", ["👍🏽"]],
    ["🇵🇰", ["🇵🇰"]],
    ["👨‍👩‍👧", ["👨‍👩‍👧"]],
    ["❤️‍🔥", ["❤️‍🔥"]],
    ["1️⃣", ["1️⃣"]],
    ["#️⃣", ["#️⃣"]],
    ["🏴󠁧󠁢󠁥󠁮󠁧󠁿", ["🏴󠁧󠁢󠁥󠁮󠁧󠁿"]],
  ])("keeps %s as one unit", (input, expected) => expect(emojis(input)).toEqual(expected));

  it("separates emoji from words without merging or corrupting them", () => {
    expect(words("fire🔥fire")).toEqual(["fire", "fire"]);
    expect(emojis("fire🔥fire")).toEqual(["🔥"]);
    expect(words("I'm dead 💀")).toEqual(["I'm", "dead"]);
  });

  it("records how many words came before each emoji", () => {
    const { emojis: found } = scanText("😭 no cap 🔥 bro 💀");
    expect(found.map((e) => e.wordsBefore)).toEqual([0, 2, 3]);
  });

  it("does not treat ©, ® or ™ as emoji, and does not treat plain digits as keycaps", () => {
    expect(emojis("© ® ™ 123")).toEqual([]);
    expect(words("© ® ™ 123")).toEqual(["123"]);
  });
});
