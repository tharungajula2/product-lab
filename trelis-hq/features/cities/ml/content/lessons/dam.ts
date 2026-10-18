import type { Lesson } from '../types';

export const damLesson: Lesson = {
  district: 'dam',
  minutes: 7,
  verified: true,
  idea: 'The Dam holds data back so you can test honestly. Split by time, learn everything on the training slice only, and ask of every input "would I know this at the moment of prediction?". Anything that fails that question is leakage, and it ruins a model silently.',
  surface: `
## 1 — Hide some data

| Part | Typical share | Used for |
|---|---|---|
| Training set | 60–80% | Learning the model |
| Validation set | 10–20% | Comparing models and tuning |
| Test set | 10–20% | One final, honest check, touched once |

| Split style | When to use |
|---|---|
| Random | Examples are independent, no time order |
| Stratified | The target is rare; keeps the same rate in every part |
| Out-of-time | Anything used on future cases, like credit |

## 2 — How the project split its 466,285 loans

| Sample | Loans | Defaults | Default rate | Used for |
|---|---|---|---|---|
| Train (80% of 2007–2013) | 184,525 | 6,329 | 3.43% | Building everything |
| Test (20% of 2007–2013) | 46,132 | 1,582 | 3.43% | Unseen loans from the same years |
| Out-of-time (all of 2014) | 235,628 | 8,107 | 3.44% | A later year, like real life |

- **Stratified:** the default rate is 3.43% in both parts, so neither is luckier
- **Out-of-time:** a model is always used on future loans, so testing on a later year is the honest test
- **Fixed seed (42):** the same split comes out every run
- The code checks that no loan ID appears in two samples

## 3 — Leakage, the silent killer

Leakage is when training data contains information that would not exist at the moment of prediction.

| Leak | Why it leaks |
|---|---|
| Total payments received, in a default model | Only known after the loan runs |
| Collections team assigned | Only happens after trouble starts |
| Filling blanks or scaling with the whole dataset before splitting | Test data quietly shapes the training |
| Random split of time-ordered data | The model sees the future during training |

The golden rule: everything the model learns, including bins, fill values and weights, is learned from the training set only and then applied unchanged to validation and test.
`,
  deeper: `
## The code refuses

The project writes its variable groups into a configuration file, and the code refuses to run if a banned column reaches the PD model. A rule that depends on people remembering is weaker than one the program enforces.

## The tell-tale sign

A leak looks like success. Test scores that are far too good are a warning, which is why the information value scale marks anything above 0.5 as suspicious. If a model scores close to perfect on a hard problem, look for the leak before you celebrate.

## Cross-validation

When data is limited, split the training set into, say, 5 folds. Train on 4, check on the 5th, repeat so each fold is checked once, and average the five scores. It is more reliable than one lucky or unlucky split. Time-ordered data still needs the out-of-time check.

## Why out-of-time matters

A random 80/20 split mixes years. The out-of-time test asks the harder question: a model built on 2007–2013, how does it do on 2014? The project's Model B holds up on that test, ranking 2014 borrowers slightly better than its training loans.

## In a bank

The split design is signed off by validation before the model is built. Changing it after seeing results is not allowed, because that is how a test set stops being a test.
`,
};
