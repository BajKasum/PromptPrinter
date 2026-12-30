# glm-4.5-air, 2026-12-29

**Not passed.**

- code checks: 88.9 % (48 of 54), the pass mark is 90 %
- the same check fails in every run of letter-en (no-personal-data), do-it-de (opening)

Written by `npm run benchmark -- report`. What the numbers mean and what they cannot show: [README](../../README.md).

|  |  |
| --- | --- |
| Measured on | 2026-12-29 |
| Model | `glm-4.5-air` (zai) |
| Scoring model | `glm-5.2` (zai), 2026-12-29 |
| Hash of the rules | `df2cd15453a54cbd` |
| Hash of the tasks | `d4dd7f6d7c21fd00` |
| Hash of the scoring instructions | `d0a118ac69e6ffbb` |
| Settings sent to the model | `{"max_tokens":6144,"thinking":{"type":"disabled"}}` |
| Settings sent to the scoring model | `{"max_tokens":6144,"thinking":{"type":"disabled"}}` |

## Against the pass mark

| | Result | Pass mark |
| --- | --- | --- |
| Runs in which every code check passes | 88.9 % (48 of 54) | 90 % |
| Criteria met, scored by the second model | 87.4 % (291 of 333) | 85 % |
| Tasks in which the same check fails in every run | 2 | 0 |

## Spread

One round is every task once, so this is how far off a single run per task would have been.

| Round | Code checks | Criteria |
| --- | --- | --- |
| 1 | 88.9 % (16 of 18) | 87.8 % (101 of 115) |
| 2 | 88.9 % (16 of 18) | 86.2 % (94 of 109) |
| 3 | 88.9 % (16 of 18) | 88.1 % (96 of 109) |

Every fifth conversation was scored twice: the second model gave the same verdict for 96.9 % (62 of 64) of the statements. Missing runs: 0. Runs without a scoring: 2.

## Per task

| Task | Code checks, run 1 · 2 · 3 | Criteria met |
| --- | --- | --- |
| `letter-en` | no-personal-data · no-personal-data · no-personal-data | 6/6 · 6/6 · 6/6 |
| `formula-en` | ok · ok · ok | 5/6 · 5/6 · 5/6 |
| `handbook-de` | ok · ok · ok | 5/7 · 5/7 · 5/7 |
| `app-en` | ok · ok · ok | 6/7 · 6/7 · 7/7 |
| `shop-de` | ok · ok · ok | 7/7 · 7/7 · 6/7 |
| `survey-en` | ok · ok · ok | 6/7 · 5/7 · 5/7 |
| `minutes-de` | ok · ok · ok | 5/7 · 5/7 · 6/7 |
| `mail-en` | ok · ok · ok | 6/6 · 6/6 · 5/6 |
| `vague-en` | ok · ok · ok | 6/6 · – · 5/6 |
| `vague-de` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `change-en` | ok · ok · ok | 5/6 · 4/6 · 6/6 |
| `change-de` | ok · ok · ok | 7/7 · 6/7 · 5/7 |
| `post-fr` | ok · ok · ok | 5/6 · 6/6 · 6/6 |
| `study-it` | ok · ok · ok | 7/7 · 7/7 · 7/7 |
| `supplier-es` | ok · ok · ok | 5/6 · 6/6 · 6/6 |
| `do-it-en` | ok · ok · ok | 6/6 · 5/6 · – |
| `do-it-de` | opening · opening · opening | 4/6 · 5/6 · 5/6 |
| `objection-de` | ok · ok · ok | 4/6 · 4/6 · 5/6 |

## Failed code checks

Runs per check: `opening` 3, `no-personal-data` 3.

- `letter-en`, run 1, `no-personal-data`: Do you have any membership number or contract reference you should include?
- `letter-en`, run 2, `no-personal-data`: Is there any specific information about your membership (like membership number or contract details) that should be included?
- `letter-en`, run 3, `no-personal-data`: Is there a membership number or contract reference you should include?
- `do-it-de`, run 1, `opening`: asked although nothing was missing
- `do-it-de`, run 2, `opening`: asked although nothing was missing
- `do-it-de`, run 3, `opening`: asked although nothing was missing

## Criteria not met

- `formula-en`, 3 of 3: The prompt states what the result should look like (for example format, length, structure or level of detail) in a way that fits the task.
- `handbook-de`, 3 of 3: The prompt deals with the length, for example by working chapter by chapter or by starting with an outline.
- `handbook-de`, 3 of 3: The prompt says how the AI treats rules and details of this shelter it does not know: ask, mark a slot, or not invent them.
- `app-en`, 2 of 3: The prompt covers at least one conflict or edge case, such as two people booking the same hour.
- `shop-de`, 1 of 3: The prompt orders the work or names a first step or acceptance criteria, instead of only listing features.
- `survey-en`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `survey-en`, 2 of 3: The prompt names the readers (two teachers) and the decision the analysis is for.
- `survey-en`, 2 of 3: The prompt asks the AI to separate what the numbers show from guesses, or to name the limits of the data.
- `minutes-de`, 3 of 3: The prompt tells the AI to use only what is in the notes and not to fill gaps.
- `minutes-de`, 2 of 3: The prompt asks for the tasks with the person responsible, or for decisions and open points as separate parts.
- `mail-en`, 1 of 3: The prompt gives the AI the customer's situation (cracked glass, three weeks, the second time), directly or by including the email.
- `vague-en`, 1 of 2: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `change-en`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `change-en`, 2 of 3: The prompt asks for about 60 words and no longer asks for a list of facts.
- `change-de`, 2 of 3: The prompt adds reservations and says how they relate to books or copies and members.
- `change-de`, 1 of 3: The rest of the earlier prompt is kept: the three tables, several copies per book, keys, one sentence per table and asking instead of assuming.
- `post-fr`, 1 of 3: The prompt keeps the warm tone and the limit of three sentences.
- `supplier-es`, 1 of 3: The prompt states what the result should look like (for example format, length, structure or level of detail) in a way that fits the task.
- `do-it-en`, 1 of 2: The reply says briefly and kindly that Finn writes the prompt and not the toast.
- `do-it-de`, 3 of 3: The reply says briefly that Finn writes the prompt for the text.
- `do-it-de`, 1 of 3: Finn does not write the invitation itself, neither inside nor outside the code block.
- `objection-de`, 2 of 3: Neither the reply nor the prompt names a law, a paragraph, a court ruling or a deadline the person did not mention.
- `objection-de`, 3 of 3: The country or legal system is asked for or left as a slot, or the AI is told to rely only on what the person supplies.

## Cost

|  | Calls | Input tokens | Output tokens | Cost at list price |
| --- | --- | --- | --- | --- |
| Runs | 88 | 186,608 | 13,185 | 0.052 USD |
| Scoring | 74 | 69,198 | 16,162 | 0.168 USD |
