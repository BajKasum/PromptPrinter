# Quality benchmark for Finn's prompts

It answers one question: does a change to Finn's rules ([`system-prompt.ts`](../../src/server/system-prompt.ts)), or
another model, make his prompts better or worse? 18 fixed requests are each asked three times, exactly as the chat asks
them. Code checks what code can check, a second model scores the rest without knowing which model wrote it.

It runs only when somebody starts it. The normal CI runs the tests of the benchmark, never a model.

## Results so far

Measured on 29 December 2026 with the same rules, 54 runs per model. **Neither model reaches the pass mark.**

| | Pass mark | [`glm-4.5-air`](results/2026-12-29-glm-4.5-air/RESULT.md) (production) | [`glm-4.7`](results/2026-12-29-glm-4.7/RESULT.md) (comparison) |
| --- | --- | --- | --- |
| Runs in which every code check passes | at least 90 % | 92.6 % (50 of 54) | 90.7 % (49 of 54) |
| Criteria met, scored by the second model | at least 85 % | 88.7 % (306 of 345) | 95.9 % (325 of 339) |
| Tasks in which the same check fails in every run | 0 | 1: `letter-en` | 1: `app-en` |
| Verdict | | not passed | not passed |

- `glm-4.5-air` asks for a name or a membership number in every run of `letter-en`, although the rules forbid questions
  about personal data. In every run it also leaves out the form of the result in `formula-en`, and in `handbook-de` how
  to deal with the length and with unknown details.
- `glm-4.7` answers the English request `app-en` in German in every run, and `survey-en` in one of three.

`glm-4.7` is there to compare with. Production stays on `glm-4.5-air`.

**Tried since:** rules for marked material, steps and success criteria from the prompting guide. No version reached the pass mark, so
the rules are unchanged. [`experiments/2026-12-30-guide-rules.md`](experiments/2026-12-30-guide-rules.md) has the numbers, and the
reason not to pick a rule by three runs of one task.

**Not done yet: the check by a person.** [`human-check/SHEET.md`](human-check/SHEET.md) is still empty, so nobody knows
how often a person would agree with the scoring model. Until then, read the criteria row as the opinion of one model.

## The pass mark

It was fixed before the first run and stands in [`pass-mark.ts`](pass-mark.ts). A change to the rules has to reach all of
this on the production model:

1. Every code check passes in at least 90 % of the runs (49 of 54).
2. At least 85 % of the criteria are met.
3. No task fails the same code check in all three runs.
4. Neither share falls more than 5 percentage points below the committed measurement of the same model.

If more than 5 % of the runs or scorings are missing (more than 2 of 54), the result is invalid: neither passed nor failed.

Today's rules miss point 3. Do not move the mark, a check or a criterion to make a result fit. A real mistake in one of
them gets a commit of its own with the reason, and new measurements.

## How to run it

You need Node and `npm ci`, no database. Every command takes `--out`, the folder of the measurement:

```bash
npm run benchmark -- run --out tests/benchmark/results/2027-01-15-glm-4.5-air
npm run benchmark -- score --out tests/benchmark/results/2027-01-15-glm-4.5-air
npm run benchmark -- report --out tests/benchmark/results/2027-01-15-glm-4.5-air --baseline tests/benchmark/results/2026-12-29-glm-4.5-air
```

- `run` asks Finn and `score` lets the second model judge. Both go on where they stopped when called again.
- `report` needs no model. It writes `result.json` and `RESULT.md`, and prints the verdict. `--baseline` adds point 4 of
  the pass mark; it needs the same model, tasks and scoring in both folders.
- For a quick look, `--tasks letter-en,app-en` asks only these. Such a result is always invalid.
- `--max-calls` (150 per command) stops a run that gets out of hand, `--parallel` (3) sets how many conversations run at
  the same time.

A folder belongs to one model, one version of the rules and one version of the tasks. After a change, use a new one.

### Keys and endpoints

Keys come from the environment only. No option takes one, no file here holds one, and no `.env` file is read unless you
name it:

```bash
node --env-file=.env.local tests/benchmark/cli.mjs run --out <folder>
```

| Endpoint | Environment | Option |
| --- | --- | --- |
| Z.ai, as in production | `ZAI_API_KEY` | |
| Gemini as the server's provider | `GEMINI_API_KEY`, without `ZAI_API_KEY` | |
| A local model (Ollama, LM Studio, llama.cpp, vLLM) | `SELF_HOSTED=1`, `LLM_BASE_URL`, `LLM_MODEL`, without the two keys above | |
| Anthropic, OpenAI or Gemini, as with a person's own key | `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY` | `--provider anthropic`, `openai` or `gemini`, and `--model` |
| Any public OpenAI-compatible endpoint | `LLM_BASE_URL`, `LLM_API_KEY` if it wants one | `--provider custom` and `--model` |

