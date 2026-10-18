import type { District } from './types';

export const districts: District[] = [
  { id: 'source', order: 1, name: 'The Source', landmark: 'Spring house beside a lake', purpose: 'Framing the problem, the target (default) and the data', colour: '#9CCFB4' },
  { id: 'sorting', order: 2, name: 'Sorting Yard', landmark: 'Rail yard with sorting chutes and bins', purpose: 'Cleaning: missing values, outliers and types', colour: '#A9D2A8' },
  { id: 'lookout', order: 3, name: 'The Lookout', landmark: 'Hilltop observatory over the valley', purpose: 'EDA: distributions, relationships, what the data says', colour: '#8FC9A5' },
  { id: 'forge', order: 4, name: 'The Forge', landmark: 'Smithy with a glowing furnace', purpose: 'Features: encoding, binning, weight of evidence and information value', colour: '#B8CFA0' },
  { id: 'dam', order: 5, name: 'The Dam', landmark: 'Concrete dam with a spillway', purpose: 'Splits: train, test, out-of-time, and leakage', colour: '#9AC9B8' },
  { id: 'training', order: 6, name: 'Training Grounds', landmark: 'Practice field with hurdles', purpose: 'Baselines and logistic regression', colour: '#AAD3A2' },
  { id: 'arena', order: 7, name: 'The Arena', landmark: 'Stadium with a growing model tree', purpose: 'Trees, forests, boosting; neural networks kept light', colour: '#92CBAA' },
  { id: 'balance', order: 8, name: 'Balance Scales', landmark: 'Giant scales weighing a few coral stones', purpose: 'Class imbalance: weights, SMOTE and thresholds', colour: '#B5D2A4' },
  { id: 'test', order: 9, name: 'Test Track', landmark: 'Race track with a timing gantry', purpose: 'Metrics: AUC, Gini, KS, precision, recall and calibration', colour: '#9FCFB2' },
  { id: 'lighthouse', order: 10, name: 'The Lighthouse', landmark: 'Striped lighthouse on a headland', purpose: 'Explainability: scorecards, coefficients and SHAP', colour: '#A4CDB6' },
  { id: 'harbour', order: 11, name: 'The Harbour', landmark: 'Quay where the model is loaded and sails out', purpose: 'Deployment: scoring, batch or real time, model documentation', colour: '#98C9BE' },
  { id: 'weather', order: 12, name: 'Weather Station', landmark: 'Weather mast on a hill with drifting clouds', purpose: 'Monitoring: PSI, drift, retraining and model risk', colour: '#A8D0AA' },
];
