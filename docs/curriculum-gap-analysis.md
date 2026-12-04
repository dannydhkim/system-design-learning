# Curriculum gap analysis: System Design Quest vs. "Designed to Scale"

Compared on 2026-12-04 against <https://designed-to-scale.vercel.app/>, an interactive system design course. Every
lesson's outline was read: its title, step list, goals and metrics. Everything below is our own summary. No text,
code or artwork from that site is copied into this repository.

## The two courses at a glance

|                      | Designed to Scale                                   | System Design Quest (ours)                                                       |
|----------------------|-----------------------------------------------------|----------------------------------------------------------------------------------|
| Scope                | 40 lessons in 9 modules, general backend design     | 58 system design topics (Worlds 0–4 and 6) plus 40 ML topics (Worlds 5, 7–9)      |
| Lesson format        | 8–14 animated steps, each one short story beat      | One page: analogy, key ideas with expandable detail, pitfall, interview line      |
| Practice             | None yet ("coming soon")                             | Recall (spaced repetition), Quiz, Lab, Explain, Teach-back, Arcade, Bosses        |
| Sources              | None shown                                           | Each key idea is tied to a quoted source                                          |
| Interview framing    | One lesson (HLD vs LLD) and three worked designs     | A whole world (0A–0D) plus seven case studies with mock interviews                |

In short, they **teach** better and we **train** better. Their lessons are easier to read the first time. Ours
offer much more practice, and our claims are sourced. The aim is to borrow their way of teaching and keep our
practice and our rigour.

## What their teaching does well

1. **Every lesson is a story that starts with a problem.** Step 1 shows something breaking: one script floods the
   API, one slow service hangs another, a backup leaks every password. Each later step adds one technique, then
   shows how that technique fails, then fixes it. Steps carry a type: Problem, Setup, Technique or Solution.
2. **One idea per screen.** A step is two short paragraphs plus at most one callout. There are three kinds of
   callout: a key idea, a warning, and a side note.
3. **Metrics you can watch change.** Each lesson has three or four numbers at the top, such as "real users
   served" or "p99". They change as the steps go by, and a changed number briefly glows green or red.
4. **"What changed" lists.** A Solution step ends with +/~ lines that say what was added to the system and what
   changed.
5. **A "You'll learn" checklist** sits beside the lesson and ticks off as the steps that cover each goal go by.
6. **Recurring scenarios and back-references.** The same characters and products appear across lessons, and later
   lessons refer back by name ("this is service discovery again, per user").
7. **Clear ordering.** The order is Foundations → Scaling → Data → Communication → Reliability → Architecture →
   Security → Shipping → Whole systems. Each topic is taught before anything depends on it. The worked designs
   (URL shortener → news feed → chat) build on each other, and each one explicitly contrasts its priorities with
   the one before.
8. **Labels on every lesson:** how many minutes it takes, its level, and its number of steps.

## Topic gaps: what they teach that we don't

Coverage was checked by searching our topic files, detail files and card decks, not just topic titles. "Partial"
means the idea appears inside another topic but is never taught on its own.

### Missing entirely (worth a new topic)

| Their lesson | What it covers | Our coverage |
|---|---|---|
| Authentication | Slow salted password hashes, sessions, safe reset, credential stuffing, second factors, phishing and passkeys, identity providers, short-lived tokens | None (no JWT, OAuth or hashing) |
| Authorization | Broken object-level authorization, ownership checks, mass assignment, row-level security, roles and policies, least privilege, confused deputy, audit logs | None |
| Encryption & secrets | TLS and certificate renewal, encryption inside the data centre and at rest, key rotation, secrets managers, tokenization, end-to-end encryption | Partial: TLS and encryption are mentioned in case studies |
| Testing | Unit tests, test doubles, integration and contract tests, end-to-end tests, the test pyramid, flaky tests, load and failure testing | None |
| CI/CD & deployments | CI on every push, build once and promote, blue-green and canary releases, schema migrations that keep the old version working, feature flags, DORA metrics | Partial: canary only for ML models (5.4) |
| Transactions | ACID, isolation levels and their anomalies, locking vs MVCC | Partial: three passing mentions |
| Consensus | Leader election, Raft-style replication, quorums, fencing tokens | Partial: Raft appears in one detail paragraph only |
| Files & media | Blob storage, presigned upload URLs, multipart uploads, processing pipelines | Partial: "blob" appears, the upload flow is never taught |
| Service discovery | Registries and heartbeats, DNS, client-side vs server-side discovery, readiness and draining, service mesh | Partial: the gateway is covered (0B.5), discovery is not |
| HLD vs LLD | The two zoom levels of design, and contracts as the place they meet | None (we never say "low-level design") |
| Design a URL shortener | The classic first interview problem | None (our case studies start at Discord) |

### Taught by both, but they go further

| Area | Their extra beats | Ours |
|---|---|---|
| Request lifecycle | One request traced end to end: DNS, TCP/TLS, load balancer, app, database and back | DNS and TLS are spread across 0B/4.3; no single walk-through |
| Indexes | Composite and covering indexes, reading a query plan, the cost of an index on writes | 2.2 covers B-tree vs LSM, not choosing an index |
| SQL vs NoSQL | An explicit choice framework | 2.7 "Specialised stores" covers stores by shape |
| Stateless services | Moving session state out so any server can answer | Scattered across 4.1 and 1.5 |
| Redundancy | Availability arithmetic (nines, components in series), zones vs regions, RTO/RPO, chaos testing, bad deploys | Spread over 0D.2, 4.4 and case studies |
| Timeouts & retries | Deadline propagation and bulkheads as named steps | 1.6–1.8 cover the rest; bulkheads only in World 0 detail |
| Observability | RED metrics, alerting on SLOs, distributed traces, incident handling, post-mortems | 0D.5 covers metrics, alerts and dashboards; traces and incidents are thin |
| Microservices | The distributed monolith, local read copies, contract tests, strangler-fig migration | 4.5 covers team and data ownership |
| Batch & stream | Skewed keys (combiners, salting), late events, approximate counts | 3.2 and 3.7 cover the core |