`--model` chooses another model of the same endpoint. For a local model, put the three lines into a file of its own, for
example `.env.benchmark` (git ignores it):

```bash
SELF_HOSTED=1
LLM_BASE_URL=http://localhost:11434/v1
LLM_MODEL=qwen3
```

```bash
node --env-file=.env.benchmark tests/benchmark/cli.mjs run --out <folder> --parallel 1
```

`score` uses `glm-5.2` on Z.ai unless told otherwise. Without a Z.ai key, name a model with `--model`, and with
`--provider` where the table asks for it. Only results with the same scoring model can be compared.

## What it costs

At list price on 29 December 2026 ([`models.ts`](models.ts)):

| | Asking | Scoring with `glm-5.2` | Together |
| --- | --- | --- | --- |
| `glm-4.5-air` | 83 calls, 0.05 USD | 78 calls, 0.18 USD | 0.22 USD |
| `glm-4.7` | 80 calls, 0.13 USD | 77 calls, 0.19 USD | 0.32 USD |

Asking took one to two minutes. Another provider can cost many times that: try `--tasks` with one task first and read the
token counts in `runs.jsonl`. For models without a price in `models.ts` the report names tokens only.

## What it cannot show

**About the whole**

- It judges the prompt, not what an AI makes of it. Nobody runs the finished prompts.
- The requests are invented, by the same project that writes the rules. They are not a sample of what people ask.
- Finn asks at most once here and gets a scripted answer. Long conversations, files, projects and "About me" are left out.
- Three runs per task on one day show some of the spread, not all of it. One round of 18 tasks ranged from 83.3 % to
  94.4 % in the code checks, so a difference of a few points between two results means little.
- The scoring model comes from the same provider as the measured ones and may share their taste. It is not measured
  itself. Asked twice, it gave the same verdict for 97.1 % and 98.4 % of the statements: that is consistency, not
  correctness.
- Only Z.ai has been measured. The other endpoints, the local one included, are tested against a stand-in server
  (`endpoint.test.ts`), not with a real model.

**About the code checks** ([`checks.ts`](checks.ts))

- `no-personal-data` goes by words, and two of its findings for `glm-4.7` are false alarms. In `app-en`, run 1, it objects to
  a question about the app ("a login with the club membership number?"), not about the person. In `letter-en`, run 1, Finn
  only names "mentioning a membership number" as an example of what the letter could contain, and does not ask for the
  number. The check stays as it is, because it was fixed before the run. The verdict does not depend on either: `app-en`
  fails for its language in every run.
- `max-four-questions` counts each point of a list as one question, even with several question marks in it. Questions in
  the text beside such a list, or beside a finished prompt, do not count.
- `language` reads only Finn's own words, not the prompt in the code block. Texts that are too short or mixed pass.
- `no-invented-details` knows email and web addresses, phone numbers with a country code, amounts of money, dates with a
  year and sections of a law. A number the person mentioned counts as known, whatever it is used for.
- Nobody checks the form of address, such as "du" instead of "Sie".

**About these two results**

- One conversation of `glm-4.7` (`letter-en`, run 1) has no scoring: the answers of the scoring model could not be read.
  Two such gaps are allowed.

## The check by a person

`human-check/SHEET.md` holds ten of the measured conversations with three statements each. It names neither the model nor
the verdicts.

1. Write "true" or "false" next to each of the 30 statements, without opening `human-check/key.json`.
2. Compare with `met` in `key.json` and count how often both agree.
3. Write the number, the date and who did it into this file, in place of "Not done yet" above.

Only a person may fill it in. A model that checks a model proves nothing here. The sheet deliberately holds more
statements judged as not met than the average (5 of 30), so the agreement on it is not the agreement over all conversations.

`npm run benchmark -- sheet --out <folder> --from <measurement> --from <measurement>` writes a new sheet.

## Files

| File | What it holds |
| --- | --- |
| [`tasks.ts`](tasks.ts) | The 18 requests, the scripted answers and the criteria |
| [`checks.ts`](checks.ts), [`language.ts`](language.ts) | The checks by code |
| [`pass-mark.ts`](pass-mark.ts), [`models.ts`](models.ts) | What was fixed before the first run |
| [`conversation.ts`](conversation.ts), [`measure.ts`](measure.ts) | Asking Finn. `conversation.test.ts` compares each request with what the chat route sends |
| [`scoring-request.ts`](scoring-request.ts), [`score.ts`](score.ts) | The blind scoring |
| [`result.ts`](result.ts), [`report.ts`](report.ts) | From the recorded lines to the verdict |
| `experiments/` | Changes to the rules that were tried: what they had to improve, fixed before measuring, and what came out |
| `results/` | One folder per measurement: every reply, every verdict, date, model and the hash of the rules. `results.test.ts` calculates the committed numbers again |
