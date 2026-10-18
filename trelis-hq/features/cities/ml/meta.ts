import type { CityMeta, DistrictMeta, Kpis, NoteLink, TourStop } from '../engine/types';
import { districts } from './content/districts';
import type { DistrictId } from './content/types';
import { DISTRICT_POS as DP } from './layout';
import { percent, plural, rows, score } from './sim/format';

// ML City as the client sees it: districts, note links, tour. No lesson markdown here
// (the route renders lessons on the server), so this module is safe to import in the browser.

const NOTE = 'my-work-cheatsheet';
const link = (headingId: string, label: string): NoteLink => ({ slug: NOTE, headingId, label });

const L = {
  project: link('project-1--retail-credit-risk-system', 'Project 1: the retail credit risk system'),
  picture: link('the-project-in-one-picture', 'The project in one picture'),
  frame: link('phase-1--frame-the-problem', 'Frame the problem'),
  raw: link('step-1--the-raw-data', 'Step 1: the raw data'),
  target: link('step-2--define-default-the-target', 'Step 2: define default, the target'),
  clean: link('clean', 'Clean'),
  binning: link('step-4--bin-every-input-and-give-each-band-a-weight-of-evidence', 'Step 4: bin every input, give each band a weight of evidence'),
  eda: link('explore-eda', 'Explore: EDA'),
  features: link('phase-3--build-features', 'Phase 3: build features'),
  iv: link('step-5--pick-the-inputs-information-value', 'Step 5: pick the inputs, information value'),
  split: link('step-3--split-the-data', 'Step 3: split the data'),
  leakage: link('leakage--the-silent-killer', 'Leakage, the silent killer'),
  baseline: link('start-with-a-baseline', 'Start with a baseline'),
  logistic: link('step-6--predict-default-logistic-regression', 'Step 6: predict default, logistic regression'),
  algorithms: link('the-algorithm-cheatsheet', 'The algorithm cheatsheet'),
  champion: link('choose-the-champion', 'Choose the champion'),
  overfit: link('overfitting-and-underfitting', 'Overfitting and underfitting'),
  imbalance: link('class-imbalance--when-the-thing-you-care-about-is-rare', 'Class imbalance: when the thing you care about is rare'),
  validate: link('step-9--validate-the-model-does-it-work', 'Step 9: validate the model'),
  auc: link('ranking--auc-and-gini', 'Ranking: AUC and Gini'),
  confusion: link('measuring-a-classifier-the-confusion-matrix', 'Measuring a classifier: the confusion matrix'),
  scorecard: link('step-7--the-scorecard-turn-the-model-into-points', 'Step 7: the scorecard'),
  explain: link('explain-the-model', 'Explain the model'),
  rating: link('step-8--the-rating-scale-eight-grades', 'Step 8: the rating scale'),
  ship: link('phase-6--ship-and-watch', 'Phase 6: ship and watch'),
  psi: link('stability--psi-and-csi', 'Stability: PSI and CSI'),
  monitoring: link('step-15--portfolio-monitoring', 'Step 15: portfolio monitoring'),
  results: link('the-results--and-what-they-mean', 'The results, and what they mean'),
};

/** Each district's matching sections of the my-work cheatsheet: Project 1 and Part C (ids checked by a test against the rendered note). */
export const NOTE_LINKS: Record<DistrictId, NoteLink[]> = {
  source: [L.frame, L.raw, L.target],
  sorting: [L.clean, L.raw],
  lookout: [L.eda, L.binning],
  forge: [L.binning, L.iv, L.features],
  dam: [L.split, L.leakage],
  training: [L.logistic, L.baseline],
  arena: [L.algorithms, L.champion, L.overfit],
  balance: [L.imbalance],
  test: [L.validate, L.auc, L.confusion],
  lighthouse: [L.scorecard, L.explain, L.rating],
  harbour: [L.ship, L.rating],
  weather: [L.psi, L.ship, L.monitoring],
};

export const ML_DISTRICTS: DistrictMeta[] = districts.map(({ id, order, name, landmark, purpose }) => ({
  id,
  order,
  name,
  landmark,
  purpose,
  noteLinks: NOTE_LINKS[id],
}));

export const DISTRICT_COLOUR: Record<string, string> = Object.fromEntries(districts.map((d) => [d.id, d.colour]));

