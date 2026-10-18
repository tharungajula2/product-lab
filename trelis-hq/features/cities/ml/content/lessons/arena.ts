import type { Lesson } from '../types';

export const arenaLesson: Lesson = {
  district: 'arena',
  minutes: 8,
  verified: true,
  idea: 'In the Arena many models compete on the same data. Trees ask yes/no questions, forests average hundreds of trees, boosting builds trees that fix each other’s mistakes, and neural networks stack layers. The highest score does not automatically win: you also weigh stability, explainability and the rules you work under.',
  surface: `
## 1 — The competitors

| Algorithm | How it thinks, in one line | Explainable? |
|---|---|---|
| Logistic regression | Adds up weighted evidence, squashes it into a probability | Very |
| Decision tree | Asks a series of yes/no questions | Yes |
| Random forest | Many trees on random slices of data, voting together | Partly |
| Gradient boosting | Trees built one after another, each fixing the last one’s errors | Partly |
| Neural network | Layers of simple units that learn patterns step by step | Hardly |

Gradient boosting (XGBoost, LightGBM, CatBoost) is usually the most accurate on table-shaped data. Neural networks shine on images, text and sound, and need a lot of data.

## 2 — Try many models, fairly

Same training data, same validation data, same scoring. A typical order:

| Round | Candidates | Why |
|---|---|---|
| 1 | Baseline, logistic regression | The bar to beat, and a readable benchmark |
| 2 | Decision tree, random forest | Catch patterns that are not straight lines |
| 3 | Gradient boosting | Usually the strongest on tables |
| 4 | Neural network | Only if the data is large or unstructured |

## 3 — Overfitting and underfitting

| | Underfitting | Good fit | Overfitting |
|---|---|---|---|
| Training score | Poor | Good | Excellent |
| Validation score | Poor | Good, close to training | Much worse |
| Fix | More features, a more flexible model | — | Simpler model, more data, regularisation |

## 4 — Choose the champion

The cheatsheet’s illustration (not project data): a gradient-boosting model scores 0.80 AUC, logistic regression 0.74. A bank might still pick logistic regression as the champion, because every decline must be explained, and keep boosting as the challenger that shows how much accuracy is being given up.
`,
  deeper: `
## Each algorithm in a paragraph

**Decision tree.** A flowchart the model builds itself, with each question chosen to split the data into the purest groups. Deep trees memorise the data, so depth is limited.

**Random forest.** Hundreds of trees, each on a random sample of rows and a random subset of features, averaged. Each tree is wrong in its own way and the errors cancel. This kind of ensembling is called bagging.

**Gradient boosting.** Small trees one after another; each focuses on the mistakes so far, and a learning rate controls how much each is trusted. This kind is boosting. Project 1’s loss model uses one: its second stage is a gradient boosting regressor.

**Neural network.** Layers of neurons, each a weighted sum passed through an activation function that adds a bend. Training sends the error backwards to adjust every weight (backpropagation). Kept light here: it needs lots of data and is a black box.

## Tuning

Hyperparameters are the settings you choose before training: tree depth, learning rate, number of trees. Try combinations (grid, random or Bayesian search), judge each with cross-validation, keep the best, and never touch the test set while doing it.

## Regularisation

| Technique | What it does |
|---|---|
| L2 (ridge) | Shrinks all weights towards zero |
| L1 (lasso) | Shrinks some weights exactly to zero, dropping those features |
| Tree limits | Maximum depth, minimum examples per leaf |

## Choose on more than score

Score, stability over time, explainability, speed and the rules you work under. The highest score alone does not decide.
`,
};
