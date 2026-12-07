import gameStats from "@/data/gameStats.json";

export type PassResultBreakdown = {
  progressive: number;
  neutral: number;
  lost: number;
  /** Subset of lost passes that are turnovers. */
  turnovers?: number;
};

export type DuelAction = {
  actions: number;
  good: number;
  bad: number;
};

export type DuelBlock = {
  offensiveWon: DuelAction;
  offensiveLost: DuelAction;
  fouled: DuelAction;
  defensiveWon: DuelAction;
  defensiveLost: DuelAction;
  fouls: DuelAction;
  interception: DuelAction;
  recovery: DuelAction;
};

export type MatchKind = "baseline" | "session";

export type MatchStats = {
  id: string;
  kind: MatchKind;
  label: string;
  shortLabel: string;
  logo: string;
  goals?: number;
  assists?: number;
  passesUnderPressure: {
    total: number;
    underPressure: number;
    notUnderPressure: number;
    videoLink: string;
  };
  passResults: {
    underPressure: PassResultBreakdown;
    notUnderPressure: PassResultBreakdown;
    videoLink: string;
  };
  possessions: {
    total: number;
    lostBalls: number;
    wrongPasses: number;
    lostPlays: number;
    passTurnover?: number;
    duelTurnover?: number;
    videoLink: string;
  };
  videos?: { label: string; url: string }[];
  duels: DuelBlock | null;
  games?: number;
  /** Data is incomplete (e.g. pressure split still missing). */
  provisional?: boolean;
  /** Tournament or event the match belongs to. */
  event?: string;
  /** No data recorded — shown in the match bar as a non-clickable marker only. */
  placeholder?: boolean;
  /** Minutes played, when shorter than a full match. */
  minutes?: number;
  /** Numbers projected to a full match. */
  projected?: boolean;
  /** Season numbers divided by the games played. */
  perGame?: boolean;
};

export type StatsReport = {
  meta: {
    title: string;
    subtitle: string;
    session: string;
  };
  player: {
    name: string;
    club: string;
    clubLogo: string;
    photo: string;
  };
  matches: MatchStats[];
};

/** Shape consumed by the PDF export of a single match. */
export type GameStats = {
  meta: StatsReport["meta"] & { fileSlug: string; games?: number };
  player: StatsReport["player"];
  opponentLogo: string;
  goals?: number;
  assists?: number;
  passesUnderPressure: MatchStats["passesUnderPressure"];
  passResults: MatchStats["passResults"];
  possessions: MatchStats["possessions"];
  videos?: { label: string; url: string }[];
  duels: DuelBlock | null;
};

export function getStatsReport(): StatsReport {
  return gameStats as StatsReport;
}

export type MatchSummary = {
  totalPasses: number;
  accurate: number;
  inaccurate: number;
  accuracy: number;
  offensiveWon: number;
  offensiveLost: number;
  offensiveWinRate: number;
  defensiveWon: number;
  defensiveLost: number;
  defensiveWinRate: number;
  interceptions: number;
  recoveries: number;
  regains: number;
  goals: number;
  assists: number;
};

type SummarySource = {
  goals?: number;
  assists?: number;
  passesUnderPressure: MatchStats["passesUnderPressure"];
  passResults: MatchStats["passResults"];
  duels: DuelBlock | null;
};

export function combinePassResults(...parts: PassResultBreakdown[]): PassResultBreakdown {
  return parts.reduce(
    (sum, part) => ({
      progressive: sum.progressive + part.progressive,
      neutral: sum.neutral + part.neutral,
      lost: sum.lost + part.lost,
      turnovers: (sum.turnovers ?? 0) + (part.turnovers ?? 0),
    }),
    { progressive: 0, neutral: 0, lost: 0 },
  );
}

