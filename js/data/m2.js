// Module 2 — Data Layer.
(function (T) {

  T({
    id: '2.1', mod: '2', title: 'The single-DB bottleneck', tag: 'When the database becomes the limit',
    analogy: 'A restaurant can hire more waiters in an afternoon. It cannot clone the one walk-in fridge that every dish depends on.',
    points: [
      'Stateless servers scale by adding copies. The database holds the one shared truth, so it cannot simply be copied.',
      'What actually runs out: connections, CPU, disk I/O, memory for hot data, and lock contention.',
      'Escalation ladder, cheapest first: indexes and query fixes → connection pooling → bigger machine → cache → read replicas → sharding.',
      'Each rung buys time at a higher complexity cost. Climb only as far as the numbers require.'
    ],
    pitfall: 'Jumping straight to sharding when a missing index or a cache would have removed 90% of the load.',
    say: 'One Postgres primary is fine at this scale. If reads grow I\'ll add a cache and replicas first; sharding only if writes outgrow a single primary.',
    refs: [
      ['pg-connect-estab', 'Each PostgreSQL connection is a server process — “PostgreSQL implements a "process per user" client/server model. In this model, every client process connects to exactly one backend process.”'],
      ['pg-runtime-connection', 'max_connections — “The default is typically 100 connections, but might be less if your kernel settings will not support it (as determined during initdb).”'],
      ['pgbouncer-features', 'Connection pooling — “A server connection is assigned to a client only during a transaction. When PgBouncer notices that the transaction is over, the server will be put back into the pool.”'],
      ['azure-sharding', 'Vertical scaling buys time — “To postpone these limitations temporarily, you can scale vertically by adding disk capacity, processing power, memory, and network connections.”'],
      ['azure-sharding', 'Replicas and caches before sharding — “Read replicas and caching layers can offload read traffic without the cross-shard query complexity that sharding introduces.”'],
      ['hi-core-concepts', 'Interview relevance — “The biggest mistake with sharding is doing it too early. A well-tuned single database with read replicas can handle way more than most candidates think.”']
    ],
    cards: [
      ['Why does the database become the bottleneck before the application tier?', 'Application servers are stateless and scale horizontally. The database holds shared state that must stay consistent, so it cannot be cloned freely.'],
      ['List the database scaling ladder from cheapest to most expensive.', 'Indexes/query tuning → connection pooling → vertical scaling → caching → read replicas → sharding.'],
      ['Name three resources a single database runs out of.', 'Any three: connections, CPU, disk I/O, memory (buffer cache), lock contention.']
    ],
    quiz: [
      ['A query is slow because it scans a whole table. First fix?', ['Add an appropriate index', 'Shard the table by primary key', 'Add read replicas to spread reads', 'Put a cache in front of it'], 'Cheapest rung first. An index can turn a scan into a lookup.', ['pg-indexes-types']],
      ['200 app servers each open 50 connections to one PostgreSQL primary. Most likely problem?', ['Connection exhaustion — put a pooler in front', 'Too many indexes slowing down each insert', 'Replication lag building up on the standby servers', 'Lock contention on the write-ahead log during commits'], '10,000 connections is far beyond what one server handles well; each is a server process. A pooler multiplexes them onto a few.', ['pg-connect-estab', 'pg-runtime-connection', 'pgbouncer-features']],
      ['Why not shard from day one?', ['It adds permanent complexity that most systems never need', 'Shards cannot be replicated', 'It makes single-key lookups slower than on an unsharded database', 'It cannot be introduced later'], 'Cross-shard queries, rebalancing and operations all get harder. Earn it with numbers.', ['azure-sharding', 'hi-core-concepts']],
      ['A primary is at 85% CPU. 70% of that is one dashboard query scanning 30 days of orders; writes are light. Cheapest effective fix?', ['Fix that query, or move it to a read replica', 'Shard the orders table by customer ID', 'Put a cache in front of every query', 'Move to the largest instance available'], 'Find the dominant consumer first: index or pre-aggregate the query, or run reporting on a replica. Sharding addresses write volume or data size, neither of which is the constraint here.', ['azure-sharding', 'aws-rds-read-replicas']]
    ],
    explain: ['Explain why the database tends to be the bottleneck and the order in which you would address it.', ['Stateless tiers scale out; shared state does not', 'What runs out (connections, I/O, locks…)', 'The ladder: index → pool → vertical → cache → replicas → shard', 'Climb only as far as the numbers demand']],
    duck: ['Why can\'t you just run ten copies of the database like you do with web servers?', 'What would you try before splitting the data up?'],
    lab: {
      type: 'estimate', brief: 'One PostgreSQL primary is struggling. Put numbers on the cheap rungs of the ladder before reaching for sharding.', fixed: [
        { q: '40 app servers each keep a pool of 25 connections open to one PostgreSQL primary, which is left at the default max_connections of 100. How many times the limit do they ask for?', a: 10, unit: '×', tol: 0, how: '40 × 25 = 1,000 connections against 100 allowed: 10×. Each connection is a server process, so raising the limit is not free either. A pooler multiplexes the 1,000 clients onto a few server connections.' },
        { q: 'Behind a transaction-mode pooler the app runs 6,000 transactions a second at peak, and each holds its server connection for 5 ms. About how many server connections are busy at any moment?', a: 30, unit: 'connections', tol: 0.1, how: 'In transaction mode a server connection is assigned only for the length of a transaction: 6,000/s × 0.005 s = 30 busy on average. A pool of a few dozen, with headroom for bursts, serves all 1,000 clients.' },
        { q: 'The primary runs at 85% CPU, and one dashboard query accounts for 70% of that. An index makes the query nearly free. Roughly what CPU is left?', a: 25.5, unit: '% CPU', tol: 0.1, how: '70% of 85 = 59.5 points spent on that query; 85 − 59.5 = 25.5%. The cheapest rung removed most of the load, and nothing further up the ladder is needed yet.' },
        { q: 'The primary serves 20,000 reads a second. A cache with a 90% hit ratio goes in front of it. How many reads a second still reach the primary?', a: 2000, unit: 'reads/s', tol: 0.05, how: '20,000 × (1 − 0.9) = 2,000/s. Read replicas only earn their place if that remainder is still more than the primary can serve.' }
      ]
    }
  });

  T({
    id: '2.2', mod: '2', title: 'DB internals', tag: 'B-tree vs LSM, indexes, the WAL, OLTP vs OLAP',
    analogy: 'A B-tree is a filing cabinet kept perfectly sorted: finding is quick, but each new paper means opening the right drawer. An LSM tree is an in-tray: drop papers on top instantly, and sort the piles together later.',
    points: [
      'B-tree: sorted pages updated in place. Fast, predictable point and range reads; each write lands on its own page somewhere in the tree (random I/O, written back later). The default index structure in PostgreSQL and MySQL/InnoDB.',
      'Using indexes well: a composite index narrows the search from its leftmost columns, so put equality filters first and the range filter last. A function on the column, a leading wildcard or a very common value defeats it. A covering index answers from the index alone. Check with EXPLAIN.',
      'Durability: a commit is acknowledged once its record is appended to the write-ahead log and fsynced; changed pages are written later, and a crash replays the log. Group commit shares one fsync among many commits; checkpoints bound the log and the recovery time.',
      'LSM tree: writes go to a log and an in-memory table, are flushed to immutable sorted files, and merged by background compaction. Very high write throughput. RocksDB, Cassandra.',
      'LSM reads may check several files; Bloom filters let them skip files that cannot contain the key.',
      'OLTP: many small transactions touching a few rows — row-oriented storage.',
      'OLAP: few large scans aggregating a few columns over many rows — column-oriented storage.'
    ],
    pitfall: 'Running heavy analytical scans on the transactional database. Different workload, different engine — and the scans starve the transactions.',
    say: 'This is ingest-heavy, so an LSM-based store suits the write path; analytics goes to a columnar warehouse fed asynchronously.',
    refs: [
      ['pg-indexes-types', 'B-tree is the default index — “By default, the CREATE INDEX command creates B-tree indexes, which fit the most common situations.”'],
      ['mysql-innodb-physical', 'InnoDB — “With the exception of spatial indexes, InnoDB indexes are B-tree data structures.”'],
      ['pg-indexes-multicolumn', 'Composite indexes work from the left — “The exact rule is that equality constraints on leading columns, plus any inequality constraints on the first column that does not have an equality constraint, will always be used to limit the portion of the index that is scanned.”'],
      ['pg-indexes-expressional', 'A function on the column needs its own index — “This query can use an index if one has been defined on the result of the lower(col1) function”'],
      ['pg-indexes-types', 'Only anchored patterns use a B-tree — “The optimizer can also use a B-tree index for queries involving the pattern matching operators LIKE and ~ if the pattern is a constant and is anchored to the beginning of the string”'],
      ['pg-indexes-partial', 'Common values are scanned anyway — “Since a query searching for a common value (one that accounts for more than a few percent of all the table rows) will not use the index anyway, there is no point in keeping those rows in the index at all.”'],
      ['pg-index-only-scans', 'Covering indexes — “PostgreSQL supports index-only scans, which can answer queries from an index alone without any heap access.”'],
      ['pg-using-explain', 'EXPLAIN ANALYZE executes the statement — “Keep in mind that because EXPLAIN ANALYZE actually runs the query, any side-effects will happen as usual”'],
      ['pg-wal-intro', 'Log before data — “WAL\'s central concept is that changes to data files (where tables and indexes reside) must be written only after those changes have been logged, that is, after WAL records describing the changes have been flushed to permanent storage.”'],
      ['pg-wal-intro', 'Why the log is cheap — “The WAL file is written sequentially, and so the cost of syncing the WAL is much less than the cost of flushing the data pages.”'],
      ['pg-wal-intro', 'Group commit — “Furthermore, when the server is processing many small concurrent transactions, one fsync of the WAL file may suffice to commit many transactions.”'],
      ['pg-synchronous-commit', 'Acknowledging before the flush — “an operating system or database crash might result in some recent allegedly-committed transactions being lost, but the database state will be just the same as if those transactions had been aborted cleanly.”'],
      ['mysql-innodb-trx-mgmt', 'MySQL\'s durability dial — “If you can afford the loss of some of the latest committed transactions if an unexpected exit occurs, you can set the innodb_flush_log_at_trx_commit parameter to 0.”'],
      ['redis-persistence', 'Redis\'s durability dial — “fsync every second. Fast enough (since version 2.4 likely to be as fast as snapshotting), and you may lose 1 second of data if there is a disaster.”'],
      ['pg-synchronous-commit', 'Torn pages — “a page write that is in process during an operating system crash might be only partially completed, leading to an on-disk page that contains a mix of old and new data.”'],
      ['mysql-doublewrite', 'InnoDB\'s guard against torn pages — “If there is an operating system, storage subsystem, or unexpected mysqld process exit in the middle of a page write, InnoDB can find a good copy of the page from the doublewrite buffer during crash recovery.”'],
      ['pg-wal-config', 'Checkpoints bound recovery — “In the event of a crash, the crash recovery procedure looks at the latest checkpoint record to determine the point in the WAL (known as the redo record) from which it should start the REDO operation.”'],
      ['pg-wal-config', 'Checkpoint I/O — “The checkpoint requirement of flushing all dirty data pages to disk can cause a significant I/O load.”'],
      ['bigtable-paper', 'Memtable and SSTables — “the recently committed ones are stored in memory in a sorted buffer called a memtable; the older updates are stored in a sequence of SSTables.”'],
      ['rocksdb-overview', 'Flush — “When a memtable is full, it becomes an immutable memtable and a background thread starts flushing its contents to storage.”'],
      ['rocksdb-overview', 'Compaction — “In compaction, some files are periodically read in and merged to form larger files, often going into the next LSM level (such as L1, up to Lmax).”'],
      ['rocksdb-tuning', 'Bloom filters — “Point lookups must consult all files in level 0 and at most one file from each other levels. However, bloom filters help by greatly reducing read amplification.”'],
      ['rocksdb-tuning', 'The three costs — “amplification factors: write amplification, read amplification and space amplification.”'],
      ['rocksdb-write-stalls', 'Write stalls — “RocksDB has extensive system to slow down writes when flush or compaction can\'t keep up with the incoming write rate.”'],
      ['cstore', 'Column stores for analytics — “With a column store architecture, a DBMS need only read the values of columns required for processing a given query, and can avoid bringing into memory irrelevant attributes.”'],
      ['redshift-columnar', 'Row stores for OLTP — “typically one record or a small number of records at a time. As a result, row-wise storage is optimal for OLTP databases.”']
    ],
    cards: [
      ['Describe the write path of an LSM tree.', 'Append to a write-ahead log and insert into an in-memory memtable; when full, flush it as an immutable sorted file (SSTable); background compaction merges files.'],
      ['B-tree vs LSM tree — which is better for what?', 'B-tree: read-heavy workloads needing predictable point/range reads. LSM: write-heavy workloads, because writes are sequential appends.'],
      ['OLTP vs OLAP — workload and storage layout?', 'OLTP: many short transactions on a few rows, row-oriented. OLAP: large scans and aggregations over a few columns, column-oriented.'],
      ['Why does a database append to a write-ahead log at commit instead of writing the changed page?', 'The log record is small and appended sequentially, so one fsync makes the commit durable; the page is written back later. After a crash the log is replayed to redo what the pages missed. Group commit lets many concurrent commits share one fsync.'],
      ['A composite index on (a, b, c): which conditions can narrow the scan?', 'Equality on the leading columns plus at most one range, on the first column without an equality: a = ?, a = ? AND b > ?, a = ? AND b = ? AND c > ?. Not b or c alone. So put equality columns first and the range column last.']
    ],
    quiz: [
      ['Which structure favours 200k writes/s with rare reads?', ['LSM tree', 'B-tree', 'A heavily indexed heap table', 'Bitmap index'], 'Sequential appends and deferred sorting give the highest write throughput.', ['cassandra-storage-engine', 'oneil-lsm']],
      ['Point lookups for keys that do not exist are slow on an LSM store. Why, and what fixes it?', ['A miss may check every file; Bloom filters let most be skipped', 'Missing keys are kept in a separate table that is slower to search', 'The memtable is too small; enlarging it keeps more keys in memory', 'Compaction is deleting keys too eagerly; raise its tombstone grace period'], 'A Bloom filter answers "definitely not here" cheaply, without a disk read.', ['rocksdb-tuning', 'cassandra-bloom']],
      ['"Total revenue per region for the last year" over 2 billion rows is best served by…', ['A column-oriented OLAP store', 'A row-oriented OLTP database', 'A key-value cache', 'A document store'], 'It scans a few columns of many rows — exactly what columnar storage is built for.', ['cstore', 'clickhouse-columnar']],
      ['An LSM-based store shows periodic write-latency spikes and disk usage well above the logical data size. What is the mechanism?', ['Compaction — background merges compete for I/O and space', 'B-tree page splits during bulk loads', 'Bloom filters that have grown too large to be held in memory', 'Random in-place writes to the memtable'], 'Merges can stall foreground writes, and stale versions occupy space until they are merged away. LSM trees trade cheap writes for background work: write, read and space amplification are tuned against each other.', ['rocksdb-write-stalls', 'rocksdb-tuning']],
      ['The hot query is WHERE tenant_id = ? AND created_at > ?, and the only index is on (created_at, tenant_id). What serves it better?', ['An index on (tenant_id, created_at): equality first, range last', 'An index on (created_at, tenant_id, id), so the query is covered', 'Two separate indexes, one on tenant_id and one on created_at', 'Nothing; the planner reorders the columns of a composite index'], 'With tenant_id first the scan is one narrow slice: one tenant, from that date on. With created_at first it walks every tenant\'s rows in the date range and filters them. Equality columns go first, the range column last.', ['pg-indexes-multicolumn']],
      ['A PostgreSQL service must never lose an acknowledged order, but commit rate is capped by fsync latency. Which change raises throughput without weakening that promise?', ['Group commit: let concurrent commits share one log flush', 'Set synchronous_commit to off so commits return at once', 'Write the data pages at commit time and skip the log', 'Lengthen the checkpoint interval so the log flushes less often'], 'One fsync of the sequential log can make many concurrent commits durable at once. Turning synchronous_commit off is faster but can lose recent commits on a crash; skipping the log gives up crash safety; checkpoints do not decide when a commit is durable.', ['pg-wal-intro', 'pg-synchronous-commit']]
    ],
    explain: ['Explain the difference between B-tree and LSM-tree storage and when you would want each.', ['B-tree: in-place sorted pages, good reads', 'LSM: append, flush, compact — good writes', 'The read cost of LSM and Bloom filters (or compaction cost)', 'Ties the choice to workload (or OLTP vs OLAP)']],
    duck: ['Why are writes faster in an LSM tree?', 'If LSM is faster to write, what do you give up?'],
    lab: {
      type: 'sort', brief: 'Which storage structure?', buckets: ['B-tree', 'LSM tree'],
      items: [['Updates pages in place', 0], ['Memtable flushed to immutable sorted files', 1], ['Background compaction merges files', 1], ['Bloom filters skip files on reads', 1], ['Default index in PostgreSQL and MySQL/InnoDB', 0], ['Best fit for very write-heavy ingest', 1], ['Predictable point and range read latency', 0], ['Used by Cassandra and RocksDB', 1]]
    }
  });

  T({
    id: '2.3', mod: '2', title: 'Caching', tag: 'Patterns, invalidation, eviction, cold start',
    analogy: 'Keeping the books you use daily on your desk instead of walking to the library each time. The desk is small, and the library copy may have been revised since.',
    points: [
      'Cache-aside: read the cache; on a miss read the database and populate the cache. The default pattern.',
      'Write-through: write cache and database together — fresh cache, slower writes. Write-behind: write the cache, flush to the database later — fast, but data can be lost.',
      'Invalidation: TTLs bound staleness; deleting the key on write keeps it fresher. Deleting is safer than updating.',
      'Eviction when full: LRU (least recently used) or LFU (least frequently used).',
      'Stampede: a hot key expires and many requests all recompute it at once. Cold start: an empty cache sends full traffic to the database. Penetration: lookups for keys that do not exist always miss, so cache the "not found" briefly.',
      'DB load = QPS × (1 − hit ratio). At 95% hits, a drop to 90% doubles database load.'
    ],
    pitfall: 'Sizing the database for the cached load. When the cache restarts, the database meets the real traffic for the first time.',
    say: 'Cache-aside with a TTL and delete-on-write. At a 95% hit ratio the database sees one twentieth of reads — and I\'d plan warm-up for cold starts.',
    refs: [
      ['azure-cache-aside', 'Cache-aside — “When an application updates information, it writes the change to the data store and then invalidates the corresponding item in the cache.”'],
      ['azure-cache-aside', '…and its consistency gap — “The Cache-Aside pattern doesn\'t guarantee consistency between the data store and the cache.”'],
      ['aws-elasticache-strategies', 'Write-through — “The write-through strategy adds data or updates data in the cache whenever data is written to the database.”'],
      ['apache-ignite-write-behind', 'Write-behind can lose updates — “Enabling write-behind caching increases performance by performing asynchronous updates, but this can lead to a potential drop in consistency as some updates could be lost due to node failures or crashes.”'],
      ['fb-memcache', 'Delete, do not update — “We choose to delete cached data instead of updating it because deletes are idempotent.”'],
      ['fb-memcache', 'Leases — “We introduce a new mechanism we call leases to address two problems: stale sets and thundering herds.”'],
      ['xfetch', 'Stampede — “When a frequently-accessed cache item expires, multiple requests to that item can trigger a cache miss and start regenerating that same item at the same time.”'],
      ['aws-bl-caching', 'Request coalescing — “To remedy this issue we use request coalescing, where the servers or external cache ensure that only one pending request is out for uncached resources.”'],
      ['aws-bl-caching', 'A cache hides the real load — “Dependencies reduce their fleet sizes accordingly, and the database is scaled down.”'],
      ['redis-eviction', 'Eviction — “The Redis LRU algorithm uses an approximation of the least recently used keys rather than calculating them exactly.”'],
      ['rfc2308', 'Caching "not found" — “Negative caching is useful as it reduces the response time for negative answers.”'],
      ['hi-core-concepts', 'Interview relevance — “But caching introduces real complexity. The hardest part is invalidation.”']
    ],
    cards: [
      ['Describe cache-aside.', 'The application checks the cache first. On a miss it reads the database, writes the result into the cache, and returns it. Writes go to the database and invalidate the cached key.'],
      ['Write-through vs write-behind?', 'Write-through: write cache and database synchronously — a fresh cache but slower writes. Write-behind: write the cache and persist asynchronously — fast, but risks losing data if the cache fails.'],
      ['What is a cache stampede and one fix?', 'Many requests miss the same hot key at once and all hit the database to recompute it. Fixes: a per-key lock or lease, request coalescing, or refreshing before expiry. (Jittered TTLs solve a related problem: many different keys expiring at the same moment.)'],
      ['What is cache penetration and how do you stop it?', 'Lookups for keys that do not exist (a broken link, a crawler walking IDs) always miss and always reach the database. Cache the "not found" with a short TTL; against endless random guesses, a Bloom filter of existing IDs rejects most lookups first, as long as it is updated on every insert.']
    ],
    quiz: [
      ['Hit ratio falls from 95% to 90%. Database load…', ['Doubles', 'Rises by 5%', 'Halves', 'Is unchanged'], 'Misses go from 5% to 10% of traffic — twice as many.', 'calc'],
      ['Which pattern risks losing acknowledged writes?', ['Write-behind', 'Cache-aside', 'Write-through', 'Read-through'], 'The write lives only in the cache until it is flushed.', ['apache-ignite-write-behind']],
      ['A cache fleet restarts empty during peak traffic. What is the risk?', ['Every request misses and hits a database sized for the cached load', 'Cached data is permanently lost and has to be rebuilt by hand from backups', 'Writes start failing until the cache has been refilled from the database', 'None — the cache refills from the database within a few seconds of restarting'], 'The cache was hiding the real load. Warm it up or ramp traffic gradually.', ['aws-bl-caching', 'sre-cascading-failures']],
      ['After writing to the database, a service SETs the new value into the cache. Two concurrent writers can leave the cache stale indefinitely. What is the safer pattern?', ['Delete the key after the write and let the next read repopulate it', 'Set the cache first, then write the database', 'Set the cache twice, a few milliseconds apart, so the second write always wins', 'Use a longer TTL so that entries change less'], 'Deletes are idempotent and do not depend on ordering; concurrent SETs can land in the wrong order. It is safer, not safe: a reader that fetched the old row can still repopulate the key just after the delete, which is why entries keep a TTL and why Facebook added leases.', ['fb-memcache', 'azure-cache-aside']],
      ['A key holding a query that takes 2 s to compute is read 5,000 times/s, and it expires. What happens, and what prevents it?', ['Thousands recompute it at once; let one recompute while others wait', 'One request recomputes it and the others are answered from the cache\'s disk', 'The cache extends the TTL automatically while the key is under heavy load', 'Nothing — the expiry of a single key is harmless to the database'], 'A stampede. Fixes: a per-key lock or lease, request coalescing, or refreshing before expiry.', ['xfetch', 'aws-bl-caching']]
    ],
    explain: ['Explain how you would add a cache to a read-heavy service and what can go wrong.', ['Cache-aside (or another pattern) described correctly', 'Invalidation: TTL and/or delete on write', 'Hit ratio determines database load', 'A failure mode: stampede, cold start or staleness']],
    duck: ['How does the cache know when its copy is out of date?', 'What happens to the database when the cache is suddenly empty?'],
    lab: { type: 'sim', sim: 'cache' }
  });

  T({
    id: '2.4', mod: '2', title: 'Read replicas', tag: 'Scaling reads, and replication lag',
    analogy: 'Photocopies of a master document handed to several clerks. Many people can read at once, but a copy made five minutes ago misses the latest edit.',
    points: [
      'All writes go to the primary; changes stream to replicas, which serve reads.',
      'Asynchronous replication is fast but replicas lag — a user may not see their own write.',
      'Read-your-writes fixes: read from the primary for a short time after a write, pin the session, or wait until the replica has caught up to that write.',
      'Synchronous replication means an acknowledged write is already on a replica (no loss on failover), but every write waits for that replica — slower, and a replica outage can block writes. Replica reads are only guaranteed fresh if the commit also waits for the replica to apply the change (e.g. PostgreSQL remote_apply).',
      'Replicas scale reads only. They also provide failover: promote one if the primary dies (losing any un-replicated writes if async), and fence the old primary so that two machines never both take writes (split brain).',
      'Replicas are not backups: a bad migration or delete reaches every replica within seconds. Keep base backups plus archived WAL for point-in-time recovery, and rehearse restores.',
      'Change Data Capture (CDC) streams the same change log to other systems: search indexes, caches, warehouses.'
    ],
    pitfall: 'Promising "we\'ll add replicas" for a write-heavy workload. Every replica still has to apply every write.',
    say: 'Reads go to async replicas; right after a user writes, their reads go to the primary for a few seconds so they always see their own change.',
    refs: [
      ['pg-warm-standby', 'Asynchronous by default, so commits can be lost on failover — “PostgreSQL streaming replication is asynchronous by default. If the primary server crashes then some transactions that were committed may not have been replicated to the standby server, causing data loss.”'],
      ['pg-warm-standby', 'Replication lag — “there is a small delay between committing a transaction in the primary and the changes becoming visible in the standby.”'],
      ['pg-synchronous-commit', 'remote_apply — “commits will wait until replies from the current synchronous standby(s) indicate they have received the commit record of the transaction and applied it, so that it has become visible to queries on the standby(s)”'],
      ['pg-warm-standby', 'Synchronous standbys can block commits — “Such transaction commits may never be completed if any one of the synchronous standbys should crash.”'],
      ['mysql-gtid-functions', 'Waiting for a replica to reach a position — “Wait until the server has applied all of the transactions whose global transaction identifiers are contained in gtid_set”'],
      ['github-oct21', 'A real failover (GitHub, October 2018) — “Connectivity between these locations was restored in 43 seconds, but this brief outage triggered a chain of events that led to 24 hours and 11 minutes of service degradation.”'],
      ['github-oct21', '…that forked history — “Because the database clusters in both data centers now contained writes that were not present in the other data center, we were unable to fail the primary back over”'],
      ['pg-failover', 'Split brain — “you must have a mechanism for informing the old primary that it is no longer the primary. This is sometimes known as STONITH (Shoot The Other Node In The Head), which is necessary to avoid situations where both systems think they are the primary, which will lead to confusion and ultimately data loss.”'],
      ['sre-data-integrity', 'Replicas copy mistakes — “Datastores that automatically sync multiple replicas guarantee that a corrupt database row or errant delete are pushed to all of your copies”'],
      ['pg-continuous-archiving', 'Point-in-time recovery — “It is not necessary to replay the WAL entries all the way to the end. We could stop the replay at any point and have a consistent snapshot of the database as it was at that time.”'],
      ['sre-data-integrity', 'Rehearse restores — “No one really wants to make backups; what people really want are restores.”'],
      ['debezium-features', 'Change data capture — “Unlike other approaches, such as polling or dual writes, log-based CDC as implemented by Debezium: Ensures that all data changes are captured.”']
    ],
    cards: [
      ['What is replication lag and what user-visible bug does it cause?', 'The delay before a write on the primary appears on a replica. A user writes, then reads from a lagging replica and does not see their own change.'],
      ['Give two ways to provide read-your-writes consistency with async replicas.', 'Any two: read from the primary for a short window after a write; pin the user\'s session to the primary; have the client pass the write position and wait for the replica to reach it.'],
      ['Sync vs async replication — the trade-off?', 'Sync: no loss of acknowledged writes on failover, but slower writes and dependence on replica availability (replica reads can still trail unless commits wait for apply). Async: fast writes, but lag and possible loss of recent writes on failover.'],
      ['Why are read replicas not a backup?', 'They apply every change, including a mistaken delete or a bad migration, within seconds. Recovering needs point-in-time recovery: a base backup plus archived WAL, replayed to just before the mistake, with restores rehearsed and timed.'],
      ['What is split brain in failover, and how is it prevented?', 'Two nodes both acting as primary, usually because the old primary was slow or cut off rather than dead and came back taking writes. Fence the old primary (STONITH) and decide failover by majority vote.']
    ],
    quiz: [
      ['A user updates their profile, refreshes, and sees the old value. Most likely cause?', ['The read hit a replica that had not received the write yet', 'The write was rolled back after a deadlock with another session', 'The primary is overloaded', 'The connection pool was exhausted, so the write was silently dropped'], 'Classic replication lag.', ['pg-warm-standby', 'pg-hot-standby']],
      ['Writes are 80% of the load on a saturated primary. Will three more read replicas fix it?', ['No — every replica must apply every write as well', 'Yes — the writes spread over four machines', 'Yes, provided replication is synchronous', 'No — replicas are only useful as backups'], 'Replicas scale reads only. To relieve a write-bound primary you have to reduce or partition the writes.', ['azure-sharding']],
      ['With asynchronous replication, the primary crashes and a replica is promoted. What may be lost?', ['Recent acknowledged writes that had not been replicated', 'All data written since the most recent nightly base backup', 'Nothing — an asynchronous replica is always fully up to date', 'Only transactions that were still uncommitted'], 'The replica is promoted without the tail of the log. Clients were told those writes succeeded.', ['pg-warm-standby']],
      ['You need read-your-writes without sending all of a user\'s reads to the primary. Which mechanism is precise?', ['Record the log position of their write; use replicas that have passed it', 'Wait 100 ms after every write before reading', 'Read from two replicas and take the newer value', 'Turn on synchronous commit to the primary\'s own disk, so replicas see it at once'], 'Time-based workarounds guess at the lag; tracking the position measures it.', ['mysql-gtid-functions', 'pg-synchronous-commit']],
      ['During a 43-second network partition, automation promotes a replica in another region. When the link returns, each side holds writes the other never received. What does this show?', ['Async failover can fork history; stranded writes need manual repair', 'The failover was too slow; promotion should happen within a few seconds', 'Replicas should never be placed in another region from their primary', 'Synchronous replication had been misconfigured between the two regions'], 'This is GitHub\'s October 2018 incident: 43 seconds of partition led to more than 24 hours of degraded service. No data was ultimately lost, but the stranded writes had to be reconciled by hand.', ['github-oct21']],
      ['A migration runs UPDATE users SET email = NULL with no WHERE clause. Two async replicas are healthy. What gets the data back?', ['Restore a base backup and replay archived WAL to just before it', 'Promote one of the replicas, since they have not applied it yet', 'Fail over to a synchronous standby, which refuses bulk updates', 'Read the old values out of the replicas\' write-ahead log buffers'], 'Replicas apply the update within moments, so they hold the same damage. Point-in-time recovery starts from a base backup and replays the log, stopping just before the mistake.', ['pg-continuous-archiving', 'sre-data-integrity']]
    ],
    explain: ['Explain how read replicas work, what replication lag causes, and how you deal with it.', ['Writes to the primary, reads from replicas', 'Async replication → lag → stale reads', 'A read-your-writes technique', 'Replicas do not scale writes / failover trade-offs']],
    duck: ['I just saved my changes — why does the page still show the old data?', 'Why don\'t replicas help when there are too many writes?'],
    lab: {
      type: 'order', brief: 'Replication is asynchronous. Put the failover that loses an acknowledged write in order.',
      items: ['The primary commits a write and tells the client it succeeded', 'The primary crashes before that write has streamed to any replica', 'Health checks fail until the primary is declared dead', 'The most up-to-date replica is promoted, without that write', 'Applications reconnect to the new primary and writes resume']
    }
  });

  T({
    id: '2.5', mod: '2', title: 'Sharding', tag: 'Partitioning, consistent hashing, hot keys',
    analogy: 'Splitting one enormous phone book into volumes. A–F, G–M… is easy to look up in, but the "S" volume ends up twice the size of the others.',
    points: [
      'Sharding splits data across machines by a shard key, so each machine holds and writes only a part. Each shard is itself replicated, for reads and failover.',
      'Range partitioning: efficient range scans, but prone to hot spots (e.g. everything recent lands on the last shard).',
      'Hash partitioning: even spread, but range queries must ask every shard.',
      'Directory partitioning: a lookup table maps keys to shards — flexible, at the cost of an extra hop and another thing to keep available.',
      'Consistent hashing: adding or removing a node moves only about 1/N of the keys, not nearly all of them as with hash-mod-N. Virtual nodes even out the spread.',
      'Replicas on the ring: a key is stored on its owner and the next N−1 distinct machines clockwise (Dynamo\'s preference list), so a failed node\'s successor already holds a copy. Rendezvous hashing and jump hash give the same small movement without a ring.',
      'Hot keys (the celebrity problem) overload one shard regardless of scheme: cache a read-hot key; split a write-hot key into sub-keys and sum them on read. Cross-shard queries and transactions become hard, so pick a key that keeps related data together.'
    ],
    pitfall: 'Choosing a shard key before listing the queries. A key that scatters your most common query across every shard is worse than no sharding.',
    say: 'I\'d shard by user ID with consistent hashing, since nearly every query is scoped to one user; the celebrity accounts need special handling as hot keys.',
    refs: [
      ['azure-sharding', 'Range — “The range strategy is easy to implement and works well with range queries.”'],
      ['azure-sharding', 'Hash — “The hash strategy provides a better chance of even data and load distribution.”'],
      ['azure-sharding', 'Directory — “In the lookup strategy, also called the directory-based strategy, the sharding logic implements a map that routes a data request to the shard that contains that data by using the shard key.”'],
      ['azure-sharding', 'hash mod N — “With a standard hash function, such as hash(key) mod N, adding or removing a shard reassigns most keys and triggers large-scale data migration.”'],
      ['chord', 'Consistent hashing moves the minimum (an O(1/N) fraction) — “fraction of the keys are moved to a different location— this is clearly the minimum necessary to maintain a balanced load.”'],
      ['dynamo-sosp07', 'Virtual nodes — “instead of mapping a node to a single point in the circle, each node gets assigned to multiple points in the ring.”'],
      ['spanner-schema', 'Monotonic keys hot-spot — “Because Spanner uses key ranges to distribute data across servers, a monotonic key directs all insert traffic to a single server, creating a bottleneck.”'],
      ['dynamo-sosp07', 'Replicas on the ring — “the coordinator replicates these keys at the N-1 clockwise successor nodes in the ring”'],
      ['dynamo-sosp07', 'Distinct machines only — “the preference list for a key is constructed by skipping positions in the ring to ensure that the list contains only distinct physical nodes.”'],
      ['rfc8584', 'Rendezvous (highest random weight) hashing — “HRW forms a hash out of the server-id and the object-id”'],
      ['jump-hash', 'Jump consistent hash — “Its main limitation is that the buckets must be numbered sequentially, which makes it more suitable for data storage applications than for distributed web caching.”'],
      ['mongodb-shards', 'Each shard is replicated — “Shards must be deployed as a replica set to provide redundancy and high availability.”'],
      ['dynamodb-write-sharding', 'Splitting a write-hot key — “One strategy for distributing loads more evenly across a partition key space is to add a random number to the end of the partition key values.”'],
      ['dynamodb-write-sharding', '…and its read cost — “However, to read all the items for a given day, you would have to query the items for all the suffixes and then merge the results.”'],
      ['dynamodb-partition-key', 'Hot keys — “A partition key design that doesn\'t distribute I/O requests effectively can create "hot" partitions that result in throttling and use your provisioned I/O capacity inefficiently.”'],
      ['notion-sharding', 'A real shard-key choice — “we used the workspace ID as the partition key. Since users typically query data within a single workspace at a time, we avoid most cross-shard joins.”'],
      ['figma-sharding', 'What gets harder — “we chose not to support atomic cross-shard transactions because we could work around cross-shard transaction failures.”']
    ],
    cards: [
      ['Compare range, hash and directory partitioning.', 'Range: good range scans, risk of hot spots. Hash: even distribution, range queries hit all shards. Directory: flexible key→shard mapping, extra lookup hop.'],
      ['Why use consistent hashing instead of hash(key) mod N?', 'With mod N, changing N remaps almost every key. Consistent hashing moves only about 1/N of the keys when a node is added or removed.'],
      ['What is a hot key and why does sharding not fix it?', 'A single key with disproportionate traffic (e.g. a celebrity). All its load lands on one shard whatever the partitioning scheme. Mitigate with caching, splitting the key, or dedicated capacity.'],
      ['How are replicas placed on a consistent-hash ring?', 'On the key\'s owner and the next N−1 distinct physical machines clockwise (Dynamo\'s preference list skips virtual nodes of machines already chosen). If a node fails, its successor already holds a copy and takes over its keys.'],
      ['One post\'s like counter takes more writes than a shard can handle. What do you do?', 'Split it into N sub-keys (likes:42#0 to #7) that land on different shards, send each increment to a random one, and sum all N on read. Reads now fan out to N keys, so cache the total. Caching alone only helps read-hot keys.']
    ],
    quiz: [
      ['You shard by hash(key) mod 4 and add a fifth shard. Roughly what fraction of keys move?', ['~80%', '~20%', '~25%', 'None — only new keys use the new shard'], 'A key stays only if hash mod 4 equals hash mod 5 — true for 4 of every 20 hash values. Consistent hashing would move about a fifth.', 'calc'],
      ['Time-series data is range-partitioned by timestamp. What goes wrong?', ['All new writes land on the latest partition', 'Reads become uneven across the older partitions', 'Old partitions keep growing without bound', 'Range scans have to touch every partition at once'], 'A monotonically increasing key creates a write hot spot.', ['bigtable-schema', 'spanner-schema']],
      ['Which query is hardest after sharding by user ID?', ['"Top 10 most active users across the whole system"', '"All orders for user 42"', '"Profile of user 42"', '"Latest post by user 42"'], 'It spans every shard; the others live on one.', ['azure-sharding']],
      ['A multi-tenant SaaS shards by tenant_id, and one tenant produces 30% of all traffic. Does hashing the key fix it?', ['No — one key is one shard; isolate that tenant or sub-split it', 'Yes — a good hash function spreads the tenant\'s traffic over every shard', 'Yes, once there are enough virtual nodes on the consistent-hash ring', 'No — switch to range sharding on tenant name, which balances big tenants'], 'Hashing spreads keys, not the load within a key. A hot key overloads its shard whatever the scheme.', ['dynamodb-partition-key', 'discord-trillions']],
      ['Each key is kept on 3 nodes of a consistent-hash ring that uses virtual nodes. Why skip some positions when choosing the 3?', ['Nearby positions may be one machine; copies need distinct nodes', 'Skipped positions are reserved for hinted handoff during failures', 'Adjacent positions would slow down the binary search on the ring', 'Skipping evens out load, since every third position is overloaded'], 'With virtual nodes the next positions clockwise can belong to the same physical machine, so Dynamo builds its preference list by skipping positions until it has distinct physical nodes. Otherwise one machine failure could take out two of the copies.', ['dynamo-sosp07']]
    ],
    explain: ['Explain how sharding works, how you would choose a shard key, and what gets harder.', ['Split data by a shard key across machines', 'Range vs hash (vs directory) trade-offs', 'Consistent hashing limits data movement', 'Costs: hot keys, cross-shard queries/transactions']],
    duck: ['How do you decide which machine a piece of data lives on?', 'What breaks when one user is a thousand times more popular than the rest?'],
    lab: {
      type: 'sort', brief: 'Which partitioning strategy?', buckets: ['Range', 'Hash', 'Directory'],
      items: [['Efficient scans over a time range', 0], ['Even spread, but range queries hit every shard', 1], ['A lookup service maps each tenant to a shard', 2], ['Sequential keys pile onto the last shard', 0], ['Move one big customer to its own shard without rehashing', 2], ['Pairs with consistent hashing to limit data movement', 1]]
    }
  });

  T({
    id: '2.6', mod: '2', title: 'CAP theorem', tag: 'Consistency vs availability in practice',
    analogy: 'Two people editing one document with their internet cut. Either both stop editing until it reconnects, or both carry on and you merge the differences later — or you limit what each may do while cut off.',
    points: [
      'When a network partition happens, a distributed system must choose: stay consistent (refuse some requests) or stay available (answer with possibly stale data).',
      'Partitions are not optional in a real network, so the question is what each operation does while one lasts: refuse, or answer with possibly stale data. It is not all-or-nothing — the choice can differ per operation, and real systems often land in between.',
      '"Consistency" here means every read sees the latest write (linearizability) — not the C in ACID.',
      'PACELC extends it: if Partitioned, choose A or C; Else, choose Latency or Consistency. Even a healthy system trades speed for consistency.',
      'Quorums make it tunable: with N replicas, W write acks and R read acks, R + W > N means every read set overlaps every acknowledged write set, so a read normally sees the latest acknowledged write. It is not full linearizability: sloppy quorums, concurrent writes and partially failed writes can still give stale or conflicting results.',
      'Consistency is a ladder, not a switch: linearizable, then causal (a reply never shows before what it answers), then session guarantees such as read-your-writes and monotonic reads, then eventual. Weaker models stay available through more failures; pick the weakest your users will not notice.',
      'When replicas accept conflicting writes, last-write-wins by wall-clock timestamp silently drops one, and clock skew can make it drop the newer one. Version vectors detect concurrent writes so they can be kept and merged instead.'
    ],
    pitfall: 'Saying "pick two of three" as though you could opt out of partitions, or labelling a whole database "CP" regardless of how it is configured.',
    say: 'With N=3, W=2, R=2, every read overlaps the latest acknowledged write. If I drop to R=1 for speed, I\'m accepting possibly stale reads.',
    refs: [
      ['gilbert-lynch', 'The theorem — “consistency, availability, and partition tolerance. It is impossible to achieve all three.”'],
      ['gilbert-lynch', 'Consistency here means linearizability — “any read operation that begins after a write operation completes must return that value, or the result of a later write operation.”'],
      ['gilbert-lynch', 'Availability — “every request received by a non-failing node in the system must result in a response.”'],
      ['brewer-cap-twelve-years-later', 'Not "pick two" — “The "2 of 3" formulation was always misleading because it tended to oversimplify the tensions among properties.”'],
      ['abadi-pacelc', 'PACELC — “else (E), when the system is running normally in the absence of partitions, how does the system trade off latency (L) and consistency (C)?”'],
      ['dynamo-sosp07', 'Quorums — “Setting R and W such that R + W > N yields a quorum-like system.”'],
      ['dynamo-sosp07', 'Sloppy quorums — “it does not enforce strict quorum membership and instead it uses a "sloppy quorum"; all read and write operations are performed on the first N healthy nodes from the preference list”'],
      ['kleppmann-cap', 'Labelling databases CP or AP — “They are neither "CP" nor "AP", they are just "P", whatever that means.”'],
      ['kleppmann-cap', 'Quorums are not linearizability — “You sometimes see people claiming that quorum reads and writes guarantee linearizability, but I think it would be unwise to rely on it”'],
      ['jepsen-models', 'Models are ordered — “For single-object models, strict serializable implies linearizable, which implies sequential, which implies causal.”'],
      ['jepsen-models', 'Weaker models stay available — “All models at or stronger than read your writes can be at most sticky available.”'],
      ['jepsen-causal', 'Causal consistency — “Causal consistency captures the notion that causally-related operations should appear in the same order on all processes—though processes may disagree about the order of causally independent operations.”'],
      ['jepsen-read-your-writes', 'Read your writes — “requires that if a process performs a write w, and that same process performs a subsequent read r, then r must observe w\'s effects.”'],
      ['jepsen-monotonic-reads', 'Monotonic reads — “intuitively, reads cannot go backwards.”'],
      ['riak-conflict-resolution', 'Timestamps lose writes — “The problem with timestamps is that they are not a reliable resolution mechanism”'],
      ['dynamo-sosp07', 'Version vectors — “Dynamo uses vector clocks [12] in order to capture causality between different versions of the same object.”']
    ],
    cards: [
      ['State the CAP theorem precisely.', 'During a network partition, a distributed system must choose between consistency (every read sees the latest write) and availability (every request to a non-failing node gets a response). It cannot guarantee both.'],
      ['What does PACELC add to CAP?', 'Even without a partition there is a trade-off: if Partition → Availability vs Consistency; Else → Latency vs Consistency.'],
      ['What quorum condition makes read and write sets overlap, and what does it not guarantee?', 'R + W > N: with strict quorums, the replicas read overlap the replicas that acknowledged the latest write. It does not by itself give linearizability — concurrent writes, sloppy quorums and partially failed writes can still surface stale or conflicting values.'],
      ['Order from strongest to weakest: eventual, linearizable, read-your-writes, causal.', 'Linearizable, causal, read-your-writes, eventual. Stronger models forbid more anomalies but survive fewer failures: a linearizable system cannot stay available in a partition, while read-your-writes can if each client sticks to one server.'],
      ['Why is last-write-wins by timestamp dangerous, and what detects conflicts instead?', 'It silently drops one of two concurrent writes, and clock skew can make it drop the newer one. Version vectors (Dynamo\'s vector clocks) show whether one version descends from the other or the two are concurrent, so concurrent ones can be kept and merged.']
    ],
    quiz: [
      ['N=3 replicas, W=2. Smallest R such that every read overlaps the last acknowledged write?', ['2', '1', '3', '0'], 'R + W > N → R > 1 → R = 2.', ['dynamo-sosp07']],
      ['The "C" in CAP refers to…', ['Linearizability — reads reflect the latest completed write', 'ACID consistency, such as foreign-key and uniqueness constraints', 'Eventual convergence of all replicas to the same value over time', 'Causal ordering of events across all of the nodes'], 'A frequent mix-up. ACID consistency is about application invariants within a transaction.', ['gilbert-lynch', 'kleppmann-cap']],
      ['The network is healthy. A database offers "read from one replica" (fast) or "read from a quorum" (slower, fresher). Which framework names this trade-off?', ['PACELC — else, with no partition, latency versus consistency', 'CAP — it covers behaviour without a partition as well as during one', 'ACID isolation levels, which trade latency for consistency per query', 'BASE — basically available, soft state, eventually consistent'], 'CAP only describes behaviour during a partition. PACELC adds the everyday latency cost of consistency.', ['abadi-pacelc']],
      ['N=3, W=2, R=2 with a sloppy quorum. During a failure, a write is accepted by nodes outside the key\'s usual replicas. What follows?', ['Overlap is no longer guaranteed — a read can miss that write', 'Nothing — the quorum arithmetic still holds', 'The write is rejected until the key\'s usual replicas have returned', 'Reads become linearizable during the failure'], 'Sloppy quorums buy write availability by giving up the overlap guarantee.', ['dynamo-sosp07']],
      ['Is "database X is CP, database Y is AP" a sound way to classify them?', ['No — it depends on configuration and on the operation', 'Yes — each database falls into exactly one class', 'Yes, provided the defaults are never changed', 'No — every database is CA until it is partitioned'], 'Consistency levels and write concerns change the answer per operation, and many systems meet neither of the theorem\'s strict definitions.', ['kleppmann-cap', 'cassandra-dynamo']],
      ['A reader sees a reply in a thread before the question it answers. What is the weakest consistency model that forbids this?', ['Causal consistency', 'Read your writes', 'Monotonic reads', 'Eventual consistency'], 'Causal consistency keeps causally related operations in the same order for everyone, so no one sees an answer before its question. Read-your-writes and monotonic reads only cover what one client wrote or already saw, and eventual consistency allows any order for a while.', ['jepsen-causal', 'jepsen-models']],
      ['Two replicas resolve conflicts by last-write-wins on wall-clock time, and one replica\'s clock runs 3 s fast. What can happen?', ['A newer write made through the other replica is silently lost', 'Both writes are kept as siblings for the application to merge', 'The write from the fast clock is rejected with a clock error', 'Nothing; NTP keeps clocks close enough to order the writes'], 'The older write carries the larger timestamp, so it wins and the correction disappears without an error. Riak\'s documentation warns that timestamps are not a reliable resolution mechanism; version vectors detect concurrency instead of guessing an order.', ['riak-conflict-resolution', 'dynamo-sosp07']]
    ],
    explain: ['Explain the CAP theorem, a common misunderstanding of it, and how quorums let you tune the trade-off.', ['During a partition: choose C or A', 'Partitions are unavoidable — so not really "pick two"', 'C means linearizability, not ACID (or mentions PACELC)', 'Quorum: R + W > N']],
    duck: ['Why can\'t the two halves just carry on and both be right?', 'What do R, W and N mean, and why does R + W > N matter?'],
    lab: { type: 'estimate', kinds: ['quorum'], n: 4 }
  });

  T({
    id: '2.7', mod: '2', title: 'Specialised stores', tag: 'The right shape of database',
    analogy: 'A kitchen has a fridge, a freezer, a spice rack and a wine cellar. All "store food", but you would not keep ice cream on the spice rack.',
    points: [
      'Relational: joins, transactions, flexible queries. The default until something forces otherwise.',
      'Key-value / document: lookups by known key at very high rate; simple access patterns.',
      'Object storage: large immutable blobs — images, video, backups. Cheap and durable; the database keeps only the reference. Buckets stay private; reads go through a CDN or short-lived signed links.',
      'Files skip the app servers: the app authorises an upload and returns a short-lived presigned URL (multipart for large files). A storage event moves the row from pending to uploaded, and workers check the type, scan, strip metadata and make thumbnails before it is ready.',
      'Time-series: append-heavy timestamped points, queried by time range and aggregated; old data is downsampled.',
      'Search index: full-text and faceted queries via an inverted index. Vector store: nearest-neighbour search over embeddings.',
      'Graph: queries that walk relationships many hops deep. Every extra store is another system to keep in sync and operate.'
    ],
    pitfall: 'Storing images or video in the relational database, or adding a fifth specialised store to avoid one slightly awkward query.',
    say: 'Order data lives in Postgres; product images in object storage behind a CDN; I\'d only add a search index once full-text search is in scope.',
    refs: [
      ['s3-data-durability', 'Object storage — “Designed to provide 99.999999999% durability and 99.99% availability of objects over a given year.”'],
      ['pg-wiki-binary-files', 'Why not blobs in the database — “Backups can take significantly longer”'],
      ['s3-block-public-access', 'Keep buckets private — “To help ensure that all of your Amazon S3 access points, buckets, and objects have their public access blocked, we recommend that you turn on all four settings for block public access for your account.”'],
      ['cloudfront-private-content', 'Signed links through the CDN — “we recommend it to prevent users from bypassing the restrictions that you specify in signed URLs or signed cookies.”'],
      ['s3-presigned-urls', 'Presigned URLs are reusable bearer tokens — “You can use the presigned URL multiple times, up to the expiration date and time.”'],
      ['s3-presigned-urls', '…so protect them — “In essence, presigned URLs are bearer tokens that grant access to those who possess them.”'],
      ['s3-post-policy', 'Size limits need a POST policy — “The minimum and maximum allowable size for the uploaded content.”'],
      ['s3-multipart', 'Multipart upload — “If transmission of any part fails, you can retransmit that part without affecting other parts.”'],
      ['s3-multipart', 'Clean up unfinished uploads — “To minimize your storage costs, we recommend that you configure a lifecycle rule to delete incomplete multipart uploads after a specified number of days by using the AbortIncompleteMultipartUpload action.”'],
      ['s3-event-notifications', 'Completion events — “You can use the Amazon S3 Event Notifications feature to receive notifications when certain events happen in your S3 bucket.”'],
      ['owasp-file-upload', 'Never trust the client\'s file type — “The Content-Type for uploaded files is provided by the user, and as such cannot be trusted, as it is trivial to spoof.”'],
      ['owasp-file-upload', 'Strip metadata — “For images, decode and re-encode to an allowed image format, explicitly removing unnecessary metadata.”'],
      ['lucene-index-format', 'Search indexes — “Lucene\'s terms index falls into the family of indexes known as an inverted index. This is because it can list, for a term, the documents that contain it.”'],
      ['pgvector', 'Vector search is approximate — “You can add an index to use approximate nearest neighbor search, which trades some recall for speed.”'],
      ['hnsw', 'HNSW — “We present a new approach for the approximate K-nearest neighbor search based on navigable small world graphs with controllable hierarchy (Hierarchical NSW, HNSW).”'],
      ['influx-downsample', 'Time-series retention and downsampling — “A natural solution is to downsample the data; keep the high precision raw data for only a limited time, and store the lower precision, summarized data longer.”'],
      ['debezium-features', 'Keeping derived stores in sync — “Unlike other approaches, such as polling or dual writes, log-based CDC as implemented by Debezium: Ensures that all data changes are captured.”'],
      ['neo4j-graph-concepts', 'Graph model — “Relationships describe a connection between a source node and a target node.”']
    ],
    cards: [
      ['Where do large files (images, video) belong, and what goes in the database?', 'In object storage. The database stores only metadata and the object\'s key/URL.'],
      ['What workload defines a time-series database?', 'Append-heavy writes of timestamped data points, queried by time range with aggregation, often with retention and downsampling of old data.'],
      ['What is the hidden cost of adding another specialised store?', 'Operational burden and consistency: another system to run, monitor and keep in sync with the source of truth.'],
      ['Describe a safe upload path for user photos.', 'The app checks permission, writes a pending row and returns a short-lived presigned URL for one key (multipart for large files). The client uploads straight to storage; a storage event marks the row uploaded; workers verify the type, scan, strip metadata and make sizes, then mark it ready. A periodic sweep removes stale pending rows and orphaned files.'],
      ['Why must a bucket of user media stay private, and how is private media served?', 'One public or listable bucket exposes every object, private originals included. Block public access at the account level and serve private media through short-lived signed URLs; an unguessable name is not access control.']
    ],
    quiz: [
      ['A RAG system must return the 10 nearest of 200M embeddings in under 50 ms. What does the index trade away?', ['Exactness — it returns most, not provably all, true neighbours', 'Durability — vector indexes are held in memory only and lost on restart', 'Nothing — HNSW and IVF indexes return the exact results, only faster', 'Metadata — vectors cannot be filtered by attributes once they are indexed'], 'Exact search compares against every vector. Approximate nearest-neighbour indexes such as HNSW trade recall for speed, tunably.', ['hnsw', 'pgvector']],
      ['Users search products by words in the description, ranked by relevance. Why is a B-tree index on the text column the wrong tool?', ['It orders whole values; search needs an inverted index from terms to documents', 'B-tree indexes cannot be built on text columns, only on numeric and date ones', 'B-trees are too slow for reads once a table has millions of rows', 'A B-tree would need a full rebuild after every insert into the table'], 'A search index lists, for each term, the documents that contain it — which is what makes term lookup and ranking fast.', ['lucene-index-format', 'elastic-bottom-up']],
      ['Where should a 2 GB uploaded video live?', ['Object storage, with its key in the database', 'A BLOB column in the relational database, for consistency', 'The cache, with a long TTL so it is rarely evicted', 'A message queue, for the transcoding workers'], 'Object storage is built for large, immutable blobs; the database keeps only the reference.', ['s3-data-durability', 'pg-wiki-binary-files']],
      ['Product search is served from a search index fed from PostgreSQL. The service writes to both in the request handler. What is the flaw, and the usual fix?', ['A crash between the writes leaves them inconsistent; stream changes instead', 'Search indexes cannot accept writes from applications', 'The two writes should be issued in parallel rather than in sequence, to save time', 'Nothing, as long as both writes are retried on failure'], 'Dual writes are not atomic. Keep one source of truth; change data capture reads its log, so the index follows it.', ['debezium-features', 'debezium-use-cases']],
      ['Metrics: 1M series, one point every 10 s, kept for 2 years. Which features of a time-series store matter most?', ['Retention and downsampling of old data', 'Multi-row ACID transactions', 'Multi-hop relationship traversals', 'Full-text relevance ranking'], 'Old data is rarely read at full resolution, so raw points are kept briefly, then rolled up and expired.', ['influx-downsample', 'timescale-retention']],
      ['An app gives each client a presigned S3 PUT URL, valid for one hour, to upload a photo. Which statement is true?', ['Anyone holding it can upload to that key repeatedly until it expires', 'It works once only: S3 invalidates it after the first successful upload', 'Its signature restricts the file to a size range that the app chose', 'It lets the holder upload to any key in the bucket for one hour'], 'A presigned URL is a bearer token scoped to one key and an expiry, reusable until it expires. A size range needs a presigned POST policy with content-length-range, and single use has to be enforced by the app, for example with one key per attempt.', ['s3-presigned-urls', 's3-post-policy']]
    ],
    explain: ['Explain how you decide which kind of data store to use, with three examples.', ['Relational as the default, and why', 'At least three specialised stores matched to workloads', 'Blobs go to object storage', 'Each extra store has an operational/sync cost']],
    duck: ['Why not put everything in one database?', 'Why not use a different perfect database for every single feature?'],
    lab: {
      type: 'sort', brief: 'Match the workload to the store.', buckets: ['Relational', 'Key-value', 'Object store', 'Time-series', 'Vector', 'Graph'],
      items: [['Orders with multi-row transactions and joins', 0], ['Session lookup by session ID at 100k QPS', 1], ['4 GB video files', 2], ['CPU metrics per host every 10 seconds', 3], ['The 10 most similar embeddings', 4], ['Friends-of-friends within 3 hops', 5], ['Product images and backups', 2], ['Shopping cart fetched by user ID', 1]]
    }
  });

  T({
    id: '2.8', mod: '2', title: 'Unique ID generation', tag: 'UUID, Snowflake, ULID, sequences',
    analogy: 'Numbering tickets at an event with many entrances. One shared counter causes a queue; giving each gate its own prefix lets every gate number tickets on its own without clashes.',
    points: [
      'Database auto-increment: simple and ordered, but one database is a bottleneck and single point of failure, and IDs leak your volume.',
      'UUID v4: 128 bits, 122 of them random, no coordination at all. Not sortable, and random inserts are unkind to B-tree indexes.',
      'Snowflake-style: 64 bits = timestamp + machine ID + per-machine sequence. Roughly time-sortable, fits a bigint, generated locally — but needs unique machine IDs and sane clocks.',
      'ULID / UUID v7: 128 bits with a millisecond timestamp prefix, so they sort by creation time (to the millisecond) without coordination. Time-ordered keys keep B-tree inserts local, but can hot-spot a range-partitioned store.',
      'Decide by asking: must it be sortable by time? fit in 64 bits? be unguessable? be generated without a network call?'
    ],
    pitfall: 'Exposing sequential IDs publicly. Competitors can count your orders, and attackers can enumerate resources. Random IDs make guessing harder, but they are not access control: check authorisation on every request. A common split is an ordered internal key plus a random public ID in URLs.',
    say: 'I\'ll use Snowflake-style 64-bit IDs: time-ordered for pagination, generated on each app server with no central bottleneck.',
    refs: [
      ['rfc9562', 'UUID v4 — “randomly generate the exact required number of bits for random_a, random_b, and random_c (122 bits total)”'],
      ['rfc9562', 'Random UUIDs and index locality — “UUID versions that are not time ordered, such as UUIDv4 (described in Section 5.4), have poor database-index locality.”'],
      ['rfc9562', 'UUID v7 — “Time-ordered monotonic UUIDs benefit from greater database-index locality because the new values are near each other in the index.”'],
      ['ulid-spec', 'ULID — “Within the same millisecond, sort order is not guaranteed”'],
      ['snowflake-readme', 'Snowflake layout — “time - 41 bits (millisecond precision w/ a custom epoch gives us 69 years)”'],
      ['snowflake-readme', 'Clock moving backwards — “snowflake will refuse to generate ids until a time that is after the last time we generated an id.”'],
      ['snowflake-announce', 'Snowflake — “To generate the roughly-sorted 64 bit ids in an uncoordinated manner, we settled on a composition of: timestamp, worker number and sequence number.”'],
      ['flickr-ticket-servers', 'Database ticket servers — “We divide responsibility between the two boxes by dividing the ID space down the middle, evens and odds”'],
      ['vitess-sequences', 'Sequential IDs leak — “Using auto_increment can leak confidential information about a service.”'],
      ['rfc9562', 'IDs are not access control — “Implementations SHOULD NOT assume that UUIDs are hard to guess. For example, they MUST NOT be used as security capabilities (identifiers whose mere possession grants access).”'],
      ['pg-create-sequence', 'Sequences have gaps — “Because nextval and setval calls are never rolled back, sequence objects cannot be used if "gapless" assignment of sequence numbers is needed.”'],
      ['mysql-innodb-index-types', 'Clustered tables feel the key size — “If the primary key is long, the secondary indexes use more space, so it is advantageous to have a short primary key.”'],
      ['figma-sharding', 'Time-ordered keys can hot-spot a sharded store — “many of the sharding keys that we had picked used auto-incrementing or Snowflake timestamp-prefixed IDs. This would have resulted in significant hotspots where a single shard contained the majority of our data.”']
    ],
    cards: [
      ['What are the three parts of a Snowflake-style ID?', 'A timestamp, a machine/worker ID, and a per-machine sequence number — packed into 64 bits.'],
      ['Two downsides of UUID v4 as a primary key?', 'It is not time-sortable, and its randomness scatters inserts across a B-tree index (poor locality). It is also twice the size of a 64-bit ID.'],
      ['Why avoid a single auto-increment sequence at large scale?', 'It is a write bottleneck and single point of failure, does not work across shards without coordination, and exposes volume.'],
      ['Can you promise that IDs from a database sequence have no gaps?', 'No. Sequence increments are never rolled back, and values a session cached but did not use are lost when it ends, so aborted transactions and restarts leave holes. Numbering that must be gapless, such as invoices, needs its own counter.']
    ],
    quiz: [
      ['You need IDs that sort by creation time, fit in 64 bits and are generated without a central service. Choose…', ['Snowflake-style IDs', 'Random UUID v4 values', 'A central auto-increment', 'Time-ordered UUID v7'], 'Timestamp + machine ID + sequence gives all three: roughly time-sorted, 64 bits, no coordination per ID. UUID v7 is time-ordered but 128 bits.', ['snowflake-readme', 'snowflake-announce']],
      ['What can break Snowflake-style generation?', ['A machine\'s clock moving backwards', 'Two machines sharing a datacenter', 'A sudden burst of read traffic', 'A partition between generators'], 'IDs embed the timestamp, so a clock stepping backwards could cause duplicates. Twitter\'s Snowflake refuses to issue IDs until the clock catches up.', ['snowflake-readme', 'snowflake-idworker']],
      ['Why might sequential public IDs be a problem?', ['They reveal volume and let others enumerate resources', 'They are too long for URLs', 'They cannot be indexed as efficiently as random identifiers', 'They collide across regions'], 'Order #1042 tells everyone you have had about a thousand orders. Random IDs make guessing harder, but they are not access control: authorise every request.', ['vitess-sequences', 'owasp-idor', 'rfc9562']],
      ['A 64-bit Snowflake ID has a 41-bit millisecond timestamp, a 10-bit machine ID and a 12-bit sequence. What are the hard limits?', ['4,096 IDs per millisecond per machine, 1,024 machines, about 69 years', '1,024 IDs per millisecond per machine, 4,096 machines, about 139 years', '4,096 IDs per second per machine, 1,024 machines, about 69 years', 'No hard limits, as long as machine clocks stay in sync with each other'], '2¹² = 4,096, 2¹⁰ = 1,024, and 2⁴¹ ms ≈ 69.7 years from the chosen epoch.', ['snowflake-readme']],
      ['A table uses UUID v4 primary keys and inserts slow down as the index outgrows memory. Which change keeps IDs decentralised but restores insert locality?', ['Time-ordered IDs such as UUID v7 or ULID, so new keys land together', 'Storing the UUID v4 as text instead of binary, so that the index compares faster', 'Adding a hash index on the UUID column alongside the B-tree primary key', 'Doubling the database page size so that each leaf page holds more keys'], 'Random keys scatter inserts across the whole B-tree; time-ordered keys land near each other. The same property can hot-spot a range-partitioned store, where hashing the key is the usual answer.', ['rfc9562', 'figma-sharding']]
    ],
    explain: ['Explain the main ways to generate unique IDs in a distributed system and how you would choose.', ['Auto-increment and its limits', 'UUID v4: no coordination, not sortable', 'Snowflake: timestamp + machine + sequence, 64-bit, sortable', 'Selection criteria: sortability, size, coordination, guessability']],
    duck: ['Why can\'t every server just count 1, 2, 3…?', 'What is inside a Snowflake ID and why those parts?'],
    lab: {
      type: 'sort', brief: 'Which ID scheme?', buckets: ['UUID v4', 'Snowflake', 'DB auto-increment'],
      items: [['No coordination at all, but random order hurts index locality', 0], ['64 bits: timestamp + machine ID + sequence', 1], ['Roughly time-sortable and fits in a bigint', 1], ['Simple, but one database is a bottleneck', 2], ['Exposes how many orders you have', 2], ['Sensitive to the clock going backwards', 1], ['128 bits; collisions are negligibly unlikely', 0]]
    }
  });

})(SD.T);
