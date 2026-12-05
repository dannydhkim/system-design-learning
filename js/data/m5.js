// Module 5 — ML System Design. Topic 5.1 also pulls its flashcards from questions/module-5-ml-systems.json.
// The running idea: a model is a slow server with few slots, so everything in Modules 1 and 2 still applies.
(function (T) {

  T({
    id: '5.1', mod: '5', title: 'ML serving architecture', tag: 'A slow server with a few GPU slots',
    analogy: 'A ski lift. A fuller chair moves more people an hour, but holding a chair at the bottom until it fills makes the first skier wait. Dynamic batching is deciding how long the chair waits.',
    points: [
      'A model server is the slots × service time machine from topic 1.2 with awkward numbers: few slots, and service times of tens to hundreds of milliseconds. Throughput = replicas × batch size ÷ time per batch.',
      'Dynamic batching: the server groups requests that arrive close together and runs them as one batch. Throughput rises because the fixed cost of a batch is shared, and every request in the batch waits for the whole batch.',
      'Two knobs: the largest batch allowed, and how long a request may wait for a batch to fill. For online serving that wait is a few milliseconds or zero; for bulk jobs it can be seconds.',
      'The gain flattens. Batch latency keeps growing with batch size, and once the GPU is saturated a larger batch buys latency and nothing else. Choose the largest batch whose measured latency fits the SLO.',
      'Cold start is slow: a new replica has to be provisioned, pull an image, load its weights and warm up, which takes from tens of seconds to minutes. Keep a warm minimum and scale on in-flight requests or queue depth.'
    ],
    pitfall: 'Scaling a GPU endpoint to zero, or scaling it on CPU utilisation, and still expecting interactive latency. While a replica is provisioned and loads its weights, requests fail or wait for minutes.',
    say: 'Each replica runs a batch of 8 in about 40 ms, so 200 requests a second. For a peak of 1,400 at 70% busy I need 10 replicas, a batch delay of a couple of milliseconds, and a warm minimum because a cold replica takes minutes.',
    refs: [
      ['triton-batchers', 'Dynamic batching — “Dynamic batching is a feature of Triton that allows inference requests to be combined by the server, so that a batch is created dynamically. Creating a batch of requests typically results in increased throughput.”'],
      ['triton-batchers', 'The wait is bounded — “the dynamic batcher will delay sending the batch as long as no request is delayed longer than the configured max_queue_delay_microseconds value.”'],
      ['tfserving-batching', 'How long to wait — “The best value for `batch_timeout_micros` is typically a few milliseconds, and depends on your context and goals. Zero is a value to consider; it works well for some workloads.”'],
      ['clipper', 'Batching costs latency — “Batching improves throughput and utilization of often costly physical resources such as GPUs, but it does so at the expense of increased latency by requiring all queries in the batch to complete before returning a single prediction.”'],
      ['clipper', 'Why a batch is cheaper than its parts — “the gain in efficiency is a result of the ratio of the fixed cost for sending a batch to the variable cost of increasing the size of a batch.”'],
      ['clockwork', 'The gain flattens — “many classes of DNNs (e.g. convolutional neural networks) can saturate GPUs with small batch sizes.”'],
      ['triton-model-config', 'Slots are model instances — “Triton can provide multiple instances of a model so that multiple inference requests for that model can be handled simultaneously.”'],
      ['sagemaker-scale-to-zero', 'Cold start from zero — “Be aware that the provisioning process takes several minutes. During that time, any attempts to invoke the endpoint will produce an error.”'],
      ['kserve-autoscaling', 'Scale on concurrency — “KServe uses Knative autoscaler which is based on the average number of in-flight requests per pod (concurrency).”'],
      ['hi-ml-intro', 'Interview relevance — “ML Infra Design interviews are focused on the infrastructure of ML systems. These interviews will focus on the challenges of building scalable, performant, and reliable ML systems.”']
    ],
    cards: [],
    quiz: [
      ['A replica runs a batch of 16 in 80 ms. Peak traffic is 1,500 req/s and replicas should be at most 75% busy. How many replicas?', ['10', '8', '6', '160'], '16 ÷ 0.08 s = 200 req/s per replica. 1,500 ÷ (200 × 0.75) = 10. Eight would run at 94%, where any burst queues; 160 is what the same sum gives with no batching.', 'calc'],
      ['An online endpoint has a 60 ms p99 budget, and a batch of any size up to 8 executes in about 35 ms. Someone sets the batch delay to 50 ms "so the batches fill up". What happens when traffic is light?', ['Requests wait up to 50 ms and then 35 ms to execute, so the budget is missed', 'Throughput falls, because the GPU now spends most of its time waiting on the delay', 'Nothing changes, because the delay only applies once the queue is already full', 'Latency improves, because fuller batches cost less GPU time per request'], 'With few arrivals a batch never fills, so the first request in each batch waits the full delay before it starts: up to 85 ms against a 60 ms budget. The delay belongs at a few milliseconds for online serving, and is raised only while latency stays inside the budget.', ['triton-batchers', 'tfserving-batching']],
      ['A vision model already saturates its GPU at batch size 8. The batch size is raised to 64 to "get more out of the hardware". What do you expect?', ['Each batch takes much longer, for little extra throughput', 'About 8× the throughput, since the fixed cost is shared by more requests', 'No change at all, because the framework splits large batches internally', 'Lower latency, because fewer batches are left waiting in the queue'], 'Batching wins by sharing a fixed per-batch cost and filling idle GPU capacity. Once the GPU is saturated there is nothing left to fill, while batch latency keeps growing with batch size.', ['clockwork', 'clipper']],
      ['A GPU endpoint scales to zero overnight and the first requests arrive at 08:00. What happens to them, and what is the usual fix?', ['They fail or wait for minutes while an instance starts; keep a warm minimum', 'They are answered from CPU at once while the GPU instance starts in the background', 'They are batched together and answered inside the normal latency budget', 'They succeed, and only the very first one pays a few milliseconds of warm-up'], 'Starting from zero means provisioning an instance, pulling the image and loading the model before anything can be answered. Scale-to-zero suits batch and asynchronous work; an interactive endpoint keeps at least one warm replica.', ['sagemaker-scale-to-zero', 'kserve-autoscaling']],
      ['A GPU model server handles requests in about 200 ms each. Which signal should drive its autoscaling?', ['In-flight requests per replica, or queue depth', 'Average CPU utilisation of the pod, held at 70%', 'GPU memory in use, which climbs as load climbs', 'Network bytes received per second by the pod'], 'In-flight requests = arrival rate × latency (Little\'s Law), so the number rises when load rises and when the model slows down: both are reasons to add replicas. Host CPU says little about a workload that runs on the GPU.', ['kserve-autoscaling']]
    ],
    explain: ['Explain how you would size and configure a GPU model-serving fleet for a latency SLO.', ['Throughput = replicas × batch size ÷ time per batch', 'Dynamic batching: a maximum batch size and a bounded wait', 'Batch gains flatten while latency keeps growing', 'Headroom, plus a warm minimum because cold start is slow', 'Scale on in-flight requests or queue depth']],
    duck: ['If batching makes every request wait for the whole batch, how can it be faster?', 'Why not switch the GPUs off at night to save money?'],
    lab: { type: 'seq', parts: [
      { type: 'estimate', brief: 'Size a GPU serving fleet.', fixed: [
        { q: 'A replica runs a batch of 8 in 40 ms. Maximum throughput of one replica?', a: 200, unit: 'req/s', tol: 0.05, how: '8 requests every 0.04 s = 200 req/s. Same formula as any server: slots ÷ service time.' },
        { q: 'Alone, a request takes 12 ms. In a batch of 8 the batch takes 40 ms. How many times more throughput does batching give?', a: 2.4, unit: '×', tol: 0.1, how: 'Unbatched: 1 ÷ 0.012 s ≈ 83 req/s. Batched: 200 req/s. 200 ÷ 83 ≈ 2.4×, and each request now takes 40 ms instead of 12.' },
        { q: 'Peak traffic is 1,400 req/s. At 200 req/s per replica, how many replicas keep them at or below 70% busy?', a: 10, unit: 'replicas', tol: 0, how: '1,400 ÷ (200 × 0.7) = 10.' },
        { q: 'A new replica needs 60 s to pull its image, downloads 20 GB of weights at 200 MB/s, then takes 30 s to load and warm up. Seconds before it serves?', a: 190, unit: 'seconds', tol: 0.1, how: '60 + (20,000 MB ÷ 200 MB/s = 100) + 30 = 190 s. Over three minutes: autoscaling cannot rescue a spike that lasts one.' }
      ] },
      { type: 'diagram', brief: 'Draw the serving path for the fleet you just sized: 1,400 predictions a second at peak, run on GPU model servers that each take a batch of 8 in about 40 ms, so one replica carries about 200 a second.',
        labels: { gateway: 'API gateway (keys, limits)', app: 'Prediction service (CPU)', lb: 'Load balancer (model replicas)', ranker: 'GPU model servers (10 replicas)', blob: 'Model artefact store (weights)', queue: 'Request queue' },
        required: ['client', 'gateway', 'app', 'lb', 'ranker'],
        edges: [['client', 'gateway'], ['gateway', 'app'], ['app', 'lb'], ['lb', 'ranker']],
        layout: { client: [10, 190], gateway: [165, 190], app: [320, 190], lb: [480, 190], ranker: [630, 190] },
        why: {
          gateway: 'Checks the caller\'s key and spreads predictions over the prediction service fleet.',
          app: 'Validates the input and turns it into what the model expects, then formats the answer. This is cheap CPU work, so it runs on its own fleet and never holds a GPU slot.',
          lb: 'Spreads predictions over all ten model replicas, sending each one to a replica with a free slot. Without it the prediction service can only reach one replica.',
          ranker: 'A replica runs a batch of 8 in about 40 ms, so it carries about 200 predictions a second. Ten replicas carry 2,000, which keeps them about 70% busy at the 1,400 peak. Each replica loaded its weights once, when it started.'
        },
        decoys: {
          blob: 'A replica loads its weights once, when it starts. That is why a cold start takes minutes, and why nothing on the request path reads the artefact store.',
          queue: 'An online caller waits for its answer, so a queue in front of the model only adds waiting. The wait for a batch to fill lives inside the model server and is a few milliseconds.'
        },
        sim: {
          load: '1,400 predictions a second at peak. A model replica runs a batch of 8 in about 40 ms, about 200 predictions a second (from the estimate above). The prediction service spends a few milliseconds of CPU on each request (an assumption).',
          scale: 2,
          goals: { errors: 1, p99: 150 },
          flows: [
            { label: 'Predictions', rps: 1400, needs: ['app', 'ranker'],
              hops: [['client', 'gateway'], ['client', 'app', { instead: 'gateway' }], ['gateway', 'app'], ['gateway', 'lb', { instead: 'app' }], ['app', 'lb'], ['app', 'ranker', { instead: 'lb' }], ['lb', 'ranker'], ['ranker', 'blob']] }
          ],
          parts: {
            gateway: { cfg: { capacity: 512, serviceMs: 1, queueLimit: 1024, rateLimitRps: 100000, burst: 100000, authFailRate: 0 } },
            app: { cfg: { instances: 6, capacity: 16, serviceMs: 4, serviceCv: 0.5, queueLimit: 128 }, solo: { instances: 1 }, soloWhy: 'Nothing in front of the prediction service spreads callers over its fleet, so every request lands on one server.', fullWhy: 'A request holds its slot here until the model answers, so a slow or overloaded model fills this fleet too.' },
            lb: { cfg: { capacity: 512, serviceMs: 0.5, queueLimit: 1024 } },
            ranker: { cfg: { instances: 10, capacity: 4, serviceMs: 40, serviceCv: 0.2, queueLimit: 32 }, solo: { instances: 1 }, soloWhy: 'Nothing spreads predictions over the replicas, so every one of them lands on a single replica, which carries about 200 a second.', fullWhy: 'Each prediction holds one of a few GPU slots for about 40 ms. Anything that holds a slot longer, or fewer replicas, and requests start to queue.' },
            blob: { cfg: { capacity: 64, serviceMs: 200, serviceCv: 0.4, queueLimit: 256, prefixRps: 100000 }, fullWhy: 'Reading weights takes far longer than running the model. A replica reads them once, at start-up, and keeps them in GPU memory.' }
          },
          needWhy: {
            app: 'Something has to validate the input and turn it into what the model expects. Done on the GPU servers, that CPU work would hold slots the model needs.',
            ranker: 'Nothing runs the model on a GPU. Loaded inside the CPU prediction service, it has no fleet of its own to size: throughput is replicas × batch size ÷ time per batch.'
          },
          bad: {
            'client>ranker': 'Callers go through the gateway and the prediction service, which prepares the input for the model.',
            'client>lb': 'The load balancer is internal: it spreads the prediction service\'s calls over the model replicas.',
            'gateway>ranker': 'The gateway checks keys and limits. The prediction service prepares the input, and the load balancer picks a replica.',
            'ranker>blob': 'A replica reads its weights once, when it starts, not on every prediction.',
            'app>blob': 'The prediction service never reads model files. The model servers load the weights at start-up.'
          },
          traps: [
            { name: 'one model replica: no load balancer in front of the GPU servers', drop: ['lb'], wire: [['app', 'ranker']] },
            { name: 'model loaded inside the prediction service', drop: ['lb', 'ranker'] },
            { name: 'weights read from the artefact store on every prediction', add: ['blob'], wire: [['ranker', 'blob']] },
            { name: 'no gateway in front of the prediction service', drop: ['gateway'], wire: [['client', 'app']] },
            { name: 'the gateway sends raw input straight to the model servers', drop: ['app'], wire: [['gateway', 'lb']] }
          ]
        } }
    ] }
  });

  T({
    id: '5.2', mod: '5', title: 'Feature stores', tag: 'Online for serving, offline for training',
    analogy: 'A restaurant\'s walk-in store and the cook\'s station. The walk-in holds everything, dated, for planning menus; the station holds only what tonight\'s service needs, within reach. Both are stocked from the same deliveries.',
    points: [
      'Two stores, one definition. The offline store keeps the full history of every feature for building training sets; the online store keeps only the latest value per entity, for lookups in a few milliseconds at request time.',
      'Materialisation loads feature values into the online store on a schedule. Features that must be fresh are computed from a stream and written to both stores.',
      'Point-in-time correctness: a training row for an event at time T may only see feature values as they were at T. Joining to the latest value leaks the future into training.',
      'Training-serving skew is a gap between performance in training and in serving. A common cause is computing a feature with two different code paths. The fixes: one definition used by both, or log the features actually served and train on those.',
      'Freshness is decided per feature. A 30-day purchase count can be hours old; "items viewed this session" cannot. Online values can carry a TTL so that they expire instead of being served stale.'
    ],
    pitfall: 'Building the training set by joining labels to today\'s feature table. Offline metrics look excellent because the features already contain what happened after the label, and the model disappoints in production.',
    say: 'Features are defined once and served two ways: history from the offline store with point-in-time joins for training, and the latest values from the online store in a few milliseconds at request time, so training and serving cannot drift apart.',
    refs: [
      ['feast-intro', 'Two stores — “Feast\'s feature store is composed of two foundational components: (1) an offline store for historical feature extraction used in model training and (2) an online store for serving features at low-latency in production systems and applications.”'],
      ['feast-online-store', 'Only the latest value is online — “One key difference is that for each entity key, only the latest feature values are stored. No historical values are stored.”'],
      ['feast-pit-joins', 'Point-in-time joins — “This means Feast is able to reproduce the state of features at a specific point in the past.”'],
      ['feast-intro', 'Why they matter — “This ensures that future feature values do not leak to models during training.”'],
      ['rules-of-ml', 'Training-serving skew — “Training-serving skew is a difference between performance during training and performance during serving.”'],
      ['rules-of-ml', 'Log what you served — “Rule #29: The best way to make sure that you train like you serve is to save the set of features used at serving time, and then pipe those features to a log to use them at training time.”'],
      ['uber-michelangelo', 'Online features at Uber — “we allow features needed for online models to be precomputed and stored in Cassandra where they can be read at low latency at prediction time.”'],
      ['uber-michelangelo', 'Fresh features come from a stream — “These features are then written directly to Cassandra for serving and logged back to HDFS for future training jobs.”'],
      ['sagemaker-fs-ttl', 'Expiry — “The record will expire after the record’s EventTime plus the TtlDuration is reached”'],
      ['hi-ml-features', 'Interview relevance — “When you hit something with train/serve skew risk, you propose a feature store. When you hit a leakage risk, you flag it.”']
    ],
    cards: [
      ['What does each half of a feature store hold, and who reads it?', 'Offline store: the full, timestamped history of feature values, read by training jobs and batch scoring. Online store: only the latest value per entity, read by the model server in milliseconds. Materialisation keeps the online store loaded from the same data.'],
      ['What is a point-in-time correct join, and what goes wrong without one?', 'Each training row gets feature values as they were at that row\'s event time, never later ones. Without it the training set contains information from the future (leakage): offline metrics are inflated and the model underperforms when served.'],
      ['Define training-serving skew and name two fixes.', 'A difference between a model\'s performance in training and in serving. Causes: different feature code in the two pipelines, data changing between training and serving, feedback loops. Fixes: one feature definition used by both paths, or log the features used at serving time and train on those logs.']
    ],
    quiz: [
      ['A churn model scores 0.97 AUC offline and barely beats chance online. Its training set was built last week by joining each customer\'s label from March to the current feature table. Most likely cause?', ['The features were read as of today, so they include what happened after March', 'The online store has a higher read latency than the offline store used in training', 'The model is too small to generalise from the March cohort to today\'s customers', 'An AUC measured offline cannot be compared with one measured online'], 'A customer who churned in March has no activity since, and today\'s features say so. The model learned to read the outcome from the features. A point-in-time join gives each row the feature values as of its own timestamp.', ['feast-intro', 'feast-pit-joins']],
      ['"Orders in the last 7 days" is computed in Spark SQL for training and re-implemented in the Go request handler for serving. The Go version also counts cancelled orders. What is this, and what is the standard fix?', ['Training-serving skew; define the feature once for both paths', 'Concept drift; retrain the model on a more recent window of data', 'Label leakage; rebuild the training set with point-in-time joins', 'Covariate shift; reweight the training examples by importance'], 'The model was trained on one meaning of the feature and is served another, so serving performance drops with nothing visibly broken. Two implementations, especially in two languages, are the classic cause.', ['rules-of-ml', 'gcp-mlops-cd']],
      ['An online store holds 50M users × 200 features at 8 bytes a value. Roughly how much raw data is that, before overhead?', ['80 GB', '8 GB', '800 GB', '1.6 TB'], '50,000,000 × 200 × 8 bytes = 80 GB. The online store stays small because it holds one value per entity and feature; the offline store holds every value there has ever been.', 'calc'],
      ['A fraud model uses "card transactions in the last 10 minutes". The value in the online store is refreshed from the warehouse by an hourly batch job. What is wrong?', ['The value served can be an hour old, so it needs a streaming path', 'Nothing, provided the batch job computes it with point-in-time joins', 'The online store keeps history, so the model server should compute it', 'Hourly jobs cause skew, so the feature must be dropped from training'], 'A 10-minute window refreshed hourly is almost never the last 10 minutes. Features that must be fresh are computed from the event stream and written to the online store directly, and logged to the offline store for training.', ['uber-michelangelo', 'feast-online-store']],
      ['A data team backfills corrected values for last March and keeps the March event timestamps. You rebuild a March training set today with Feast\'s default point-in-time join. What do you get?', ['The corrected values, which the model serving in March never saw', 'The original values, because rows created after the label time are ignored', 'An error, because two rows now share the same event timestamp', 'No values, because the TTL is measured from the time you run the query'], 'By default Feast\'s join constrains only the event timestamp; a created timestamp is used to pick between duplicates, not to filter. So a later correction is returned for a row that predates it, unless filter_by_created_timestamp is turned on. The TTL is relative to each row\'s timestamp, not to now.', ['feast-pit-joins']]
    ],
    explain: ['Explain what a feature store is for and how it keeps training and serving consistent.', ['Offline store: history for training; online store: latest values for fast serving', 'One feature definition feeds both (materialisation or a shared pipeline)', 'Point-in-time joins stop the future leaking into training', 'Training-serving skew, and how shared definitions or logged features avoid it', 'Freshness differs per feature: batch for slow ones, streaming for fast ones']],
    duck: ['Why can\'t the model server just query the data warehouse when a request comes in?', 'My offline accuracy is amazing and production is terrible. What should I check first?'],
    lab: { type: 'seq', parts: [
      { type: 'sort', brief: 'Where does this come from?', buckets: ['Offline store', 'Online store', 'The request itself'], items: [
        ['Three years of click history, to build a training set', 0], ['A user\'s 30-day purchase count, read in 5 ms while ranking', 1], ['Feature values as they stood on 14 March last year', 0],
        ['The text of the query the user has just typed', 2], ['Only the latest value for each user', 1], ['Backfilling a new feature over last year\'s events', 0], ['The rider\'s current GPS position in a ride request', 2]
      ] },
      { type: 'diagram', brief: 'Draw both halves of a feature store: 3,000 predictions a second that read the latest feature values at request time, a scheduled job that materialises those values from the offline store into the online store, and a training job that reads history point in time.',
        labels: { client: 'Apps and the job scheduler', lb: 'Load balancer', app: 'Prediction service', features: 'Online store (latest value per key)', warehouse: 'Offline store (full history)', queue: 'Materialisation jobs', worker: 'Materialisation workers', app2: 'Training pipeline', cache: 'Cache' },
        required: ['client', 'lb', 'app', 'features', 'queue', 'worker', 'warehouse', 'app2'],
        edges: [['client', 'lb'], ['lb', 'app'], ['app', 'features'], ['client', 'queue'], ['queue', 'worker'], ['worker', 'warehouse'], ['worker', 'features'], ['client', 'app2'], ['app2', 'warehouse']],
        layout: { client: [10, 190], lb: [165, 60], app: [320, 60], features: [630, 60], queue: [165, 210], worker: [320, 210], warehouse: [630, 300], app2: [320, 340] },
        why: {
          lb: 'Spreads predictions over the prediction service fleet.',
          app: 'Takes the request, reads the entity\'s latest features from the online store in a few milliseconds, and runs the model.',
          features: 'Holds only the latest value for each entity, so a lookup at request time takes a few milliseconds. It is loaded ahead of time; nothing is computed while the user waits.',
          queue: 'The scheduler drops a materialisation job here on a schedule, and the job is worked through in batches of keys.',
          worker: 'Reads the latest values from the offline store, using the same feature definitions training uses, and writes them to the online store.',
          warehouse: 'The full, timestamped history of every feature. Built for large scans by training and materialisation, not for small reads at request time.',
          app2: 'Builds training sets with point-in-time joins: each row gets the feature values as they were at its own event time, so nothing from the future leaks in.'
        },
        decoys: {
          cache: 'The online store already holds exactly the latest value per entity, loaded ahead of time. A cache in front of the warehouse would still send every miss to a store built for scans.'
        },
        sim: {
          load: '3,000 predictions a second, each reading one entity\'s features. While a materialisation job runs it loads 200 batches of keys a second, and a training job reads 10 chunks of history a second (both assumptions). A read from the online store takes a few milliseconds; a query on the warehouse takes about 150 ms, and far longer under load.',
          scale: 10,
          goals: { errors: 1, p99: 100 },
          flows: [
            { label: 'Predictions', rps: 3000, needs: ['features'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'features'], ['app', 'warehouse', { instead: 'features' }], ['app', 'cache'], ['cache', 'warehouse']] },
            { label: 'Materialisation batches', rps: 200, needs: ['worker', 'warehouse', 'features'],
              hops: [['client', 'queue'], ['queue', 'worker'], ['worker', 'warehouse'], ['worker', 'features']] },
            { label: 'Training set reads', rps: 10, needs: ['app2', 'warehouse'],
              hops: [['client', 'app2'], ['app2', 'warehouse'], ['app2', 'features', { instead: 'warehouse' }]] }
          ],
          parts: {
            lb: { cfg: { capacity: 512, serviceMs: 0.5, queueLimit: 1024 } },
            app: { cfg: { instances: 6, capacity: 8, serviceMs: 30, serviceCv: 0.4, queueLimit: 64 }, solo: { instances: 1 }, soloWhy: 'Nothing in front of the prediction service spreads requests over its fleet, so every request lands on one server.', fullWhy: 'A prediction holds its slot until its features arrive, so a slow feature read makes every prediction slow.' },
            features: { cfg: { capacity: 64, serviceMs: 3, serviceCv: 0.4, queueLimit: 256 } },
            queue: { cfg: { queueLimit: 20000 } },
            worker: { cfg: { instances: 4, capacity: 8, serviceMs: 20, serviceCv: 0.5 } },
            warehouse: { cfg: { capacity: 24, serviceMs: 150, serviceCv: 0.6, queueLimit: 256, lockMs: 0 }, fullWhy: 'A warehouse is built for large scans, not for thousands of small lookups a second inside a 100 ms budget. Request-time reads belong in the online store.' },
            app2: { cfg: { instances: 2, capacity: 8, serviceMs: 50, serviceCv: 0.5, queueLimit: 64 } },
            cache: { cfg: { capacity: 64, serviceMs: 1, serviceCv: 0.3, hitRate: 0.8, queueLimit: 256 } }
          },
          needWhy: {
            features: 'A prediction needs the entity\'s latest features in a few milliseconds, and something has to load them into the online store.',
            worker: 'Something has to run the materialisation jobs, or the online store never changes.',
            warehouse: 'Materialisation and training both read the offline store. Only it holds the history a point-in-time join needs; the online store keeps the latest value alone.',
            app2: 'Nothing builds the training sets.'
          },
          bad: {
            'client>features': 'Apps never read the online store directly. The prediction service does, inside the request.',
            'client>warehouse': 'Nothing outside the platform queries the offline store directly.',
            'lb>features': 'A load balancer forwards requests to servers. It does not read features.',
            'queue>features': 'A queue holds jobs. Something has to read the offline store and write the values: draw the workers between the two.',
            'app>queue': 'Materialisation runs on a schedule, not inside a prediction.',
            'features>warehouse': 'Values flow from the offline store into the online store, by the materialisation workers.',
            'warehouse>features': 'A warehouse does not push. The materialisation workers read it and write the online store.'
          },
          traps: [
            { name: 'online features read from the warehouse at request time', cut: [['app', 'features']], wire: [['app', 'warehouse']] },
            { name: 'training set built from the online store', cut: [['app2', 'warehouse']], wire: [['app2', 'features']] },
            { name: 'nothing loads the online store', drop: ['queue', 'worker'] },
            { name: 'materialisation jobs queued but nothing runs them', drop: ['worker'] },
            { name: 'a cache in front of the warehouse instead of an online store', drop: ['features'], add: ['cache'], wire: [['app', 'cache'], ['cache', 'warehouse']] },
            { name: 'no load balancer in front of the prediction service', drop: ['lb'], wire: [['client', 'app']] }
          ]
        } }
    ] }
  });

  T({
    id: '5.3', mod: '5', title: 'Batch vs real-time inference', tag: 'Precompute, compute on demand, or queue it',
    analogy: 'A bakery and a made-to-order kitchen. Bread baked overnight is cheap and handed over instantly, but it is whatever you guessed people would want. A cooked-to-order meal is exactly right, and you wait for it.',
    points: [
      'Batch (static, offline) inference scores a known set of inputs on a schedule and stores the results. Serving is a key lookup: cheap, fast and simple to operate.',
      'Its limits: predictions are hours or days old, and there is nothing to look up for an input it has not seen, such as a new user or a free-text query.',
      'Online (dynamic, real-time) inference runs the model per request. It handles any input and can use what just happened, but the model and its features must fit a latency budget, which can cap how complex the model is.',
      'Asynchronous inference sits between: the request is queued and the result is collected later. LLM batch APIs price the trade openly: half the cost for results within 24 hours.',
      'Most real systems are hybrids. Precompute what is stable (embeddings, candidate lists, yesterday\'s scores) and do only the last, context-dependent step online.'
    ],
    pitfall: 'Choosing online inference because it sounds more advanced. If the inputs can be listed in advance and a day-old answer is fine, a nightly job and a lookup table cost less, answer faster and break less.',
    say: 'Does the prediction need anything that only exists at request time? If not, I would precompute nightly and serve from a key-value store. If so, I would precompute embeddings and candidates offline and run only the ranking step online, inside the latency budget.',
    refs: [
      ['google-mlcc-inference', 'The two modes — “Static inference (also called offline inference or batch inference) means the model makes predictions on a bunch of common unlabeled examples and then caches those predictions somewhere.”'],
      ['google-mlcc-inference', 'What batch cannot do — “Can only serve cached predictions, so the system might not be able to serve predictions for uncommon input examples. Update latency is likely measured in hours or days.”'],
      ['google-mlcc-inference', 'What online costs — “Compute intensive and latency sensitive. This combination may limit model complexity”'],
      ['huyen-realtime-ml', 'New visitors — “Because these visitors are new, there are no precomputed recommendations personalized to them.”'],
      ['huyen-realtime-ml', 'Wasted batch compute — “If you generate predictions for every user each day, the compute used to generate 98% of your predictions will be wasted.”'],
      ['anthropic-message-batches', 'Batch pricing — “The Batches API offers significant cost savings. All usage is charged at 50 percent of the standard API prices.”'],
      ['anthropic-message-batches', 'Batch timing — “most batches completing within 1 hour. You can access batch results when all messages have completed or after 24 hours, whichever comes first.”'],
      ['sagemaker-async-inference', 'Asynchronous inference — “queues incoming requests and processes them asynchronously. This option is ideal for requests with large payload sizes (up to 1GB), long processing times (up to one hour), and near real-time latency requirements.”'],
      ['uber-michelangelo', 'Both modes in one platform — “The model is deployed to an offline container and run in a Spark job to generate batch predictions either on demand or on a repeating schedule.”'],
      ['hi-ml-video-recs', 'The hybrid in an interview answer — “A lot of processing can be done offline. For example, we can pre-compute the embeddings for all of our videos and cache them.”']
    ],
    cards: [
      ['When is batch (precomputed) inference the right choice?', 'When the set of inputs is known in advance and a prediction that is hours old is acceptable: nightly recommendations per user, churn scores, lead scoring. Serving is then a key lookup with no model in the request path.'],
      ['What can batch inference not do?', 'Answer for inputs it has not seen (new or logged-out users, free-text queries), or react to anything that happened since the last run. It also spends compute on entities that never ask.'],
      ['What is the usual hybrid of batch and online inference?', 'Precompute the slow, stable parts offline (item and user embeddings, candidate lists, base scores), and run a small, fast model online that combines them with what is known only at request time.']
    ],
    quiz: [
      ['A retailer scores "probability of churn" for 20M customers. Marketing reads the scores each morning to choose an email list. Best serving design?', ['A nightly batch job that writes the scores to a table', 'A real-time endpoint, called once for each customer every morning', 'An online model behind a cache with a one-minute expiry', 'A streaming job that rescores a customer on every page view'], 'The inputs are a known list and the consumer reads once a day, so nothing is gained by computing on demand. A scheduled job and a table have no latency budget, no endpoint to keep up and no cold start.', ['google-mlcc-inference', 'uber-michelangelo']],
      ['Recommendations are precomputed nightly per user. Half of all sessions come from new or logged-out visitors. What do those visitors get, and what fixes it?', ['Nothing personalised; add an online path that uses in-session activity', 'Yesterday\'s recommendations for the most similar existing user', 'Slower responses, since theirs are computed lazily on first request', 'The same quality, since the batch job covers every possible visitor'], 'A batch job can only score entities it knows about. For visitors with no history the system needs to compute something at request time, typically from what they do in the session.', ['huyen-realtime-ml', 'google-mlcc-inference']],
      ['You must label 10M support tickets with an LLM by tomorrow evening. Synchronous calls would cost $40,000. What does the provider\'s batch API change?', ['About half the cost, with results due within 24 hours', 'The same cost, with a much higher rate limit for the job', 'About half the cost, but only for requests under 1,000 tokens', 'A tenth of the cost, with results due within about a week'], 'Batch endpoints charge 50% of the standard price in exchange for asynchronous completion. Most batches finish within an hour; a request not finished within 24 hours expires and has to be sent again, so leave slack before a hard deadline. Nobody is waiting on each ticket, so the latency is free to give up.', ['anthropic-message-batches', 'openai-batch']],
      ['A daily job scores all 100M registered users. About 2M are active on a given day. What is the cost problem, and the usual response?', ['98% of the scores are never read; compute them on demand instead', 'The lookup table outgrows a key-value store; shard it by user ID', 'Batch jobs cannot use GPUs; move the scoring to an online endpoint', 'Scores for inactive users go stale; refresh them more often than daily'], '98M of the 100M predictions are never read. Restricting the job to recently active users, or computing on demand, removes most of the bill. This waste is one of the reasons teams move from batch to online prediction.', ['huyen-realtime-ml']],
      ['A ranking model moves from a nightly batch job to online inference. Which new constraint appears?', ['It must answer inside a latency budget, which may force a simpler model', 'It must be retrained every night, to keep its predictions fresh', 'Its predictions can no longer be logged, so offline evaluation is lost', 'Its features must all come from batch jobs, to stay consistent'], 'Offline, a slow model only makes the job longer. Online, the model and every feature it reads sit in the user\'s request path, so both have to fit the budget.', ['google-mlcc-inference', 'huyen-realtime-ml']]
    ],
    explain: ['Explain how you decide between batch, asynchronous and online inference for a prediction.', ['Batch: precompute for known inputs and serve by lookup', 'Limits of batch: staleness and unseen inputs', 'Online: any input and fresh signals, inside a latency budget', 'Asynchronous and batch APIs trade latency for cost', 'Hybrid: precompute the stable parts, do the last step online']],
    duck: ['If you can work out every answer ahead of time, why would anyone compute it live?', 'What happens when someone turns up that the nightly job has never heard of?'],
    lab: { type: 'seq', parts: [
      { type: 'sort', brief: 'How should this prediction be served?', buckets: ['Batch (precompute)', 'Online (per request)', 'Asynchronous (queue, collect later)'], items: [
        ['Weekly propensity scores for every customer, read by analysts', 0], ['Approve or decline a card payment for fraud', 1], ['Transcribe an uploaded one-hour recording', 2], ['Autocomplete while the user types a query', 1],
        ['Embeddings for a catalogue of 5M products, refreshed nightly', 0], ['Summarise 200,000 archived documents by tomorrow, at half price', 2], ['Rank a feed using what the user tapped ten seconds ago', 1]
      ] },
      { type: 'diagram', brief: 'Draw one prediction API that serves all three ways at peak: 4,000 lookups a second of scores precomputed overnight, 1,000 online predictions a second for visitors the nightly job has never seen, and 100 long jobs a second (transcribing uploads) that are queued and collected later.',
        labels: { lb: 'Load balancer', app: 'Prediction API', db: 'Precomputed scores (key-value table)', ranker: 'Online model servers (GPU)', queue: 'Job queue', worker: 'Async inference workers', blob: 'Results store', cache: 'Cache (one-minute expiry)', stream: 'Event stream' },
        required: ['client', 'lb', 'app', 'db', 'ranker', 'queue', 'worker', 'blob'],
        edges: [['client', 'lb'], ['lb', 'app'], ['app', 'db'], ['app', 'ranker'], ['app', 'queue'], ['queue', 'worker'], ['worker', 'blob'], ['app', 'blob']],
        layout: { client: [10, 190], lb: [165, 190], app: [320, 190], db: [480, 30], ranker: [630, 120], queue: [480, 300], worker: [630, 300], blob: [480, 190] },
        why: {
          lb: 'Spreads all three kinds of request over the prediction API fleet.',
          app: 'Decides how each request is served: a key lookup when the answer was precomputed, a model call when it needs something only the request has, and a queued job when the work is long.',
          db: 'Filled by the nightly batch job, off-peak (not drawn). Serving is a key lookup: cheap, fast, and no model in the request path.',
          ranker: 'Runs the model per request for inputs the nightly job could not list in advance, such as a new visitor. Sized for those 1,000 a second, not for everything.',
          queue: 'Accepts a long job at once with a job ID, so the caller never waits on a GPU and a burst of uploads waits here instead of failing.',
          worker: 'Work through the queue at their own pace on their own GPUs, about 2 seconds a job, and store each result.',
          blob: 'Holds each finished result under its job ID until the caller comes back for it.'
        },
        decoys: {
          cache: 'The online predictions are for visitors and inputs nobody has seen before, so a cache would rarely hit. The answers that can be reused are already precomputed in the table.',
          stream: 'Nothing here is an event that several consumers need. A long job needs a queue that hands each job to one worker.'
        },
        sim: {
          load: '4,000 lookups of precomputed scores, 1,000 online predictions and 100 long-job submissions a second, plus 300 checks a second for finished results (an assumption). An online prediction takes about 40 ms on a GPU, and a long job takes about 2 seconds of GPU time (an assumption; transcribing a long recording can take minutes).',
          scale: 10,
          goals: { errors: 1, p99: 200 },
          flows: [
            { label: 'Precomputed lookups', rps: 4000, needs: ['db'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'db'], ['app', 'ranker', { instead: 'db' }]] },
            { label: 'Online predictions', rps: 1000, needs: ['ranker'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'ranker'], ['app', 'cache'], ['cache', 'ranker']] },
            { label: 'Long jobs', rps: 100, needs: ['worker', 'blob'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'queue'], ['app', 'worker', { instead: 'queue' }], ['app', 'ranker', { instead: ['queue', 'worker'] }], ['queue', 'worker'], ['worker', 'blob']] },
            { label: 'Result checks', rps: 300, needs: ['blob'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'blob']] }
          ],
          parts: {
            lb: { cfg: { capacity: 512, serviceMs: 0.5, queueLimit: 1024 } },
            app: { cfg: { instances: 6, capacity: 6, serviceMs: 5, serviceCv: 0.5, queueLimit: 128 }, solo: { instances: 1 }, soloWhy: 'Nothing in front of the prediction API spreads requests over its fleet, so every request lands on one server.', fullWhy: 'A request holds its slot until whatever it called answers. Is anything long being done while the caller waits?' },
            db: { cfg: { capacity: 64, serviceMs: 3, serviceCv: 0.4, queueLimit: 256, lockMs: 0 } },
            ranker: { cfg: { instances: 3, capacity: 4, serviceMs: 40, serviceCv: 0.3, queueLimit: 32 }, fullWhy: 'The GPU fleet is sized for the 1,000 predictions a second that need the model. Sending it lookups that could have been precomputed overloads it.' },
            queue: { cfg: { queueLimit: 20000 } },
            worker: { cfg: { instances: 8, capacity: 6, serviceMs: 2000, serviceCv: 0.3 }, fullWhy: 'A job holds a worker for about 2 seconds.' },
            blob: { cfg: { capacity: 256, serviceMs: 10, serviceCv: 0.4, queueLimit: 1024, prefixRps: 100000 } },
            cache: { cfg: { capacity: 64, serviceMs: 1, serviceCv: 0.3, hitRate: 0.3, queueLimit: 256 } }
          },
          needWhy: {
            db: 'Scores that can be listed in advance and are fine a day old should be read from a table the nightly job filled, not computed again on every request.',
            ranker: 'Visitors the nightly job has never seen have nothing to look up. Something has to run the model on what the request carries.',
            worker: 'Long jobs need workers that read the queue at their own pace. Run inside the request, each one holds the caller and a server slot for seconds.',
            blob: 'A queued job\'s result has to be stored somewhere the caller can collect it later.'
          },
          bad: {
            'client>ranker': 'Callers go through the prediction API, which decides how each request is served.',
            'client>queue': 'Callers submit jobs to the API, which checks them and returns a job ID.',
            'queue>ranker': 'The online model servers are sized for interactive traffic. Long jobs run on the async workers.',
            'worker>ranker': 'The online model servers are sized for interactive traffic. The async workers run the model on their own GPUs.',
            'ranker>db': 'The online model computes per request. The precomputed table is filled by the nightly job, off-peak.',
            'queue>blob': 'A queue holds jobs. Something has to run them and store the results: draw the workers between the two.'
          },
          traps: [
            { name: 'everything online: no precomputed table, every lookup calls the model', drop: ['db'] },
            { name: 'batch only: no online model for visitors the nightly job never saw', drop: ['ranker'] },
            { name: 'long jobs run inside the request', drop: ['queue'], wire: [['app', 'worker']] },
            { name: 'job queue drawn but nothing reads it', drop: ['worker'] },
            { name: 'long jobs sent to the online model servers', drop: ['queue', 'worker'] },
            { name: 'no load balancer in front of the prediction API', drop: ['lb'], wire: [['client', 'app']] }
          ]
        } }
    ] }
  });

  T({
    id: '5.4', mod: '5', title: 'Model registry and versioning', tag: 'Shadow, canary, blue/green, rollback',
    analogy: 'A theatre understudy. First they rehearse alongside the show without the audience seeing them (shadow), then they play a few matinées (canary), and only then do they take the role, with the lead ready to step back in.',
    points: [
      'A model registry stores each trained model as a numbered version with its lineage: the run, data and metrics that produced it. Deployments point at an alias such as "champion", and moving the alias is the deployment.',
      'Shadow: the new version receives a copy of live traffic and its responses are logged, not returned. It shows latency, errors and prediction differences under real load with no user at risk. It cannot show how users react.',
      'Canary: a small share of real traffic goes to the new version and its metrics are compared with the rest (the control). The damage is bounded by the share: 5% of traffic on a version with 20% errors is a 1% error rate overall.',
      'Blue/green: two complete fleets. Switch the router to cut over, switch it back to roll back. Rollback is as fast as a router change, at the price of double capacity during the rollout.',
      'Rollback is decided in advance: alarms on error rate, latency and a business guardrail, and the previous version still deployed. A model is only swapped in place if it expects the same input features.'
    ],
    pitfall: 'Treating a model rollout as a file copy. A version that expects different features or different preprocessing returns confident nonsense with a 200 status, and no ordinary health check notices.',
    say: 'A new version goes into the registry, is validated offline against the champion, shadows mirrored traffic, then takes a 5% canary with automatic rollback on alarms. Only then does the alias move, and the old version stays up until the bake period ends.',
    refs: [
      ['mlflow-model-registry', 'What a registry records — “It provides lineage (i.e., which MLflow experiment and run produced the model), versioning, aliasing, metadata tagging and annotation support”'],
      ['mlflow-model-registry', 'Deploying by alias — “You can then update the model serving production traffic by reassigning the champion alias to a different model version.”'],
      ['sre-canarying', 'Canary and control — “We define canarying as a partial and time-limited deployment of a change in a service and its evaluation.”'],
      ['sre-canarying', 'Bounded damage — “If we instead use a canary population of 5%, we serve 20% errors for 5% of traffic, resulting in a 1% overall error rate”'],
      ['sagemaker-shadow-tests', 'Shadow — “Only the responses of the production variant are returned to the calling application. You can choose to discard or log the responses of the shadow variant for offline comparison.”'],
      ['fowler-blue-green', 'Blue/green rollback — “Blue-green deployment also gives you a rapid way to rollback - if anything goes wrong you switch the router back to your blue environment.”'],
      ['sagemaker-guardrails-config', 'Rollback needs alarms — “If you do not have any CloudWatch alarms set up to monitor your endpoint, then the auto-rollback functionality does not work during your deployment.”'],
      ['gcp-mlops-cd', 'Offline, then online validation — “In addition to offline model validation, a newly deployed model undergoes online model validation—in a canary deployment or an A/B testing setup—before it serves prediction for the online traffic.”'],
      ['uber-michelangelo', 'Same inputs, same tag — “If both models have the same signature (i.e. expect the same set of features) when deploying a new model to replace an old model, users can deploy the new model to the same tag as the old model and the container will start using the new model immediately.”']
    ],
    cards: [
      ['What does a model registry record, and how does a deployment use it?', 'Numbered versions of each model with lineage (the run, data and metrics that produced them), tags and aliases. Serving resolves an alias such as "champion"; promoting or rolling back is moving that alias to another version.'],
      ['Shadow vs canary: what does each one tell you?', 'Shadow sends a copy of traffic to the new model and discards its responses: it shows latency, errors and prediction differences with no user affected, but not user behaviour. Canary serves a small share of real users: it shows real outcomes, and puts that share at risk.'],
      ['What makes a rollback fast?', 'The previous version is still deployed (blue/green) or one alias move away, the alarms were defined beforehand, and the trigger is automatic. If the old fleet is gone or nobody defined the alarms, rollback is a redeploy in the middle of an incident.']
    ],
    quiz: [
      ['A new model version has a bug that fails 30% of its requests. It is canaried on 2% of traffic. By how many percentage points does the overall error rate rise?', ['0.6 points', '30 points', '2 points', '0.06 points'], '0.02 × 0.30 = 0.006. The canary share caps the damage, which is the reason to canary at all. The same sum for a 5% canary of a 20%-error build gives 1%.', 'calc'],
      ['A new ranking model has passed offline validation. You want its p99 latency and error rate on production traffic before any user sees its output. Which technique?', ['Shadow: mirror requests to it and discard its responses', 'A 50/50 A/B test, analysed for significance after a week', 'Blue/green: switch all traffic over and watch the dashboards', 'A 1% canary, rolled back if click-through rate drops'], 'A shadow gets a copy of real requests while only the production model\'s answers are returned, so it measures operational behaviour with nobody exposed. Every other option shows the new model\'s output to users.', ['sagemaker-shadow-tests', 'sre-canarying']],
      ['A shadow run looks perfect: latency and error rate match production. What has it not told you?', ['Whether users respond better to its predictions', 'Whether it can keep up with the production request rate', 'Whether its input features are available in production', 'Whether it returns well-formed responses to real requests'], 'Shadow responses are thrown away, so no user ever acts on them. Whether the model improves clicks, conversions or anything else people do needs online validation: a canary or an A/B test.', ['sagemaker-shadow-tests', 'gcp-mlops-cd']],
      ['A SageMaker endpoint update shifts traffic to the new fleet as a canary, but no CloudWatch alarms are configured. The new fleet starts returning errors. What does the deployment guardrail do?', ['Nothing: automatic rollback only fires when a configured alarm trips', 'It rolls back by itself once errors pass a built-in default threshold', 'It pauses, holding the canary at its current share of traffic', 'It shifts the remaining traffic sooner, to shorten the mixed period'], 'SageMaker\'s auto-rollback is driven only by the CloudWatch alarms you attach. With none, nothing triggers a rollback. The alarms, covering errors, latency and a business guardrail, are part of the rollout plan, not an afterthought.', ['sagemaker-guardrails-config', 'sre-canarying']],
      ['Version 8 of a model adds two input features. An engineer moves the "champion" alias from v7 to v8 while the serving code still sends v7\'s features. The model has no input-schema check and fills a missing input with a default. Most likely symptom?', ['Requests succeed, with quietly worse predictions for everyone', 'The registry refuses the alias move, because the lineage differs', 'Nothing, because a model ignores features it was not trained on', 'Latency doubles while the server keeps both versions loaded'], 'An alias move changes which artefact is loaded, not what the caller sends. Swapping in place is only safe when the new model expects the same feature signature, which is why the prediction service is tested with the expected inputs whenever the version changes. With a schema check the same mistake fails loudly, which is the better outcome.', ['uber-michelangelo', 'gcp-mlops-cd']]
    ],
    explain: ['Explain how you would roll out a new version of a production model safely.', ['Registry: numbered versions with lineage; deployments resolve an alias', 'Offline validation against the current champion', 'Shadow on mirrored traffic: latency and errors with no user affected', 'Canary on a small share, compared with a control, with bounded damage', 'Automatic rollback on alarms, with the old version kept ready']],
    duck: ['The new model scored better in testing. Why not just swap it in?', 'What is the difference between a shadow and a canary, and why bother with both?'],
    lab: { type: 'seq', parts: [
      { type: 'order', brief: 'Order the rollout of a new model version.', items: ['Register the trained model as a new version, with its lineage', 'Validate it offline against the current champion', 'Shadow: send it a copy of live traffic and discard its responses', 'Canary: serve a small share of real traffic, with alarms set', 'Shift the rest of the traffic and move the alias', 'Keep the old version deployed until the bake period ends'] },
      { type: 'diagram', brief: 'Draw a blue/green rollout of a new model version at 2,000 predictions a second: a router sends everything to version 8, the new champion, and version 8 fails partway through the test. Only a rollback that is as quick as a router change keeps the predictions flowing.',
        labels: { router: 'Endpoint router (alias "champion")', app: 'Model v8 (new, green)', app2: 'Model v7 (previous, blue)', db: 'Model registry', blob: 'Model artefact store (weights)' },
        required: ['client', 'router', 'app', 'app2'],
        edges: [['client', 'router'], ['router', 'app'], ['router', 'app2']],
        layout: { client: [10, 190], router: [240, 190], app: [480, 70], app2: [480, 310] },
        why: {
          router: 'Sends every prediction to the version the champion alias points at. When version 8\'s alarms trip it switches back to version 7, so a rollback is a router change, not a redeploy.',
          app: 'Version 8, the new champion, takes all the traffic once the alias moves. It fails during the test.',
          app2: 'Version 7 stays deployed, warm and sized for the full load until the bake period ends. That is the price of blue/green: double capacity during the rollout, in exchange for a rollback in seconds.'
        },
        decoys: {
          db: 'Deployments resolve the alias when a version is rolled out. Asking the registry on every prediction makes it part of the request path, and its outages prediction outages.',
          blob: 'Weights are loaded when a version is deployed. A rollback that has to reload version 7 from the artefact store is a redeploy that takes minutes, in the middle of an incident.'
        },
        sim: {
          load: '2,000 predictions a second (an assumption). Each version alone can carry the full load. Version 8 crashes 4 seconds into the test, and its alarms switch the router back within half a second (an assumption).',
          scale: 10,
          goals: { errors: 5, p99: 200 },
          faults: [{ atMs: 9000, action: 'inject', nodeId: 'app', kind: 'crash' }],
          flows: [
            { label: 'Predictions', rps: 2000, needs: ['app'],
              hops: [['client', 'router'], ['client', 'app', { instead: 'router' }], ['router', 'app'], ['router', 'app2'], ['app', 'db'], ['app2', 'db']] }
          ],
          parts: {
            router: { cfg: { capacity: 512, serviceMs: 0.5, queueLimit: 1024, failoverMs: 500 } },
            app: { cfg: { instances: 6, capacity: 4, serviceMs: 40, serviceCv: 0.3, queueLimit: 64 }, fullWhy: 'Each prediction holds a model slot for about 40 ms.' },
            app2: { cfg: { instances: 6, capacity: 4, serviceMs: 40, serviceCv: 0.3, queueLimit: 64 }, fullWhy: 'The previous version has to be sized for the full load, because a rollback hands it everything at once.' },
            db: { cfg: { capacity: 4, serviceMs: 25, serviceCv: 0.5, queueLimit: 64, lockMs: 0 }, fullWhy: 'The registry is built for deploys and alias moves, a few a day. Asked on every prediction, it becomes the bottleneck.' }
          },
          needWhy: {
            app: 'Nothing serves the new version. A rollout needs the new version deployed and receiving the traffic.'
          },
          bad: {
            'client>app2': 'Clients call one stable endpoint. Which version answers is the router\'s decision, so it can be changed in one place.',
            'app>app2': 'The two versions are independent fleets. Version 8 failing must not take version 7 with it.',
            'app2>app': 'The two versions are independent fleets. Version 7 never calls version 8.',
            'router>db': 'The router follows the alias it was given at deploy time. It does not ask the registry per request.',
            'router>blob': 'The router forwards predictions. Weights are loaded when a version is deployed.',
            'app>blob': 'A deployed version keeps its weights in memory. It does not read them per prediction.',
            'app2>blob': 'A deployed version keeps its weights in memory. It does not read them per prediction.'
          },
          traps: [
            { name: 'version 7 torn down once version 8 took the traffic', drop: ['app2'] },
            { name: 'router that knows only version 8', cut: [['router', 'app2']] },
            { name: 'no router: clients call version 8 directly', drop: ['router'], wire: [['client', 'app']] },
            { name: 'both versions ask the registry on every prediction', add: ['db'], wire: [['app', 'db'], ['app2', 'db']] }
          ]
        } }
    ] }
  });

  T({
    id: '5.5', mod: '5', title: 'Training pipelines', tag: 'Data parallelism, input pipelines, checkpoints',
    analogy: 'A team of translators sharing one book. Each takes different pages, they meet after every page to agree on terminology, and they keep a dated copy of the manuscript so that a spilled coffee costs an hour and not the month.',
    points: [
      'Data-parallel training: every GPU holds a full copy of the model and works on a different slice of the data. Gradients are averaged across the replicas (all-reduce) and every replica applies the same update, so they stay identical.',
      'Speedup is below linear because every step ends in communication. Careful systems report about 90% scaling efficiency at hundreds of GPUs; careless ones lose half.',
      'k workers make the effective batch k times larger. The linear scaling rule multiplies the learning rate by k, reached through a gradual warmup over the first epochs.',
      'The input pipeline is a frequent bottleneck. If CPUs cannot read, decode and augment data as fast as the GPUs consume it, the GPUs wait. Parallel loading and prefetching overlap input work with the training step.',
      'Checkpoint the model and the optimizer state to durable storage. After a failure or a spot interruption the job resumes from the last checkpoint, so the checkpoint interval is the most work you can lose.'
    ],
    pitfall: 'Running a multi-day job on spot instances and checkpointing only when the interruption notice arrives. The notice is best effort and short (two minutes on AWS), which is not a reliable window for writing a large checkpoint.',
    say: 'I would run synchronous data-parallel training, scale the learning rate with the number of workers, check that the data loaders keep the GPUs fed, and checkpoint to object storage every N minutes so that a spot interruption costs at most N minutes.',
    refs: [
      ['horovod', 'The recipe — “Run multiple copies of the training script and each copy: (a) reads a chunk of the data (b) runs it through the model (c) computes model updates (gradients) 2. Average gradients among those multiple copies 3. Update the model”'],
      ['pytorch-ddp-notes', 'Replicas stay in step — “Model replicas on all DDP processes can keep in sync because they all start from the same state and they have the same averaged gradients in every iteration.”'],
      ['pytorch-ddp-class', 'Who splits the data — “DistributedDataParallel does not chunk or otherwise shard the input across participating GPUs; the user is responsible for defining how to do so, for example through the use of a DistributedSampler.”'],
      ['horovod', 'Communication overhead — “we lost about half of our resources due to communication overhead when training on 128 GPUs.”'],
      ['goyal-large-minibatch', 'Linear scaling rule — “Linear Scaling Rule: When the minibatch size is multiplied by k, multiply the learning rate by k.”'],
      ['goyal-large-minibatch', 'What good scaling looks like — “our implementation achieves ∼90% scaling efficiency when moving from 8 to 256 GPUs.”'],
      ['tf-data-performance', 'Idle accelerators — “in a naive synchronous implementation like here, while your pipeline is fetching the data, your model is sitting idle.”'],
      ['pytorch-checkpoint', 'What a checkpoint holds — “It is important to also save the optimizer’s state_dict, as this contains buffers and parameters that are updated as the model trains.”'],
      ['torchelastic-train-script', 'The interval is the loss — “When any number of workers fail we restart all the workers with the same program arguments so you will lose progress up to the most recent checkpoint”'],
      ['aws-spot-interruption', 'Spot notice — “A Spot Instance interruption notice is a warning that is issued two minutes before Amazon EC2 stops or terminates your Spot Instance.”']
    ],
    cards: [
      ['How does data-parallel distributed training work?', 'Every GPU holds a replica of the model and gets a different slice of the data. Each computes gradients, the gradients are averaged across all replicas (all-reduce), and all replicas apply the same update, so they stay identical. Speedup is below linear because of the communication in every step.'],
      ['What has to change when you go from 1 GPU to k GPUs with the same batch per GPU?', 'The effective batch is k times larger, so the learning rate is multiplied by k (the linear scaling rule), reached through a gradual warmup over the first epochs. Data loading must also deliver k times as much, or the GPUs wait for input.'],
      ['What goes into a training checkpoint, and how often should one be written?', 'Model weights, optimizer state, and the position in training (epoch or step), written to durable storage. The interval is the most work a failure can cost, so choose it from how often you are interrupted and how long a checkpoint takes to write.']
    ],
    quiz: [
      ['A training job takes 80 hours on 1 GPU. On 16 GPUs it scales at 85% efficiency. Wall-clock time?', ['About 5.9 hours', 'Exactly 5 hours', 'About 6.8 hours', 'About 9.4 hours'], 'Speedup = 16 × 0.85 = 13.6. 80 ÷ 13.6 ≈ 5.9 hours. Five hours would need perfect scaling, which the communication at the end of every step rules out.', 'calc'],
      ['Baseline: batch 256, learning rate 0.1, on 1 GPU. You move to 8 GPUs at 256 per GPU. Following Goyal et al., what do you set?', ['Learning rate 0.8, reached by a gradual warmup', 'Learning rate 0.1, since the batch per GPU is unchanged', 'Learning rate 0.0125, dividing by 8 to average the gradients', 'Learning rate 0.8 from step one, with weight decay × 8'], 'The effective batch is 8 × 256 = 2,048, so the rule gives 0.1 × 8. The rule breaks down early in training while the network changes quickly, which is why the rate is ramped up over the first epochs instead of applied at once.', ['goyal-large-minibatch']],
      ['During training, eight GPUs sit at 35% utilisation while all 32 CPU cores are at 100%. Best first fix?', ['Cut the CPU work per sample: decode and cache the data offline', 'Add eight more GPUs, so that the job scales out further', 'Raise the learning rate, so that fewer steps are needed overall', 'Switch from synchronous to asynchronous gradient updates'], 'The GPUs are waiting for data. The CPUs that read, decode and augment it are saturated, so more parallel workers or prefetching have nothing left to use, and more GPUs would only wait in greater numbers. The work per sample has to shrink: preprocess the data once, before training, and cache the result.', ['tf-data-performance']],
      ['A 3-day job runs on spot instances that are interrupted about every 6 hours. Checkpoints are written every 30 minutes. Roughly how much work is lost over the run on average, if interruptions come at random times?', ['About 3 hours', 'About 6 hours', 'About 24 minutes', 'About 36 hours'], '72 h ÷ 6 h = 12 interruptions. Each loses on average half a checkpoint interval, 15 minutes. 12 × 15 min = 3 hours, about 4% of the run, against spot prices that are usually far lower.', 'calc'],
      ['A spot training job writes its checkpoint when the interruption notice arrives. Why is that not enough by itself?', ['The notice is short and best effort, so a large checkpoint may not finish', 'A checkpoint written during shutdown cannot be read by a restarted job', 'A spot instance loses its GPU memory before the notice is delivered', 'The notice only arrives after the instance has been terminated'], 'On AWS the notice is two minutes and is sent on a best-effort basis, so it can be missed. Periodic checkpoints bound the loss whether or not the notice arrives; a checkpoint on notice is a bonus on top.', ['aws-spot-interruption', 'torchelastic-train-script']]
    ],
    explain: ['Explain how you would train a large model across many GPUs and make the job survive interruptions.', ['Data parallelism: model replicas, different data per replica, gradients averaged', 'Speedup below linear because of communication', 'Larger effective batch: scale the learning rate, with warmup', 'The input pipeline must keep the GPUs fed (parallel loading, prefetch)', 'Periodic checkpoints of model and optimizer state bound the work lost']],
    duck: ['If I use eight GPUs, why is training not eight times faster?', 'The machine can be taken away at any moment. How do you not lose three days of work?'],
    lab: { type: 'estimate', brief: 'Plan a distributed training run.', fixed: [
      { q: 'Training on 8 GPUs scales at 88% efficiency. Speedup over 1 GPU?', a: 7.04, unit: '×', tol: 0.05, how: '8 × 0.88 ≈ 7. The missing GPU is spent on communication.' },
      { q: 'Learning rate is 0.1 at batch size 256. Using the linear scaling rule, what is it at batch size 2,048?', a: 0.8, unit: '', tol: 0.02, how: '2,048 ÷ 256 = 8, so 0.1 × 8 = 0.8, reached through a warmup.' },
      { q: 'The data loaders deliver 1,800 images a second and the GPUs can consume 3,000. GPU utilisation in %?', a: 60, unit: '%', tol: 0.05, how: '1,800 ÷ 3,000 = 60%. The other 40% of the GPU bill buys waiting.' },
      { q: 'Checkpoints are written every 20 minutes. On average, how many minutes of work does one interruption cost?', a: 10, unit: 'minutes', tol: 0.1, how: 'An interruption lands at a random point in the interval, so on average half of it is lost: 10 minutes. The worst case is the full 20.' }
    ] }
  });

  T({
    id: '5.6', mod: '5', title: 'Embedding services', tag: 'Vector indexes, approximate search, re-indexing',
    analogy: 'A library shelved so that similar books sit near each other. To find books like the one in your hand you walk to its neighbourhood and look around; you do not read every spine. Approximate search accepts that the very best match might be one aisle over.',
    points: [
      'An embedding service turns items and queries into vectors, so "similar" becomes "near". Exact nearest-neighbour search compares the query with every stored vector, which grows linearly with the collection.',
      'Approximate nearest neighbour (ANN) indexes give up a little recall for a large gain in speed. Recall is the share of the true top-k that the index actually returns, and it has to be measured.',
      'HNSW is a layered graph searched from the top layer down. It gives the best speed for a given recall, but it builds slowly and uses more memory. Its settings (M, ef_construction, ef_search) trade recall against memory, build time and query time.',
      'IVF clusters the vectors into lists and searches only the few lists nearest the query (the probes). It is smaller and quicker to build, and it misses when the true neighbour sits in a list that was not probed. Quantization shrinks vectors further, at a cost in recall.',
      'Sizing starts at N × dimensions × 4 bytes for float32, plus the index. Query and document vectors must come from the same model, so a new embedding model means re-embedding and re-indexing the whole collection.'
    ],
    pitfall: 'Adding a metadata filter to an approximate query and still expecting k results. With post-filtering the index returns its nearest candidates first and the filter then discards most of them: a filter matching 10% of rows leaves about a tenth.',
    say: '100 million vectors of 768 dimensions are about 300 GB as float32 before the index, so I would shard or quantize, use HNSW, tune ef_search against a measured recall target, and plan a full re-embed into a new index whenever the embedding model changes.',
    refs: [
      ['hnsw-paper', 'Exact search does not scale — “the naïve approach scales linearly with the number of stored elements making it infeasible for large-scale datasets.”'],
      ['hnsw-paper', 'What recall means — “The quality of an inexact search (the recall) is defined as the ratio between the number of found true nearest neighbors and K.”'],
      ['pgvector', 'The trade — “You can add an index to use approximate nearest neighbor search, which trades some recall for speed.”'],
      ['pgvector', 'HNSW against IVFFlat — “It has better query performance than IVFFlat (in terms of speed-recall tradeoff), but has slower build times and uses more memory.”'],
      ['faiss-indexes', 'IVF probes — “only a fraction of the database is compared to the query: as a first approximation, this fraction is `nprobe/nlist`”'],
      ['faiss-choose-index', 'HNSW memory — “The memory usage is (_d_ * 4 + _M_ * 2 * 4) bytes per vector.”'],
      ['es-knn-approx', 'Quantization — “Quantization comes at the expense of recall, which you can compensate for by oversampling and rescoring more vectors.”'],
      ['es-knn-filtered', 'Filtering — “post-filtering applies the filter after the approximate kNN step and can return fewer than k results, even when enough relevant documents exist.”'],
      ['azure-vector-query', 'One model for both sides — “When querying multiple vector fields, ensure that each one contains embeddings from the same embedding model. The query should also be generated from the same embedding model.”'],
      ['hi-ml-embeddings', 'Interview relevance — “I\'d train user and item embeddings via matrix factorization on the interaction matrix, then use approximate nearest neighbor search for retrieval”']
    ],
    cards: [
      ['Why is vector search approximate, and what is given up?', 'Exact search compares the query with every stored vector, which grows linearly with the collection. ANN indexes look at a small part of it and accept missing some true neighbours. What is given up is recall: the share of the true top-k that comes back.'],
      ['HNSW vs IVF: the trade-off in one breath.', 'HNSW is a layered graph: better speed for a given recall, but slower to build and more memory. IVF clusters vectors into lists and probes a few of them: quicker to build and smaller, with lower recall at the same speed. More probes, or a higher ef_search, buy recall with time.'],
      ['How do you size a vector index, and what happens when the embedding model changes?', 'Raw size is N × dimensions × 4 bytes for float32, plus index overhead (for HNSW, the links per vector). Quantization cuts this at a cost in recall. Vectors from different models are not comparable, so a new model means re-embedding and re-indexing everything, usually into a new index that is then swapped in.']
    ],
    quiz: [
      ['A collection holds 50 million vectors of 1,024 float32 dimensions. Raw vector storage, before any index?', ['About 205 GB', 'About 51 GB', 'About 1,640 GB', 'About 20 GB'], '50,000,000 × 1,024 × 4 bytes ≈ 205 GB. That is more than most general-purpose nodes hold in memory, before any index overhead, which is why sharding and quantization come up as soon as the collection is large.', 'calc'],
      ['A pgvector HNSW query asks for 10 neighbours with ef_search at its default of 40, iterative scans off, and a filter that matches 10% of rows. How many rows come back on average?', ['About 4, because the filter runs after the index scan', 'Exactly 10, because the scan continues until the limit is met', 'About 1, because the filter applies to the 10 rows requested', 'None, because a filter cannot be combined with an approximate index'], 'The index hands back about 40 candidates and the filter keeps a tenth of them. Fixes: iterative index scans, which keep scanning until enough rows match, or filtering during the search instead of after it.', ['pgvector', 'es-knn-filtered']],
      ['An IVF index has 4,000 lists and is queried with 4 probes. Recall is 70%. What is the cheapest first step to raise it?', ['Raise the number of probes, and accept slower queries', 'Raise the number of lists, so that each list is smaller', 'Rebuild with an embedding model that has more dimensions', 'Switch the distance metric from cosine to Euclidean'], 'With 4 of 4,000 lists probed, a query looks at about 0.1% of the vectors, and it misses whenever the true neighbour\'s list is not one of the four. Probes are a query-time setting, so recall can be bought back without rebuilding.', ['faiss-indexes', 'pgvector']],
      ['The team upgrades its embedding model. To save time, new documents are embedded with the new model while the existing vectors stay in the same index. What happens to search quality?', ['It degrades: vectors from two models are not comparable', 'It improves steadily, as new vectors gradually replace old ones', 'Nothing changes, provided both models have the same dimension', 'Queries slow down, but the results returned stay the same'], 'Distance only means something between vectors from the same model. A query embedded with the new model is compared against old vectors that live in a different space. The whole collection is re-embedded into a new index, which is swapped in when it is complete.', ['azure-vector-query']],
      ['A 20M-vector HNSW index gives 98% recall but needs more RAM than the node has. Which change makes it fit, and at what price?', ['Quantize the vectors; recall drops unless you then rescore', 'Raise M; a denser graph takes less room for each vector', 'Raise ef_search; fewer vectors are held in memory per query', 'Move it to disk; HNSW runs as well from disk as from memory'], 'Quantization stores a compressed form of each vector, cutting memory several-fold, and loses some precision in distances. Fetching extra candidates and rescoring them against full vectors wins most of the recall back. A higher M uses more memory, not less.', ['es-knn-approx', 'faiss-choose-index']]
    ],
    explain: ['Explain how you would design a vector search service for 100 million items.', ['Exact search is linear, so use an approximate index and measure recall', 'HNSW vs IVF: recall, memory and build time', 'Query-time settings trade recall for latency (ef_search, probes)', 'Memory: N × dimensions × 4 bytes plus the index; quantization', 'Filtering, and re-embedding everything when the model changes']],
    duck: ['If the search can miss the best match, why would anyone accept that?', 'We changed the model that makes the vectors. Why do all the old ones have to be redone?'],
    lab: { type: 'seq', parts: [
      { type: 'estimate', brief: 'Size a vector index.', fixed: [
        { q: '10 million vectors of 768 float32 dimensions. Raw storage in GB?', a: 30.7, unit: 'GB', tol: 0.1, how: '10,000,000 × 768 × 4 bytes = 30.7 GB.' },
        { q: 'HNSW with M = 16 adds M × 2 × 4 bytes of links per vector. Extra GB for those 10 million vectors?', a: 1.28, unit: 'GB', tol: 0.1, how: '16 × 2 × 4 = 128 bytes per vector × 10M = 1.28 GB. The vectors, not the graph, are what fill the memory.' },
        { q: 'An IVF index has 3,000 lists and a query probes 30 of them. What percentage of the vectors is compared?', a: 1, unit: '%', tol: 0.1, how: '30 ÷ 3,000 = 1%. That is the speed-up, and also why a neighbour in an unprobed list is missed.' },
        { q: 'Product quantization stores 64 bytes per vector instead of 3,072. How many times smaller is that?', a: 48, unit: '×', tol: 0.05, how: '3,072 ÷ 64 = 48. The 30.7 GB collection becomes about 0.64 GB, with less precise distances.' }
      ] },
      { type: 'diagram', brief: 'Draw a similarity search service at peak: 2,000 queries a second, each embedded and then answered from an approximate index, while a bulk import sends 1,500 new and changed documents a second to be embedded and written to that index.',
        labels: { lb: 'Load balancer', app: 'Search API', ranker: 'Query embedding model (GPU)', index: 'Vector index (HNSW, approximate)', queue: 'Documents to embed', worker: 'Embedding workers (batch, same model)', db: 'Vector table (exact scan)', search: 'Keyword search index' },
        required: ['client', 'lb', 'app', 'ranker', 'index', 'queue', 'worker'],
        edges: [['client', 'lb'], ['lb', 'app'], ['app', 'ranker'], ['app', 'index'], ['app', 'queue'], ['queue', 'worker'], ['worker', 'index']],
        layout: { client: [10, 190], lb: [165, 190], app: [320, 190], ranker: [480, 40], index: [630, 190], queue: [320, 340], worker: [480, 340] },
        why: {
          lb: 'Spreads queries and document uploads over the search API fleet.',
          app: 'Has the query embedded, asks the index for the nearest neighbours, and returns them. A document upload is put on the queue and acknowledged at once.',
          ranker: 'Turns each query into a vector with the same model that embedded the documents. Vectors from two models are not comparable.',
          index: 'Approximate nearest-neighbour search: it looks at a small part of the collection instead of every vector, and gives up a little recall for it. Recall is measured, and ef_search is tuned against it.',
          queue: 'Holds documents waiting to be embedded, so a bulk import waits here instead of slowing the queries.',
          worker: 'Embed documents in large batches on their own GPUs, with the same model the queries use, and write the vectors to the index.'
        },
        decoys: {
          db: 'An exact scan compares every query with every stored vector, so its cost grows with the collection. At this size and rate it cannot keep up.',
          search: 'Keyword search matches words. Finding items with a similar meaning is a nearest-neighbour search over vectors.'
        },
        sim: {
          load: '2,000 queries a second, and 1,500 documents a second to embed while a bulk import runs (an assumption). Embedding a query takes about 10 ms and an approximate search a few milliseconds; embedding a document takes about 300 ms in a batch, and an exact scan about 200 ms (assumptions).',
          scale: 10,
          goals: { errors: 1, p99: 100 },
          flows: [
            { label: 'Similarity queries', rps: 2000, needs: ['ranker', 'index'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'ranker'], ['app', 'index'], ['app', 'db', { instead: 'index' }], ['app', 'search']] },
            { label: 'Documents to embed', rps: 1500, needs: ['worker', 'index'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'queue'], ['app', 'worker', { instead: 'queue' }], ['queue', 'worker'], ['worker', 'index'], ['worker', 'db', { instead: 'index' }]] }
          ],
          parts: {
            lb: { cfg: { capacity: 512, serviceMs: 0.5, queueLimit: 1024 } },
            app: { cfg: { instances: 6, capacity: 4, serviceMs: 8, serviceCv: 0.5, queueLimit: 128 }, solo: { instances: 1 }, soloWhy: 'Nothing in front of the search API spreads requests over its fleet, so every request lands on one server.', fullWhy: 'A request holds its slot until everything it called has answered. Is a document being embedded while its uploader waits?' },
            ranker: { cfg: { instances: 4, capacity: 8, serviceMs: 10, serviceCv: 0.3, queueLimit: 64 }, fullWhy: 'Sized for 2,000 short queries a second.' },
            index: { cfg: { capacity: 64, serviceMs: 5, serviceCv: 0.4, queueLimit: 256 } },
            queue: { cfg: { queueLimit: 20000 } },
            worker: { cfg: { instances: 8, capacity: 8, serviceMs: 300, serviceCv: 0.3 }, fullWhy: 'Embedding a document holds a worker for about 300 ms.' },
            db: { cfg: { capacity: 32, serviceMs: 200, serviceCv: 0.4, queueLimit: 256, lockMs: 0 }, fullWhy: 'An exact scan compares the query with every stored vector, so it slows down as the collection grows. An approximate index looks at a small part of it.' },
            search: { cfg: { capacity: 64, serviceMs: 5, serviceCv: 0.4, queueLimit: 256 } }
          },
          needWhy: {
            ranker: 'A query has to be embedded, with the same model as the documents, before it can be compared with them.',
            index: 'Nothing finds the nearest vectors. The documents\' vectors have to land in an index the queries search.',
            worker: 'Documents need workers that embed them at their own pace and write the vectors to the index.'
          },
          bad: {
            'client>index': 'Clients send text, not vectors. The search API has the query embedded first.',
            'client>ranker': 'Clients call the search API, which embeds the query and searches the index.',
            'client>queue': 'Documents are uploaded through the search API, which checks them first.',
            'ranker>index': 'The search API makes both calls: the model turns the query into a vector, and the API asks the index with it.',
            'queue>index': 'A queue holds documents. Something has to embed them first: draw the workers between the two.',
            'worker>ranker': 'The query model servers are sized for short queries. Documents are embedded on the workers\' own GPUs, so a bulk import never slows a query.'
          },
          traps: [
            { name: 'exact search: every query scans every vector', drop: ['index'], add: ['db'], wire: [['app', 'db'], ['worker', 'db']] },
            { name: 'documents embedded inside the upload request', drop: ['queue'], wire: [['app', 'worker']] },
            { name: 'queries never embedded: no query model', drop: ['ranker'] },
            { name: 'documents queued but nothing embeds them', drop: ['worker'] },
            { name: 'keyword search instead of a vector index', drop: ['index'], add: ['search'], wire: [['app', 'search']] },
            { name: 'no load balancer in front of the search API', drop: ['lb'], wire: [['client', 'app']] }
          ]
        } }
    ] }
  });

  T({
    id: '5.7', mod: '5', title: 'Recommendation systems', tag: 'Candidate generation, ranking, re-ranking',
    analogy: 'Hiring for one job from a million applicants. A keyword screen picks a few hundred CVs in seconds, interviewers spend real time on those, and a final panel adjusts the shortlist for balance. Nobody interviews a million people.',
    points: [
      'A recommender is a funnel. Candidate generation pulls hundreds of items out of millions cheaply; ranking scores those with a heavier model and many more features; re-ranking adjusts the final list for diversity, freshness and business rules.',
      'The stages exist because of latency. A model good enough to rank well cannot score the whole catalogue in tens of milliseconds. Ranking is often a cascade of increasingly expensive models itself.',
      'Candidate generation is usually embedding retrieval: a two-tower model places users and items in one space, and nearest-neighbour search fetches the closest items. Several generators run side by side and their results are merged.',
      'The system learns from its own output. Items it never shows collect no clicks, and items shown at the top collect more. Training on interactions from outside the recommender, accounting for position, and some exploration counter the loop.',
      'Cold start: a new user or item has no history. Content features, popular items and in-session signals fill the gap. The work is split between offline batch jobs, nearline jobs triggered by events, and online computation per request.'
    ],
    pitfall: 'Proposing one large model that scores every item for every request. With a million items and tens of milliseconds it cannot be done, and the interviewer is waiting to hear "retrieve first, then rank".',
    say: 'I would retrieve a few hundred candidates with a two-tower model and nearest-neighbour search, add popular and fresh items, rank them with a heavier model on features from the online store, then re-rank for diversity, all inside the latency budget.',
    refs: [
      ['youtube-dnn-recs', 'The two stages — “The system is comprised of two neural networks: one for candidate generation and one for ranking.”'],
      ['youtube-dnn-recs', 'Why ranking can afford more — “During ranking, we have access to many more features describing the video and the user\'s relationship to the video because only a few hundred videos are being scored rather than the millions scored in candidate generation.”'],
      ['wide-deep', 'Latency forces retrieval — “it is intractable to exhaustively score every app for every query within the serving latency requirements (often O(10) milliseconds). Therefore, the first step upon receiving a query is retrieval.”'],
      ['youtube-dnn-recs', 'Retrieval as nearest-neighbour search — “the scoring problem reduces to a nearest neighbor search in the dot product space for which general purpose libraries can be used”'],
      ['meta-instagram-explore', 'A ranking cascade — “picks the 150 highest-quality and most relevant candidates out of 500.”'],
      ['youtube-dnn-recs', 'The feedback loop — “Otherwise, it would be very difficult for new content to surface and the recommender would be overly biased towards exploitation.”'],
      ['gdev-recsys-scoring', 'Position bias — “Items that appear lower on the screen are less likely to be clicked than items appearing higher on the screen.”'],
      ['yi-two-tower', 'Cold start — “Utilizing content features of users and items is critical for improving generalization and mitigating cold-start problems.”'],
      ['netflix-big-personal', 'Nearline computation — “we remove the requirement to serve results as soon as they are computed and can instead store them, allowing it to be asynchronous.”'],
      ['hi-ml-video-recs', 'Interview relevance — “Modern recommendation systems at scale almost universally use a multi-stage architecture and it\'s become relatively standard in industry.”']
    ],
    cards: [
      ['Name the stages of a recommendation pipeline and what each is for.', 'Candidate generation: cheaply cut millions of items to hundreds (embedding retrieval, popularity, rules). Ranking: score those with a heavier model and richer features. Re-ranking: adjust the final list for diversity, freshness, filters and business rules.'],
      ['Why can a recommender not simply rank every item with its best model?', 'Latency. Scoring millions of items with a heavy model does not fit a budget of tens of milliseconds, so a cheap stage first cuts the set to a size the expensive model can afford.'],
      ['What is the feedback loop in a recommender, and how is it countered?', 'The model is trained on reactions to what it chose to show, so unseen items stay unseen and top positions look better than they are. Counters: train on interactions from outside the recommender too, account for position, and keep some traffic for exploration.']
    ],
    quiz: [
      ['A ranking model scores 2,000 items a millisecond on one replica. The catalogue has 10 million items and ranking has 50 ms. How many items can it score per request, and what follows?', ['100,000, so a cheaper stage must first cut 10M to far fewer', '10 million, once the request is spread over eight replicas', '2,000, so only the most popular items can ever be ranked', '500,000, so two ranking passes will cover the catalogue'], '2,000 × 50 = 100,000 items, a hundredth of the catalogue, and that is with the whole budget spent on scoring. Eight replicas would reach 800,000. Retrieval has to come first.', 'calc'],
      ['Why does YouTube\'s ranking model use far more features than its candidate generation model?', ['It scores a few hundred videos, not millions, so each can cost more', 'Candidate generation runs offline, where features are not available', 'Ranking models train on more data, so they need more inputs', 'A feature store can only serve the features of a few hundred items'], 'Cost per item × number of items has to fit the budget. With the set cut to hundreds, the ranker can spend far more on each one: more features, a bigger model, and features describing this user\'s relationship to this item.', ['youtube-dnn-recs', 'gdev-recsys-overview']],
      ['A video platform trains its recommender only on clicks on its own recommendations. After a few months, new uploads almost never surface. What is happening, and what did YouTube do about it?', ['A feedback loop; train on all watches, not only recommended ones', 'Cold start; give every new upload a fixed minimum score', 'Position bias; rank each candidate as if it were in the top slot', 'Training-serving skew; log the features used at serving time'], 'A model trained only on its own choices can only confirm them: what it does not show never earns a click. YouTube builds training examples from all watches, including those that began elsewhere, so that new content can surface.', ['youtube-dnn-recs']],
      ['Instagram Explore samples 500 candidates and ranks them in three passes: 500 → 150 → 50 → 25. Why not run the final deep model on all 500?', ['Cost: the deep model on 500 items a scroll is too expensive', 'Accuracy: deep models rank a long list worse than a short one', 'Diversity: three passes guarantee a wider mix of authors', 'Freshness: each pass uses newer features than the one before'], 'Each pass uses a costlier model on fewer items: a distilled model with minimal features, then a light network, then the full deep network. The cascade spends the heavy compute only where the final order is decided.', ['meta-instagram-explore']],
      ['A new user opens the app for the first time. Collaborative filtering has no history for them. What is the standard response?', ['Score them from content and context features, not from history', 'Look them up in the matrix factorization model like any other user', 'Hold their feed back until the nightly retrain has included them', 'Give them a random embedding and let the ranking model sort it out'], 'A model that takes feature vectors as input can score a user or item it never saw in training, which is one advantage of two-tower and other feature-based models over pure matrix factorization. A user ID with no history has no row in the factorized matrix, and a random embedding is noise.', ['yi-two-tower', 'gdev-recsys-reranking']]
    ],
    explain: ['Explain the architecture of a large-scale recommendation system and why it is built in stages.', ['Funnel: candidate generation → ranking → re-ranking', 'Latency is the reason: the heavy model cannot score the whole catalogue', 'Candidates from embeddings and nearest-neighbour search, from several sources', 'Feedback loops and position bias, and how to counter them', 'Cold start, and the split of work between offline, nearline and online']],
    duck: ['Why not just run your best model on everything?', 'If the system only learns from what it showed me, how does it ever find out I like something new?'],
    lab: { type: 'seq', parts: [
      { type: 'sort', brief: 'Which stage does this belong to?', buckets: ['Candidate generation', 'Ranking', 'Re-ranking'], items: [
        ['Nearest-neighbour search over item embeddings', 0], ['A deep model scoring 300 items on user × item features', 1], ['No three posts in a row from the same author', 2], ['Cut ten million items down to a few hundred', 0],
        ['Predict the probability of a click for each remaining item', 1], ['Remove items the user has already bought', 2], ['Add the most popular items in the user\'s country', 0], ['Boost content published in the last hour', 2]
      ] },
      { type: 'diagram', brief: 'Draw the funnel for 2,000 feed requests a second: two candidate sources merged into 500 candidates, a light pre-ranker that keeps the best 150, and a heavy ranker on GPUs that scores only those 150 with features from the online store. Scoring runs in batches of 50 candidates.',
        labels: { lb: 'Load balancer', app: 'Feed service (merge, re-rank)', index: 'ANN index (two-tower embeddings)', cache: 'Popular and fresh items', app2: 'Pre-ranker (light model)', ranker: 'Heavy ranker (GPU)', features: 'Online feature store' },
        required: ['client', 'lb', 'app', 'index', 'cache', 'app2', 'ranker', 'features'],
        edges: [['client', 'lb'], ['lb', 'app'], ['app', 'index'], ['app', 'cache'], ['app', 'app2'], ['app2', 'ranker'], ['ranker', 'features']],
        layout: { client: [10, 170], lb: [165, 170], app: [320, 170], index: [480, 20], cache: [630, 20], app2: [480, 170], ranker: [630, 170], features: [630, 320] },
        why: {
          lb: 'Spreads feed requests over the feed service fleet.',
          app: 'Asks both candidate sources at once and merges their results into about 500 candidates, sends them to the pre-ranker, then re-ranks the final list for diversity, freshness and business rules before it returns.',
          index: 'Nearest-neighbour search from the user\'s embedding over the item embeddings of a two-tower model. It cuts millions of items to a few hundred in milliseconds.',
          cache: 'A second candidate source, run beside the index: popular and recently published items. It also gives a user with little history something to rank.',
          app2: 'The first pass of the ranking cascade. A small model with few features scores all 500 candidates cheaply and passes only the best 150 on.',
          ranker: 'The heavy model with many more features per item. It can afford them because it only ever scores the 150 the pre-ranker kept.',
          features: 'The user and item features the heavy ranker needs, read in a few milliseconds by key.'
        },
        decoys: {
          warehouse: 'Training data and logs live in a warehouse. It answers far too slowly for a request with a budget of tens of milliseconds.',
          queue: 'Nothing in this brief happens later: the whole funnel runs while the user waits for the feed.'
        },
        sim: {
          load: '2,000 feed requests a second (an assumption). Each request retrieves 500 candidates, so the pre-ranker scores 10 batches of 50 (20,000 batches a second) and the heavy ranker scores 3 batches (6,000 a second). A batch takes the pre-ranker about 4 ms and the heavy ranker about 30 ms on a GPU (assumptions).',
          scale: 50,
          goals: { errors: 1, p99: 150 },
          flows: [
            { label: 'Feed requests', rps: 2000, needs: ['index', 'cache'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'index'], ['app', 'cache']] },
            { label: 'Batches the pre-ranker drops (350 of the 500)', rps: 14000,
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'app2'], ['app', 'ranker', { instead: 'app2' }], ['ranker', 'features']] },
            { label: 'Batches the heavy ranker scores (the best 150)', rps: 6000, needs: ['ranker', 'features'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'app2'], ['app', 'ranker', { instead: 'app2' }], ['app2', 'ranker'], ['ranker', 'features']] }
          ],
          parts: {
            lb: { cfg: { capacity: 512, serviceMs: 0.5, queueLimit: 1024 } },
            app: { cfg: { instances: 6, capacity: 4, serviceMs: 3, serviceCv: 0.5, queueLimit: 64 }, solo: { instances: 1 }, soloWhy: 'Nothing spreads the requests over the fleet, so they all reach one server however many you run.', fullWhy: 'A request holds its slot until every stage it called has answered.' },
            index: { cfg: { capacity: 32, serviceMs: 8, serviceCv: 0.4, queueLimit: 128 } },
            cache: { cfg: { capacity: 64, serviceMs: 1, serviceCv: 0.3, hitRate: 1, queueLimit: 256 } },
            app2: { cfg: { instances: 4, capacity: 8, serviceMs: 4, serviceCv: 0.4, queueLimit: 64 } },
            ranker: { cfg: { instances: 5, capacity: 2, serviceMs: 30, serviceCv: 0.3, queueLimit: 32 }, fullWhy: 'Each batch holds a GPU slot for about 30 ms. Scoring all 500 candidates instead of the best 150 needs more than three times the fleet.' },
            features: { cfg: { capacity: 64, serviceMs: 3, serviceCv: 0.4, queueLimit: 256 } }
          },
          needWhy: {
            index: 'Without embedding retrieval nothing cuts the catalogue to a few hundred items, and no model can score millions of items inside the budget.',
            cache: 'Several candidate sources run side by side and are merged. Without popular and fresh items, new content and users with little history are left out.',
            ranker: 'Nothing scores the best candidates with the heavy model, so the final order rests on the light one.',
            features: 'The heavy ranker is worth running because of its many features. They have to come from a store that answers in milliseconds.'
          },
          bad: {
            'client>ranker': 'Clients never call a model directly: the feed service gathers the candidates first.',
            'client>index': 'Clients never query the ANN index directly.',
            'lb>ranker': 'A load balancer spreads requests over servers. It does not score candidates.',
            'index>ranker': 'Candidates from every source are merged and pre-ranked before the heavy ranker sees any of them.',
            'app>features': 'The feed service does not need the heavy ranker\'s features: the ranker reads them for the candidates it scores.',
            'ranker>app2': 'The cascade runs from cheap to expensive: the light model filters first, the heavy model scores what is left.'
          },
          traps: [
            { name: 'no pre-ranker: the heavy ranker scores all 500 candidates', drop: ['app2'], wire: [['app', 'ranker']] },
            { name: 'no ANN index: nothing narrows the catalogue', drop: ['index'] },
            { name: 'one candidate source: no popular or fresh items', drop: ['cache'] },
            { name: 'the heavy ranker has no online feature store', drop: ['features'] },
            { name: 'no load balancer in front of the feed service', drop: ['lb'], wire: [['client', 'app']] }
          ]
        } }
    ] }
  });

  T({
    id: '5.8', mod: '5', title: 'RAG architecture', tag: 'Retrieve, then generate',
    analogy: 'An open-book exam. The student is no cleverer than before, but may look things up. The marks now depend on finding the right page quickly, and on not being handed a stack of irrelevant ones.',
    points: [
      'RAG pairs a generator with a searchable store: retrieve the passages relevant to a question and put them in the prompt. Knowledge is updated by changing the index, not by retraining the model.',
      'Offline: split the documents into chunks of a few hundred tokens, embed them, index them. Online: embed the question, retrieve the top-k chunks, build the prompt, generate.',
      'Retrieval caps answer quality. A chunk cut from its document loses context, and embeddings miss exact terms such as error codes. Hybrid search (embeddings plus BM25, merged by reciprocal rank fusion) and a reranker each cut retrieval failures.',
      'More context is not free. The models studied used information at the start and end of a long context better than in the middle, and every retrieved token costs money and time. Retrieve widely, rerank, pass on few.',
      'Generation dominates latency, because output tokens are produced one at a time. Stream the answer so that the first token arrives early, cap the output length, and cache the stable prefix of the prompt.'
    ],
    pitfall: 'Building a retrieval pipeline for a knowledge base that would fit in the prompt. Below roughly 200,000 tokens the whole thing can go in the prompt, with prompt caching, and there is no retrieval step to get wrong.',
    say: 'Chunk and embed offline. At query time run hybrid retrieval for a wide set of candidates, rerank down to the best few, and stream the answer. I would measure retrieval recall separately from answer quality, because a wrong answer usually means the right chunk never arrived.',
    refs: [
      ['rag-lewis', 'The idea — “We introduce RAG models where the parametric memory is a pre-trained seq2seq model and the non-parametric memory is a dense vector index of Wikipedia, accessed with a pre-trained neural retriever.”'],
      ['rag-lewis', 'Updating without retraining — “we illustrated how the retrieval index can be hot-swapped to update the model without requiring any retraining.”'],
      ['anthropic-contextual-retrieval', 'The offline pipeline — “Break down the knowledge base (the "corpus" of documents) into smaller chunks of text, usually no more than a few hundred tokens”'],
      ['anthropic-contextual-retrieval', 'Chunks lose context — “it can lead to problems when individual chunks lack sufficient context.”'],
      ['anthropic-contextual-retrieval', 'What hybrid search and reranking buy — “Reranked Contextual Embedding and Contextual BM25 reduced the top-20-chunk retrieval failure rate by 67% (5.7% → 1.9%).”'],
      ['azure-hybrid-overview', 'Hybrid search — “Runs full-text search and vector search in parallel. Merges results from each query by using Reciprocal Rank Fusion (RRF)”'],
      ['rrf-cormack', 'Reciprocal rank fusion — “consistently yields better results than any individual system”'],
      ['lost-in-the-middle', 'Position in the context — “performance is often highest when relevant information occurs at the beginning or end of the input context, and significantly degrades when models must access relevant information in the middle of long contexts”'],
      ['anthropic-contextual-retrieval', 'When not to build it — “If your knowledge base is smaller than 200,000 tokens (about 500 pages of material), you can just include the entire knowledge base in the prompt that you give the model, with no need for RAG or similar methods.”'],
      ['openai-latency', 'Generation dominates — “Generating tokens is almost always the highest latency step when using an LLM”']
    ],
    cards: [
      ['What problem does RAG solve, and how?', 'A model only knows what was in its training data. RAG retrieves relevant passages from an external index at question time and puts them in the prompt, so answers can use private or recent knowledge, and updating that knowledge means updating the index, not retraining.'],
      ['Describe the offline and online halves of a RAG pipeline.', 'Offline: split documents into chunks, embed each chunk, store the vectors (and a keyword index). Online: embed the question, retrieve the top-k chunks, optionally rerank, assemble the prompt, generate and stream the answer.'],
      ['Name three ways to improve retrieval in RAG.', 'Hybrid search: combine embedding search with BM25 keyword search, merged by reciprocal rank fusion. Reranking: retrieve many candidates and let a stronger model choose the best few. Contextual chunks: add a line of document context to each chunk before indexing it.']
    ],
    quiz: [
      ['In Anthropic\'s tests, the top-20 retrieval failure rate fell from 5.7% to 2.9% with contextual embeddings plus contextual BM25, and to 1.9% once a reranker was added. What is the total relative reduction?', ['About 67%', 'About 49%', 'About 34%', 'About 3.8%'], '(5.7 − 1.9) ÷ 5.7 ≈ 67%. The figures stack: 49% is the first two techniques together, and 67% is all three. 3.8 is the absolute drop in percentage points.', ['anthropic-contextual-retrieval']],
      ['Users search an internal knowledge base for the error code "TS-999". Embedding search returns pages about errors in general. Which change addresses this most directly?', ['Add BM25 keyword search and fuse it with the embedding results', 'Use a larger embedding model, with more dimensions per vector', 'Increase the chunk size, so that each chunk holds more text', 'Raise the temperature, so that the model explores more answers'], 'Embeddings capture meaning and blur exact strings; lexical search matches the precise term. Running both and merging the two rankings covers each one\'s blind spot.', ['anthropic-contextual-retrieval', 'azure-hybrid-overview']],
      ['A support bot answers from a 120-page handbook of about 50,000 tokens that changes monthly. What does Anthropic suggest before building a RAG pipeline?', ['Put the whole handbook in the prompt; it is under 200,000 tokens', 'Fine-tune the model on the handbook every single month', 'Chunk it into 100-token pieces, to maximise retrieval recall', 'Store it in a vector database, with one embedding per page'], 'A knowledge base that fits in the context window needs no retrieval, so there is no retrieval to fail. Prompt caching keeps the repeated prefix cheap and fast. RAG earns its complexity when the corpus is too large for the prompt.', ['anthropic-contextual-retrieval', 'anthropic-prompt-caching']],
      ['To be safe, a pipeline passes the top 100 chunks to the model instead of the top 10. Answers get no better, and cost and latency rise. Which finding explains this?', ['Models make worse use of the middle of a long context window', 'Models ignore everything beyond the first few thousand tokens', 'A reranker cannot score more than twenty chunks in one call', 'Embedding similarity is undefined beyond the top ten results'], 'Accuracy was U-shaped by position: best when the relevant passage was at the start or the end of the context, worse in the middle. With a real retriever, answer quality levelled off long before recall did, so the extra chunks add cost and latency without adding answers.', ['lost-in-the-middle']],
      ['A RAG answer takes 6 s: 40 ms of retrieval, 150 ms of reranking, and the rest generating 500 output tokens. Users say it feels slow. Most effective change?', ['Stream the answer and shorten it; generation is nearly all the time', 'Replace HNSW with a faster index, to speed up the retrieval step', 'Drop the reranker, since it is the slowest part of retrieval', 'Retrieve fewer chunks, so that the vector search returns sooner'], 'Retrieval and reranking are 190 ms of 6,000. Output tokens are generated one after another, so halving the output roughly halves the time, and streaming lets the user start reading after the first token.', ['openai-latency', 'anthropic-reduce-latency']]
    ],
    explain: ['Explain how a RAG system works end to end, and where its quality and latency come from.', ['Retrieve relevant passages into the prompt; update the index, not the model', 'Offline: chunk, embed, index. Online: retrieve, rerank, assemble, generate', 'Retrieval caps quality: hybrid search, reranking, context for chunks', 'More context is not better: cost, latency, facts lost in the middle', 'Generation dominates latency: stream, cap output, cache the stable prefix']],
    duck: ['The model already knows a lot. Why does it need to look things up?', 'Why not hand it every document we have and let it sort them out?'],
    lab: { type: 'seq', parts: [
      { type: 'order', brief: 'Order the life of a document and a question in a RAG system.', items: ['Split the documents into chunks of a few hundred tokens', 'Embed each chunk and store it in the index', 'A question arrives and is embedded with the same model', 'Retrieve candidate chunks by vector and keyword search', 'Rerank the candidates and keep the best few', 'Build the prompt from the instructions, the chunks and the question', 'Generate the answer and stream it to the user'] },
      { type: 'diagram', brief: 'Draw both halves of a RAG system: 20 questions a second, each embedded, searched by vector and by keyword, reranked and answered by the model, and 50 changed documents a second during a bulk import, chunked, embedded with the same model and written to both indexes.',
        labels: { lb: 'Load balancer', app: 'RAG service', features: 'Embedding model', index: 'Vector index (chunk embeddings)', search: 'Keyword index (BM25)', ranker: 'Reranker', app2: 'LLM generator (GPU)', queue: 'Ingestion queue', worker: 'Ingestion workers (chunk, embed)' },
        required: ['client', 'lb', 'app', 'features', 'index', 'search', 'ranker', 'app2', 'queue', 'worker'],
        edges: [['client', 'lb'], ['lb', 'app'], ['app', 'features'], ['app', 'index'], ['app', 'search'], ['app', 'ranker'], ['app', 'app2'], ['app', 'queue'], ['queue', 'worker'], ['worker', 'features'], ['worker', 'index'], ['worker', 'search']],
        layout: { client: [10, 150], lb: [165, 150], app: [320, 150], app2: [480, 10], ranker: [630, 10], features: [480, 150], index: [630, 150], search: [630, 300], queue: [320, 300], worker: [480, 300] },
        why: {
          lb: 'Spreads questions and document uploads over the RAG service fleet.',
          app: 'For a question: has it embedded, runs the vector and keyword searches and merges them by reciprocal rank fusion, has the reranker keep the best few chunks, builds the prompt and streams the answer back. For a document it only puts the change on the queue.',
          features: 'Turns text into a vector. Questions and chunks must be embedded with the same model, or their vectors cannot be compared.',
          index: 'Finds the chunks closest in meaning to the question by nearest-neighbour search over their embeddings.',
          search: 'BM25 keyword search over the same chunks. It catches exact terms such as error codes that embeddings blur.',
          ranker: 'A stronger model that scores the wide set of retrieved chunks against the question and keeps the best few, so the prompt stays short.',
          app2: 'Writes the answer from the instructions, the chunks and the question. Output tokens come one at a time, so this is where nearly all of the time goes.',
          queue: 'A document change is accepted at once and processed later, so a bulk import never takes slots that questions need.',
          worker: 'Splits each document into chunks of a few hundred tokens, embeds them, and writes them to both indexes. Knowledge is updated here, not by retraining the model.'
        },
        decoys: {
          warehouse: 'Answer quality and retrieval recall are measured offline on logged questions. Nothing on either path reads a warehouse.',
          cdn: 'Every answer is generated for one question from the chunks it retrieved. There is nothing shared to serve from the edge.'
        },
        sim: {
          load: '20 questions a second and 50 changed documents a second during a bulk import (both assumptions). A question takes about 40 ms to retrieve, 150 ms to rerank and nearly 6 s to generate, as in the quiz above, and the test times the whole answer. Chunking and embedding one document takes a worker about 4 s (an assumption).',
          timeoutMs: 20000, warmupS: 15, windowS: 40,
          goals: { errors: 1, p99: 10000 },
          flows: [
            { label: 'Questions', rps: 20, needs: ['features', 'index', 'search', 'ranker', 'app2'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'features'], ['app', 'index'], ['app', 'search'], ['app', 'ranker'], ['app', 'app2']] },
            { label: 'Document changes', rps: 50, needs: ['worker', 'features', 'index', 'search'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'queue'], ['app', 'worker', { instead: 'queue' }], ['queue', 'worker'], ['worker', 'features'], ['worker', 'index'], ['worker', 'search']] }
          ],
          parts: {
            lb: { cfg: { capacity: 512, serviceMs: 0.5, queueLimit: 1024 } },
            app: { cfg: { instances: 4, capacity: 48, serviceMs: 5, serviceCv: 0.5, queueLimit: 64 }, solo: { instances: 1 }, soloWhy: 'Nothing spreads the users over the fleet, so every question lands on one server.', fullWhy: 'A question holds its slot for the seconds its answer takes. Any other slow work done inside a request takes slots that questions need.' },
            features: { cfg: { instances: 2, capacity: 8, serviceMs: 20, serviceCv: 0.3, queueLimit: 128 } },
            index: { cfg: { capacity: 32, serviceMs: 40, serviceCv: 0.4, queueLimit: 128 } },
            search: { kind: 'service', cfg: { capacity: 32, serviceMs: 20, serviceCv: 0.4, queueLimit: 128 } },
            ranker: { cfg: { instances: 2, capacity: 8, serviceMs: 150, serviceCv: 0.3, queueLimit: 64 } },
            app2: { cfg: { instances: 8, capacity: 24, serviceMs: 5800, serviceCv: 0.2, queueLimit: 32 }, fullWhy: 'Each answer holds a GPU slot for about 6 seconds while its tokens are generated. Longer answers, or more of them, fill the fleet.' },
            queue: { cfg: { queueLimit: 5000 } },
            worker: { cfg: { instances: 12, capacity: 24, serviceMs: 4000, serviceCv: 0.3, queueLimit: 64 }, fullWhy: 'A document holds a worker for about 4 seconds. The queue absorbs a bulk import and the workers work through it at their own pace.' }
          },
          needWhy: {
            features: 'Questions and chunks have to be embedded, with the same model, before a vector search can compare them.',
            index: 'Without vector search nothing finds the chunks that match the question in meaning, and every new chunk has to be written there.',
            search: 'Embeddings miss exact terms such as error codes. Keyword search finds them, and new chunks have to reach it too.',
            ranker: 'Without a reranker either the prompt carries every retrieved chunk, which costs time and money and buries the facts in the middle, or the best ones are cut.',
            app2: 'Retrieval returns chunks, not an answer. Something has to write it.',
            worker: 'Something has to chunk and embed each changed document. Until then the indexes serve the old text.'
          },
          bad: {
            'client>app2': 'Clients never call the model directly: it must be given the retrieved chunks.',
            'client>index': 'Clients never query the index directly: the question has to be embedded first.',
            'client>queue': 'Documents are uploaded to the RAG service, which checks them before they go on the queue.',
            'features>index': 'The embedding model returns a vector to the RAG service, which runs both searches and merges them.',
            'index>ranker': 'Results from both searches are merged before the reranker sees them, so the RAG service calls it.',
            'ranker>app2': 'The RAG service builds the prompt from the reranked chunks and the question, then calls the model.',
            'queue>index': 'A queue holds document changes. Something has to chunk and embed them: draw the workers between the two.',
            'worker>app2': 'Ingestion only chunks, embeds and indexes. The generator is only called to answer questions.'
          },
          traps: [
            { name: 'vector search only: no keyword index', drop: ['search'] },
            { name: 'no reranker: every retrieved chunk goes into the prompt', drop: ['ranker'] },
            { name: 'documents chunked and embedded inside the upload request', drop: ['queue'], wire: [['app', 'worker']] },
            { name: 'ingestion queue that nothing reads', drop: ['worker'] },
            { name: 'new chunks never reach the keyword index', cut: [['worker', 'search']] },
            { name: 'no load balancer in front of the RAG service', drop: ['lb'], wire: [['client', 'app']] }
          ]
        } }
    ] }
  });

  T({
    id: '5.9', mod: '5', title: 'ML pipeline orchestration', tag: 'DAGs, retries, re-runs that are safe',
    analogy: 'A recipe card for a kitchen brigade. The card says which steps wait for which; the head chef starts each step when its inputs are ready, has a failed one redone, and knows what is finished. So every step must be safe to redo: "top the stock up to two litres", not "add a litre".',
    points: [
      'A pipeline is a directed acyclic graph of tasks. The orchestrator decides order, retries and timeouts and records the state of every run. It does not care what happens inside a task.',
      'A task must give the same outcome each time it is re-run for the same interval, because the orchestrator will re-run it. Overwrite a partition or upsert; never append blindly, never read "the latest data", never call now().',
      'Give every task its data interval as a parameter. Backfilling last month is then the same graph run over past dates, and a re-run after a bug fix replaces exactly the partitions it should. Airflow 3 does not catch up by default: a new Dag with a past start date gets one run for the latest tick, and earlier dates need an explicit backfill.',
      'Step caching reuses a step\'s output when its inputs and parameters have not changed, so a failure in step 7 does not repeat the six expensive steps before it.',
      'ML pipelines add gates: validate the data before training, and validate the model (its quality against the current one, and that it is safe to serve) before promotion. Without them a pipeline ships a bad model on schedule.'
    ],
    pitfall: 'A task that appends its output and is retried after a timeout. The first attempt had in fact finished writing, so the table now holds every row twice, and nothing reports a failure.',
    say: 'Each step is keyed by the data interval and overwrites its own partition, so retries and backfills are safe. Data validation gates training, model validation gates promotion, and steps whose inputs have not changed are served from cache.',
    refs: [
      ['airflow-dags', 'What the orchestrator owns — “it is merely concerned with how to execute them - the order to run them in, how many times to retry them, if they have timeouts, and so on.”'],
      ['airflow-best-practices', 'Re-runs must agree — “Airflow can retry a task if it fails. Thus, the tasks should produce the same outcome on every re-run.”'],
      ['airflow-best-practices', 'Upsert, do not insert — “Do not use INSERT during a task re-run, an INSERT statement might lead to duplicate rows in your database. Replace it with UPSERT.”'],
      ['airflow-best-practices', 'Never read "the latest" — “Read and write in a specific partition. Never read the latest available data in a task. Someone may update the input data between re-runs, which results in different outputs.”'],
      ['airflow-backfill', 'Backfill — “Backfill is when you create runs for past dates of a Dag.”'],
      ['kfp-caching', 'Step caching — “KFP will reuse the component\'s outputs if the component is executed again with the same inputs and parameters (and the output is still available).”'],
      ['gcp-mlops-cd', 'The data gate — “Data validation: This step is required before model training to decide whether you should retrain the model or stop the execution of the pipeline.”'],
      ['tfx-paper', 'Why both gates — “model validation must be coupled with data validation in order to detect corrupted training data and thus prevent bad (yet, validated) models from reaching production.”'],
      ['wide-deep', 'Checks before serving — “Before loading the models into the model servers, a dry run of the model is done to make sure that it does not cause problems in serving live traffic.”']
    ],
    cards: [
      ['What does an orchestrator do, and what does it leave to the tasks?', 'It runs a graph of tasks in dependency order, on a schedule or a trigger, with retries and timeouts, and records the state of every run. What a task computes is the task\'s business; the orchestrator only knows whether it succeeded.'],
      ['What makes a pipeline task safe to retry and to backfill?', 'It produces the same outcome on every re-run for the same data interval: it reads a specific partition, not "the latest data", and overwrites or upserts its output instead of appending. A retry or a backfill then replaces data instead of duplicating it.'],
      ['Which gates does an ML pipeline add to an ordinary data pipeline?', 'Data validation before training (schema and distribution checks that can stop the run), and model validation before promotion (quality compared with the current model, plus a check that it loads and serves safely).']
    ],
    quiz: [
      ['A daily task runs INSERT INTO features SELECT … for yesterday. It times out just after the INSERT commits, the orchestrator retries it, and the retry succeeds. What is in the table, and what is the documented fix?', ['Yesterday\'s rows twice; upsert, or overwrite the partition', 'Yesterday\'s rows once; a failed attempt is rolled back for you', 'Nothing for yesterday; the retry is skipped as a duplicate', 'Yesterday\'s rows twice; set the task\'s retry count to zero'], 'The orchestrator only knows the first attempt did not report success. If the work is not safe to repeat, a retry duplicates it. Turning retries off just trades duplicates for missing days.', ['airflow-best-practices']],
      ['A task computes "revenue for the run date" but reads whatever day now() returns. The Dag was first deployed on 10 June. On 15 June you backfill all of May, and the backfill finishes that afternoon. What do you get?', ['Thirty-one copies of 15 June\'s revenue, filed under May dates', 'Correct May figures, because the scheduler supplies the date', 'An error, because a backfill refuses tasks that call now()', 'Nothing, because a backfill skips dates before the deploy date'], 'Each backfilled run asks the clock instead of its own data interval, so all 31 read the same day. A task that is not limited to its interval cannot be caught up or backfilled.', ['airflow-best-practices', 'airflow-dag-runs']],
      ['A linear pipeline has eight steps, and preprocessing (step 2) takes three hours. Step 7 fails on a typo in its own code. With step caching on, what runs again after the fix?', ['Steps 7 and 8; the outputs of steps 1 to 6 come from the cache', 'All eight steps, because a pipeline run is all or nothing', 'Only step 7; later steps keep their outputs from the failed run', 'Steps 2 to 8, because preprocessing output is never cached'], 'A step whose inputs and parameters match an earlier execution is served from cache. Step 7 changed, so it runs, and so does everything that depends on its output.', ['kfp-caching']],
      ['An upstream team changes a column from dollars to cents. The nightly pipeline retrains without complaint and the model is deployed. Which gate would have stopped the run before a model was trained?', ['Data validation: schema and distribution checks on input', 'Model validation against the model now in production', 'Unit tests on the feature transformation code, run in CI', 'A canary rollout with alarms on errors and latency'], 'Nothing in the code changed and nothing crashed; the data did. A schema and distribution check on the incoming data is what notices a value that is suddenly a hundred times larger, before a model is trained on it. Unit tests pass because the code is unchanged, and model validation or a canary only act once training has run.', ['gcp-mlops-cd', 'tfx-paper']],
      ['In Airflow 3.x you deploy a daily Dag whose start date is 30 days ago, with default settings. What does the scheduler create?', ['One run for the most recent tick; earlier days need a backfill', 'Thirty runs, one for each day missed since the start date', 'No runs at all until the next midnight tick has passed', 'Thirty runs, but only after the first scheduled run succeeds'], 'Catchup is off by default in Airflow 3, so the scheduler skips the past ticks and creates only the latest one, which can start at once. Runs for earlier dates are a separate, explicit backfill. Either way it only makes sense for tasks that are limited to their own interval.', ['airflow-dag-runs', 'airflow-backfill']]
    ],
    explain: ['Explain how you would orchestrate a daily ML training pipeline so that failures and re-runs are safe.', ['A DAG of tasks; the orchestrator handles order, retries and state', 'Same outcome on every re-run: overwrite or upsert, never append', 'Parameterise by data interval, so that backfills work', 'Cache step outputs when inputs are unchanged', 'Data validation before training; model validation before promotion']],
    duck: ['The job failed halfway through. Why can\'t you just run it again?', 'What has "the same answer every time you run it" got to do with machine learning?'],
    lab: { type: 'sort', brief: 'Is this safe when the task is re-run?', buckets: ['Safe to re-run', 'Not safe to re-run'], items: [
      ['Overwrite the partition for the run\'s date', 0], ['INSERT the day\'s rows into a table', 1], ['Read "whatever is newest" from the input bucket', 1], ['UPSERT keyed by user ID and date', 0],
      ['Use now() to choose which day to process', 1], ['Read the input partition named by the data interval', 0], ['Send the "model retrained" email from inside the training task', 1]
    ] }
  });

  T({
    id: '5.10', mod: '5', title: 'A/B testing and experimentation', tag: 'Assignment, validity, guardrails',
    analogy: 'A clinical trial. Patients are assigned by lottery, the number of patients is fixed before it starts, and nobody stops the trial on the first afternoon the new drug looks good.',
    points: [
      'Assign users at random by hashing a stable user ID, so that the same user always sees the same variant. Anything other than chance that differs between the groups is a bug in the experiment.',
      'Check the experiment before reading it. An A/A test should show no difference. A sample ratio mismatch, where the split is not the one you configured, means the data is broken and the result cannot be trusted.',
      'Fix the sample size before starting. Looking repeatedly and stopping when the result seems significant inflates false positives. If you must look early, use a sequential design.',
      'Offline gains often fail to appear online, so only a live experiment proves a model. Watch guardrail metrics such as latency beside the target metric: at Bing, every 100 ms of speed was worth 0.6% of revenue.',
      'Layers let one request take part in many experiments at once. Interleaving compares two rankers inside one user\'s list and needs far less traffic. Novelty and interference between users bias a plain A/B test.'
    ],
    pitfall: 'Shipping on an offline metric. A model with a better offline score can lose the live test because it is slower, or because the offline metric was never what users cared about.',
    say: 'Users are bucketed by a hash of user ID into control and treatment, with the sample size and run length fixed in advance. I check for a sample ratio mismatch first, then read the target metric beside guardrails for latency and errors.',
    refs: [
      ['kohavi-survey-2009', 'Consistent assignment — “It is important that the user receive a consistent experience throughout the experiment, and this is commonly achieved through randomization based on user IDs stored in cookies.”'],
      ['kohavi-survey-2009', 'The A/A test — “test the experimentation system (the Null hypothesis should be rejected about 5% of the time when a 95% confidence level is used).”'],
      ['fabijan-srm', 'Sample ratio mismatch — “Sample Ratio Mismatch in most cases completely invalidates experiment results.”'],
      ['evan-miller-peeking', 'Peeking — “Repeated significance testing always increases the rate of false positives”'],
      ['youtube-dnn-recs', 'Offline is not online — “live A/B results are not always correlated with offline experiments.”'],
      ['kohavi-rules-of-thumb', 'Speed is a metric — “The results of this controlled experiment showed that every 100msec speedup improves revenue by 0.6%.”'],
      ['dmitriev-dirty-dozen', 'Guardrails — “We call these metrics Guardrail metrics. For instance, on a web site like Bing or MSN, Page Load Time (PLT) is usually a guardrail metric.”'],
      ['tang-overlapping-experiments', 'Layers — “Each query here would be in N experiments, where N equals the number of layers.”'],
      ['chapelle-interleaving', 'Interleaving — “absolute metrics typically need orders of magnitude more data to confidently detect any difference”'],
      ['saveski-network-effects', 'Interference — “Violations of SUTVA, common in features that exhibit network effects, result in inaccurate estimates of the causal effect of treatment.”']
    ],
    cards: [
      ['How are users assigned in an A/B test, and why that way?', 'By a hash of a stable user ID into buckets, so that assignment is random across users but the same user always gets the same variant. Random assignment makes the groups comparable; consistency keeps the experience coherent and the measurements clean.'],
      ['What is a sample ratio mismatch, and what do you do about it?', 'The observed split between variants differs from the configured one (say 50.2/49.8 over 1.6 million users when 50/50 was intended). It signals a bug in assignment or logging and usually invalidates the results, so find the cause before reading any metric.'],
      ['Why is "stop as soon as it is significant" wrong?', 'Each look at the data is another chance for noise to cross the threshold, so repeated checks push the false-positive rate well above the nominal 5%. Fix the sample size in advance, or use a sequential design that accounts for the looks.']
    ],
    quiz: [
      ['An experiment configured 50/50 ends with 821,588 users in control and 815,482 in treatment. Treatment shows +2% revenue at p = 0.01. What should you conclude?', ['Nothing yet: the split itself is off, so the results are suspect', 'Ship it: the lift is significant and the split is almost even', 'Rerun it at 90/10, to reduce the risk carried by the change', 'Ship to the larger group only, since it has more data behind it'], '50.2/49.8 looks even, but at this size the chance of it arising from a true 50/50 split is under 1 in 500,000. Something is dropping or misassigning users, and whatever it is can also produce a fake lift.', ['fabijan-srm']],
      ['A team checks the dashboard every morning and stops the test on the first day it reads "95% significant". What is the effect?', ['The false-positive rate is far above the 5% they believe they have', 'The test ends sooner, with exactly the same error rates', 'False negatives rise, while false positives stay at 5%', 'Nothing, provided each check uses all the data collected so far'], 'Every extra look is another chance for noise to cross the line, and stopping at the first crossing keeps exactly those accidents. Decide the sample size beforehand and read the result once.', ['evan-miller-peeking']],
      ['A new ranking model improves an offline metric by 3% and adds 100 ms to page load. Before the A/B test, what do Bing\'s published results suggest about the latency alone?', ['It may cost about 0.6% of revenue, cancelling a small gain', 'It has no measurable effect below about one second of delay', 'It may cost about 0.06% of revenue, too small to matter here', 'It may cost about 6% of revenue, more than any ranking gain'], 'Bing measured every 100 ms of speed-up as worth 0.6% of revenue, which is why latency is treated as a guardrail in experiments. A better model that is slower can be a net loss.', ['kohavi-rules-of-thumb', 'dmitriev-dirty-dozen']],
      ['You want to compare two search rankers but have little traffic. Which method detects a preference with far fewer queries, and why?', ['Interleaving: each user sees both rankers mixed together', 'A longer A/B test: more days always shrink the variance enough', 'An A/A test: it removes the noise between the two groups', 'A 90/10 split: the smaller group reaches significance sooner'], 'An A/B test compares different users, so differences between people drown small effects. Interleaving shows one user a list mixed from both rankers and counts which ranker\'s results get the clicks, removing that noise.', ['chapelle-interleaving', 'hi-ml-evaluation']],
      ['A social app tests a feature that makes treated users send more messages. Their friends in the control group receive those messages and become more active too. Why does the test mislead?', ['Interference: the treatment also changes the control group', 'Novelty: users click on anything new at first', 'Sample ratio mismatch: the friend graph skews the user split', 'Peeking: the messages are counted before the test has ended'], 'An A/B test assumes that treating one user does not affect another. Here the control group is lifted by the treatment, so the measured gap understates the true effect. Randomising whole clusters of connected users is the usual answer.', ['saveski-network-effects']]
    ],
    explain: ['Explain how you would run an online experiment to decide whether to ship a new model.', ['Random, consistent assignment by hashing a user ID', 'Validate the experiment: A/A test and sample ratio mismatch', 'Fix the sample size in advance; do not stop on the first significant look', 'Offline gains do not guarantee online gains; guardrails such as latency', 'Layers, interleaving, novelty and interference']],
    duck: ['The new model scores higher on the test set. Why not just ship it?', 'It looked like a clear win on day two. Why keep the test running?'],
    lab: { type: 'pick', brief: 'Pick the four checks to make before trusting an A/B result.', want: 4, options: [
      ['Is the user split the one that was configured?', true, 'A sample ratio mismatch means broken assignment or logging, and usually invalidates everything.'],
      ['Was the sample size fixed before the test began?', true, 'Stopping when it looks good inflates false positives.'],
      ['Did guardrail metrics such as latency and errors hold?', true, 'A win on the target metric can hide harm elsewhere.'],
      ['Has it run long enough for the novelty effect to fade?', true, 'People click on anything new at first; that "newness" bias is not a lasting gain.'],
      ['Is the offline metric better as well?', false, 'Offline and live results often disagree, and the live result is the one that counts.'],
      ['Did the treatment group end up with more users?', false, 'Unequal groups are a warning sign, not a strength.'],
      ['Is p below 0.05 on at least one of the 40 metrics tracked?', false, 'With 40 metrics, about two cross 0.05 by chance alone.'],
      ['Was the result already significant on the first day?', false, 'An early look is the least reliable reading of all.']
    ] }
  });

  T({
    id: '5.11', mod: '5', title: 'Data pipelines', tag: 'Ingestion, validation, features at scale',
    analogy: 'The goods-in dock of a food factory. Every delivery is checked against the order before it reaches the line: right product, right weight, in date. A bad pallet is far cheaper to stop at the dock than to recall from the shelves.',
    points: [
      'Ingest through a durable log. Producers append events and never wait for consumers; each consumer keeps its own offset and can rewind to replay, which is how a bug fix or a new feature is recomputed.',
      'Delivery is at least once by default, so a consumer will see duplicates. Make its writes idempotent (an upsert on a key) or deduplicate on an event ID.',
      'Validate data against a schema before it trains anything: expected columns, types, ranges and categories. Compare distributions between training and serving (skew) and between consecutive days (drift), and alert on both.',
      'Event time is when something happened; processing time is when the pipeline saw it. Events arrive late and out of order, so windows are defined on event time, and a watermark estimates when a window is complete.',
      'Compute each feature with one piece of logic for both the batch backfill and the live stream. Different code paths for training and serving data are the most common cause of skew.'
    ],
    pitfall: 'Trusting model metrics to catch bad data. Models tolerate noise, so a broken feature costs a little accuracy on one slice while the overall number looks fine, and the bad predictions become part of tomorrow\'s training data.',
    say: 'Events land in a log with at-least-once delivery, so consumers are idempotent. A schema check with skew and drift alerts sits in front of training, windows use event time with a watermark, and the same feature code runs for backfill and for streaming.',
    refs: [
      ['kafka-intro', 'Decoupling — “producers and consumers are fully decoupled and agnostic of each other, which is a key design element to achieve the high scalability that Kafka is known for. For example, producers never need to wait for consumers.”'],
      ['kafka-design', 'Replay — “if the consumer code has a bug and is discovered after some messages are consumed, the consumer can re-consume those messages once the bug is fixed.”'],
      ['kafka-design', 'Duplicates are the default — “Kafka guarantees at-least-once delivery by default”'],
      ['breck-data-validation', 'A schema for data — “a fundamental piece of our solution is the familiar concept of a data schema, which codifies the expectations for correct data.”'],
      ['breck-data-validation', 'What goes wrong most often — “the most common anomalies are new feature columns, unexpected string values, and missing feature columns.”'],
      ['tfdv-guide', 'Skew — “Distribution skew occurs when the distribution of feature values for training data is significantly different from serving data.”'],
      ['breck-data-validation', 'Model metrics miss it — “errors may result in a small drop in model quality, one that can be easily missed if the data errors affect the model only on specific slices of the data but the aggregate model metrics still look okay.”'],
      ['dataflow-model', 'Two clocks — “Event Time, which is the time at which the event itself actually occurred”'],
      ['dataflow-model', 'Late data — “They are sometimes too fast, meaning there may be late data that arrives behind the watermark.”'],
      ['breck-data-validation', 'Where skew comes from — “the most common is different code paths used for generation of training and serving data.”']
    ],
    cards: [
      ['Why put a log such as Kafka between event producers and the pipelines that consume them?', 'Producers append and never wait for consumers, so a slow or broken consumer does not block them. Events are retained, and each consumer keeps its own offset, so it can rewind and reprocess after a bug fix or to build a new feature.'],
      ['What does data validation check before training?', 'The schema: expected columns, types, value ranges and categories. Then distributions: training against serving data (skew), and each day against the one before (drift). The most common anomalies are new columns, unexpected string values and missing columns.'],
      ['Event time vs processing time, and why it matters.', 'Event time is when the thing happened; processing time is when the pipeline saw it. Events from phones and retries arrive late and out of order, so a feature such as "clicks in the last hour" must window on event time, with a watermark to estimate when the window is complete.']
    ],
    quiz: [
      ['A consumer reads click events from Kafka with default settings and increments a database counter for each. It crashes after incrementing but before committing its offset. What happens on restart?', ['The events are delivered again and counted twice', 'The events are skipped, since they were processed', 'The consumer resumes from the newest event in the topic', 'The broker spots the duplicates and drops them'], 'The default is at-least-once: nothing is lost, and anything not yet committed is delivered again. An increment is not safe to repeat. Writing "count for event ID X" as an upsert, or deduplicating on the event ID, is.', ['kafka-design']],
      ['A refactor makes one country\'s app send -1 for a numeric feature. The model keeps serving, a little worse for that country. What is designed to catch this before the next training run?', ['Schema and distribution checks on the incoming data', 'The aggregate accuracy metric on the validation set', 'The serving latency alarm on the model endpoint', 'A retry policy on the feature computation task'], 'Nothing crashes, and the overall metric barely moves because only one slice is affected. A check that the feature\'s values stay in their expected range, and that today\'s distribution resembles yesterday\'s, sees it at once.', ['breck-data-validation', 'tfdv-guide']],
      ['A "clicks in the last hour" feature is windowed on processing time. A phone is offline from 14:10 to 15:20, then uploads 30 clicks made at 14:30. Which hourly window counts them?', ['15:00–16:00, when they arrived', '14:00–15:00, when they happened', 'Both, since the upload spans them', 'Neither, since late events are dropped'], 'Processing time is the pipeline\'s clock, so the clicks land in the hour they were received. Windowing on event time puts them at 14:30, at the cost of deciding how long to wait for stragglers, which is what a watermark is for.', ['dataflow-model']],
      ['A streaming job computes a feature for serving and a nightly batch job computes "the same" feature for training. A year later they disagree on 3% of rows. What does Google\'s data validation paper name as the most common cause of this kind of skew?', ['Different code paths for training and serving data', 'Clock drift between the streaming and batch clusters', 'Floating-point differences between the two engines', 'Log compaction deleting some of the older events'], 'Two implementations exist because offline generation and online serving have very different latency and throughput needs, and two implementations drift apart. Reusing one definition, or logging the served features and training on those, removes the second path.', ['breck-data-validation', 'rules-of-ml']],
      ['A bug in a feature job is fixed on Friday; it had been writing wrong values since Monday. The events are in Kafka with seven days of retention, and the job writes each value with an upsert keyed on entity and hour. How do you repair the feature?', ['Rewind the consumer to Monday\'s offset and reprocess', 'Ask every producer to send Monday\'s events again', 'Nothing can be done: consumed events are deleted', 'Restore the feature store from Sunday\'s backup'], 'A log keeps events after they are read, and the consumer controls its own position. Rewinding and reprocessing is the intended repair, and it is safe here because the job\'s writes are upserts; a job that incremented counters would count everything twice.', ['kafka-design', 'kafka-intro']]
    ],
    explain: ['Explain how you would build a data pipeline that feeds features to an ML model reliably.', ['A durable log decouples producers from consumers and allows replay', 'At-least-once delivery, so consumers must be idempotent', 'Schema validation plus skew and drift checks before training', 'Event time vs processing time; late data and watermarks', 'One feature definition for batch and for streaming']],
    duck: ['The model still works with the bad data. So where is the harm?', 'Something happened at two o\'clock and reached us at three. Which hour does it belong to?'],
    lab: { type: 'seq', parts: [
      { type: 'sort', brief: 'What deals with this?', buckets: ['Schema validation', 'Skew or drift check', 'Idempotent consumer', 'Event-time windowing'], items: [
        ['A column that used to hold integers now arrives as text', 0], ['The same click event is delivered twice after a restart', 2], ['A feature averages 40% higher in serving than in training', 1], ['An upload from a phone that was offline for an hour', 3],
        ['A new value "UNKNOWN_7" appears in the country field', 0], ['Today\'s distribution of a feature is far from yesterday\'s', 1], ['A producer retries and writes the same message again', 2]
      ] },
      { type: 'diagram', brief: 'Draw the ingestion pipeline for 50,000 events a second: appended to a durable, partitioned log that two jobs read at their own pace, one keeping the online feature store fresh, the other validating every event before it lands in the warehouse that training reads. About 2% of events are malformed.',
        labels: { lb: 'Load balancer', app: 'Event collector API', stream: 'Event log (partitioned, keyed by user)', worker: 'Streaming feature job', features: 'Online feature store', app2: 'Validation and load job', warehouse: 'Warehouse (training data)', db2: 'Quarantine (rejected events)' },
        required: ['client', 'lb', 'app', 'stream', 'worker', 'features', 'app2', 'warehouse', 'db2'],
        edges: [['client', 'lb'], ['lb', 'app'], ['app', 'stream'], ['stream', 'worker'], ['worker', 'features'], ['stream', 'app2'], ['app2', 'warehouse'], ['app2', 'db2']],
        layout: { client: [10, 160], lb: [165, 160], app: [320, 160], stream: [480, 160], worker: [630, 20], features: [630, 160], app2: [480, 320], warehouse: [630, 320], db2: [320, 320] },
        why: {
          lb: 'Spreads incoming event batches over the collector fleet.',
          app: 'Accepts each event, appends it to the log keyed by user, and answers. It never waits for anything that consumes the events.',
          stream: 'A durable, partitioned log. Events stay after they are read, and each job keeps its own offset, so one can fall behind or rewind to replay after a bug fix without affecting the other.',
          worker: 'Windows events on event time, computes features and upserts them by key, so an event delivered twice does not count twice. Malformed events are skipped.',
          features: 'The latest feature values, read by models at serving time.',
          app2: 'Checks every event against the schema (columns, types, ranges, categories), drops duplicates by event ID, loads the valid ones into the warehouse and sends the rest to quarantine.',
          warehouse: 'History for training and for the skew and drift checks. Only validated rows get here.',
          db2: 'Rejected events, kept with the reason, so that a broken producer is found and fixed instead of quietly training the next model.'
        },
        decoys: {
          queue: 'A work queue deletes each message once one consumer has handled it. Two jobs cannot each read every event, and nothing is left to replay.',
          cache: 'Nothing here is read twice: every event is appended once and read by each job once.'
        },
        sim: {
          load: '50,000 events a second, about 2% of them malformed (both assumptions), in a log with 48 partitions. The collector answers once the event is appended; the two jobs run behind it. A warehouse write takes about 40 ms.',
          scale: 100,
          goals: { errors: 1, p99: 50 },
          flows: [
            { label: 'Valid events', rps: 49000, needs: ['stream', 'worker', 'features', 'app2', 'warehouse'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'stream'], ['app', 'queue', { instead: 'stream' }], ['app', 'warehouse', { instead: ['stream', 'queue'] }], ['stream', 'worker'], ['stream', 'app2'], ['queue', 'worker'], ['queue', 'app2'], ['worker', 'features'], ['app2', 'warehouse']] },
            { label: 'Malformed events', rps: 1000, needs: ['stream', 'app2', 'db2'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'stream'], ['app', 'queue', { instead: 'stream' }], ['app', 'warehouse', { instead: ['stream', 'queue'] }], ['stream', 'worker'], ['stream', 'app2'], ['queue', 'worker'], ['queue', 'app2'], ['app2', 'db2'], ['app2', 'warehouse', { instead: 'db2' }]] }
          ],
          parts: {
            lb: { cfg: { capacity: 512, serviceMs: 0.5, queueLimit: 1024 } },
            app: { cfg: { instances: 8, capacity: 2, serviceMs: 5, serviceCv: 0.5, queueLimit: 64 }, solo: { instances: 1 }, soloWhy: 'Nothing spreads the producers over the fleet, so every event lands on one server however many you run.', fullWhy: 'An event holds its slot until whatever the collector calls has answered. Appending to a log takes a millisecond; anything slower belongs behind the log.' },
            stream: { cfg: { capacity: 256, serviceMs: 1, serviceCv: 0.2, queueLimit: 20000, partitions: 48 } },
            worker: { cfg: { instances: 4, capacity: 16, serviceMs: 5, serviceCv: 0.5, queueLimit: 64 } },
            features: { cfg: { capacity: 64, serviceMs: 3, serviceCv: 0.4, queueLimit: 256 } },
            app2: { cfg: { instances: 4, capacity: 16, serviceMs: 5, serviceCv: 0.5, queueLimit: 64 } },
            warehouse: { cfg: { capacity: 64, serviceMs: 40, serviceCv: 0.5, queueLimit: 256, lockMs: 0 }, fullWhy: 'A warehouse is built for large scans and loads, not for answering each event while its producer waits.' },
            db2: { cfg: { capacity: 16, serviceMs: 10, serviceCv: 0.5, queueLimit: 64, lockMs: 0 } },
            queue: { cfg: { queueLimit: 20000 } }
          },
          needWhy: {
            stream: 'Events have to land in a durable log that keeps them after they are read. Without it producers wait on consumers, and there is nothing to replay when a job is fixed.',
            worker: 'Something has to read the log and turn events into feature values.',
            features: 'Models read their features here at serving time, so the feature job has to keep it current.',
            app2: 'Every event has to pass the schema check before it can train anything. Models tolerate bad data, so their metrics will not tell you.',
            warehouse: 'Training sets are built from the warehouse. Without the validated events there is nothing to train on.',
            db2: 'Rejected events have to be kept somewhere with the reason, or nobody finds out which producer is sending them.'
          },
          bad: {
            'client>stream': 'Producers send events to the collector API, which checks who is sending and sets the key before they are appended.',
            'client>warehouse': 'Producers never write to the warehouse.',
            'lb>stream': 'A load balancer spreads requests. It does not append to the log.',
            'stream>features': 'A log holds raw events. The feature job has to compute the features: draw it between the two.',
            'stream>warehouse': 'Nothing checks these events against the schema before they reach the training data: draw the validation job between the two.',
            'stream>db2': 'Deciding what to reject is the validation job\'s work, not the log\'s.',
            'app>features': 'The collector only appends. Computing features inside the request makes producers wait on consumers.',
            'worker>warehouse': 'The validation job owns what lands in the training data, so every row there has passed the same checks.'
          },
          traps: [
            { name: 'events written straight to the warehouse inside the request', drop: ['stream', 'worker', 'app2', 'db2'], wire: [['app', 'warehouse']] },
            { name: 'event log that nothing reads', drop: ['worker', 'app2'] },
            { name: 'a work queue instead of a log', drop: ['stream'], add: ['queue'], wire: [['app', 'queue'], ['queue', 'worker'], ['queue', 'app2']] },
            { name: 'no validation: the log is copied straight into the warehouse', drop: ['app2', 'db2'], wire: [['stream', 'warehouse']] },
            { name: 'no load balancer in front of the collector', drop: ['lb'], wire: [['client', 'app']] }
          ]
        } }
    ] }
  });

  T({
    id: '5.12', mod: '5', title: 'Monitoring ML systems', tag: 'Drift, degradation, feedback loops',
    analogy: 'A kitchen scale that slowly drifts. It still lights up and shows a number every time, so nobody suspects it. You only find out by putting a known weight on it now and then.',
    points: [
      'ML systems fail silently. A timeout or an error is visible; a model whose predictions have quietly got worse is not. Service metrics do not cover it.',
      'Watch the inputs. Skew compares a feature\'s distribution in production with the training data; drift compares production now with production before. Either can break a model that has not changed.',
      'Labels arrive late, sometimes by weeks. Until then watch proxies: the distribution of predictions, and whether predicted rates match observed rates once outcomes come in.',
      'Slice everything. An overall metric can improve by 1% while one country falls by 50%.',
      'Models go stale and they feed themselves. Know how fast quality decays without retraining, and remember that a model\'s output influences the data it is trained on next.'
    ],
    pitfall: 'Monitoring an ML service like any other service. Latency, error rate and CPU can all be green while the model recommends the same ten items to everyone.',
    say: 'Beside the usual service metrics I would monitor feature distributions against the training baseline, the distribution of predictions, and quality on labelled data as labels arrive, each sliced by segment, with retraining triggered by drift or by age.',
    refs: [
      ['rules-of-ml', 'Silent failure — “Rule #10: Watch for silent failures. This is a problem that occurs more for machine learning systems than for other kinds of systems.”'],
      ['huyen-distribution-shifts', 'Why it is silent — “Operational expectation violations are easier to detect, as they’re usually accompanied by an operational breakage such as a timeout, a 404 error on a webpage, an out of memory error, a segmentation fault, etc.”'],
      ['vertex-model-monitoring', 'Skew and drift — “For skew detection, the baseline is the statistical distribution of the feature\'s values in the training data. For drift detection, the baseline is the statistical distribution of the feature\'s values seen in production in the past.”'],
      ['ml-test-score', 'Labels are late — “it is not always possible to know the correct labels even shortly after serving time, making quality measurement difficult.”'],
      ['huyen-distribution-shifts', 'Watch predictions — “When ground truth labels are unavailable or too delayed to be useful, we can monitor other distributions of interest instead.”'],
      ['ml-test-score', 'Slices — “global accuracy improved by 1% but accuracy for one country dropped by 50%.”'],
      ['rules-of-ml', 'Staleness — “Rule #8: Know the freshness requirements of your system. How much does performance degrade if you have a model that is a day old? A week old? A quarter old?”'],
      ['sculley-ml-tech-debt', 'Feedback loops — “Direct Feedback Loops. A model may directly influence the selection of its own future training data.”'],
      ['sculley-ml-tech-debt', 'The model is the small part — “Only a small fraction of real-world ML systems is composed of the ML code”'],
      ['hi-ml-delivery', 'Interview relevance — “Describe how you would monitor your model in production and when you would retrain it.”']
    ],
    cards: [
      ['Why does an ML system need monitoring beyond latency and error rate?', 'Because it fails silently: the service answers quickly and without errors while the predictions get worse. You have to watch the data going in and the predictions coming out, not only the service around them.'],
      ['Skew vs drift.', 'Skew: a feature\'s distribution in production differs from the training data (baseline: training). Drift: its distribution in production changes over time (baseline: production in the past). Skew often points at a pipeline bug; drift often means the world moved.'],
      ['Labels arrive a month late. What do you monitor in the meantime?', 'Proxies that need no labels: the distributions of input features, and the distribution of predictions, which should be stable and should match the observed label rate once labels arrive. All of it sliced, because an average hides a broken segment.']
    ],
    quiz: [
      ['A credit model\'s endpoint shows 40 ms p99 latency and no errors all month, while default rates on the loans it approved are rising. Which statement fits?', ['A silent failure, which service metrics cannot detect', 'A capacity problem: the endpoint needs more replicas', 'Label delay: default rates say nothing until loans mature', 'Normal variance: a healthy endpoint means a healthy model'], 'The service is healthy and the model is not. Nothing breaks when predictions degrade, which is why prediction quality, input distributions and output distributions need their own monitoring.', ['rules-of-ml', 'huyen-distribution-shifts']],
      ['Loan outcomes are known only after 90 days. Which signal can warn within a day that something is wrong with the model\'s inputs or behaviour?', ['A shift in the distribution of its predictions', 'Its accuracy over the last 24 hours of traffic', 'Its training loss from the most recent run', 'The number of features in its input schema'], 'Accuracy needs labels that do not exist yet. Predictions are available immediately, are low-dimensional and easy to test for a shift, and a sudden change in the approval rate says something moved even before anyone knows what.', ['huyen-distribution-shifts', 'vertex-model-monitoring']],
      ['Global accuracy rose by 1% after a release. A week later one country\'s support queue is overflowing. What does the ML Test Score say would have shown it?', ['Metrics sliced by segment, for example by country', 'A larger validation set, to narrow the confidence interval', 'A longer canary period, to gather more global data', 'A stricter global accuracy threshold for release'], 'A global summary can improve while a slice collapses. More data and stricter global thresholds sharpen the average and still hide the segment.', ['ml-test-score', 'sculley-ml-tech-debt']],
      ['A monitoring system compares a feature\'s production values with (1) the training data and (2) production values from last week. What does each comparison detect?', ['(1) training-serving skew; (2) drift over time', '(1) drift over time; (2) training-serving skew', '(1) label leakage; (2) concept drift', '(1) schema errors; (2) feedback loops'], 'The baseline is the difference. Against training data you are asking "is production what the model was trained on?"; against past production, "has production changed?".', ['vertex-model-monitoring', 'tfdv-guide']],
      ['A fraud model blocks the transactions it scores as risky. A blocked transaction never gets a fraud or not-fraud outcome, and the model is retrained on the outcomes that exist. What is the danger?', ['A feedback loop: the model shapes its own training data', 'Training-serving skew: blocked rows use other feature code', 'Staleness: the model is being retrained too rarely', 'Overfitting: the model has too many parameters'], 'The model\'s decisions select which examples ever get a label, so the next model learns only from cases the last one let through. Its mistakes on blocked transactions can never be corrected from the data.', ['sculley-ml-tech-debt', 'huyen-distribution-shifts']]
    ],
    explain: ['Explain how you would monitor a model in production and decide when to retrain it.', ['ML fails silently: service metrics are not enough', 'Inputs: skew against training, drift over time', 'Labels are delayed, so watch the prediction distribution as a proxy', 'Slice the metrics so that a segment cannot hide in the average', 'Staleness and feedback loops; retrain on drift or on a schedule']],
    duck: ['The service is up and fast. How can the model be "broken"?', 'You will not know the right answers for a month. What can you watch until then?'],
    lab: { type: 'seq', parts: [
      { type: 'sort', brief: 'What kind of problem is this?', buckets: ['Training-serving skew', 'Drift', 'Feedback loop', 'Ordinary service fault'], items: [
        ['Serving fills a missing value with 0; training used the mean', 0], ['A new competitor changes what customers buy', 1], ['The recommender only learns from items it chose to show', 2], ['The model server runs out of memory and restarts', 3],
        ['The app starts sending a distance in feet; training data was in metres', 0], ['Shopping patterns shift every December', 1], ['p99 latency doubles after a dependency upgrade', 3]
      ] },
      { type: 'diagram', brief: 'Draw a model service that can be monitored beyond latency and errors: 5,000 predictions a second, each logged with its features off the request path, and 500 outcomes a second that arrive days or weeks later and are joined to the predictions they belong to.',
        labels: { lb: 'Load balancer', app: 'Prediction service', features: 'Online feature store', ranker: 'Model server', queue: 'Prediction log', worker: 'Monitoring job', db: 'Monitoring store (distributions by slice)', warehouse: 'Warehouse (predictions joined to labels)', app2: 'Outcome collector' },
        required: ['client', 'lb', 'app', 'features', 'ranker', 'queue', 'worker', 'db', 'warehouse', 'app2'],
        edges: [['client', 'lb'], ['lb', 'app'], ['app', 'features'], ['app', 'ranker'], ['app', 'queue'], ['lb', 'app2'], ['app2', 'queue'], ['queue', 'worker'], ['worker', 'db'], ['worker', 'warehouse']],
        layout: { client: [10, 150], lb: [165, 150], app: [320, 70], features: [480, 10], ranker: [630, 10], app2: [320, 230], queue: [480, 160], worker: [480, 320], db: [630, 230], warehouse: [630, 370] },
        why: {
          lb: 'Spreads prediction requests over the prediction service fleet, and outcome reports to the outcome collector.',
          app: 'Reads the features, asks the model, answers, and puts the features, the prediction and a request ID on the log without waiting for anything that reads it.',
          features: 'The feature values the model sees at serving time. These, not the training copies, are what the monitoring job has to compare with the training data.',
          ranker: 'Serves the model. Its latency and error rate can be perfect while its predictions get worse, which is why it is not the only thing watched.',
          queue: 'Holds what was served, so that logging never slows a prediction, and holds the outcomes as they come in.',
          worker: 'Compares feature distributions with the training baseline (skew) and with last week (drift), tracks the distribution of predictions, and once outcomes arrive joins them to their predictions by request ID to measure quality. Everything by slice, such as country.',
          db: 'Distributions and quality metrics per slice over time, with the training baseline, so an alert can fire when one segment moves even if the average does not.',
          warehouse: 'Every served example with its features and, later, its label: the data for measuring quality and for the next training run.',
          app2: 'Receives outcomes, such as whether a loan was repaid, days or weeks after the prediction, and puts them on the log.'
        },
        decoys: {
          cache: 'Every prediction is made from one request\'s own features. Nothing in this brief is read twice.',
          search: 'Nothing here is looked up by text. Outcomes are joined to their predictions by request ID.'
        },
        sim: {
          load: '5,000 predictions a second and 500 outcomes a second, arriving days or weeks after their predictions (both assumptions). A prediction takes about 25 ms. A row written to the warehouse takes about 80 ms.',
          scale: 10,
          goals: { errors: 1, p99: 100 },
          flows: [
            { label: 'Predictions', rps: 5000, needs: ['features', 'ranker', 'worker', 'db', 'warehouse'],
              hops: [['client', 'lb'], ['client', 'app', { instead: 'lb' }], ['lb', 'app'], ['app', 'features'], ['app', 'ranker'], ['app', 'queue'], ['app', 'worker', { instead: 'queue' }], ['queue', 'worker'], ['worker', 'db'], ['worker', 'warehouse']] },
            { label: 'Outcomes (labels)', rps: 500, needs: ['app2', 'worker', 'db', 'warehouse'],
              hops: [['client', 'lb'], ['client', 'app2', { instead: 'lb' }], ['lb', 'app2'], ['app2', 'queue'], ['app2', 'worker', { instead: 'queue' }], ['queue', 'worker'], ['worker', 'db'], ['worker', 'warehouse']] }
          ],
          parts: {
            lb: { cfg: { capacity: 512, serviceMs: 0.5, queueLimit: 1024 } },
            app: { cfg: { instances: 8, capacity: 4, serviceMs: 3, serviceCv: 0.5, queueLimit: 64 }, solo: { instances: 1 }, soloWhy: 'Nothing spreads the requests over the fleet, so they all reach one server however many you run.', fullWhy: 'A prediction holds its slot until everything it called has answered. Logging that waits for the monitoring job or the warehouse makes every prediction that slow.' },
            features: { cfg: { capacity: 64, serviceMs: 3, serviceCv: 0.4, queueLimit: 256 } },
            ranker: { cfg: { instances: 4, capacity: 8, serviceMs: 20, serviceCv: 0.4, queueLimit: 64 } },
            queue: { cfg: { queueLimit: 20000 } },
            worker: { cfg: { instances: 8, capacity: 8, serviceMs: 5, serviceCv: 0.5, queueLimit: 64 } },
            db: { cfg: { capacity: 32, serviceMs: 5, serviceCv: 0.5, queueLimit: 128, lockMs: 0 } },
            warehouse: { cfg: { capacity: 64, serviceMs: 80, serviceCv: 0.5, queueLimit: 256, lockMs: 0 } },
            app2: { cfg: { instances: 4, capacity: 4, serviceMs: 3, serviceCv: 0.5, queueLimit: 64 } }
          },
          needWhy: {
            features: 'The model needs its features at serving time.',
            ranker: 'Nothing makes the prediction.',
            worker: 'Something has to read the log and compute the distributions. A log nobody reads is a silent failure of its own.',
            db: 'Distributions and quality have to be kept by slice over time, or there is no baseline to alert against and a broken segment hides in the average.',
            warehouse: 'Quality can only be measured once labels are joined to the predictions and features that were served, and the next training run needs the same rows.',
            app2: 'Labels arrive days or weeks later. Without them nobody can tell whether predicted rates match observed rates.'
          },
          bad: {
            'client>queue': 'Callers never write to the log. The prediction service logs exactly what it served.',
            'client>ranker': 'Callers go through the prediction service, which reads the features first.',
            'ranker>queue': 'The prediction service logs the features and the prediction together with the request ID, so that the outcome can be joined later.',
            'app>warehouse': 'A warehouse write takes far longer than the prediction. Put the log between the two and let the monitoring job write it.',
            'app>db': 'Distributions are computed by the monitoring job from the log, not by every prediction request.',
            'app2>warehouse': 'Outcomes go on the log, and the monitoring job joins them to their predictions before anything is written.',
            'queue>db': 'A log holds records. Something has to compute the distributions: draw the monitoring job between the two.',
            'queue>warehouse': 'A log holds records. Something has to join outcomes to predictions: draw the monitoring job between the two.'
          },
          traps: [
            { name: 'service metrics only: predictions are never logged', drop: ['queue', 'worker', 'db', 'warehouse'] },
            { name: 'monitoring job called inside the prediction request', drop: ['queue'], wire: [['app', 'worker'], ['app2', 'worker']] },
            { name: 'prediction log that nothing reads', drop: ['worker'] },
            { name: 'labels never collected or joined to the predictions', drop: ['app2'] },
            { name: 'no monitoring store: nothing kept by slice', drop: ['db'] },
            { name: 'no load balancer in front of the prediction service', drop: ['lb'], wire: [['client', 'app'], ['client', 'app2']] }
          ]
        } }
    ] }
  });

  T({
    id: '5.13', mod: '5', title: 'GPU cluster design', tag: 'Scheduling, preemption, spot capacity',
    analogy: 'A hotel that rents only whole rooms and must seat wedding parties together. A half-empty room cannot take another guest, a party of twelve cannot be split over three half-free floors, and the cheap standby rooms can be taken back at two minutes\' notice.',
    points: [
      'A GPU is requested whole. In Kubernetes it is an integer resource that cannot be overcommitted or shared between containers by default, so a job using a tenth of a GPU still holds all of it.',
      'Sharing has to be chosen: time-slicing (no memory or fault isolation), MPS (memory and compute are partitioned), or MIG (partitions isolated in hardware). More isolation means less flexibility.',
      'Distributed training needs all of its workers at once: gang, or all-or-nothing, scheduling. If two jobs each get half of what they need, neither can start and both hold GPUs the other needs.',
      'Fragmentation: free GPUs scattered over many machines cannot serve a job that needs several together. In one large production cluster it caused most of the queueing delay, while the GPUs that were allocated were only about half busy.',
      'Priorities, quotas and spot. Serving outranks training and can preempt it; teams hold quotas and borrow idle capacity; spot instances are far cheaper and can be reclaimed at two minutes\' notice, so they suit work that checkpoints.'
    ],
    pitfall: 'Reading "all GPUs allocated" as "the cluster is fully used". Allocation says who holds a GPU, not whether it is working. In one production cluster the allocated GPUs were only about half busy, slowed by jobs spread across servers and by jobs sharing a server.',
    say: 'One shared pool with priority bands: serving on top with headroom, training below it and preemptible, gang scheduling for multi-GPU jobs, a quota per team with borrowing, and spot capacity for training that checkpoints.',
    refs: [
      ['k8s-device-plugins', 'Whole GPUs — “Extended resources are only supported as integer resources and cannot be overcommitted. Devices cannot be shared between containers.”'],
      ['nvidia-gpu-sharing', 'Time-slicing — “Unlike Multi-Instance GPU (MIG), there is no memory or fault-isolation between replicas, but for some workloads this is better than not being able to share at all.”'],
      ['nvidia-gpu-sharing', 'MIG — “each of which looks like a mini-GPU that provides memory and fault isolation at the hardware layer.”'],
      ['kueue-all-or-nothing', 'Why gang scheduling — “a pair of such jobs may deadlock if the physical availability of resources do not match the configured quotas in Kueue.”'],
      ['jeon-gpu-cluster-analysis', 'Fragmentation — “fragmentation delay is responsible for around 80% of the delay in terms of waiting time.”'],
      ['jeon-gpu-cluster-analysis', 'Allocated is not busy — “We show that the hardware utilization of GPUs in use is only around 52% on average.”'],
      ['k8s-pod-priority-preemption', 'Preemption — “If a Pod cannot be scheduled, the scheduler tries to preempt (evict) lower priority Pods to make scheduling of the pending Pod possible.”'],
      ['kueue-cohorts', 'Borrowing — “ClusterQueues that belong to the same cohort can borrow unused quota from each other.”'],
      ['aws-spot-best-practices', 'Spot — “The only difference between On-Demand Instances and Spot Instances is that Spot Instances can be interrupted by Amazon EC2, with two minutes of notice, if Amazon EC2 needs to reclaim the capacity.”'],
      ['borg-eurosys15', 'One pool or two — “segregating prod and non-prod work would need 20–30% more machines in the median cell to run our workload.”']
    ],
    cards: [
      ['Why is a GPU harder to schedule than a CPU core?', 'It is allocated whole: an integer resource that is not overcommitted or shared between containers by default. A job that uses a tenth of it holds all of it. Sharing (time-slicing, MPS, MIG) has to be configured, and each option trades isolation against flexibility.'],
      ['What is gang scheduling, and what goes wrong without it?', 'All-or-nothing placement: a job\'s pods start only if all of them (or a set minimum) can be placed. Without it, two distributed training jobs can each take part of what they need and wait for the rest forever, holding GPUs that neither can use.'],
      ['When are spot GPUs a good idea?', 'For work that can be interrupted and resumed: training that checkpoints, batch inference. They are far cheaper and can be reclaimed at about two minutes\' notice. They are a poor fit for latency-sensitive serving and for jobs that cannot lose a node.']
    ],
    quiz: [
      ['A notebook pod requests nvidia.com/gpu: 1 through the NVIDIA device plugin and uses about 5% of it. With default settings, how much of that GPU can other pods use?', ['None: a GPU is given whole to one container', 'About 95%, shared out by the scheduler', 'Half, as extended resources are overcommitted 2:1', 'All of it, as GPU limits are not enforced'], 'A GPU is an extended resource: whole numbers only, no overcommit, no sharing between containers. Getting the other 95% back means configuring time-slicing, MPS or MIG, or not giving notebooks a whole GPU.', ['k8s-device-plugins', 'nvidia-gpu-sharing']],
      ['A cluster has 16 free GPUs: two on each of 8 machines. A training job must have all 8 of its GPUs on a single machine. What happens, and what is it called?', ['It waits, with 16 GPUs free: fragmentation', 'It starts across 4 machines: the request is split', 'It waits for quota: the team has used its share', 'It runs on CPUs until 8 GPUs are free together'], 'The capacity exists and is in the wrong shape. Jobs that need GPUs close together wait even when they are within quota, and in the cluster Microsoft studied this, not fair sharing, was most of the waiting time.', ['jeon-gpu-cluster-analysis']],
      ['Two distributed training jobs each need 8 GPUs at the same time. 8 are free. The scheduler gives 4 to each. What now?', ['Neither can start, each holding 4 GPUs: a deadlock', 'Both train at half speed until more are released', 'The older job is handed the other 4 automatically', 'Both fail and are resubmitted with a smaller request'], 'Synchronous training cannot start with half its workers. Each job holds what the other needs. All-or-nothing scheduling places one whole job, lets it finish, then places the other.', ['kueue-all-or-nothing', 'jeon-gpu-cluster-analysis']],
      ['A dashboard shows 95% of a training cluster\'s GPUs allocated. In Microsoft\'s study of a production cluster, roughly how busy were the allocated GPUs?', ['About half: allocated does not mean busy', 'About 95%: allocation tracks utilisation', 'Under 5%: most were never used at all', 'Over 99%: training saturates its GPUs'], 'Hardware utilisation of the GPUs in use averaged about 52%. The study traced the gap to jobs spread across servers, which adds synchronisation overhead, and to jobs packed onto one server getting in each other\'s way. Allocation counts reservations, not work.', ['jeon-gpu-cluster-analysis']],
      ['A team wants to cut GPU costs with spot instances. Which workload fits best, going by AWS guidance?', ['A training job that checkpoints and can restart', 'The latency-critical ranking endpoint at peak', 'A 64-node synchronous job with no checkpoints', 'The primary database behind the feature store'], 'Spot capacity can be reclaimed at two minutes\' notice, so it suits work that is flexible and fault-tolerant. AWS calls Spot unsuitable for work that is inflexible, stateful, fault-intolerant or tightly coupled, or that cannot tolerate periods without its full capacity. A latency-critical endpoint at peak, a 64-node job with no checkpoints and a primary database each break one of those.', ['aws-spot-best-practices', 'aws-spot-interruption']]
    ],
    explain: ['Explain how you would design a shared GPU cluster for both training and serving.', ['GPUs are allocated whole; sharing (time-slicing, MPS, MIG) is a choice', 'Gang scheduling for jobs that need all their workers at once', 'Fragmentation: free GPUs in the wrong places; allocated is not busy', 'Priorities and preemption: serving above training', 'Quotas with borrowing, and spot capacity for work that checkpoints']],
    duck: ['There are free GPUs. Why is my job still waiting?', 'Why can two small jobs not just share one GPU?'],
    lab: { type: 'estimate', brief: 'Plan a GPU cluster.', fixed: [
      { q: 'A cluster\'s 400 GPUs are all allocated and average 52% utilisation. How many GPUs\' worth of work is being done?', a: 208, unit: 'GPUs', tol: 0.05, how: '400 × 0.52 = 208. The other 192 are held and idle.' },
      { q: 'Each machine has 8 GPUs. 40 machines have 3 GPUs free each. How many jobs that need 4 GPUs on one machine can start?', a: 0, unit: 'jobs', tol: 0, how: '120 GPUs are free and no machine has 4 of them. That is fragmentation.' },
      { q: 'Serving needs 60 GPUs of work at peak and should run at no more than 70% busy. How many GPUs does serving reserve?', a: 86, unit: 'GPUs', tol: 0.03, how: '60 ÷ 0.7 = 85.7, so 86. The 26 spare are headroom that lower-priority training can borrow and be preempted from.' },
      { q: 'On-demand GPUs cost $4 an hour and spot is 70% cheaper. A job needs 1,000 GPU-hours and repeats 5% of its work after interruptions. Spot cost in dollars?', a: 1260, unit: '$', tol: 0.05, how: '1,000 × 1.05 = 1,050 GPU-hours × $1.20 = $1,260, against $4,000 on demand.' }
    ] }
  });

  T({
    id: '5.14', mod: '5', title: 'LLM serving', tag: 'KV cache, batching, caching, cascades',
    analogy: 'A typist who types one word at a time but serves many customers in turn. Reading a request is quick; the typing is the wait. And the desk only has room for so many open letters, which limits how many customers can be served at once more than typing speed does.',
    points: [
      'Generation is autoregressive. The prompt is processed in parallel (prefill), then output tokens are produced one at a time. Latency ≈ time to first token + output tokens × time per token, so output length dominates.',
      'The KV cache holds the attention state of every token so far, so that each step does not recompute the whole prefix. It is large and grows with the sequence, and its memory, more than compute, caps how many requests share a GPU.',
      'Continuous batching schedules one token step at a time: finished sequences leave the batch and waiting ones join at once, instead of everyone waiting for the longest request. A bigger batch raises throughput and slows each user\'s tokens.',
      'Prefix (prompt) caching reuses the KV cache of a shared prompt prefix. It cuts cost and time to first token, not decoding time, and it only helps when the stable part of the prompt comes first.',
      'More levers: speculative decoding (a small model drafts tokens and the large one verifies several at once, with identical output; it spends spare compute, so it helps least on a saturated GPU), cascades that try a cheap model first, streaming, and rate limits counted in tokens per minute.'
    ],
    pitfall: 'Planning capacity in requests per second. One request is 50 tokens and the next is 50,000. Load, cost and rate limits are all counted in tokens, and an output token costs far more time than an input token.',
    say: 'Latency is time to first token plus output tokens times time per token, so I would stream, cap output length, put the stable prompt first for prefix caching, and size GPUs by KV-cache memory and tokens per second, not by requests.',
    refs: [
      ['databricks-llm-inference', 'Two phases — “"prefill", where the tokens in the input prompt are processed in parallel, and "decoding", where text is generated one \'token\' at a time in an autoregressive manner.”'],
      ['databricks-llm-inference', 'The latency formula — “latency = (TTFT) + (TPOT) * (the number of tokens to be generated).”'],
      ['vllm-pagedattention', 'The KV cache limits the batch — “the key-value cache (KV cache) memory for each request is huge and grows and shrinks dynamically. When managed inefficiently, this memory can be significantly wasted by fragmentation and redundant duplication, limiting the batch size.”'],
      ['vllm-pagedattention', 'How large — “the memory required to store the KV cache of one request can be as much as 1.6 GB.”'],
      ['orca-osdi22', 'The trouble with whole-request batches — “requests that have finished earlier than other requests in a batch cannot return to the client, while newly arrived requests have to wait until the current batch completely finishes.”'],
      ['databricks-llm-inference', 'Throughput against per-user speed — “if we process 16 user queries concurrently, we\'ll have higher throughput compared to running the queries sequentially, but we\'ll take longer to generate output tokens for each user.”'],
      ['vllm-prefix-caching', 'Prefix caching — “APC only reduces the time of processing the queries (the prefilling phase) and does not reduce the time of generating new tokens (the decoding phase).”'],
      ['spec-decoding-leviathan', 'Speculative decoding — “potentially generating several tokens concurrently, and without changing the distribution.”'],
      ['anthropic-rate-limits', 'Limits in tokens — “measured in requests per minute (RPM), input tokens per minute (ITPM), and output tokens per minute (OTPM) for each model class.”'],
      ['frugalgpt', 'Cascades — “If one LLM API’s response is reliable, then its response is returned, and no further LLMs in the list are needed.”']
    ],
    cards: [
      ['Write the latency of an LLM response as a formula. What follows from it?', 'Latency = time to first token + (output tokens × time per output token). Output length dominates, so shorten outputs and stream them. Time to first token depends on prompt length and queueing, so cache the stable prefix.'],
      ['What is the KV cache, and why does it limit throughput?', 'The stored attention keys and values of every token processed so far, kept so that each new token does not recompute the whole prefix. It grows with the sequence and can reach gigabytes per request, so GPU memory, more than compute, caps how many requests can be batched together.'],
      ['Static vs continuous batching for LLMs.', 'Static: a batch runs until its longest request finishes; finished requests cannot return and new ones queue. Continuous: the batch is re-formed at every token step, so finished sequences leave and waiting ones join at once. Throughput rises several-fold at the same latency.']
    ],
    quiz: [
      ['Time to first token is 400 ms and each output token takes 25 ms. How long does a 600-token answer take, and what does halving the answer save?', ['15.4 s; halving the output saves 7.5 s', '15.4 s; halving the output saves 0.2 s', '1.0 s; halving the output saves 0.3 s', '10.4 s; halving the output saves 5.0 s'], '0.4 + 600 × 0.025 = 15.4 s. Three hundred fewer tokens save 300 × 25 ms = 7.5 s. Nearly all of the time is decoding, which is why output length is the first thing to cut.', 'calc'],
      ['For one 13B-parameter model the KV cache takes about 800 KB per token. A GPU has 40 GB free for it and requests run to 2,048 tokens. About how many such requests fit at once?', ['About 25', 'About 50,000', 'About 400', 'About 2'], '2,048 × 800 KB ≈ 1.6 GB per request. 40 ÷ 1.6 = 25. The batch is capped by memory long before the GPU runs out of arithmetic, which is why managing KV-cache memory well raises throughput.', ['vllm-pagedattention']],
      ['A server runs static batches of 8. One request wants 1,000 tokens and seven want 20. What happens to the seven, and what fixes it?', ['They finish early but wait for the whole batch; continuous batching', 'They return at once, though their slots sit empty; a larger batch size', 'They are cancelled when the batch passes its token budget; client retries', 'They slow the long request down; a dedicated GPU for every request'], 'With whole-request batches, short requests are held hostage by the longest one and new arrivals wait for the whole batch. Scheduling one token step at a time lets a finished sequence leave and a waiting one take its place.', ['orca-osdi22', 'anyscale-continuous-batching']],
      ['Every request starts with the same 6,000-token system prompt, followed by a short user question. With prefix caching on, what improves?', ['Input cost and time to first token; decoding speed is unchanged', 'Time per output token; the prompt no longer has to be attended to', 'Output quality; a cached prompt is processed more carefully', 'Nothing, since every user question is different from the last'], 'The work of processing the shared prefix is reused, so the prefill phase shrinks. Generating new tokens costs what it did before. It works only because the stable part comes first: a prompt that starts with the user\'s question shares no prefix.', ['vllm-prefix-caching', 'anthropic-prompt-caching']],
      ['A team adds speculative decoding to an endpoint that already runs large batches with its GPUs saturated. Why might the speed-up be small?', ['It spends spare compute to save time, and none is spare', 'It changes the output distribution, so answers get longer', 'It needs the KV cache switched off for the draft model', 'It only works on prompts shorter than a hundred tokens'], 'Speculative decoding verifies several drafted tokens in one parallel pass, which costs extra arithmetic. That is a bargain when the model is waiting on memory and has compute to spare, and a poor one when large batches have already used the compute.', ['spec-decoding-leviathan']],
      ['FrugalGPT reports matching the best model\'s quality at much lower cost. How does its cascade work?', ['Try a cheap model first; escalate if its answer is judged unreliable', 'Send the query to every model and return whichever answers first', 'Classify the query up front and send hard ones to the best model', 'Split the query into parts and send each part to a different model'], 'FrugalGPT queries a learned list of models one after another, usually cheapest first, and stops as soon as a scoring model judges an answer reliable. Picking a single model up front from the query alone is a different design: a wrong pick there costs a bad answer, where a cascade\'s miss costs an extra call.', ['frugalgpt']]
    ],
    explain: ['Explain what determines the latency and throughput of an LLM serving system, and how you would improve them.', ['Prefill, then one token at a time: latency = TTFT + tokens × time per token', 'The KV cache: memory per request limits the batch', 'Continuous vs static batching; throughput against per-user speed', 'Prefix caching cuts cost and time to first token', 'Streaming, output caps, speculative decoding, cascades, limits in tokens']],
    duck: ['Why does a long answer take so much longer than a long question?', 'The GPU still has compute to spare. Why can it not take more users?'],
    lab: { type: 'seq', parts: [
      { type: 'estimate', brief: 'Size an LLM endpoint.', fixed: [
        { q: 'Time to first token is 300 ms and each output token takes 20 ms. Seconds for a 400-token answer?', a: 8.3, unit: 'seconds', tol: 0.05, how: '0.3 + 400 × 0.02 = 8.3 s.' },
        { q: 'A replica generates 2,400 output tokens a second across its whole batch. Answers average 300 tokens. Requests per second?', a: 8, unit: 'req/s', tol: 0.05, how: '2,400 ÷ 300 = 8. Double the answer length and the same hardware serves 4.' },
        { q: 'The KV cache needs 0.8 MB per token. How many GB does one 4,000-token conversation hold?', a: 3.2, unit: 'GB', tol: 0.05, how: '4,000 × 0.8 MB = 3,200 MB = 3.2 GB, held for as long as the request is being generated.' },
        { q: 'Your limit is 2M input tokens a minute. 80% of your input tokens are cache reads, which do not count. Total input tokens a minute you can send, in millions?', a: 10, unit: 'M tokens', tol: 0.05, how: 'The 2M limit covers the uncached 20%. 2M ÷ 0.2 = 10M: 2M uncached plus 8M cached.' }
      ] },
      { type: 'diagram', brief: 'Draw an LLM endpoint for 100 requests a second with a cascade: every request goes to a small model first, and the 1 in 5 whose answer is judged unreliable is escalated to a large model that takes four times as long. Use the replica figures you just estimated for the large model.',
        labels: { gateway: 'API gateway (keys, token limits)', app: 'Router (cascade)', app2: 'Small model replicas (GPU)', ranker: 'Large model replicas (GPU)' },
        required: ['client', 'gateway', 'app', 'app2', 'ranker'],
        edges: [['client', 'gateway'], ['gateway', 'app'], ['app', 'app2'], ['app', 'ranker']],
        layout: { client: [10, 170], gateway: [165, 170], app: [320, 170], app2: [500, 60], ranker: [500, 280] },
        why: {
          gateway: 'Checks each key and counts its usage against limits set in tokens per minute, not only in requests, then spreads the requests over the routers.',
          app: 'Runs the cascade: asks the small model first, scores whether its answer is reliable, and only if not asks the large model. It holds each request while its answer streams back.',
          app2: 'A cheaper, faster model that answers most requests well enough. Every request starts here.',
          ranker: 'The large model for the hard requests. Each answer holds KV-cache memory for its whole stream, so a replica runs only about 50 at once.'
        },
        decoys: {
          cache: 'Prefix caching reuses the KV cache of a shared prompt prefix inside each replica. A separate cache box in front of the replicas does not hold that state.',
          queue: 'Every request here has a user watching its answer stream. Queuing them behind each other only adds to time to first token.'
        },
        sim: {
          load: '100 requests a second with answers of about 300 tokens, 80 answered by the small model and 20 escalated (assumptions). The large model takes 300 ms to the first token and 20 ms a token, as in the estimate: 6.3 s an answer, and a replica finishes 8 answers a second, so it holds about 50 streams at once. The small model takes about 1.6 s an answer and holds 64 streams a replica (assumptions).',
          timeoutMs: 30000, warmupS: 15, windowS: 40,
          goals: { errors: 1, p99: 12000 },
          flows: [
            { label: 'Requests the small model answers', rps: 80, needs: ['app', 'app2'],
              hops: [['client', 'gateway'], ['client', 'app', { instead: 'gateway' }], ['gateway', 'app'], ['gateway', 'ranker', { instead: 'app' }], ['app', 'app2'], ['app', 'ranker', { instead: 'app2' }]] },
            { label: 'Requests escalated to the large model', rps: 20, needs: ['app', 'app2', 'ranker'],
              hops: [['client', 'gateway'], ['client', 'app', { instead: 'gateway' }], ['gateway', 'app'], ['gateway', 'ranker', { instead: 'app' }], ['app', 'app2'], ['app', 'ranker']] }
          ],
          parts: {
            gateway: { cfg: { capacity: 512, serviceMs: 2, queueLimit: 1024, rateLimitRps: 1000, burst: 1000, authFailRate: 0 } },
            app: { cfg: { instances: 4, capacity: 128, serviceMs: 3, serviceCv: 0.5, queueLimit: 128 }, solo: { instances: 1 }, soloWhy: 'Nothing in front of it spreads the callers over the routers, so every stream lands on one router however many you run.', fullWhy: 'A router holds a slot for as long as the answer streams through it.' },
            app2: { cfg: { instances: 4, capacity: 64, serviceMs: 1600, serviceCv: 0.2, queueLimit: 32 } },
            ranker: { cfg: { instances: 5, capacity: 50, serviceMs: 6300, serviceCv: 0.2, queueLimit: 32 }, fullWhy: 'Each answer holds a slot of KV-cache memory for about 6 seconds. Five replicas finish about 40 answers a second: twice the escalated load, and far short of all of it.' }
          },
          needWhy: {
            app: 'Something has to run the cascade: try the small model, judge its answer, and escalate only when it is not good enough.',
            app2: 'Without a small model every request costs a large-model answer, four times the GPU time.',
            ranker: 'Some requests are too hard for the small model. Without a large one to escalate to, their unreliable answers are returned as they are.'
          },
          bad: {
            'client>app2': 'Clients never reach a replica directly: nothing would check their key or count their tokens.',
            'client>ranker': 'Clients never reach a replica directly: nothing would check their key or count their tokens.',
            'gateway>app2': 'The gateway checks keys and limits. Deciding which model answers is the router\'s job.',
            'app2>ranker': 'Replicas only generate. Judging an answer and escalating is the router\'s job.',
            'ranker>app2': 'The cascade starts with the cheap model, not the expensive one.'
          },
          traps: [
            { name: 'no cascade: every request goes to the large model', drop: ['app2'], wire: [['app', 'ranker']] },
            { name: 'small model only: hard requests have nowhere to go', drop: ['ranker'] },
            { name: 'no router: the gateway sends everything to the large model', drop: ['app', 'app2'], wire: [['gateway', 'ranker']] },
            { name: 'no gateway in front of the routers', drop: ['gateway'], wire: [['client', 'app']] }
          ]
        } }
    ] }
  });
})(SD.T);