### Where we are ahead (keep these)

- Queueing theory and capacity (1.1–1.4: queues, slots, utilisation, Little's Law). They have nothing comparable.
- The interview framework (World 0), case studies with mock interviews (World 6), and all of ML system design
  (Worlds 5, 7–9).
- Backpressure, CQRS, the outbox pattern, PACELC, unique IDs, hot keys and Bloom filters, all with sources.
- Hands-on labs: load-test rigs, simulators, diagram builders and estimation drills.

## Ordering

Their order teaches each idea before anything uses it. Ours has two places where a topic depends on one that comes
later:

1. **World 0C/0D (high-level design, deep dive) comes before the material it draws on.** 0D.3 "Scaling the
   bottleneck" and 0D.4 "Consistency vs availability" rely on replicas, sharding, CAP and caching, which World 2
   teaches. *Suggestion:* keep 0A/0B (requirements and APIs) first, and move 0C/0D to just after World 4 as
   "Putting it together". This only reorders `SD.worlds` in `js/data/meta.js`. Topic ids and saved progress stay
   the same.
2. **World 1 "Foundations" mixes two subjects.** 1.1–1.4 cover capacity maths. 1.5–1.10 cover resilience patterns
   (load balancing, retries, timeouts, breakers, rate limits, backpressure), which they group as "Reliability".
   *Suggestion:* show them as two modules, "Capacity" and "Resilience". This also needs only a meta change, with
   the ids kept.

Other ordering notes:

- Microservices (4.5) comes before sagas (3.6) in spirit, since sagas assume a database per service. A one-line
  back-reference in 3.6 would cover it.
- If security and shipping are added, they fit after World 4, as a new "World 4½" or as modules inside World 4.
- A URL shortener would make a gentler first case study than Discord. It would also give 0A–0D a worked example to
  point at.

## Wording and structure of our lessons

1. **Lead with the problem, not the analogy.** Every topic has an intro in `frames.js`, but the Learn page reads as
   a list of facts. A failure scene first, then the ideas as the fix, matches how interviews probe.
   *Done in this change:* the new stepped Learn view opens with "Why this matters" and walks through one idea per
   step.
2. **One idea per screen.** Our key ideas are dense single sentences, with a longer paragraph behind "More detail".
   In the stepped view each idea is a step, and its detail is shown beneath it straight away.
3. **Plainer titles.** A few titles use insider shorthand. Suggestions (ids unchanged):
   - 1.2 "Slots + service time" → "How much one server can do"
   - 2.1 "The single-DB bottleneck" → "When one database is not enough"
   - 2.2 "DB internals" → "How databases store data: B-trees and LSM trees"
   - 2.7 "Specialised stores" → "Choosing a database by data shape"
   - 3.4 "Push vs pull dataflow" → "Do the work on write or on read" (the news-feed fan-out choice)
4. **A recurring scenario.** Our topics each pick their own example. One running product (say, a photo-sharing app
   that grows through the course) would let later topics refer back. This is a larger content change and is not
   attempted here.
5. **"What changed" on technique steps** is a good habit for the Explain station too: the rubric already lists the
   moves, and showing them as +/~ lines after grading would make the gaps more visible.

## Suggested next content work, in priority order

1. Security trio: authentication, authorization, encryption & secrets. These come up in almost every staff-level
   design round, and we have none.
2. Transactions & isolation, and consensus & leader election. These complete the Data world.
3. Design a URL shortener, as a gentle first case study with a boss fight.
4. Shipping: testing, then CI/CD and safe migrations.
5. Request lifecycle, as the opening topic of Foundations.
6. Service discovery, and files & media uploads.

Each new topic needs the usual sourced key ideas, cards, quiz, lab, explain rubric and duck follow-ups so that
`tools/check-content.mjs` passes. That is why none are drafted here without sources.

## What this change applies (style, not content)

- **Stepped Learn view** (`js/lesson.js`). It is built from each topic's existing content, so it works for all 98
  topics without rewriting any:
  - Steps carry a type tag: Why it matters, Picture it, Key idea, Watch out, Say it, Recap.
  - Each step has at most one callout.
  - A numbered step strip shows a fill line for progress.
  - A "You'll learn" checklist ticks off as you go.
  - Arrow keys move between steps, and the place you reached is remembered for each topic.
  - Header pills show the minutes and the number of steps.
  - Each step slides in from the side you moved toward.
  - The old full-page chapter is one click away and remembered as a preference.
- **Labs.**
  - Metric tiles in the simulators and load-test rigs briefly glow in their own tone (green for good, red for bad)
    when their value changes, and good and bad readings get a coloured left edge.
  - Mission progress, and the parts of multi-part labs, show as the same numbered step strip.
  - Simulator bars ease to their new length instead of jumping.
- **Motion respects `prefers-reduced-motion`.** All new animation is off for people who ask for less motion.
