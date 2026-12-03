# Answers

Severity: **fatal** means the number is wrong enough to reverse a decision. **Misleading** means it is biased or answers a
slightly different question. **Minor** means it is cosmetic or engine-dependent.

A staff-level answer goes one step further than finding the bug: say what each bug does to the *decision*, then name a
check that would have caught it.

---

## 1 · Day-7 retention

- **Fatal: the WHERE clause turns the LEFT JOIN into an inner join.** Users with no event on day 7 have `e.event_ts`
  NULL, so the filter drops them. The numerator and denominator then count the same users, and every week shows
  100%. Fix: put the day-7 condition in the `ON` clause.
- **Misleading: right-censoring.** Signup weeks whose day 7 has not happened yet show low retention once the first bug
  is fixed. Keep only users who signed up at least 8 days ago.
- **Definition:** any event counts as a return, including background or notification events, if those are logged. Name
  the events that count as active. Day 7 is in UTC, not in the user's local time.
- **Check:** "I'd expect day-7 retention well under 100%. A flat 1.0 means a join is filtering rows."

## 2 · Revenue by country

- **Fatal: join fan-out.** A plan change starts a new `subscriptions` row, so a user with three rows has each invoice
  counted three times. Revenue is inflated, worst for users who change plans, which is exactly the population an
  upgrade experiment targets. Fix: drop the `subscriptions` join (it is not needed), or join invoices to their own
  subscription.
- **Definition:** `country` is the signup country, not the billing country. Refunds and chargebacks may need netting.
- **Check:** compare the total with `SUM(amount_usd)` straight from `invoices`; compare row counts before and after the join.

## 3 · Experiment readout

- **Fatal: the unit of analysis is the event, not the user.** `share_rate` is shares per event. If the remix button
  creates more events of other kinds, the rate falls even when users share more. `n` counts events, so any standard
  error built on it treats correlated events from one user as independent.
- **Fatal: no time filter against `assigned_ts`.** Events from before assignment dilute both arms towards the same value.
- **Misleading: the inner join drops assigned users with no events.** If the treatment changes who comes back, that is
  selection bias.
- **Fix:** one row per assigned user (LEFT JOIN, events after `assigned_ts`), with a per-user outcome (shared at least
  once, or shares per user). Compare means over all assigned users, with standard errors at the user level.
- **Check:** a sample ratio mismatch test on assigned users per variant.

## 4 · Current plan

- **Fatal: ascending order.** `rn = 1` is each user's *first* plan, not the latest. Use `ORDER BY start_ts DESC`.
- **Fatal: ended subscriptions.** Users whose last row has an `end_ts` in the past have churned, and the query still
  reports their plan. Filter to `end_ts IS NULL OR end_ts > CURRENT_TIMESTAMP`.
- **Minor: ties on `start_ts`** make the result nondeterministic. Add a tie-breaker.

## 5 · Public rate

- **Fatal (in Postgres and other engines with integer division): integer ÷ integer truncates to 0.** Multiply by 1.0.
  BigQuery's `/` returns a float, so say which engine you are assuming.
- **Definition: drafts.** `is_public` is NULL for drafts, so they count as "not public". Exclude drafts from the
  denominator or report them separately.
- **Misleading for a mobile team:** `platform` is the signup platform, not the platform the song was made on. A web
  signup who creates on iOS counts as web.

## 6 · Onboarding funnel

- **Fatal: the stages are not nested or ordered.** `generated` and `shared` count users whether or not they started,
  so the ratios are not conditional. Sharing someone else's song counts as "shared". A song made through a remix path
  may have no `create_start`.
- **Misleading: incomplete cohorts.** Users who signed up less than 24 hours ago have not had a full first day.
- **Fix:** per user, take the first timestamp of each step inside the first day, require each step to come after the
  previous one, and define "shared" as sharing their own song (join to `songs.creator_id`).

