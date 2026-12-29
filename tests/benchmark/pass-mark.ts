// The pass mark, fixed before the first run. Moving it to fit a result makes the benchmark worthless: a correction needs a
// commit of its own with the reason, and new baselines.

/** Runs per task. With 18 tasks that is 54 runs per model, the denominator of the shares below. */
export const RUNS_PER_TASK = 3;

export const PASS_MARK = {
  /** Share of runs in which every code check passes: at least 49 of 54. */
  codeChecks: 0.9,
  /** Share of criteria the second model scores as met, over all runs. */
  criteria: 0.85,
  /** Tasks in which the same code check fails in every run. One such task is a pattern and no longer spread. */
  tasksFailingEveryRun: 0,
  /** How far either share may fall below the committed baseline of the same model and the same scoring model. */
  maxDropFromBaseline: 0.05,
  /**
   * Share of runs that may be missing because the provider failed. Above that the result is invalid, neither passed nor failed.
   * A missing run is left out of the shares and named in the result.
   */
  missingRuns: 0.05,
};
