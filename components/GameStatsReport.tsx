"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AthleteProfileCard } from "@/components/AthleteProfileCard";
import { ExportPdfButton } from "@/components/ExportPdfButton";
import { VideoLinksProvider } from "@/components/VideoLinksContext";
import { MetricFlow } from "@/components/MetricFlow";
import { SgaBrand } from "@/components/SgaBrand";
import { SgaCornerBrand } from "@/components/SgaCornerBrand";
import { PossessionBoard, StatsHeroSideboard } from "@/components/ChicagoExploreViews";
import { CountLine } from "@/components/CountLine";
import { TopicsBoard, type Topic } from "@/components/TopicsBoard";
import { ProgressView } from "@/components/ProgressView";
import { SeasonClipPicker } from "@/components/SeasonClipPicker";
import { BRAND } from "@/lib/brand";
import {
  clipRef,
  combinePassResults,
  formatCount,
  matchSummary,
  perGameMatch,
  projectedMatch,
  seasonMatch,
  toGameStats,
  type ClipRef,
  type GameStats,
  type MatchStats,
  type PassResultBreakdown,
  type StatsReport,
} from "@/lib/stats";

type GameStatsReportProps = {
  report: StatsReport;
};

const PASS_PLAY_TIPS = {
  progressive:
    "Progressive Pass — Finding a teammate with a clear opportunity to progress the ball, create a scoring opportunity, or a pass that breaks defensive lines.",
  neutral:
    "Other — Finding a teammate without a clear opportunity to progress the ball, but with a clear option to maintain possession.",
  lost: "Inaccurate Pass — Losing possession through an inaccurate pass or finding a teammate who is immediately under pressure and at high risk of losing possession.",
} as const;

function PassPlayTip({ label, tip, clip }: { label: string; tip: string; clip?: ClipRef }) {
  const className = `pass-play-tip legend__label${clip?.href ? " pass-play-tip--clip" : ""}`;
  const icon = clip?.hasClip ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/play-icon.png"
      alt=""
      className={`play-icon${clip.href ? "" : " play-icon--pending"}`}
      width={14}
      height={14}
    />
  ) : null;
  if (clip?.href) {
    return (
      <a className={className} href={clip.href} target="_blank" rel="noreferrer" data-tip={tip} aria-label={`${label}. ${tip}`}>
        <span className="pass-play-tip__label">
          {label}
          {icon}
        </span>
      </a>
    );
  }
  return (
    <button type="button" className={className} data-tip={tip} aria-label={`${label}. ${tip}`}>
      <span className="pass-play-tip__label">
        {label}
        {icon}
      </span>
    </button>
  );
}

function ClipLegendLabel({ label, clip }: { label: string; clip?: ClipRef }) {
  if (clip?.href) {
    return (
      <a className="legend__label clip-link" href={clip.href} target="_blank" rel="noreferrer">
        {label}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/play-icon.png" alt="" className="play-icon" width={14} height={14} />
      </a>
    );
  }
  return (
    <span className="legend__label">
      {label}
      {clip?.hasClip ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/brand/play-icon.png" alt="" className="play-icon play-icon--pending" width={14} height={14} />
      ) : null}
    </span>
  );
}

function percent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

function PassRow({
  tone,
  value,
  share,
  scale,
  note,
  nested,
  children,
}: {
  tone: string;
  value: number;
  /** Share shown on the right, e.g. "28%" or "8 of 9". */
  share: string;
  /** Bar fill, 0-100. */
  scale: number;
  note?: string;
  nested?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className={`pass-row pass-row--${tone}${nested ? " pass-row--nested" : ""}${value === 0 ? " is-empty" : ""}`}>
      <span className={`legend__dot legend__dot--${tone}`} />
      <span className="pass-row__label">
        {children}
        {note ? <span className="pass-row__note">{note}</span> : null}
      </span>
      <span className="pass-row__track">
        <span className={`pass-row__fill meter__seg--${tone}`} style={{ width: `${scale}%` }} />
      </span>
      <strong className="pass-row__value">{formatCount(value)}</strong>
      <span className="pass-row__share">{share}</span>
    </li>
  );
}

