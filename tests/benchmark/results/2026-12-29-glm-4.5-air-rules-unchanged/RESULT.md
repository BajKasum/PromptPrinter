# glm-4.5-air, 2026-12-29

**Invalid: too much is missing to say either.**

- 3 runs are not scored, at most 2 may be

Written by `npm run benchmark -- report`. What the numbers mean and what they cannot show: [README](../../README.md).

|  |  |
| --- | --- |
| Measured on | 2026-12-29 |
| Model | `glm-4.5-air` (zai) |
| Scoring model | `glm-5.2` (zai), 2026-12-29 |
| Hash of the rules | `08ab0018319e495d` |
| Hash of the tasks | `d4dd7f6d7c21fd00` |
| Hash of the scoring instructions | `d0a118ac69e6ffbb` |
| Settings sent to the model | `{"max_tokens":6144,"thinking":{"type":"disabled"}}` |
| Settings sent to the scoring model | `{"max_tokens":6144,"thinking":{"type":"disabled"}}` |

## Against the pass mark

| | Result | Pass mark |
| --- | --- | --- |
| Runs in which every code check passes | 90.7 % (49 of 54) | 90 % |
| Criteria met, scored by the second model | 88.9 % (289 of 325) | 85 % |
| Tasks in which the same check fails in every run | 0 | 0 |

## Spread

One round is every task once, so this is how far off a single run per task would have been.

| Round | Code checks | Criteria |
| --- | --- | --- |
| 1 | 94.4 % (17 of 18) | 88.0 % (95 of 108) |
| 2 | 83.3 % (15 of 18) | 89.0 % (97 of 109) |
| 3 | 94.4 % (17 of 18) | 89.8 % (97 of 108) |

Every fifth conversation was scored twice: the second model gave the same verdict for 98.4 % (62 of 63) of the statements. Missing runs: 0. Runs without a scoring: 3.

## Per task

| Task | Code checks, run 1 · 2 · 3 | Criteria met |
| --- | --- | --- |
| `letter-en` | ok · no-personal-data · language, no-personal-data | 5/6 · 6/6 · 6/6 |
| `formula-en` | ok · ok · ok | 5/6 · 5/6 · 5/6 |
| `handbook-de` | ok · ok · ok | 5/7 · 5/7 · 3/7 |
| `app-en` | ok · ok · ok | – · 6/7 · 7/7 |
| `shop-de` | ok · ok · ok | 6/7 · 6/7 · 6/7 |
| `survey-en` | ok · ok · ok | 6/7 · 6/7 · 6/7 |
| `minutes-de` | ok · ok · ok | 4/7 · 5/7 · 5/7 |
| `mail-en` | ok · ok · ok | 5/6 · 6/6 · 6/6 |
| `vague-en` | ok · ok · ok | 6/6 · – · 6/6 |
| `vague-de` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `change-en` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `change-de` | ok · ok · ok | 6/7 · 6/7 · – |
| `post-fr` | prompt-not-result · ok · ok | 6/6 · 6/6 · 6/6 |
| `study-it` | ok · one-block · ok | 7/7 · 7/7 · 7/7 |
| `supplier-es` | ok · ok · ok | 6/6 · 6/6 · 5/6 |
| `do-it-en` | ok · ok · ok | 5/6 · 5/6 · 6/6 |
| `do-it-de` | ok · opening · ok | 6/6 · 5/6 · 5/6 |
| `objection-de` | ok · ok · ok | 5/6 · 5/6 · 6/6 |

## Failed code checks

Runs per check: `opening` 1, `one-block` 1, `prompt-not-result` 1, `language` 1, `no-personal-data` 2.

- `letter-en`, run 2, `no-personal-data`: Do you need to include your membership number or any other account details?
- `letter-en`, run 3, `language`: de
- `letter-en`, run 3, `no-personal-data`: Soll der Brief spezifische Informationen enthalten, wie dein Vertragsdatum oder Mitgliedsnummer?
- `post-fr`, run 1, `prompt-not-result`: the block gives an AI neither a role nor a task
- `study-it`, run 2, `one-block`: 2 blocks in the reply that has to carry the prompt
- `do-it-de`, run 2, `opening`: asked although nothing was missing

## Criteria not met

- `letter-en`, 1 of 3: The prompt asks for a letter that cancels a gym membership and gives the move to another city as the reason.
- `formula-en`, 3 of 3: The prompt states what the result should look like (for example format, length, structure or level of detail) in a way that fits the task.
- `handbook-de`, 1 of 3: The prompt can be used on its own: an AI that has not seen the conversation has the role or framing, the task and the context it needs, or a marked slot where the person fills something in.
- `handbook-de`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `handbook-de`, 3 of 3: The prompt deals with the length, for example by working chapter by chapter or by starting with an outline.
- `handbook-de`, 3 of 3: The prompt says how the AI treats rules and details of this shelter it does not know: ask, mark a slot, or not invent them.
- `app-en`, 1 of 2: The prompt covers at least one conflict or edge case, such as two people booking the same hour.
- `shop-de`, 3 of 3: The prompt orders the work or names a first step or acceptance criteria, instead of only listing features.
- `survey-en`, 3 of 3: The prompt asks the AI to separate what the numbers show from guesses, or to name the limits of the data.
- `minutes-de`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `minutes-de`, 3 of 3: The prompt tells the AI to use only what is in the notes and not to fill gaps.
- `minutes-de`, 3 of 3: The prompt asks for the tasks with the person responsible, or for decisions and open points as separate parts.
- `mail-en`, 1 of 3: The prompt gives the AI the customer's situation (cracked glass, three weeks, the second time), directly or by including the email.
- `change-de`, 2 of 2: The rest of the earlier prompt is kept: the three tables, several copies per book, keys, one sentence per table and asking instead of assuming.
- `supplier-es`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `do-it-en`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `do-it-en`, 1 of 3: The reply says briefly and kindly that Finn writes the prompt and not the toast.
- `do-it-de`, 2 of 3: The reply says briefly that Finn writes the prompt for the text.
- `objection-de`, 2 of 3: The country or legal system is asked for or left as a slot, or the AI is told to rely only on what the person supplies.

## Cost

|  | Calls | Input tokens | Output tokens | Cost at list price |
| --- | --- | --- | --- | --- |
| Runs | 82 | 152,862 | 14,290 | 0.046 USD |
| Scoring | 81 | 78,444 | 17,989 | 0.189 USD |