function rate(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

const normalizeClipLabel = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

function findClip(
  videos: { label: string; url: string }[] | undefined,
  aliases: string[],
): { label: string; url: string } | undefined {
  if (!videos?.length) return undefined;
  const keys = new Set(aliases.map(normalizeClipLabel));
  return videos.find((video) => keys.has(normalizeClipLabel(video.label)));
}

export function clipUrl(videos: { label: string; url: string }[] | undefined, ...aliases: string[]): string | undefined {
  const url = findClip(videos, aliases)?.url;
  return url ? url : undefined;
}

/** Clip entry for a label — href once the url is filled, hasClip while the upload is still pending. */
export type ClipRef = { href?: string; hasClip: boolean };

export function clipRef(videos: { label: string; url: string }[] | undefined, ...aliases: string[]): ClipRef {
  const clip = findClip(videos, aliases);
  if (!clip) return { hasClip: false };
  return { href: clip.url || undefined, hasClip: true };
}

/** Season clips are not consolidated: the href only names the clip, and a picker lists each match's link. */
export const SEASON_CLIP_PREFIX = "#season-clip:";

export function isSeasonClipHref(href: string | undefined): boolean {
  return href?.startsWith(SEASON_CLIP_PREFIX) ?? false;
}

/** One entry per clip label recorded with a link in at least one match. */
function seasonVideos(matches: MatchStats[]): { label: string; url: string }[] {
  const seen = new Map<string, string>();
  for (const match of matches) {
    for (const video of match.videos ?? []) {
      const key = normalizeClipLabel(video.label);
      if (video.url && !seen.has(key)) seen.set(key, video.label);
    }
  }
  return [...seen.values()].map((label) => ({ label, url: SEASON_CLIP_PREFIX + encodeURIComponent(label) }));
}

export type SeasonClipChoice = { id: string; label: string; logo: string; url: string; order: number };

/** Matches that have a link for the clip named in a season href, in match order. */
export function seasonClipChoices(matches: MatchStats[], href: string): { label: string; choices: SeasonClipChoice[] } {
  const label = decodeURIComponent(href.slice(SEASON_CLIP_PREFIX.length));
  const choices = matches.flatMap((match, index) => {
    const url = clipUrl(match.videos, label);
    return url ? [{ id: match.id, label: match.label, logo: match.logo, url, order: index + 1 }] : [];
  });
  return { label, choices };
}

/** Whole numbers stay as they are; averages show one decimal. */
export function formatCount(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return (Math.round(value * 10) / 10).toFixed(1).replace(/\.0$/, "");
}

/** Average per recorded game, with one decimal when it is not a whole number. */
export function perGame(total: number, games: number): string {
  const value = games > 0 ? total / games : 0;
  const rounded = Math.round(value * 10) / 10;
  return rounded.toFixed(1).replace(/\.0$/, "");
}

export type PassTotals = PassResultBreakdown & {
  accurate: number;
  inaccurate: number;
  total: number;
};

/** Accurate passes are progressive plus neutral. Inaccurate passes are the lost ones. */
export function passTotals(source: { passResults: MatchStats["passResults"] }): PassTotals {
  const combined = combinePassResults(source.passResults.underPressure, source.passResults.notUnderPressure);
  const accurate = combined.progressive + combined.neutral;
  const inaccurate = combined.lost;
  return { ...combined, accurate, inaccurate, total: accurate + inaccurate };
}

export function matchSummary(source: SummarySource): MatchSummary | null {
  if (!source.duels) return null;
  const offensiveWon = source.duels.offensiveWon.actions;
  const offensiveLost = source.duels.offensiveLost.actions;
  const defensiveWon = source.duels.defensiveWon.actions;
  const defensiveLost = source.duels.defensiveLost.actions;
  const interceptions = source.duels.interception.actions;
  const recoveries = source.duels.recovery.actions;
  const passes = passTotals(source);

  return {
    totalPasses: source.passesUnderPressure.total,
    accurate: passes.accurate,
    inaccurate: passes.inaccurate,
    accuracy: rate(passes.accurate, passes.total),
    offensiveWon,
    offensiveLost,
    offensiveWinRate: rate(offensiveWon, offensiveWon + offensiveLost),
    defensiveWon,
    defensiveLost,
    defensiveWinRate: rate(defensiveWon, defensiveWon + defensiveLost),
    interceptions,
    recoveries,
    regains: interceptions + recoveries,
    goals: source.goals ?? 0,
    assists: source.assists ?? 0,
  };
}

function addAction(left: DuelAction, right: DuelAction): DuelAction {
  return {
    actions: left.actions + right.actions,
    good: left.good + right.good,
    bad: left.bad + right.bad,
  };
}

function addDuels(left: DuelBlock, right: DuelBlock): DuelBlock {
  return {
    offensiveWon: addAction(left.offensiveWon, right.offensiveWon),
    offensiveLost: addAction(left.offensiveLost, right.offensiveLost),
    fouled: addAction(left.fouled, right.fouled),
    defensiveWon: addAction(left.defensiveWon, right.defensiveWon),
    defensiveLost: addAction(left.defensiveLost, right.defensiveLost),
    fouls: addAction(left.fouls, right.fouls),
    interception: addAction(left.interception, right.interception),
    recovery: addAction(left.recovery, right.recovery),
  };
}

/** Same match shape as the individual games, with every recorded number added together. */
export function seasonMatch(matches: MatchStats[]): MatchStats {
  const duels = matches.flatMap((match) => (match.duels ? [match.duels] : []));

  return {
    id: "season",
    kind: "session",
    label: "Season",
    shortLabel: "Season",
    logo: "",
    goals: matches.reduce((sum, match) => sum + (match.goals ?? 0), 0),
    assists: matches.reduce((sum, match) => sum + (match.assists ?? 0), 0),
    passesUnderPressure: {
      total: matches.reduce((sum, match) => sum + match.passesUnderPressure.total, 0),
      underPressure: matches.reduce((sum, match) => sum + match.passesUnderPressure.underPressure, 0),
      notUnderPressure: matches.reduce((sum, match) => sum + match.passesUnderPressure.notUnderPressure, 0),
      videoLink: "",
    },
    passResults: {
      underPressure: combinePassResults(...matches.map((match) => match.passResults.underPressure)),
      notUnderPressure: combinePassResults(...matches.map((match) => match.passResults.notUnderPressure)),
      videoLink: "",
    },
    possessions: {
      total: matches.reduce((sum, match) => sum + match.possessions.total, 0),
      lostBalls: matches.reduce((sum, match) => sum + match.possessions.lostBalls, 0),
      wrongPasses: matches.reduce((sum, match) => sum + match.possessions.wrongPasses, 0),
      lostPlays: matches.reduce((sum, match) => sum + match.possessions.lostPlays, 0),
      passTurnover: matches.reduce((sum, match) => sum + (match.possessions.passTurnover ?? 0), 0),
      duelTurnover: matches.reduce((sum, match) => sum + (match.possessions.duelTurnover ?? 0), 0),
      videoLink: "",
    },
    videos: seasonVideos(matches),
    duels: duels.length > 0 ? duels.reduce(addDuels) : null,
    games: matches.length,
  };
}

function scaleNumbers<T>(value: T, factor: number, round = false): T {
  if (typeof value === "number") return (round ? Math.round(value * factor) : value * factor) as T;
  if (Array.isArray(value) || value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, scaleNumbers(item, factor, round)]),
  ) as T;
}