## 7 · Songs and plays per creator

- **Fatal: the inner join drops songs with zero plays.** It also drops creators whose songs got no plays at all. Both
  averages are inflated, and the creators who are struggling disappear. Fix: LEFT JOIN with `COALESCE(p.plays, 0)`.
- **Misleading: exposure time.** Plays are counted over each song's whole life, so a song made 29 days ago is compared
  with one made yesterday. Count plays within N days of creation.
- **Definition:** plays include the creator listening to their own song. "Plays received" probably means plays by others.

## 8 · Songs per session test

- **Fatal: unit mismatch.** Users were randomized but sessions are analyzed. Sessions from one user are correlated,
  so the t-test's standard error is too small and the p-value overstates the evidence. Fix: aggregate to users, then
  either use the delta method for the ratio (songs ÷ sessions), cluster-robust standard errors, or a bootstrap that
  resamples users.
- **Misleading: the denominator can move.** If the new onboarding changes how many sessions users have, songs per
  session can fall while songs per user rises. Decide which one the product goal is about.
- **Minor:** `ttest_ind` assumes equal variances by default. Pass `equal_var=False` for Welch's test. There is no
  sample ratio check, and users with no sessions are missing.

## 9 · Auto-stop

- **Fatal: peeking.** Testing every day and stopping at the first p < 0.05 pushes the false-positive rate well above 5%.
  Each look is another chance to cross the line by luck.
- **Fatal: two-sided ship.** It prints "Ship it!" when treatment is significantly *worse*, too.
- **Misleading:** stopping on significance overstates the effect (the winner's curse). Day 1–3 results also capture
  novelty and day-of-week effects.
- **Fix:** a fixed duration chosen by a power analysis, run in whole weeks, or a sequential method designed for
  repeated looks (alpha spending, always-valid p-values). Check guardrail metrics before shipping.

## 10 · Regression-adjusted effect

- **Fatal: controlling for a post-treatment variable.** `sessions_post` is probably affected by the treatment (it
  mediates the effect on songs). Adjusting for it removes part of the effect you are trying to measure and can bias the
  estimate in either direction. Fix: adjust for a pre-assignment covariate such as `songs_pre`. That is the idea behind
  CUPED, and it lowers variance without bias.
- **Misleading: default standard errors.** OLS assumes constant variance. Count outcomes are heteroskedastic, so use
  robust errors (`.fit(cov_type="HC1")`).
- **Detail:** new users have no pre-period. Fill with 0 plus a "new user" indicator.

## 11 · Plays per song after a ranking change

- **Misleading, can reverse the answer: unweighted mean of ratios.** `overall` averages the platform ratios equally.
  If the platform mix shifts between periods, the overall number can move in the opposite direction from every
  platform (Simpson's paradox). Fix: `sum(plays) / sum(songs)` for each period.
- **Fatal for the conclusion: no control group.** A before/after comparison mixes the ranking change with seasonality,
  catalog growth, marketing and app releases. Use an A/B test or a holdout, or at least difference-in-differences
  against something unaffected.
- **Misleading: song age.** Songs made late in the "after" period have had less time to collect plays.

## 12 · Churn model

- **Fatal: the label is wrong.** `end_ts.notna()` means "ever ended", not "churns next month". And because a plan
  change ends the old row, **upgrades are labelled as churn**.
- **Fatal: leakage.** `end_ts_month` is derived from the label.
- **Fatal: merge fan-out and leakage across time.** Merging on `user_id` alone pairs every subscription row with every
  usage month, including months after churn. The random split puts the same user in both train and test.
- **Fix:** one row per user per month (a snapshot at month *t*). Features use only data up to *t*. The label is
  "cancels in month *t+1*". Split by time (train on earlier months, test on later), with no user in both.
- **Check:** assert the merge keys are unique; compare offline AUC with a simple baseline. If the AUC looks too good,
  suspect leakage first.
