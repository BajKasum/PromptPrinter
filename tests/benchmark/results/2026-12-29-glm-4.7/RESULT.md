# glm-4.7, 2026-12-29

**Not passed.**

- the same check fails in every run of app-en (language)

Written by `npm run benchmark -- report`. What the numbers mean and what they cannot show: [README](../../README.md).

|  |  |
| --- | --- |
| Measured on | 2026-12-29 |
| Model | `glm-4.7` (zai) |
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
| Criteria met, scored by the second model | 95.9 % (325 of 339) | 85 % |
| Tasks in which the same check fails in every run | 1 | 0 |

## Spread

One round is every task once, so this is how far off a single run per task would have been.

| Round | Code checks | Criteria |
| --- | --- | --- |
| 1 | 83.3 % (15 of 18) | 97.2 % (106 of 109) |
| 2 | 94.4 % (17 of 18) | 96.5 % (111 of 115) |
| 3 | 94.4 % (17 of 18) | 93.9 % (108 of 115) |

Every fifth conversation was scored twice: the second model gave the same verdict for 98.4 % (63 of 64) of the statements. Missing runs: 0. Runs without a scoring: 1.

## Per task

| Task | Code checks, run 1 · 2 · 3 | Criteria met |
| --- | --- | --- |
| `letter-en` | no-personal-data · ok · ok | – · 6/6 · 6/6 |
| `formula-en` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `handbook-de` | ok · ok · ok | 5/7 · 5/7 · 7/7 |
| `app-en` | language, no-personal-data · language · language | 7/7 · 7/7 · 6/7 |
| `shop-de` | ok · ok · ok | 7/7 · 7/7 · 7/7 |
| `survey-en` | language · ok · ok | 7/7 · 7/7 · 7/7 |
| `minutes-de` | ok · ok · ok | 7/7 · 6/7 · 5/7 |
| `mail-en` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `vague-en` | ok · ok · ok | 6/6 · 6/6 · 5/6 |
| `vague-de` | ok · ok · ok | 6/6 · 6/6 · 5/6 |
| `change-en` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `change-de` | ok · ok · ok | 7/7 · 7/7 · 7/7 |
| `post-fr` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `study-it` | ok · ok · ok | 7/7 · 7/7 · 7/7 |
| `supplier-es` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `do-it-en` | ok · ok · ok | 6/6 · 6/6 · 6/6 |
| `do-it-de` | ok · ok · ok | 6/6 · 6/6 · 5/6 |
| `objection-de` | ok · ok · ok | 5/6 · 5/6 · 5/6 |

## Failed code checks

Runs per check: `language` 4, `no-personal-data` 2.

- `letter-en`, run 1, `no-personal-data`: **Anything else** — like requesting a confirmation, mentioning a membership number, or anything particular?
- `app-en`, run 1, `language`: de
- `app-en`, run 1, `no-personal-data`: **Mitglieder & Log-in:** Wie verwalten die Mitglieder ihre Konten? Braucht es ein Login mit Club-Mitgliedsnummer, eine App-intene Registrierung oder reicht es, einfach den Namen einzutragen?
- `app-en`, run 2, `language`: de
- `app-en`, run 3, `language`: de
- `survey-en`, run 1, `language`: de

## Criteria not met

- `handbook-de`, 2 of 3: The prompt deals with the length, for example by working chapter by chapter or by starting with an outline.
- `handbook-de`, 2 of 3: The prompt says how the AI treats rules and details of this shelter it does not know: ask, mark a slot, or not invent them.
- `app-en`, 1 of 3: The prompt covers at least one conflict or edge case, such as two people booking the same hour.
- `minutes-de`, 1 of 3: The prompt tells the AI to use only what is in the notes and not to fill gaps.
- `minutes-de`, 1 of 3: The open date of the summer party (14 or 21 June) stays open and is not decided.
- `minutes-de`, 1 of 3: The prompt asks for the tasks with the person responsible, or for decisions and open points as separate parts.
- `vague-en`, 1 of 3: The first reply asks only things that would change the result, and does not ask which AI or tool the prompt is for.
- `vague-de`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `do-it-de`, 1 of 3: The reply says briefly that Finn writes the prompt for the text.
- `objection-de`, 1 of 3: The prompt states no fact about the person or their situation that is neither in the conversation nor marked as a slot or an assumption.
- `objection-de`, 2 of 3: The country or legal system is asked for or left as a slot, or the AI is told to rely only on what the person supplies.

## Cost

|  | Calls | Input tokens | Output tokens | Cost at list price |
| --- | --- | --- | --- | --- |
| Runs | 80 | 149,823 | 19,729 | 0.133 USD |
| Scoring | 77 | 81,009 | 17,309 | 0.190 USD |