// Each tour stop is the story line plus what the district's instrument shows right now.
const STOP_CAPTIONS: Record<DistrictId, string> = {
  source: 'Every model begins as a question. At the Source the problem is framed: will this loan default within 12 months? Then the rows are fetched and the river of data starts to flow.',
  sorting: 'Real data arrives messy. The Sorting Yard handles blanks, strange values and wrong types, and gives a missing value its own bin rather than a guess.',
  lookout: 'From the hilltop you look before you build: how big, how rare the target is, how risk moves across each column and across the years.',
  forge: 'The Forge turns raw columns into inputs. Each is cut into bands, every band gets a weight of evidence, and weak inputs are dropped by information value.',
  dam: 'The Dam holds data back for honest testing. Train on the past, test on a later year, and keep anything from the future out. A leak here ruins the model silently.',
  training: 'First a baseline, then logistic regression: add up the evidence, turn it into a probability. Simple, readable, and the credit standard.',
  arena: 'In the Arena trees, forests and boosting compete with the baseline. The model grows here as batches reach it. The best score alone does not win.',
  balance: 'Defaults are rare, so accuracy lies. The Scales are where weights, resampling and the threshold are set so the rare thing still counts.',
  test: 'The Test Track runs the model on loans it has never seen: does it rank, are its probabilities right, is it stable? Passing one test is not passing all.',
  lighthouse: 'The Lighthouse explains the model: a scorecard anyone can add up, coefficients, and SHAP for the more complex models.',
  harbour: 'At the Harbour the model is documented, checked by someone independent and shipped, either scoring everything nightly or each application as it arrives.',
  weather: 'The Weather Station watches for drift. When today’s borrowers stop looking like the ones the model learned from, PSI rises and a retrain sets off.',
};

/** What each district shows right now, in words, from the living valley's numbers. Empty before it has run. */
export function liveLine(id: string, k: Kpis): string {
  if (k.open === undefined) return '';
  const n = (key: string) => k[key] ?? 0;
  switch (id as DistrictId) {
    case 'source':
      return `The model has learned from ${rows(n('rows'))} loans so far, ${percent(n('defaultRate'), 2)} of them defaults. The real project data is 466,285 loans with 3.44% defaults.`;
    case 'sorting':
      return `${plural(n('arrivedSorting'), 'batch', 'batches')} cleaned so far, ${rows(n('rowsSorting'))} rows through the chutes. A blank gets its own MISSING band, not a guess.`;
    case 'lookout':
      return `From ${rows(n('rows'))} loans the default rate settles at ${percent(n('defaultRate'), 2)}, close to the 3.44% EDA finds in the real data. Rare targets need care later.`;
    case 'forge':
      return `${plural(n('features'), 'input')} kept so far, up to the project’s 10 (it tested 48, 12 cleared IV 0.02 and 2 were dropped as unstable). ${plural(n('forged'), 'batch', 'batches')} forged.`;
    case 'dam':
      return n('leakHours')
        ? `A data leak is flagged for ${plural(n('leakHours'), 'more hour')}: the gate lamp is red and the model scores too well to be true.`
        : 'Gate lamp green: nothing from the future has crossed. The project split 184,525 train, 46,132 test and 235,628 out-of-time (2014) loans.';
    case 'training':
      return `Model version ${n('version')} learned from ${rows(n('rows'))} loans. The trains passing here are the next batches it will train on.`;
    case 'arena':
      return `The model tree has an AUC of ${score(n('auc'))} and a Gini of ${score(n('gini'))}${n('leakHours') ? ' (inflated by a leak)' : ''}, growing towards the 0.692 AUC the project’s Model B scored out of time.`;
    case 'balance':
      return `Defaults are ${percent(n('defaultRate'), 2)} of loans, so “nobody defaults” would be ${percent(100 - n('defaultRate'), 1)} accurate and catch nobody. That is why ranking, not accuracy, is the test.`;
    case 'test':
      return `${plural(n('arrivedTest'), 'batch', 'batches')} through the Test Track. AUC ${score(n('auc'))}, Gini ${score(n('gini'))}; the project’s Model B scored 0.692 and 0.385 on 2014.`;
    case 'lighthouse':
      return `Model version ${n('version')} is explained by ${plural(n('features'), 'input')}, each worth points on the scorecard: 600 points at odds of 50 to 1, every 20 points doubling them.`;
    case 'harbour':
      return `Model version ${n('version')} is live and has scored ${rows(n('scored'))} loans.${n('retrainNeeded') ? ' A retrained model is on its way to the Harbour.' : ` Retrains so far: ${n('retrains')}.`}`;
    case 'weather':
      return `PSI ${score(n('psi'))}: ${
        n('psiLevel') >= 2
          ? 'shifted, review the model (above 0.25). Today’s borrowers no longer look like the training ones.'
          : n('psiLevel') === 1
            ? 'watch it (0.1 to 0.25). The population is starting to move.'
            : 'stable (below 0.1). Today’s borrowers still look like the ones the model learned from.'
      }${
        n('retrainNeeded') ? ' A retraining run is under way.' : ''
      }${n('stormHours') ? ` A drift storm has ${plural(n('stormHours'), 'hour')} left.` : ''}`;
  }
  return '';
}

