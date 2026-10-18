// Every parameter of the toy valley in one place. The numbers marked "project" are quoted from
// content/notes/life/my-work/my-work-cheatsheet.md (Project 1); everything else is illustrative:
// chosen to make the ideas visible, not to measure any real model.

export const RULES = {
  /** Project: the 12-month default rate of the target (16,018 of 466,285 loans). */
  defaultRate: 0.0344,
  /** Project: Model B out-of-time AUC. The toy model's learning curve tops out here. */
  aucCap: 0.692,
  /** Project: inputs kept in Model B. */
  featuresCap: 10,
  /** Project: score PSI of Model B, train against 2014. */
  psiBase: 0.007,
  /** Project: PSI reading bands. */
  psiWatch: 0.1,
  psiShift: 0.25,

  /** Stations on the rail line (0 = The Source … 11 = Weather Station) and the legs between them. */
  stations: 12,
  /** Minutes a batch takes to travel one leg, and to be scored at the end. */
  legMin: [7, 13] as const,
  dwellMin: 6,
  /** Chance per sim minute that a new batch of loans leaves The Source, and the most open at once. */
  intakeChance: 1 / 12,
  maxBatches: 11,
  /** Rows in one batch of loans. */
  batchRows: [3000, 7000] as const,

  /** The model before the first batch of the run. */
  startRows: 60_000,
  startFeatures: 5,
  /** Rows at which the toy model has learned about 63% of what it can. */
  learnRows: 40_000,
  /** Batches through the Forge per extra input kept. */
  batchesPerFeature: 3,
  /** How much a model with few inputs gives away: factor = floor + (1 - floor) * features / cap. */
  featureFloor: 0.6,

  /** Drift: PSI added per sim minute, in normal weather and in a drift storm. A bank month is 120 sim minutes. */
  driftRate: 0.00005,
  stormRate: 0.0016,
  stormMinutes: 180,
  /** The AUC lost to drift: (PSI - watch line) * this, at most `driftMaxLoss`. */
  driftLossSlope: 0.25,
  driftMaxLoss: 0.06,

  /** A data leak: for a while the toy model scores suspiciously near perfectly. */
  leakMinutes: 150,
  leakAuc: 0.985,

  /** One month on the HUD clock, in sim minutes. */
  monthMinutes: 120,
} as const;
