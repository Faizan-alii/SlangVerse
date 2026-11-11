import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { setHistoryStoreForTests } from "../hooks/useSearchHistory";

// Every test starts with empty browser storage and a fresh search-history store.
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  setHistoryStoreForTests(null);
});

// jsdom lacks these browser APIs that Motion and the layout use.
class MockIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
Object.assign(globalThis, { IntersectionObserver: MockIntersectionObserver });

if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};