const withLive = (id: DistrictId) => (k: Kpis) => {
  const live = liveLine(id, k);
  return live ? `${STOP_CAPTIONS[id]} Right now: ${live}` : STOP_CAPTIONS[id];
};

const CENTRE = { x: -2, z: -2 };

export const ML_TOUR: TourStop[] = [
  {
    camera: { x: CENTRE.x, z: CENTRE.z, zoom: 1, el: 0.62 },
    title: 'One dataset, downstream',
    caption: (k) =>
      `Twelve districts along a river. Follow batches of loans from the Source to the Weather Station on the rail line, built on one real project.${
        k.open !== undefined ? ` The tree at the Arena is the model; watch it grow as batches reach it.` : ''
      }`,
  },
  ...districts.map((d) => ({ districtId: d.id, title: d.name, caption: withLive(d.id) })),
  {
    camera: { x: CENTRE.x, z: CENTRE.z, zoom: 0.95, az: Math.PI / 2, el: 0.7 },
    title: 'The whole valley',
    caption: (k) =>
      `Frame, clean, look, build, split, train, compete, balance, test, explain, ship, watch.${
        k.open !== undefined ? ` Right now: model version ${k.version ?? 1}, AUC ${score(k.auc ?? 0)}, PSI ${score(k.psi ?? 0)}.` : ''
      } Open any district to read its lesson.`,
  },
];

export const ML_META: CityMeta = {
  id: 'ml',
  name: 'ML City',
  tagline: 'Follow one dataset from raw rows to a model in production, down a river valley at golden hour.',
  story: 'Follow batches of loans from the Source to the Weather Station. Each district holds one stage of building a credit model: framing, cleaning, looking, features, splits, training, competing, balancing, testing, explaining, shipping and watching. The running example is a real project on 466,285 public loans.',
  accent: { css: 'var(--city-ml)', hex: '#2FB28C' },
  districts: ML_DISTRICTS,
  tour: ML_TOUR,
  hour: 17.5,
  order: 'in the order the data flows',
  light: { sun: '#FFB35C', sunBoost: 1.15, fog: ['#F2C98E', 300, 560] },
  kpis: [
    { key: 'rows', label: 'Rows', format: rows, upIsGood: true },
    { key: 'features', label: 'Features', format: (v) => String(Math.round(v)), upIsGood: true },
    { key: 'auc', label: 'AUC', format: score, upIsGood: true },
    { key: 'gini', label: 'Gini', format: score, upIsGood: true },
    { key: 'psi', label: 'PSI', format: score, upIsGood: false },
  ],
  live: liveLine,
  cinema: [
    { x: DP.arena.x, z: DP.arena.z, zoom: 2.4, az: -0.4, el: 0.45 },
    { x: DP.dam.x, z: DP.dam.z, zoom: 2.2, az: 0.8, el: 0.42 },
    { x: DP.lighthouse.x, z: DP.lighthouse.z, zoom: 2.2, az: -0.9, el: 0.5 },
    { x: DP.weather.x, z: DP.weather.z, zoom: 2, az: 0.3, el: 0.5 },
    { x: CENTRE.x, z: CENTRE.z, zoom: 1.05, az: 0.3, el: 0.55 },
  ],
};
