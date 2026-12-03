# Code reading round

You are handed code someone else wrote and told what it is meant to do. You do not write code. The question is
whether the code does what its author meant, and what to do about it if not.

Think of a contract review: the lawyer does not redraft the deal, they find the clause that does not say what the
client thinks it says, say how much it would cost them, and propose the fix.

## What is usually graded

These are the common shapes of a "read, don't write" round for product data scientists. Suno has not said which it uses,
so treat this as preparation for all of them.

- **Predict the output.** What does this query return? What will the number look like? (Often: "always 1.0".)
- **Find the bugs.** Usually two to four are planted, ranging from fatal to cosmetic.
- **Review it like a pull request.** Rank the problems, propose fixes, say which checks or tests would have caught
  them.
- **Question the definition.** The code may be correct and the metric still wrong for the decision it serves.
- **At staff level:** what each bug does to the decision, not just the number. "This inflates revenue for users who
  changed plans, which overstates the upgrade experiment's lift" is the sentence they want.

## A protocol for reading out loud

1. **Restate the intent** in one sentence, with the grain: "one number per signup week, share of users active on day 7".
2. **Grain of every input.** One row per what? Users, events, user-months? Most bugs live here.
3. **Trace each join.** Can it multiply rows (one-to-many on both sides)? Can it drop rows (inner join, or a WHERE on the
   right side of a LEFT JOIN)?
4. **Filters and time.** Which window? Are events before assignment or after the outcome included? Are recent cohorts
   incomplete? Which time zone?
5. **Aggregation and denominator.** What is counted, over what? NULLs? COUNT vs COUNT DISTINCT? Mean of ratios vs ratio
   of sums? Integer division?
6. **Sanity-check the output.** What value range would make you suspicious? Say what you would expect it to be.
7. **Statistics, if any.** Unit of randomization vs unit of analysis, independence, peeking, multiple comparisons,
   covariates measured after treatment.
8. **Rank and fix.** Fatal → misleading → cosmetic. Give the fix, then the check that would catch it next time (a row
   count before and after a join, an assertion that a key is unique, an A/A test, an SRM check).

Say what you are doing as you go. Silence while you read reads as being stuck.

## Files

- `snippets.md` — twelve snippets on a made-up schema for a music-creation app. Read one, talk through it out loud,
  then check `answers.md`.
- `answers.md` — the planted bugs, how bad each is, and the fix. Do not open it before you have answered.
- `bug-catalog.md` — every bug family in one list, for review and for generating new snippets.

The snippets are original and the schema is invented; nothing here is Suno's code or data.