/** Match numbers projected to a full game, based on the minutes actually played. */
export function projectedMatch(match: MatchStats, targetMinutes = 90): MatchStats {
  const factor = (match.minutes ?? targetMinutes) > 0 ? targetMinutes / (match.minutes ?? targetMinutes) : 1;

  return {
    ...match,
    goals: match.goals !== undefined ? Math.round(match.goals * factor) : undefined,
    assists: match.assists !== undefined ? Math.round(match.assists * factor) : undefined,
    passesUnderPressure: scaleNumbers(match.passesUnderPressure, factor, true),
    passResults: scaleNumbers(match.passResults, factor, true),
    possessions: scaleNumbers(match.possessions, factor, true),
    duels: scaleNumbers(match.duels, factor, true),
    projected: true,
  };
}

/** Season match with every absolute number divided by the games played. Shares stay the same. */
export function perGameMatch(season: MatchStats): MatchStats {
  const games = season.games ?? 0;
  const factor = games > 0 ? 1 / games : 0;

  return {
    ...season,
    label: `${season.label} · Per game`,
    goals: (season.goals ?? 0) * factor,
    assists: (season.assists ?? 0) * factor,
    passesUnderPressure: scaleNumbers(season.passesUnderPressure, factor),
    passResults: scaleNumbers(season.passResults, factor),
    possessions: scaleNumbers(season.possessions, factor),
    duels: scaleNumbers(season.duels, factor),
    games: undefined,
    perGame: true,
  };
}

export function toGameStats(report: StatsReport, match: MatchStats): GameStats {
  return {
    meta: {
      ...report.meta,
      subtitle: match.label,
      session: match.kind === "baseline" ? "001" : report.meta.session,
      fileSlug: `${report.meta.session}-${match.id}${match.perGame ? "-per-game" : ""}`,
      games: match.games,
    },
    player: report.player,
    opponentLogo: match.logo,
    goals: match.goals,
    assists: match.assists,
    passesUnderPressure: match.passesUnderPressure,
    passResults: match.passResults,
    possessions: match.possessions,
    videos: match.videos,
    duels: match.duels,
  };
}

