# Code-reading snippets

Read one, talk it through with the protocol in `README.md`, then check `answers.md`. Aim for about 8 minutes each.
Every snippet has at least two problems. Some are bugs in the code, some are problems with the definition.

## Schema (invented)

| Table | Grain | Columns |
|---|---|---|
| `users` | one row per user | `user_id`, `signup_ts`, `platform` (`ios`/`android`/`web`, at signup), `country` |
| `events` | one row per event | `user_id`, `event_ts`, `event_name`, `song_id`, `session_id` |
| `songs` | one row per generated song | `song_id`, `creator_id`, `created_ts`, `is_public` (NULL while a draft) |
| `subscriptions` | one row per subscription period; a plan change starts a new row | `user_id`, `plan`, `start_ts`, `end_ts` (NULL if active) |
| `invoices` | one row per charge | `invoice_id`, `user_id`, `invoice_ts`, `amount_usd` |
| `exp_assignments` | one row per user per experiment | `user_id`, `experiment_id`, `variant`, `assigned_ts` |

`event_name` values: `create_start`, `song_generated`, `song_played`, `song_liked`, `song_shared`, `remix_start`.
All timestamps are UTC.

---

## 1 · Day-7 retention (SQL)

*Intent: share of users who come back on day 7 after signup, by signup week.*

```sql
SELECT DATE_TRUNC('week', u.signup_ts) AS signup_week,
       COUNT(DISTINCT e.user_id) * 1.0 / COUNT(DISTINCT u.user_id) AS d7_retention
FROM users u
LEFT JOIN events e ON e.user_id = u.user_id
WHERE DATE(e.event_ts) = DATE(u.signup_ts) + 7
GROUP BY 1
ORDER BY 1;
```

## 2 · Revenue by country (SQL)

*Intent: subscription revenue per country, month to date.*

```sql
SELECT u.country, SUM(i.amount_usd) AS revenue
FROM users u
JOIN subscriptions s ON s.user_id = u.user_id
JOIN invoices i ON i.user_id = u.user_id
WHERE i.invoice_ts >= DATE_TRUNC('month', CURRENT_DATE)
GROUP BY 1;
```

## 3 · Experiment readout (SQL)

*Intent: compare the share rate of control and treatment in experiment `remix_button`.*

```sql
SELECT a.variant,
       COUNT(*) AS n,
       AVG(CASE WHEN e.event_name = 'song_shared' THEN 1.0 ELSE 0 END) AS share_rate
FROM exp_assignments a
JOIN events e ON e.user_id = a.user_id
WHERE a.experiment_id = 'remix_button'
GROUP BY 1;
```

## 4 · Current plan (SQL)

*Intent: each user's current plan.*

```sql
SELECT user_id, plan
FROM (
  SELECT user_id, plan,
         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY start_ts) AS rn
  FROM subscriptions
) t
WHERE rn = 1;
```

## 5 · Public rate (SQL)

*Intent: percentage of generated songs that are made public, by platform.*

```sql
SELECT u.platform,
       SUM(CASE WHEN s.is_public THEN 1 ELSE 0 END) / COUNT(*) AS public_rate
FROM songs s
JOIN users u ON u.user_id = s.creator_id
GROUP BY 1;
```

## 6 · Onboarding funnel (SQL)

*Intent: of new users who started creating on their first day, the share who generated a song, and the share who
shared one.*

```sql
SELECT
  COUNT(DISTINCT CASE WHEN e.event_name = 'create_start'   THEN e.user_id END) AS started,
  COUNT(DISTINCT CASE WHEN e.event_name = 'song_generated' THEN e.user_id END) AS generated,
  COUNT(DISTINCT CASE WHEN e.event_name = 'song_shared'    THEN e.user_id END) AS shared
FROM events e
JOIN users u USING (user_id)
WHERE e.event_ts < u.signup_ts + INTERVAL '1 day';
```

## 7 · Songs and plays per creator (SQL)

*Intent: for creators active in the last 30 days, average songs generated and average plays their songs received.*

```sql
SELECT COUNT(DISTINCT s.song_id) * 1.0 / COUNT(DISTINCT s.creator_id) AS songs_per_creator,
       SUM(p.plays) * 1.0 / COUNT(DISTINCT s.creator_id)              AS plays_per_creator
FROM songs s
JOIN (
  SELECT song_id, COUNT(*) AS plays
  FROM events
  WHERE event_name = 'song_played'
  GROUP BY song_id
) p ON p.song_id = s.song_id
WHERE s.created_ts >= CURRENT_DATE - INTERVAL '30 days';
```

## 8 · Songs per session test (Python)

*Intent: did the new onboarding increase songs generated per session? The experiment randomized users.*

```python
import pandas as pd
from scipy import stats

sessions = pd.read_parquet("sessions.parquet")  # one row per session: user_id, variant, songs_generated
t = sessions[sessions.variant == "treatment"].songs_generated
c = sessions[sessions.variant == "control"].songs_generated
print("lift:", t.mean() - c.mean(), "p:", stats.ttest_ind(t, c).pvalue)
```

## 9 · Auto-stop (Python)

*Intent: stop the experiment as soon as conversion is significantly different, to ship faster.*

```python
for day in range(1, 29):
    df = load_results(through_day=day)   # one row per user: v ("t"/"c"), converted (0/1)
    p = stats.ttest_ind(df[df.v == "t"].converted, df[df.v == "c"].converted).pvalue
    if p < 0.05:
        print(f"Ship it! Significant on day {day}")
        break
```

## 10 · Regression-adjusted effect (Python)

*Intent: a lower-variance estimate of the treatment effect on songs generated in the two weeks after assignment.*

```python
import statsmodels.formula.api as smf
# one row per user: songs_post, variant (0/1), sessions_post, songs_pre
m = smf.ols("songs_post ~ variant + sessions_post", data=df).fit()
print(m.params["variant"], m.pvalues["variant"])
```

## 11 · Plays per song after a ranking change (Python)

*Intent: did plays per song go up after the new feed ranking launched? Overall and by platform.*

```python
g = (df.groupby(["period", "platform"])          # period: "before" / "after"
       .agg(plays=("plays", "sum"), songs=("songs", "sum")))
g["plays_per_song"] = g.plays / g.songs
overall = g.groupby("period").plays_per_song.mean()
print(g, overall)
```

## 12 · Churn model (Python)

*Intent: train a model that predicts whether a subscriber will churn next month.*

```python
from sklearn.model_selection import train_test_split

df = subs.merge(usage, on="user_id")        # usage: one row per user per month
df["churned"] = df.end_ts.notna()
X = df[["songs_generated", "plays", "days_active", "support_tickets", "end_ts_month"]]
X_train, X_test, y_train, y_test = train_test_split(X, df.churned, test_size=0.2)
```
