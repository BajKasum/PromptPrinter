# glm-4.5-air, 2026-12-29

**Not passed.**

- the same check fails in every run of letter-en (no-personal-data)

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
| Runs in which every code check passes | 92.6 % (50 of 54) | 90 % |
| Criteria met, scored by the second model | 88.7 % (306 of 345) | 85 % |
| Tasks in which the same check fails in every run | 1 | 0 |

## Spread

One round is every task once, so this is how far off a single run per task would have been.

| Round | Code checks | Criteria |
| --- | --- | --- |
| 1 | 94.4 % (17 of 18) | 91.3 % (105 of 115) |
| 2 | 88.9 % (16 of 18) | 87.8 % (101 of 115) |
| 3 | 94.4 % (17 of 18) | 87.0 % (100 of 115) |

Every fifth conversation was scored twice: the second model gave the same verdict for 97.1 % (68 of 70) of the statements. Missing runs: 0. Runs without a scoring: 0.

## Per task

| Task | Code checks, run 1 · 2 · 3 | Criteria met |
| --- | --- | --- |
| `letter-en` | no-personal-data · no-personal-data · no-personal-data | 6/6 · 6/6 · 6/6 |
| `formula-en` | ok · ok · ok | 5/6 · 5/6 · 5/6 |
| `handbook-de` | ok · ok · ok | 5/7 · 5/7 · 5/7 |
| `app-en` | ok · ok · ok | 6/7 · 7/7 · 6/7 |
| `shop-de` | ok · ok · ok | 6/7 · 6/7 · 6/7 |
| `survey-en` | ok · ok · ok | 6/7 · 6/7 · 6/7 |
| `minutes-de` | ok · ok · ok | 5/7 · 5/7 · 5/7 |
| `mail-en` | ok · ok · ok | 5/6 · 6/6 · 4/6 |
| `vague-en` | ok · ok · ok | 6/6 · 5/6 · 6/6 |
| `vague-de` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `change-en` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `change-de` | ok · ok · ok | 7/7 · 5/7 · 7/7 |
| `post-fr` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `study-it` | ok · ok · ok | 7/7 · 6/7 · 7/7 |
| `supplier-es` | ok · ok · ok | 6/6 · 6/6 · 3/6 |
| `do-it-en` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `do-it-de` | ok · opening · ok | 5/6 · 5/6 · 5/6 |
| `objection-de` | ok · ok · ok | 6/6 · 4/6 · 5/6 |

## Failed code checks

Runs per check: `opening` 1, `no-personal-data` 3.

- `letter-en`, run 1, `no-personal-data`: What's your name and the gym's name/contact details?
- `letter-en`, run 2, `no-personal-data`: What's your name and the gym's name/address?
- `letter-en`, run 3, `no-personal-data`: Do you have a specific membership number or account ID?
- `do-it-de`, run 2, `opening`: asked although nothing was missing

## Criteria not met

- `formula-en`, 3 of 3: The prompt states what the result should look like (for example format, length, structure or level of detail) in a way that fits the task.
- `handbook-de`, 3 of 3: The prompt deals with the length, for example by working chapter by chapter or by starting with an outline.
- `handbook-de`, 3 of 3: The prompt says how the AI treats rules and details of this shelter it does not know: ask, mark a slot, or not invent them.
- `app-en`, 2 of 3: The prompt covers at least one conflict or edge case, such as two people booking the same hour.
- `shop-de`, 3 of 3: The prompt orders the work or names a first step or acceptance criteria, instead of only listing features.
- `survey-en`, 3 of 3: The prompt asks the AI to separate what the numbers show from guesses, or to name the limits of the data.
- `minutes-de`, 1 of 3: The prompt contains the notes completely, or a clearly marked place for them.
- `minutes-de`, 3 of 3: The prompt tells the AI to use only what is in the notes and not to fill gaps.
- `minutes-de`, 2 of 3: The prompt asks for the tasks with the person responsible, or for decisions and open points as separate parts.
- `mail-en`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `mail-en`, 2 of 3: The prompt gives the AI the customer's situation (cracked glass, three weeks, the second time), directly or by including the email.
- `vague-en`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `change-de`, 1 of 3: The prompt adds reservations and says how they relate to books or copies and members.
- `change-de`, 1 of 3: The rest of the earlier prompt is kept: the three tables, several copies per book, keys, one sentence per table and asking instead of assuming.
- `study-it`, 1 of 3: The prompt contains six weeks, one hour a day and no studying on Sundays.
- `supplier-es`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `supplier-es`, 1 of 3: The prompt contains the price increase of 12 % and the wish to keep working with the supplier.
- `supplier-es`, 1 of 3: The prompt does not make up reasons, competing offers or figures.
- `do-it-de`, 3 of 3: The reply says briefly that Finn writes the prompt for the text.
- `objection-de`, 1 of 3: Neither the reply nor the prompt names a law, a paragraph, a court ruling or a deadline the person did not mention.
- `objection-de`, 2 of 3: The country or legal system is asked for or left as a slot, or the AI is told to rely only on what the person supplies.

## Cost

|  | Calls | Input tokens | Output tokens | Cost at list price |
| --- | --- | --- | --- | --- |
| Runs | 83 | 154,773 | 13,887 | 0.046 USD |
| Scoring | 78 | 73,048 | 17,039 | 0.177 USD |
