/** "Good morning", "Good afternoon" or "Good evening", by the clock in the practice. */
export const greetingOf = (minutes: number) =>
  minutes < 12 * 60 ? "Good morning" : minutes < 18 * 60 ? "Good afternoon" : "Good evening";
