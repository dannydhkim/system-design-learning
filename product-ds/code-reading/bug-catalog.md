# Bug catalog

Every family of problem a reader should look for, with the snippet that plants it. Use this list to review, and to
generate new snippets: pick two or three families, one fatal and one subtle, and set them in a new product question.

## Joins and grain
- One-to-many join on both sides → rows multiply, sums inflate (2, 12)
- Inner join drops rows with no match → zero-activity users or items vanish (3, 7)
- WHERE on the right table of a LEFT JOIN → it silently becomes an inner join (1)
- Join on the wrong key or a non-unique key (12)

## Aggregation and denominators
- Unit of analysis ≠ unit of randomization (3, 8)
- Mean of ratios vs ratio of sums; mix shift and Simpson's paradox (11)
- Integer division (5)
- NULLs counted as false or zero when they mean "unknown" or "not applicable" (5)
- Conditional rates that are not conditional: funnel stages not nested (6)
- Denominator that the treatment itself changes (3, 8)

## Time
- Right-censoring: recent cohorts have not had the full window (1, 6)
- Events before assignment, or after the outcome, included (3, 12)
- Unequal exposure time: lifetime counts compared across ages (7, 11)
- Ordering not enforced between steps (6)
- First vs latest row; ties (4)
- Time zone of the day boundary (1)

## Statistics
- Peeking and optional stopping (9)
- Two-sided test read one-sided, or shipping a significant loss (9)
- Correlated observations treated as independent (8)
- Post-treatment covariates in an adjustment (10)
- Non-robust standard errors on skewed counts (10)
- No sample ratio mismatch check (3, 8)
- Before/after with no control (11)
- Winner's curse, novelty, day-of-week (9)

## Modelling
- Label that does not match the prediction target (12)
- Features derived from the label (12)
- Random split where time or group split is required (12)

## Definitions (the code runs, the metric is wrong)
- Which events count as "active" (1)
- Signup attributes used as if they were current (2, 5)
- Self-activity counted as reception (7)
- Plan changes that look like churn (12)

## Families not yet planted (add snippets for these)
- Duplicate events from client retries; deduplication keys
- Bot and test accounts
- Logging changes that move a metric
- Multiple comparisons across many metrics or segments
- Survivorship in "users who did X retain better"
- Percentiles averaged across groups
- Currency, refunds and free trials in revenue
