// Which models the committed baselines use, fixed before the first run. The runner itself takes any endpoint from the environment.

export type PricedModel = {
  model: string;
  /** US dollars per million tokens, from https://docs.z.ai/guides/overview/pricing. */
  price: { input: number; output: number };
};

/** The production model first, then the one it is compared with. The comparison is no proposal to switch. */
export const BASELINE_MODELS: PricedModel[] = [
  { model: "glm-4.5-air", price: { input: 0.2, output: 1.1 } },
  { model: "glm-4.7", price: { input: 0.6, output: 2.2 } },
];

/** Scores the criteria. A model that is not measured itself, but from the same provider: a limit the README names. */
export const SCORING_MODEL: PricedModel = { model: "glm-5.2", price: { input: 1.4, output: 4.4 } };