function PassResultsMeter({
  title,
  breakdown,
  games,
  videos,
  featured = false,
}: {
  title: string;
  breakdown: PassResultBreakdown;
  games?: number;
  videos?: MatchStats["videos"];
  featured?: boolean;
}) {
  const total = breakdown.progressive + breakdown.neutral + breakdown.lost;
  const turnovers = Math.min(breakdown.turnovers ?? 0, breakdown.lost);
  const progressivePct = percent(breakdown.progressive, total);
  const lostPct = percent(breakdown.lost, total);
  const neutralPct = percent(breakdown.neutral, total);

  return (
    <div className={`metric-card pass-card${featured ? " pass-card--featured" : ""}`}>
      <div className="pass-card__head">
        <h3 className="metric-card__title">{title}</h3>
        <div className="pass-card__kpis">
          {games ? (
            <CountLine value={total} unit="passes" games={games} />
          ) : (
            <p className="pass-card__total">
              <strong>{formatCount(total)}</strong>
              <span>passes</span>
            </p>
          )}
          {total > 0 ? (
            <p className="pass-card__rate">
              <strong>{progressivePct}%</strong>
              <span>progressive</span>
            </p>
          ) : null}
        </div>
      </div>
      <div
        className="meter meter--tri"
        role="img"
        aria-label={`Progressive Pass: ${breakdown.progressive}. Inaccurate Pass: ${breakdown.lost}. Turnover Pass: ${turnovers}. Other: ${breakdown.neutral}.`}
      >
        <span className="meter__seg meter__seg--pass-progressive" style={{ flex: `${breakdown.progressive} 1 0` }} />
        <span className="meter__seg meter__seg--pass-inaccurate meter__seg--host" style={{ flex: `${breakdown.lost} 1 0` }}>
          {turnovers > 0 ? (
            <span className="meter__seg-inner meter__seg--pass-turnover" style={{ width: `${percent(turnovers, breakdown.lost)}%` }} />
          ) : null}
        </span>
        <span className="meter__seg meter__seg--pass-neutral" style={{ flex: `${breakdown.neutral} 1 0` }} />
      </div>
      <ul className="pass-rows">
        <PassRow tone="pass-progressive" value={breakdown.progressive} share={`${progressivePct}%`} scale={progressivePct}>
          <PassPlayTip
            label="Progressive Pass"
            tip={PASS_PLAY_TIPS.progressive}
            clip={clipRef(videos, "Progressive Passes", "Progressive Pass")}
          />
        </PassRow>
        <PassRow tone="pass-inaccurate" value={breakdown.lost} share={`${lostPct}%`} scale={lostPct}>
          <PassPlayTip
            label="Inaccurate Pass"
            tip={PASS_PLAY_TIPS.lost}
            clip={clipRef(videos, "Inaccurate Passes", "Inaccurate Pass")}
          />
        </PassRow>
        {turnovers > 0 ? (
          <PassRow
            tone="pass-turnover"
            value={turnovers}
            share={`of ${formatCount(breakdown.lost)}`}
            scale={percent(turnovers, total)}
            nested
          >
            <ClipLegendLabel label="Turnover Pass" clip={clipRef(videos, "Turnover Passes", "Turnover Pass")} />
          </PassRow>
        ) : null}
        <PassRow tone="pass-neutral" value={breakdown.neutral} share={`${neutralPct}%`} scale={neutralPct}>
          <PassPlayTip label="Other" tip={PASS_PLAY_TIPS.neutral} />
        </PassRow>
      </ul>
    </div>
  );
}

type SeasonMode = "total" | "perGame";

