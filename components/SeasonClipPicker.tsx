"use client";

import { useEffect, useState } from "react";
import { isSeasonClipHref, seasonClipChoices, type MatchStats } from "@/lib/stats";

/** Season play icons point at a clip name; this picker lists the matches that have that clip. */
export function SeasonClipPicker({ matches }: { matches: MatchStats[] }) {
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      const value = anchor?.getAttribute("href") ?? undefined;
      if (!isSeasonClipHref(value)) return;
      event.preventDefault();
      event.stopPropagation();
      setHref(value ?? null);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (!href) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHref(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [href]);

  if (!href) return null;
  const { label, choices } = seasonClipChoices(matches, href);

  return (
    <div className="clip-picker" role="presentation" onClick={() => setHref(null)}>
      <div
        className="clip-picker__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="clip-picker-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="clip-picker__head">
          <div>
            <p className="clip-picker__eyebrow">Season clips</p>
            <h2 id="clip-picker-title" className="clip-picker__title">
              {label}
            </h2>
            <p className="clip-picker__sub">
              Choose a match · {choices.length} {choices.length === 1 ? "match" : "matches"} with clips
            </p>
          </div>
          <button type="button" className="clip-picker__close" aria-label="Close" onClick={() => setHref(null)}>
            ×
          </button>
        </header>
        <ul className="clip-picker__list">
          {choices.map((choice) => (
            <li key={choice.id}>
              <a className="clip-picker__item" href={choice.url} target="_blank" rel="noreferrer">
                {choice.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={choice.logo} alt="" className="clip-picker__logo" />
                ) : (
                  <span className="clip-picker__logo" aria-hidden="true" />
                )}
                <span className="clip-picker__match">
                  {choice.label}
                  <span className="clip-picker__order">Match {choice.order}</span>
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/play-icon.png" alt="" className="play-icon" width={16} height={16} />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
