import { useEffect, useState } from "react";

/** The Reader's theme: a fixed one, or "auto" to follow the system setting. */
export type ThemeChoice = "auto" | "light" | "dark";
export const THEME_CHOICES: ThemeChoice[] = ["auto", "light", "dark"];
export const THEME_LABELS: Record<ThemeChoice, string> = { auto: "Auto", light: "Light", dark: "Dark" };

// index.html reads the same key before the first paint, so a stored theme never flashes the other one.
const KEY = "paperweave-theme";
const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)");

function stored(): ThemeChoice {
  const v = localStorage.getItem(KEY);
  return v === "light" || v === "dark" ? v : "auto";
}

/** Keeps `data-theme` on <html> set to "light" or "dark", which is all the CSS reads. */
export function useTheme(): [ThemeChoice, (c: ThemeChoice) => void] {
  const [choice, setChoice] = useState(stored);
  useEffect(() => {
    const mq = systemDark();
    const apply = () => {
      document.documentElement.dataset.theme = choice === "auto" ? (mq.matches ? "dark" : "light") : choice;
    };
    apply();
    if (choice === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [choice]);
  return [choice, setChoice];
}