function SeasonModeToggle({ mode, onChange }: { mode: SeasonMode; onChange: (mode: SeasonMode) => void }) {
  const items: { id: SeasonMode; label: string }[] = [
    { id: "total", label: "Total" },
    { id: "perGame", label: "Per game" },
  ];

  return (
    <div className="match-nav__pills season-mode" role="group" aria-label="Season numbers">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`match-nav__pill${item.id === mode ? " is-active" : ""}`}
          aria-pressed={item.id === mode}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function MatchSwitcher({
  matches,
  activeId,
  onChange,
  children,
}: {
  matches: MatchStats[];
  activeId: string;
  onChange: (id: string) => void;
  children?: React.ReactNode;
}) {
  const pillsRef = useRef<HTMLDivElement>(null);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollForward, setCanScrollForward] = useState(false);

  useEffect(() => {
    const el = pillsRef.current;
    if (!el) return;
    const update = () => {
      setCanScrollBack(el.scrollLeft > 1);
      setCanScrollForward(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [matches.length]);

  useEffect(() => {
    const el = pillsRef.current;
    const active = el?.querySelector<HTMLElement>(".match-nav__pill.is-active");
    if (!el || !active) return;
    const box = el.getBoundingClientRect();
    const pill = active.getBoundingClientRect();
    if (pill.left < box.left + 24) el.scrollBy({ left: pill.left - box.left - 24 });
    else if (pill.right > box.right - 24) el.scrollBy({ left: pill.right - box.right + 24 });
  }, [activeId]);

  const scrollBy = (direction: number) => {
    const el = pillsRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const groups = matches.reduce<{ event?: string; items: MatchStats[] }[]>((acc, match) => {
    const last = acc[acc.length - 1];
    if (last && match.event && last.event === match.event) last.items.push(match);
    else acc.push({ event: match.event, items: [match] });
    return acc;
  }, []);
  const renderPill = (match: MatchStats) =>
            match.placeholder ? (
              <span
                key={match.id}
                className="match-nav__pill match-nav__pill--placeholder"
                title={`${match.label} — no data recorded`}
              >
                {match.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={match.logo} alt="" className="club-logo club-logo--pill" />
                ) : null}
                {match.shortLabel}
              </span>
            ) : (
              <button
                key={match.id}
                type="button"
                className={`match-nav__pill${match.id === activeId ? " is-active" : ""}`}
                aria-pressed={match.id === activeId}
                onClick={() => onChange(match.id)}
              >
                {match.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={match.logo} alt="" className="club-logo club-logo--pill" />
                ) : null}
                {match.shortLabel}
                {match.provisional ? <span className="match-nav__pill-star" title="Incomplete data">*</span> : null}
              </button>
            );

  return (
    <div className="match-nav">
      <div className="match-nav__session" role="group" aria-label="Matches">
        <button
          type="button"
          className="match-nav__arrow"
          onClick={() => scrollBy(-1)}
          disabled={!canScrollBack}
          aria-label="Scroll matches back"
        >
          <span aria-hidden="true">‹</span>
        </button>
        <div
          className={`match-nav__pills${canScrollBack ? " can-back" : ""}${canScrollForward ? " can-forward" : ""}`}
          ref={pillsRef}
        >
          {groups.map((group) =>
            group.event ? (
              <span key={group.items[0].id} className="match-nav__event" role="group" aria-label={`${group.event} matches`}>
                <span className="match-nav__event-tag">{group.event}</span>
                {group.items.map(renderPill)}
              </span>
            ) : (
              group.items.map(renderPill)
            ),
          )}
        </div>
        <button
          type="button"
          className="match-nav__arrow"
          onClick={() => scrollBy(1)}
          disabled={!canScrollForward}
          aria-label="Scroll matches forward"
        >
          <span aria-hidden="true">›</span>
        </button>
      </div>
      {children}
    </div>
  );
}

function buildTopics(match: MatchStats): Topic[] {
  const { passResults, possessions, games, videos } = match;
  const scope = match.id === "season" ? "season" : match.id === "fest" ? "Fest" : "match";
  const topics: Topic[] = [];
  const summary = matchSummary(match);

  if (summary) {
    topics.push({
      id: "stats",
      title: "Stats",
      phase: "stats",
      content: <StatsHeroSideboard summary={summary} games={games} videos={videos} />,
    });
  }

  topics.push(
    {
      id: "pass-results",
      title: "Pass Results",
      phase: "build-up",
      content: (
        <>
          <PassResultsMeter
            title="Total passes"
            breakdown={combinePassResults(passResults.underPressure, passResults.notUnderPressure)}
            games={games}
            videos={videos}
            featured
          />
          <MetricFlow
            items={[
              <PassResultsMeter
                key="up"
                title="Under pressure"
                breakdown={passResults.underPressure}
                games={games}
              />,
              <PassResultsMeter
                key="nop"
                title="Not under pressure"
                breakdown={passResults.notUnderPressure}
                games={games}
              />,
            ]}
          />
        </>
      ),
    },
    {
      id: "possessions",
      title: "Possessions",
      phase: "build-up",
      content: <PossessionBoard possessions={possessions} scopeLabel={scope} games={games} videos={videos} />,
    },
  );

  return topics;
}

export function GameStatsReport({ report }: GameStatsReportProps) {
  const { player, meta, matches } = report;
  const [tab, setTab] = useState<"match" | "season" | "fest" | "progress">("match");
  const [seasonMode, setSeasonMode] = useState<SeasonMode>("total");
  const dataMatches = useMemo(() => matches.filter((item) => !item.placeholder), [matches]);
  const season = useMemo(() => {
    const base = seasonMatch(dataMatches);
    return seasonMode === "perGame" ? perGameMatch(base) : { ...base, games: undefined };
  }, [dataMatches, seasonMode]);
  const festMatches = useMemo(() => dataMatches.filter((item) => item.event === "Fest"), [dataMatches]);
  const fest = useMemo(() => {
    if (festMatches.length === 0) return null;
    const base = { ...seasonMatch(festMatches), id: "fest", label: "Fest", shortLabel: "Fest" };
    return seasonMode === "perGame" ? perGameMatch(base) : { ...base, games: undefined };
  }, [festMatches, seasonMode]);
  const initialMatchId = [...matches].reverse().find((match) => match.kind === "session" && !match.placeholder)?.id ?? matches[0]?.id ?? "";
  const [matchId, setMatchId] = useState(initialMatchId);
  const match = matches.find((item) => item.id === matchId) ?? matches[0];
  const [projected, setProjected] = useState(false);
  useEffect(() => setProjected(Boolean(match.minutes && match.minutes < 90)), [match.id, match.minutes]);
  const displayMatch = match.minutes && projected ? projectedMatch(match) : match;
  const activeStats = tab === "season" ? season : tab === "fest" && fest ? fest : displayMatch;
  const exportStats: GameStats = useMemo(() => toGameStats(report, activeStats), [report, activeStats]);
  const topics = useMemo(() => buildTopics(activeStats), [activeStats]);

  return (
    <VideoLinksProvider
      initialPassesUnderPressureVideoLink={activeStats.passesUnderPressure.videoLink}
      initialPassResultsVideoLink={activeStats.passResults.videoLink}
      initialPossessionsVideoLink={activeStats.possessions.videoLink}
    >
      <SgaCornerBrand />

      <div className="shell">
        <header className="report-header">
          <SgaBrand />
          <div className="report-header__intro">
            <p className="report-header__eyebrow">{BRAND.legal}</p>
            <h1 className="report-header__title">{meta.title}</h1>
            <p className="report-header__meta">
              {tab === "progress" ? null : activeStats.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={activeStats.logo} alt="" className="club-logo club-logo--meta" />
              ) : null}
              {tab === "progress" ? "Progress across matches" : tab === "season" ? "Season totals" : tab === "fest" ? `Fest · ${festMatches.length} matches` : match.label}
            </p>
          </div>
        </header>

        <div className="report-grid">
          <AthleteProfileCard name={player.name} club={player.club} clubLogo={player.clubLogo} photoSrc={player.photo}>
            <ExportPdfButton stats={exportStats} />
          </AthleteProfileCard>

          <main className="report-main">
            <div className="view-panel">
              <div className="match-nav__pills view-tabs" role="tablist" aria-label="Report view">
                {(
                  [
                    { id: "match", label: "Match" },
                    { id: "season", label: "Season" },
                    ...(fest ? [{ id: "fest", label: "Fest" } as const] : []),
                    { id: "progress", label: "Progress" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.id}
                    className={`match-nav__pill${tab === item.id ? " is-active" : ""}${item.id === "fest" ? " match-nav__pill--fest" : ""}`}
                    onClick={() => setTab(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {tab === "progress" ? (
                <ProgressView matches={dataMatches} />
              ) : tab === "fest" && fest ? (
                <>
                  <div className="fest-banner">
                    <span className="fest-banner__label">Fest · {festMatches.length} matches combined</span>
                    <span className="fest-banner__logos">
                      {festMatches.map((item) => (
                        <span key={item.id} className="fest-banner__team">
                          {item.logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.logo} alt="" className="club-logo" />
                          ) : null}
                          {item.shortLabel}
                        </span>
                      ))}
                    </span>
                  </div>
                  <div className="match-nav match-nav--season">
                    <SeasonModeToggle mode={seasonMode} onChange={setSeasonMode} />
                  </div>
                  <TopicsBoard topics={topics} minutes={undefined} projected={false} onProjectedChange={setProjected} heading="Fest breakdown" />
                  <SeasonClipPicker matches={festMatches} />
                </>
              ) : tab === "season" ? (
                <>
                  <div className="match-nav match-nav--season">
                    <SeasonModeToggle mode={seasonMode} onChange={setSeasonMode} />
                  </div>
                  <TopicsBoard topics={topics} minutes={undefined} projected={false} onProjectedChange={setProjected} heading="Season breakdown" />
                  <SeasonClipPicker matches={dataMatches} />
                </>
              ) : (
                <>
                  <MatchSwitcher matches={matches} activeId={match.id} onChange={setMatchId} />
                  <TopicsBoard
                    topics={topics}
                    minutes={match.minutes}
                    projected={projected}
                    onProjectedChange={setProjected}
                  />
                </>
              )}
            </div>
          </main>
        </div>

        <footer className="footer">
          <p className="footer__slogan">{BRAND.slogan}</p>
          <p className="footer__rights">All rights reserved.</p>
        </footer>
      </div>
    </VideoLinksProvider>
  );
}
