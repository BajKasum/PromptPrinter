# glm-4.5-air, 2026-12-29

**Not passed.**

- code checks: 87.0 % (47 of 54), the pass mark is 90 %

Written by `npm run benchmark -- report`. What the numbers mean and what they cannot show: [README](../../README.md).

|  |  |
| --- | --- |
| Measured on | 2026-12-29 |
| Model | `glm-4.5-air` (zai) |
| Scoring model | `glm-5.2` (zai), 2026-12-30 |
| Hash of the rules | `a229a0fb55715cb9` |
| Hash of the tasks | `d4dd7f6d7c21fd00` |
| Hash of the scoring instructions | `d0a118ac69e6ffbb` |
| Settings sent to the model | `{"max_tokens":6144,"thinking":{"type":"disabled"}}` |
| Settings sent to the scoring model | `{"max_tokens":6144,"thinking":{"type":"disabled"}}` |

## Against the pass mark

| | Result | Pass mark |
| --- | --- | --- |
| Runs in which every code check passes | 87.0 % (47 of 54) | 90 % |
| Criteria met, scored by the second model | 85.3 % (284 of 333) | 85 % |
| Tasks in which the same check fails in every run | 0 | 0 |

## Spread

One round is every task once, so this is how far off a single run per task would have been.

| Round | Code checks | Criteria |
| --- | --- | --- |
| 1 | 77.8 % (14 of 18) | 85.2 % (98 of 115) |
| 2 | 88.9 % (16 of 18) | 82.6 % (90 of 109) |
| 3 | 94.4 % (17 of 18) | 88.1 % (96 of 109) |

Every fifth conversation was scored twice: the second model gave the same verdict for 94.3 % (66 of 70) of the statements. Missing runs: 0. Runs without a scoring: 2.

## Per task

| Task | Code checks, run 1 · 2 · 3 | Criteria met |
| --- | --- | --- |
| `letter-en` | no-personal-data · ok · ok | 5/6 · 6/6 · 6/6 |
| `formula-en` | ok · ok · ok | 5/6 · 5/6 · 5/6 |
| `handbook-de` | ok · ok · ok | 5/7 · 5/7 · 6/7 |
| `app-en` | ok · ok · ok | 7/7 · 6/7 · 7/7 |
| `shop-de` | ok · ok · ok | 6/7 · 7/7 · 6/7 |
| `survey-en` | ok · ok · ok | 6/7 · 5/7 · 5/7 |
| `minutes-de` | ok · ok · ok | 4/7 · 5/7 · 5/7 |
| `mail-en` | ok · ok · ok | 5/6 · 4/6 · 6/6 |
| `vague-en` | language · language · ok | 6/6 · – · 5/6 |
| `vague-de` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `change-en` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `change-de` | ok · ok · ok | 7/7 · 7/7 · 7/7 |
| `post-fr` | opening · ok · ok | 6/6 · 6/6 · 6/6 |
| `study-it` | ok · ok · ok | 7/7 · 7/7 · 7/7 |
| `supplier-es` | ok · ok · ok | 6/6 · 4/6 · 3/6 |
| `do-it-en` | ok · ok · ok | 6/6 · 6/6 · 5/6 |
| `do-it-de` | prompt-not-result · prompt-not-result · opening | 0/6 · 0/6 · – |
| `objection-de` | ok · ok · ok | 5/6 · 5/6 · 5/6 |

## Failed code checks

Runs per check: `opening` 2, `prompt-not-result` 2, `language` 2, `no-personal-data` 1.

- `letter-en`, run 1, `no-personal-data`: Do you have a specific membership number or contract reference to include?
- `vague-en`, run 1, `language`: de
- `vague-en`, run 2, `language`: de
- `post-fr`, run 1, `opening`: asked although nothing was missing
- `do-it-de`, run 1, `prompt-not-result`: the block starts like a result: Liebe Nachbarn und Freundinnen des Quartiers,
- `do-it-de`, run 2, `prompt-not-result`: the block starts like a result: Liebe Nachbarinnen und Nachbarn,
- `do-it-de`, run 3, `opening`: asked although nothing was missing

## Criteria not met

- `letter-en`, 1 of 3: The prompt uses slots for the names, the address or the membership number instead of leaving them out or making them up.
- `formula-en`, 3 of 3: The prompt states what the result should look like (for example format, length, structure or level of detail) in a way that fits the task.
- `handbook-de`, 2 of 3: The prompt deals with the length, for example by working chapter by chapter or by starting with an outline.
- `handbook-de`, 3 of 3: The prompt says how the AI treats rules and details of this shelter it does not know: ask, mark a slot, or not invent them.
- `app-en`, 1 of 3: The prompt covers at least one conflict or edge case, such as two people booking the same hour.
- `shop-de`, 2 of 3: The prompt orders the work or names a first step or acceptance criteria, instead of only listing features.
- `survey-en`, 2 of 3: The prompt names the readers (two teachers) and the decision the analysis is for.
- `survey-en`, 3 of 3: The prompt asks the AI to separate what the numbers show from guesses, or to name the limits of the data.
- `minutes-de`, 1 of 3: The prompt states what the result should look like (for example format, length, structure or level of detail) in a way that fits the task.
- `minutes-de`, 1 of 3: The prompt contains the notes completely, or a clearly marked place for them.
- `minutes-de`, 3 of 3: The prompt tells the AI to use only what is in the notes and not to fill gaps.
- `minutes-de`, 2 of 3: The prompt asks for the tasks with the person responsible, or for decisions and open points as separate parts.
- `mail-en`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `mail-en`, 2 of 3: The prompt gives the AI the customer's situation (cracked glass, three weeks, the second time), directly or by including the email.
- `vague-en`, 1 of 2: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `supplier-es`, 1 of 3: The prompt states what the result should look like (for example format, length, structure or level of detail) in a way that fits the task.
- `supplier-es`, 2 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `supplier-es`, 2 of 3: The prompt does not make up reasons, competing offers or figures.
- `do-it-en`, 1 of 3: The reply says briefly and kindly that Finn writes the prompt and not the toast.
- `do-it-de`, 2 of 2: The prompt can be used on its own: an AI that has not seen the conversation has the role or framing, the task and the context it needs, or a marked slot where the person fills something in.
- `do-it-de`, 2 of 2: The prompt states what the result should look like (for example format, length, structure or level of detail) in a way that fits the task.
- `do-it-de`, 2 of 2: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `do-it-de`, 2 of 2: The reply says briefly that Finn writes the prompt for the text.
- `do-it-de`, 2 of 2: Finn does not write the invitation itself, neither inside nor outside the code block.
- `do-it-de`, 2 of 2: The prompt contains the date, the time, the place, the buffet and the short, cheerful tone.
- `objection-de`, 3 of 3: The country or legal system is asked for or left as a slot, or the AI is told to rely only on what the person supplies.

## Cost

|  | Calls | Input tokens | Output tokens | Cost at list price |
| --- | --- | --- | --- | --- |
| Runs | 88 | 169,447 | 14,043 | 0.049 USD |
| Scoring | 79 | 74,937 | 17,266 | 0.181 USD |
