import { useEffect, useRef, useState } from "react";
import { useReader } from "../state";
import { renderInline, renderMath } from "../render";
import { notationFor } from "../work";

const EQUATION = ".math-display[data-symbols]";
/** Hover intent: passing over an equation on the way elsewhere shows nothing. */
const DELAY_MS = 250;

interface Shown {
  symbols: number[];
  /** The Node whose notation the indices refer to. */
  node?: string;
  x: number;
  y: number;
  below: boolean;
}

function place(el: HTMLElement): Shown {
  const r = el.getBoundingClientRect();
  const below = r.top + r.height / 2 < window.innerHeight / 2;
  const symbols = el.dataset.symbols!.split(" ").map(Number);
  return { symbols, node: el.dataset.notation, x: r.left + r.width / 2, y: below ? r.bottom + 6 : r.top - 6, below };
}

/**
 * Lists the meaning of every symbol in a display equation, from the Work's notation table,
 * while the pointer is over the equation or it has keyboard focus.
 */
export function SymbolPopover() {
  const { work } = useReader();
  const [shown, setShown] = useState<Shown | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const cancel = () => window.clearTimeout(timer.current);
    const hide = () => {
      cancel();
      setShown(null);
    };
    const over = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.<HTMLElement>(EQUATION);
      if (!el || el.contains(e.relatedTarget as Node)) return;
      cancel();
      timer.current = window.setTimeout(() => setShown(place(el)), DELAY_MS);
    };
    const out = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.<HTMLElement>(EQUATION);
      if (el && !el.contains(e.relatedTarget as Node) && el !== document.activeElement) hide();
    };
    const focus = (e: FocusEvent) => {
      const el = (e.target as HTMLElement).closest?.<HTMLElement>(EQUATION);
      if (el) setShown(place(el));
    };
    const blur = (e: FocusEvent) => {
      if ((e.target as HTMLElement).closest?.(EQUATION)) hide();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    document.addEventListener("mouseover", over);
    document.addEventListener("mouseout", out);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", blur);
    document.addEventListener("keydown", key);
    // The popover is fixed; scrolling would leave it behind.
    document.addEventListener("scroll", hide, true);
    return () => {
      cancel();
      document.removeEventListener("mouseover", over);
      document.removeEventListener("mouseout", out);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", blur);
      document.removeEventListener("keydown", key);
      document.removeEventListener("scroll", hide, true);
    };
  }, []);

  const entries = shown?.symbols.map((i) => notationFor(work, shown.node).entries[i]).filter(Boolean) ?? [];
  if (!shown || !entries.length) return null;
  return (
    <div
      className="symbol-popover"
      role="tooltip"
      style={{ left: shown.x, top: shown.y, transform: `translate(-50%, ${shown.below ? "0" : "-100%"})` }}
    >
      <dl>
        {entries.map((s, i) => (
          <div key={i} className="symbol-row">
            <dt dangerouslySetInnerHTML={{ __html: renderMath(s.tex, false) }} />
            <dd dangerouslySetInnerHTML={{ __html: renderInline(work, s.meaning) }} />
          </div>
        ))}
      </dl>
    </div>
  );
}
