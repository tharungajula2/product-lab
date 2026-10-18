// Every parameter of the toy foundry in one place. All numbers are illustrative: they are
// chosen to make the ideas visible (specs, context, checks), not to measure any real tool.

export const RULES = {
  /** Robots (agents) in the Workshop, and parallel checks in the QC Lab. */
  agents: 4,
  qcLanes: 2,
  /** One agent's context window, in tokens. */
  window: 200_000,
  /** Chance per sim minute that a new task arrives, and the most tasks open at once. */
  intakeChance: 1 / 11,
  maxOpen: 22,
  /** Minutes per stage and tokens used per working minute. */
  draftMin: 12,
  workMin: [24, 48] as const,
  qcMin: 7,
  tokensPerWorkMin: 1100,
  tokensPerDraftMin: 400,
  tokensPerQcMin: 500,
  /** Spec clarity: a clear spec and a vague one (the "vague spec" event). */
  specClear: [0.82, 0.98] as const,
  specVague: [0.38, 0.6] as const,
  /** Quality of work: 1 for a fresh context, less as it fills, much less once it overflows. */
  ctxWarn: 0.8,
  ctxWarnQuality: 0.92,
  ctxOverQuality: 0.7,
  /** An agent whose context passes this share at the end of a task writes its notes and restarts clean. */
  handoffAt: 0.88,
  handoffMin: 5,
  handoffCtx: 0.07,
  overflowCtx: 1.05,
  /** QC: chance a piece of work passes = base × spec clarity × work quality + a boost per earlier attempt. */
  baseQuality: 0.97,
  retryBoost: 0.1,
  /** A flaky test turns this share of good passes into false rejects. */
  flakyFactor: 0.6,
  /** Rework is quicker than a first build. */
  reworkShare: 0.6,
  /** Event lengths, in sim minutes. */
  vagueMinutes: 360,
  flakyMinutes: 180,
  /** Blended price per million tokens, in rupees (illustrative; real prices differ by model and change often). */
  rupeesPerMillionTokens: 450,
  /** QC results kept for the rolling pass rate. */
  recent: 40,
} as const;
