# Case generator

Prompts for the measurement and case rounds, built by combining blocks so that no two sessions repeat. Roll one item
from each list (or let the interviewer pick, avoiding combinations already in the session log).

The surfaces describe a mobile music-creation app in general terms. Before the loop, spend an hour in the Suno app
and replace these with the screens and steps it really has; real detail is what makes an answer sound staff-level.

## A · Surface
1. First-run onboarding, up to the first finished song
2. The create flow: prompt, style and lyrics input
3. Results: listening to, comparing and regenerating outputs
4. Editing an existing song: remix, extend, cover
5. Sharing outside the app (messages, TikTok, Instagram)
6. In-app discovery feed and listening
7. Library, saved songs and playlists
8. Free-tier limits, the paywall and subscription purchase
9. Push notifications and re-engagement
10. Creator profiles, follows and comments

## B · Problem type
1. **Diagnose:** a metric on this surface moved 10–20% last week. Find out why.
2. **Define:** choose the success metric and guardrails for this surface.
3. **Design:** an experiment for a proposed change on this surface.
4. **Decide:** the experiment finished with mixed results (one metric up, one down, one flat). Ship or not?
5. **Size:** estimate the opportunity of a proposed feature before it is built.
6. **Discover:** find the "magic moment" that predicts retention, and show whether it is causal.
7. **Can't randomize:** the change cannot be A/B tested (a pricing change, a marketing campaign, a store listing).
   Measure it anyway.
8. **Strategy:** the team has one quarter. Which of three bets would you fund, and how would you know you were right?

## C · Twist (add one, or two for a harder round)
1. Each generation costs GPU money, so more usage is not free
2. A viral trend triples new users for two weeks
3. iOS and Android disagree on the result
4. A logging change shipped the same week
5. Sharing exposes non-users, so treatment leaks into control
6. The effect is large on day 1 and fades by day 10
7. Only 2% of users ever reach this surface
8. A trust and safety or copyright constraint limits what can be shown
9. Leadership has already announced the launch
10. The best metric takes 60 days to observe

## D · Interviewer persona
- **The PM** — wants a recommendation. Interrupts long frameworks with "so what would you do?"
- **The stats hawk** — accepts the plan, then drills: variance, unit of analysis, power, why that test.
- **The exec** — wants the answer in two minutes, then probes the one assumption that matters most.
- **The quiet one** — gives almost no feedback, so you have to drive, check in, and manage your own time.

## Example roll

A5 · B4 · C5 · stats hawk → *"We tested a new share sheet. Shares per user rose 8%, but day-7 retention for the
treatment arm is flat, and the people who received shares are in both arms. Ship it?"*

## Rubric (scored after the session, never during)

Score each from 0 to 2. A staff-level pass is about 12 out of 16 with no zero.

1. **Clarifies the goal** — whose problem it is, what decision it serves, what has changed
2. **Structures before diving** — says the plan out loud and follows it
3. **Metrics** — a primary metric tied to the goal, plus guardrails and counter-metrics, each with a reason
4. **Causal reasoning** — says how we would *know*, not only what we would look at
5. **Statistical judgement** — the right level of rigour for the decision; names the main threat to validity
6. **Prioritizes** — chooses what matters most and says what was set aside
7. **Recommends** — makes a call with a confidence level and the evidence that would change it
8. **Communication** — answer first, concise, responsive to pushback
