import { useEffect, useState } from "react";
import { ReaderProvider, useAddressSync, useReader } from "./state";
import { works, TIERS, type Tier } from "./work";
import { DEFAULT_LAYOUT, PANEL_TITLES, PanelLayout, useLayout, type PanelId } from "./Layout";
import { ResultsList } from "./panels/ResultsList";
import { ReadingPanel } from "./panels/ReadingPanel";
import { GraphMap } from "./panels/GraphMap";
import { FigurePanel, Lightbox } from "./panels/FigurePanel";
import { EquationPopover } from "./panels/EquationPopover";
import { NotePopover } from "./panels/NotePopover";
import { SymbolPopover } from "./panels/SymbolPopover";
import { THEME_CHOICES, THEME_LABELS, useTheme } from "./theme";

const TIER_LABELS: Record<Tier, string> = { gist: "Gist", summary: "Summary", full: "Full" };

/** The Work named by `?work=<id>` in the address, or the first one. */
function initialWorkId() {
  const wanted = new URLSearchParams(window.location.search).get("work");
  return works.find((w) => w.id === wanted)?.id ?? works[0]?.id;
}

export function App() {
  const [workId, setWorkId] = useState(initialWorkId);
  const work = works.find((w) => w.id === workId) ?? works[0];
  if (!work) return <p className="empty">No Work found in /works.</p>;
  const chooseWork = (id: string) => {
    // A new Work starts with an empty Trail: the open Nodes belong to the old one.
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set("work", id);
    window.history.replaceState(null, "", url);
    setWorkId(id);
  };
  // Keyed by Work so the Trail and Detail tiers start fresh when switching.
  return (
    <ReaderProvider key={work.id} work={work}>
      <Shell onChooseWork={chooseWork} />
    </ReaderProvider>
  );
}

function Shell({ onChooseWork }: { onChooseWork: (id: string) => void }) {
  const { work, state, dispatch } = useReader();
  const [layout, setLayout] = useLayout();
  useAddressSync(state);
  const [theme, setTheme] = useTheme();

  useEffect(() => {
    document.title = `${work.title} · PaperWeave`;
  }, [work.title]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dispatch({ type: "lightbox", id: null });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch]);

  const render = (id: PanelId) => {
    switch (id) {
      case "results":
        return <ResultsList />;
      case "reading":
        return <ReadingPanel />;
      case "graph":
        return <GraphMap />;
      case "figures":
        return <FigurePanel />;
    }
  };

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">PaperWeave</span>
        {works.length > 1 ? (
          <select className="topbar-work work-select" aria-label="Work" title={work.title} value={work.id} onChange={(e) => onChooseWork(e.target.value)}>
            {works.map((w) => (
              <option key={w.id} value={w.id}>
                {/* Two versions of one paper share a title; the id tells them apart. */}
                {works.some((o) => o !== w && o.title === w.title) ? `${w.title} (${w.id})` : w.title}
              </option>
            ))}
          </select>
        ) : (
          <span className="topbar-work" title={work.title}>{work.title}</span>
        )}
        <div className="topbar-controls">
          <label className="ctl">
            <span>Detail</span>
            <span className="seg" role="group" aria-label="Global Detail tier">
              {TIERS.map((t) => (
                <button key={t} className={state.globalTier === t ? "seg-on" : ""} onClick={() => dispatch({ type: "setGlobalTier", tier: t })}>
                  {TIER_LABELS[t]}
                </button>
              ))}
            </span>
          </label>
          <span className="ctl panel-toggles" role="group" aria-label="Show or hide Panels">
            {(Object.keys(PANEL_TITLES) as PanelId[]).map((p) => {
              const hidden = layout.hidden.includes(p);
              return (
                <button
                  key={p}
                  className={`toggle${hidden ? "" : " toggle-on"}`}
                  aria-pressed={!hidden}
                  title={`${hidden ? "Show" : "Hide"} ${PANEL_TITLES[p]}`}
                  onClick={() => setLayout((l) => ({ ...l, hidden: hidden ? l.hidden.filter((h) => h !== p) : [...l.hidden, p] }))}
                >
                  {PANEL_TITLES[p].replace(/ (list|panel|map)$/, "")}
                </button>
              );
            })}
          </span>
          <label className="ctl">
            <span>Theme</span>
            <span className="seg" role="group" aria-label="Theme">
              {THEME_CHOICES.map((t) => (
                <button key={t} className={theme === t ? "seg-on" : ""} aria-pressed={theme === t} onClick={() => setTheme(t)}>
                  {THEME_LABELS[t]}
                </button>
              ))}
            </span>
          </label>
          <button className="link-btn" onClick={() => setLayout(() => DEFAULT_LAYOUT)}>
            Reset layout
          </button>
        </div>
      </header>
      <PanelLayout layout={layout} setLayout={setLayout} render={render} />
      <Lightbox />
      <EquationPopover />
      <NotePopover />
      <SymbolPopover />
    </div>
  );
}