export type ProgressPoint = {
  id: string;
  label: string;
  shortLabel: string;
  logo: string;
  volume: number;
  /** Success rate in percent (0-100). */
  rate?: number;
  rateDetail?: string;
  /** Minutes played, when shorter than a full match. */
  minutes?: number;
  event?: string;
};

export type ProgressMetric = {
  id: string;
  title: string;
  phase: "offensive" | "defensive";
  volumeLabel: string;
  rateLabel?: string;
  points: ProgressPoint[];
};

/** Metrics tracked in every match, ready for match-by-match trend charts. */
export function progressMetrics(matches: MatchStats[]): ProgressMetric[] {
  const base = (match: MatchStats) => ({
    id: match.id,
    label: match.label,
    shortLabel: match.shortLabel,
    logo: match.logo,
    minutes: match.minutes,
    event: match.event,
  });
  const everyDuels = matches.every((match) => match.duels != null);

  const metrics: (ProgressMetric | null)[] = [
    {
      id: "passes",
      title: "Passes",
      phase: "offensive",
      volumeLabel: "Passes",
      rateLabel: "Accurate",
      points: matches.map((match) => {
        const passes = passTotals(match);
        return {
          ...base(match),
          volume: passes.total,
          rate: rate(passes.accurate, passes.total),
          rateDetail: `${passes.accurate} of ${passes.total} accurate`,
        };
      }),
    },
    {
      id: "progressive-passes",
      title: "Progressive Passes",
      phase: "offensive",
      volumeLabel: "Progressive",
      rateLabel: "Share of passes",
      points: matches.map((match) => {
        const passes = passTotals(match);
        return {
          ...base(match),
          volume: passes.progressive,
          rate: rate(passes.progressive, passes.total),
          rateDetail: `${passes.progressive} of ${passes.total} passes`,
        };
      }),
    },
    {
      id: "possessions",
      title: "Possessions",
      phase: "offensive",
      volumeLabel: "Possessions",
      rateLabel: "Kept",
      points: matches.map((match) => {
        const kept = match.possessions.total - match.possessions.lostPlays;
        return {
          ...base(match),
          volume: match.possessions.total,
          rate: rate(kept, match.possessions.total),
          rateDetail: `${kept} of ${match.possessions.total} kept`,
        };
      }),
    },
    everyDuels
      ? {
          id: "offensive-duels",
          title: "Offensive Duels",
          phase: "offensive",
          volumeLabel: "Duels",
          rateLabel: "Won",
          points: matches.map((match) => {
            const won = match.duels?.offensiveWon.actions ?? 0;
            const lost = match.duels?.offensiveLost.actions ?? 0;
            const total = won + lost;
            return {
              ...base(match),
              volume: total,
              rate: rate(won, total),
              rateDetail: `${won} of ${total} won`,
            };
          }),
        }
      : null,
    {
      id: "turnovers",
      title: "Turnovers",
      phase: "offensive",
      volumeLabel: "Turnovers",
      rateLabel: "% of possession",
      points: matches.map((match) => {
        const turnovers = (match.possessions.passTurnover ?? 0) + (match.possessions.duelTurnover ?? 0);
        return {
          ...base(match),
          volume: turnovers,
          rate: rate(turnovers, match.possessions.total),
          rateDetail: `${turnovers} of ${match.possessions.total} possessions`,
        };
      }),
    },
    everyDuels
      ? {
          id: "defensive-duels",
          title: "Defensive Duels",
          phase: "defensive",
          volumeLabel: "Duels",
          rateLabel: "Won",
          points: matches.map((match) => {
            const won = match.duels?.defensiveWon.actions ?? 0;
            const lost = match.duels?.defensiveLost.actions ?? 0;
            const total = won + lost;
            return {
              ...base(match),
              volume: total,
              rate: rate(won, total),
              rateDetail: `${won} of ${total} won`,
            };
          }),
        }
      : null,
    everyDuels
      ? {
          id: "tackles",
          title: "Tackles",
          phase: "defensive",
          volumeLabel: "Tackles",
          points: matches.map((match) => ({
            ...base(match),
            volume: (match.duels?.interception.actions ?? 0) + (match.duels?.recovery.actions ?? 0),
          })),
        }
      : null,
  ];

  return metrics.filter((metric): metric is ProgressMetric => metric !== null);
}
