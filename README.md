# Streak

A writer stakes money on a daily writing goal. On each day of the streak the writer publishes a post at a public address and checks it in. GenLayer validators fetch the page, read it against the goal, and decide whether the day is kept.

- **Kept:** the day's stake comes back to the writer.
- **Missed:** a day nobody kept goes to the cause the writer named at the start (a charity, a friend, a club, never the writer).

The contract is [`contracts/streak.py`](contracts/streak.py) (GenVM v0.4, Studio v0.123 with fees).

## What the validators are asked

Every validator fetches the page itself, keeps the visible text, fingerprints it with sha256 and asks two questions, each once in each order:

| Question | Answers |
|---|---|
| Does the PAGE hold a piece of writing that meets the GOAL? | `met`, `not_met`, `unclear` |
| Is the writing on the PAGE real prose, not filler? | `substantive`, `filler`, `unclear` |

Each question gives one letter of the mask:
- **Goal:** `M` if met in both orders, `N` if not met in both, `U` otherwise.
- **Substance:** `S` if substantive in both orders, `F` if filler in both, `U` otherwise.

| Outcome | Mask | Effect |
|---|---|---|
| **kept** | `MS` | the day's stake back to the writer once the 10-minute appeal window closes |
| **not kept** | `N?` or `?F` | the day stays open; the writer may post another page that day (3 readings a day) |
| **unclear** | anything else | nothing moves; the day stays open |
| **repeat** | page text this streak already read | the post does not count; the day stays open |

Validators agree only on the whole value: mask and fingerprint, by exact equality.

## Checked before the fetch

- The address must sit under the streak's posts prefix, and must not have been read for this streak before.
- The page must hold at least the writer's own minimum number of visible characters, and at most 6000.
- Pages that read differently for different validators store nothing.

## Appeal

**Who:**
- The cause may appeal a kept day.
- The writer may appeal a day that was not kept.

**When and what it costs:** once, inside the window, staking a quarter of a day's stake.

**How it is decided:** the page must still read exactly as it did.

**Result:**
- A better result for the appellant replaces the first one.
- Otherwise the stake goes to the other side.

## Missed days

Once a day has ended with nothing kept, anyone may call `miss(streak, day)`. The day's stake goes to the cause's credit.

## Tests

```bash
pip install -r requirements-dev.txt
pytest tests/ -q                                            # offline, scripted validators and web
npm ci && node tests/on_chain/smoke.mjs <owner>/<repo> <commit>   # against Studio; posts/ is read from GitHub
```


### The on-chain run

One run of `tests/on_chain/smoke.mjs` on Studio (chain 61999), contract
`0x18bC7d70569f1Bf279b11498D5367f4A7a56807d`: 28 checks, 0 failed
([run-checks.txt](tests/on_chain/run-checks.txt), every transaction in
[run-record.json](tests/on_chain/run-record.json)). A post about dinner read
`NS`, not kept, and the writer's appeal was upheld; a garden entry read `MS`
and kept its day; the same text under a second address was a repeat; a Persian
entry read `MS`; the day with no post was marked missed and its stake went to
the cause. The script was stopped while waiting for the last day to end and
resumed from its state file. After the run only two sentences of the contract were
corrected (what it says about a repeat: the text is read, then not counted); no logic changed, and the site's
contract carries the corrected text. The contract ended holding and owing nothing.

## The site

`web/` is the Next.js site (a wall calendar: each day a square, kept days ringed, missed days crossed out). It
reads contract `0x0ca29EdD65855713CEcd425ae14ac4a44D4C690D`. A demo writer, derived on the server from
`DEMO_KEY`, signs only `deposit`, `open_streak` (its fixed garden-diary goal, with the asking visitor as the
cause) and `check_in` with one of the fixed pages in [`posts/demo/`](posts/demo/) at a pinned commit. The
visitor chooses which page it hands in each day: a real entry, a post off the goal, or yesterday's text under
a new address.

```bash
cd web && npm ci && npm run build && DEMO_KEY=0x... npm start
```

## Limits

- Whoever controls the host controls the page. A cause should check that the prefix is the writer's own public blog.
- A post counts on the day it is checked in, not on the date it shows.
- The network judges whether a post meets the goal, never whether it is good or true.

License: MIT.
