/** One line per term: name | meaning | lesson that explains it. */
const RAW = `
Agent|A model in a loop. It picks a step, your code carries it out, and the result goes back to the model until the task is done.|agents
Agentic workflow|Steps fixed in code, with a model called inside some of them. Easier to test than a free agent.|agent-orchestration
Tool server|One door between agents and real systems, which checks permissions and logs every call.|agent-tools
A2A|Agent2Agent, an open protocol for one agent to hand work to another, even at a different company.|agent-tools
Sandbox|A throwaway machine with no secrets, where code written by a model can run safely.|agent-tools
Context rot|Answers getting worse as a prompt fills with things that no longer matter.|agent-context
Context compaction|Replacing old parts of a long conversation with a summary, to make room.|agent-context
Durable execution|Saving progress after every step, so a crash continues the task and doesn't restart it.|agent-reliability
Step limit|The most steps an agent may take before it must stop and say so.|agent-reliability
Orchestrator|A lead agent that splits a task, gives the parts to helpers, and joins the results.|agent-orchestration
Guardrail|A check on what goes into and out of a model, separate from the model itself.|agent-safety
Human in the loop|A person approves certain steps before they happen.|agent-safety
Indirect prompt injection|Orders hidden in something an agent fetches, such as a web page or an email.|agent-safety
Shadow run|A new version works on real tasks with its actions switched off, so you can compare.|agent-operations
Universal scalability law|Adding machines helps less and less, and past some point the talking between them makes things slower.|scaling
Thundering herd|Many waiting clients wake at the same moment and all rush for the same thing.|distributed-caching
Request coalescing|Letting one request do the work while identical ones wait for its answer. Also called singleflight.|distributed-caching
Read amplification|Bytes read from disk for each byte asked for. The matching costs are write and space amplification.|storage-engines
Memory-mapped file|A file the system presents as if it were memory, loading pages as they're touched.|storage-engines
Read-your-writes|A promise that you always see your own latest change, even if others see it later.|consistency
Exactly-once|Effects that happen once. In practice, delivery at least once plus a check for repeats.|idempotency
Hot partition|One shard that gets far more traffic than its neighbours.|sharding
Materialized view|A query's result stored as a table, and refreshed when the data changes.|data-modeling
N-gram|A run of N letters or words. Indexing them finds parts of words and forgives typing mistakes.|search
Stemming|Cutting words to a common root, so "running" finds "run".|search
PageRank|A page's importance, worked out from how many important pages link to it.|search
Quantization|Storing a model's numbers with fewer digits, so it needs less memory and runs faster.|model-serving
Model router|Sends easy requests to a small, cheap model and hard ones to a large one.|model-serving
Tool call|A model asking your code to do something, such as look up an order. Your code decides whether it may.|ai-systems
Evals|A fixed set of questions with marked answers, run on every change to a prompt or model.|ai-systems
Multi-armed bandit|A test that sends more people to whichever version is winning while it's still running.|ranking-and-ads
Cold start (recommendations)|Having no history for a new person or item, so there's nothing to base a suggestion on.|ranking-and-ads
Click-through rate|The share of people shown something who click on it.|ranking-and-ads
Coroutine|A task that can pause while it waits and let others use the thread.|concurrency
Structured concurrency|Tasks started together end together, so none is left running when its parent stops.|concurrency
Priority inversion|An urgent task stuck behind an unimportant one that holds what it needs.|concurrency
HATEOAS|API answers that include links to what you can do next.|api-design
Tokenization (data)|Replacing a secret, such as a card number, with a meaningless stand-in. The real one stays in a vault.|data-protection
PII|Personal data that can identify someone, such as a name, address or phone number.|data-protection
Key rotation|Replacing encryption keys regularly, so a stolen one is useful for less time.|data-protection
Encryption at rest|Data is stored encrypted, so a stolen disk is unreadable.|data-protection
Legal hold|A ban on deleting certain data while a court case needs it.|data-governance
Retention policy|How long each kind of data is kept before it's deleted.|data-governance
GeoDNS|DNS that gives different answers depending on where the question comes from.|dns
Split-horizon DNS|One name that gives an inside address to your own machines and a public one to everyone else.|dns
Cell-based architecture|Many small, complete copies of a system, each serving some customers, so a failure reaches only a few.|multi-tenancy
Unit economics|What one user or one request costs you, next to what it earns.|cost
Showback|Showing each team what its systems cost, without charging them.|cost
STUN and TURN|Helpers that let two devices behind home routers connect: STUN finds their addresses, TURN relays when that fails.|realtime
Deliverability|Whether your email reaches the inbox instead of the spam folder.|reaching-people
Overbooking|Selling slightly more than you have, because some people won't turn up.|money-and-stock
Replication factor|How many copies of each piece of data are kept.|replication
Follower read|Reading from a nearby copy that may be slightly behind.|multi-region
Object lock|Storage that refuses to change or delete a file until a set date.|object-storage
Pre-signed URL|A link that allows one upload or download for a short time, with no login. Also called URL signing.|object-storage
Log compaction|Keeping only the newest event for each key, so a log stays small but complete.|event-streams
Session store|A shared place for sign-in sessions, so any server can handle any request.|scaling
IndexedDB|A small database inside the browser, used by apps that work offline.|offline-and-mobile
Optimistic UI|Showing a change as done straight away, and undoing it if the server refuses.|frontend
Map tile|One square of a map at one zoom level, made in advance and cached.|geospatial
Contraction hierarchy|Shortcuts between important junctions, computed ahead, that make route finding fast.|geospatial
Delta sync|Sending only the parts of a file that changed.|offline-and-mobile
Usage metering|Counting what each customer uses, so you can bill or limit them.|multi-tenancy
Bug bounty|Paying outsiders who report security holes to you.|security
Homomorphic encryption|Doing sums on encrypted data without decrypting it. Possible, and still very slow.|data-protection
Confidential computing|Hardware that keeps data encrypted even while it's being processed.|data-protection
Federated learning|Training a model on people's own devices and sharing only what was learned, not their data.|ml-systems
Unikernel|An app built together with only the bits of operating system it needs, as one small image.|containers
Actor model|Small units that own their data and handle one message at a time.|concurrency
Adaptive bitrate|Letting the player switch video quality as the network changes.|media
ADR|A short, permanent note about one decision and why it was made.|design-documents
Bastion|One hardened machine people pass through to reach private ones.|cloud-networking
BGP|How networks tell each other which addresses they can reach.|cloud-networking
C4 model|Four levels of diagram: context, containers, components, code.|design-documents
Cache penetration|Repeated requests for something that doesn't exist, so each one misses the cache. Store "not found" briefly.|caching
Cascading failure|One part fails and its load knocks over the next.|resilience
CIDR|Writing an address range with a slash, such as 10.0.0.0/16.|cloud-networking
CI/CD|Building, testing and releasing every change automatically.|delivery-pipelines
Clock skew|The difference between two machines' clocks.|time-and-order
Codec|A method for compressing video or sound.|media
Collaborative filtering|Recommending what similar people liked.|ranking-and-ads
Compare-and-swap|Changing a value only if it's still what you last saw, in one step.|concurrency
Composite index|An index over several columns, where their order matters.|indexing
Context switch|A processor core stopping one thread to run another.|concurrency
Continuous batching|Letting requests join and leave a model's batch after every token.|model-serving
Copy-on-write|Sharing one copy until somebody changes it.|concurrency
Core Web Vitals|Three measures of how a page feels: loading, reacting and staying still.|frontend
CORS|How a server lets a page from another site read its responses.|frontend
Covering index|An index that holds everything a query needs, so the table isn't read.|indexing
Data catalogue|A list of what data exists, what it means and who owns it.|data-governance
Data contract|A producer's written promise about the shape and freshness of its data.|data-governance
Data mesh|Each business area publishing its own data as a product.|data-governance
Deadline propagation|Passing the remaining time along a chain of calls.|resilience
Device shadow|A server's copy of a device's wanted and reported state. Also called a digital twin.|connected-devices
Directory-based partitioning|Using a lookup table to find which shard holds a key.|sharding
Distributed tracing|Following one request through every service it touches.|observability
DKIM|A signature proving an email came from its domain unchanged.|reaching-people
DMARC|A rule telling receivers what to do with email that fails its checks.|reaching-people
Double-entry ledger|Recording money as movements between accounts that always add up to zero.|money-and-stock
DRM|Encryption that lets only approved players show a video.|media
Epoll|The Linux feature that reports which of many connections are ready.|concurrency
Expand and contract|Changing a database by adding first and removing only later.|deployments
False sharing|Two cores slowing each other by changing neighbouring memory.|concurrency
Functional requirement|Something a system must do.|design-documents
GitOps|Keeping what's running in line with a Git repository, automatically.|delivery-pipelines
Golden signals|Latency, traffic, errors and saturation.|observability
Graceful degradation|Offering a reduced service in place of an error.|resilience
Graceful shutdown|Finishing current work before stopping.|load-balancing
HLS|A common format for streaming video in small segments.|media
Hub and spoke|Joining many networks through one central point.|cloud-networking
Hydration|Attaching behaviour to a page whose HTML came from the server.|frontend
Immutable infrastructure|Replacing servers with new ones, never changing them in place.|delivery-pipelines
IoT|The Internet of Things: physical devices connected to a network.|connected-devices
Islands architecture|Mostly plain HTML, with code only for the interactive parts.|frontend
KV cache|A model's saved work on earlier tokens. Often what limits how many people it can serve.|model-serving
Layer 4|The transport level: TCP and UDP connections.|load-balancing
Layer 7|The application level: HTTP requests.|load-balancing
Least connections|Sending each request to the server with the fewest in progress.|load-balancing
Least privilege|Giving each person or service only the access it needs.|security
Lineage|A map of which data was built from which.|data-governance
Local-first|Apps that work fully on the device and sync when they can.|offline-and-mobile
Low-level design|The classes and methods inside one component.|object-design
Matching engine|The part of an exchange that pairs buyers with sellers.|money-and-stock
MCP|The Model Context Protocol, a standard way to connect AI apps to tools and data.|model-serving
MFA|Multi-factor authentication: proving who you are in two or more ways.|identity
Monorepo|One repository holding many projects.|delivery-pipelines
MQTT|A tiny publish-and-subscribe protocol for devices on weak networks.|connected-devices
MTU|The largest packet a network will carry.|cloud-networking
Mutex|A lock that one thread can hold at a time.|concurrency
Negative caching|Remembering for a short time that something doesn't exist.|caching
Non-functional requirement|How well a system must work: speed, scale, safety.|design-documents
Optimistic update|Showing a change before the server confirms it.|frontend
Order book|All open offers to buy and sell one thing, sorted by price.|money-and-stock
OSI model|Seven layers that describe how networks are built.|cloud-networking
Pagination|Returning a long list one part at a time.|api-design
Pessimistic locking|Locking a row before you change it, so others wait.|transactions
Postmortem|A review after an incident that looks for causes, not culprits.|incidents
Preflight request|A browser asking permission before sending a cross-site request.|frontend
Private link|Reaching another network's service through an address in your own.|cloud-networking
Quantisation|Storing a model's numbers with less precision to save memory.|model-serving
Reconciliation|Comparing your records with someone else's, line by line.|money-and-stock
Resumable upload|Sending a file in parts, so a break doesn't mean starting again.|offline-and-mobile
Reverse ETL|Copying results from a warehouse back into everyday tools.|data-governance
Ring buffer|A fixed array whose end joins its beginning, used as a fast queue.|concurrency
SBOM|A list of everything inside a software release.|delivery-pipelines
Semantic cache|Reusing an answer for a question that means nearly the same.|model-serving
Semaphore|A counter that lets only so many in at once.|concurrency
Sequence diagram|A drawing of who calls whom, in order.|design-documents
Server-side rendering|Building a page's HTML on the server for each request.|frontend
Service worker|A script between a page and the network, used for offline work.|frontend
SFU|A server that passes each caller's video on to the others.|media
SOLID|Five guides for keeping classes easy to change.|object-design
Speculative decoding|A small model guesses ahead and a large one checks.|model-serving
SPF|A DNS record listing who may send email for a domain.|reaching-people
SSO|Single sign-on: one company sign-in for every tool.|identity
Structured logging|Writing logs as fields that a machine can search.|observability
Subnet|A slice of a private network's addresses.|cloud-networking
Supply chain attack|Reaching you through a package or tool that you trust.|delivery-pipelines
Sync engine|The part of an app that keeps local and server data in step.|offline-and-mobile
Thread pool|A fixed set of threads that take jobs from a queue.|concurrency
Transcoding|Converting a video into other sizes and formats.|media
Vector clock|A counter for each machine, showing which events could have caused which.|time-and-order
WAF|A web application firewall, which filters hostile requests.|abuse
Zero-copy|Sending data without passing it through your program.|concurrency
ACID|Atomic, consistent, isolated, durable: the four promises of a database transaction.|transactions
Active-active|Every copy serves traffic, so none is idle and losing one needs no switch.|availability
Active-passive|One copy serves while another waits to take over.|availability
Aggregate|A group of records that must stay consistent and is changed as one unit.|architecture-patterns
Amdahl's law|The part of a job that can't be shared out limits how much more machines can help.|latency-and-throughput
Anti-corruption layer|A translator that keeps another system's model from leaking into yours.|architecture-patterns
Anycast|One address announced from many places, so users reach a nearby one.|cdn
API gateway|One entrance to many services, handling sign-in, limits and routing.|proxies
At-least-once delivery|A message always arrives, and sometimes arrives twice.|queues
Audit log|A record of who did what and when, which the people in it can't edit.|security
Authentication|Establishing who someone is.|identity
Authorisation|Deciding what someone may do.|identity
Autoscaling|Adding and removing servers as load changes.|scaling
Availability|The share of time, or of requests, for which a system works.|availability
Availability zone|One or more data centres with their own power and network, close to others in a region.|multi-region
Back-pressure|Telling a sender to slow down because the receiver can't keep up.|queues
Backend for frontend|A thin server that shapes data for one kind of client.|proxies
Backoff|Waiting longer before each new attempt.|resilience
Batch processing|Working through a finished set of data all at once.|batch-and-stream
Blast radius|How much is affected when one thing fails.|availability
Bloom filter|A small set of bits that says "definitely not" or "probably" present.|probabilistic
Blue-green deployment|Running old and new versions side by side and switching all traffic at once.|deployments
Bounded context|An area of a business where each word has one meaning.|microservices
B-tree|A sorted tree of pages that finds any row in a few steps.|indexing
Buffer pool|The memory where a database keeps recently used pages.|storage-engines
Bulkhead|Separate limits for each dependency, so one can't use up everything.|resilience
Burn rate|How fast an error budget is being used up.|observability
Cache-aside|The app checks the cache, then the database, then fills the cache.|caching
Cache stampede|Many requests rebuilding the same expired item at once.|caching
Canary release|Giving a new version to a small share of traffic first.|deployments
CAP theorem|During a network split, a system must choose between answering and being certain.|consistency
Cardinality|How many different values something has. High cardinality overwhelms metrics systems.|observability
CDN|A network of caches near users.|cdn
Cell|A complete, small copy of a system serving some of the customers.|availability
Change data capture|Turning a database's own log into a stream of changes.|event-streams
Chaos engineering|Breaking things on purpose to check that the system copes.|testing
Checkpoint|A saved position to restart from after a crash.|batch-and-stream
Choreography|Services reacting to each other's events with nobody directing.|distributed-transactions
Circuit breaker|Stops calling something that keeps failing, and tests it now and then.|resilience
Clustered index|An index whose leaves are the rows themselves.|indexing
Cold start|The delay while a new copy of a program loads.|serverless
Column store|Keeps each column together, which makes totals over many rows fast.|analytics
Compaction|Merging files and dropping old versions.|storage-engines
Concurrency|Dealing with many things in the same period.|inside-a-server
Connection pool|Open connections kept ready and shared.|inside-a-server
Consensus|How machines agree on one answer even when some fail.|consensus
Consistent hashing|Spreading keys so that adding a server moves only a few of them.|consistent-hashing
Container|A process with limits on what it can see and use, shipped with its files.|containers
Contract test|A check that two services still agree on a format.|testing
Control plane|The part that decides and configures, as opposed to the part that carries traffic.|proxies
Count-min sketch|A small grid of counters that estimates how often things occur.|probabilistic
CQRS|Using different models for changing data and for reading it.|event-driven
CRDT|A data type whose copies can be merged in any order with the same result.|conflict-resolution
CSRF|An attack where another site makes your browser send a request.|security
Cursor pagination|Continuing a list from the last item seen, not from a page number.|api-design
DAG|Tasks with dependencies and no loops.|job-scheduling
Data lake|Cheap storage holding files of every kind for later analysis.|analytics
Data plane|The part that carries the actual traffic.|proxies
Data warehouse|A database built for questions over large amounts of history.|analytics
Dead letter queue|Where messages go after failing too many times.|queues
Deadlock|Two sides each holding what the other needs.|transactions
Denormalising|Storing the same data twice on purpose, to make reading faster.|data-modeling
DDoS|Flooding a system from many machines at once.|abuse
Dirty read|Seeing a change that is later undone.|transactions
DNS|Turns names into addresses.|dns
Draining|Letting a server finish its current requests before it stops.|load-balancing
Durability|The promise that saved data stays saved.|transactions
Edge computing|Running code close to users.|serverless
Embedding|A list of numbers that represents meaning, with similar things close together.|nosql
Envelope encryption|Encrypting data with one key, and that key with another.|data-protection
Erasure coding|Splitting data into pieces with extras, so some can be lost.|object-storage
Error budget|How much failure a target still allows.|availability
ETag|A label for one version of a response.|request-journey
ETL|Extract, transform, load: moving data into a warehouse.|analytics
Event sourcing|Storing every event and working out the current state from them.|event-driven
Eventual consistency|If changes stop, all copies agree in the end.|consistency
Eviction|Choosing what to forget when a cache is full.|caching
Exactly once|In practice, at-least-once delivery with repeats ignored.|idempotency
Failover|Switching to a backup when something fails.|replication
Failure domain|Everything that fails together.|availability
Fan-out|Sending one thing to many receivers.|event-driven
Feature flag|A switch that turns code on or off without a release.|deployments
Feature store|One place that defines model inputs for both training and serving.|ml-systems
Fencing token|A rising number that lets storage refuse an old lock holder.|distributed-locks
FLP result|Proof that agreement can't be guaranteed if delays are unlimited and one machine may fail.|consensus
Flame graph|A picture of which functions use the time.|performance
Forward proxy|A middleman acting for the client.|proxies
Garbage collection|Automatic clean-up of unused memory, which can cause pauses.|inside-a-server
Geohash|A short code for a box on the map, where nearby places often share a beginning.|geospatial
Gossip|Machines passing on news to random others.|membership
GraphQL|An API style where the client asks for exactly the fields it wants.|api-styles
gRPC|Fast, typed calls between services over HTTP/2.|api-styles
Head-of-line blocking|One stuck item holding up everything behind it.|networking
Heartbeat|A regular "I'm here" message.|membership
Hedged request|Asking a second copy when the first is slow, and using the faster answer.|latency-and-throughput
Hexagonal architecture|Business rules in the middle, with outside systems plugged in.|architecture-patterns
Hinted handoff|A neighbour holding a write for a machine that is away.|quorums
HNSW|A layered network of neighbours used for fast similarity search.|nosql
Hot key|One key that gets far more traffic than the others.|distributed-caching
HTTP/3|HTTP over QUIC, so a lost packet delays only its own request.|networking
Hybrid logical clock|A real time joined with a counter, so order respects cause.|time-and-order
HyperLogLog|Counts different items to within about 1% in a few kilobytes.|probabilistic
Idempotent|Doing it twice has the same effect as doing it once.|idempotency
Index|A sorted copy of some columns that finds rows quickly.|indexing
Infrastructure as code|Describing servers and networks in files.|deployments
Inverted index|For each word, the list of documents containing it.|search
Isolation level|How much running transactions can affect each other.|transactions
Jitter|Randomness added to waiting times so that clients don't act together.|resilience
JWT|A signed token holding facts about the user. Readable by anyone.|identity
Kappa architecture|Using one stream system for both live and historical processing.|batch-and-stream
Key-value store|A database that finds a value by its key and little else.|nosql
KMS|A service that guards master keys and never reveals them.|data-protection
Kubernetes|Software that keeps the containers you asked for running.|containers
Lag|How far a copy or a reader is behind.|replication
Lambda architecture|Running a quick stream and a correct batch job side by side.|batch-and-stream
Lamport clock|A counter that puts causes before their effects.|time-and-order
Latency|How long one request takes.|latency-and-throughput
Leader election|Choosing exactly one machine to be in charge.|consensus
Lease|A lock that ends by itself unless renewed.|distributed-locks
Linearizable|Behaves as if there were one copy, always up to date.|consistency
Little's law|Requests in progress = arrival rate × time each takes.|latency-and-throughput
Liveness probe|A check that restarts a stuck container.|containers
Load balancer|Spreads requests over servers.|load-balancing
Load shedding|Refusing some work so that the rest succeeds.|resilience
Lost update|Two people read, both write, and one change disappears.|transactions
LRU|Forgetting whatever was used longest ago.|caching
LSM tree|Writes go to memory and sorted files, which are merged later.|storage-engines
MapReduce|Process pieces in parallel, group by key, then combine.|batch-and-stream
Materialised view|A stored query result that is refreshed.|analytics
Memtable|The sorted table in memory where an LSM engine puts new writes.|storage-engines
Merkle tree|A tree of hashes for finding differences quickly.|quorums
Metastable failure|An overload that continues after its cause has gone.|resilience
Microservices|Many small programs with their own data and releases.|microservices
Modular monolith|One deployment with firm internal boundaries.|microservices
MTTR|Average time to recover from a failure.|availability
Multi-tenancy|Serving many customers from one system.|multi-tenancy
Mutual TLS|Both sides of a connection prove who they are.|security
MVCC|Keeping several versions of a row so that readers don't block writers.|transactions
N+1 problem|One query for a list, then another for each item in it.|indexing
NAT|Many devices sharing one public address.|networking
Noisy neighbour|One customer's load slowing down the others.|multi-tenancy
Normalising|Storing each fact exactly once.|data-modeling
NoSQL|Databases that aren't relational. Each gives up something for a particular strength.|nosql
OAuth 2.0|Lets an app act for you without knowing your password.|identity
Object store|Cheap, huge storage for whole files, reached over HTTP.|object-storage
Observability|Being able to tell what is happening inside from the outside.|observability
OLAP|Questions over millions of rows, for understanding.|analytics
OLTP|Many small reads and writes, for running the business.|analytics
OpenID Connect|Identity on top of OAuth: "sign in with…".|identity
Operational transformation|Adjusting each edit for others that happened at the same time.|conflict-resolution
Optimistic locking|Checking at write time that nothing has changed since you read.|transactions
Orchestration|One service directing the steps of a process.|distributed-transactions
Outbox|Saving a message in the same transaction as the change it describes.|distributed-transactions
PACELC|In a split, choose availability or consistency. Otherwise, choose latency or consistency.|consistency
Partition|A part of a table or stream, usually living on one machine.|sharding
Passkey|Sign-in with a key pair held on your device. It can't be phished.|identity
Paxos|The original consensus algorithm.|consensus
Percentile|p99 = the time that 99% of requests beat.|latency-and-throughput
Phantom read|New rows appearing when you repeat a search.|transactions
Phi accrual detector|Rates how suspicious a machine's silence is, instead of a yes or no.|membership
Polyglot persistence|Using several kinds of database in one system.|choosing-a-database
Primary key|The column, or columns, that identify a row.|data-modeling
Prompt injection|Text in a document that a language model obeys as if it were an instruction.|ai-systems
Protobuf|A compact, typed format where fields are known by number.|api-styles
Publish and subscribe|Senders publish to a topic, and every subscriber gets a copy.|event-driven
Quadtree|Squares divided into four wherever it's crowded.|geospatial
QUIC|A transport over UDP with separate streams and built-in encryption.|networking
Quorum|Enough copies answering to be sure that reads overlap writes.|quorums
Race condition|A result that depends on who gets there first.|inside-a-server
Raft|A consensus algorithm designed to be understood.|consensus
RAG|Finding relevant text and giving it to a language model with the question.|ai-systems
Rate limiting|Capping how many requests one caller may make.|rate-limiting
RBAC|Permissions given through roles.|identity
Read repair|Fixing an old copy when a read notices it.|quorums
Read replica|A copy of the database that serves reads.|replication
Readiness probe|A check that decides whether a container gets traffic.|containers
Rebalancing|Sharing out partitions again when machines come or go.|event-streams
Rendezvous hashing|Each key picks the server that scores highest for it.|consistent-hashing
Replication|Keeping the same data on several machines.|replication
REST|An API style where things have addresses and standard methods act on them.|api-styles
Reverse proxy|A middleman acting for the servers.|proxies
Row-level security|The database itself decides which rows each user may see.|multi-tenancy
RPO|How much recent data you can afford to lose.|disaster-recovery
RTO|How long you can afford to be down.|disaster-recovery
Runbook|Step-by-step instructions for handling an alert.|incidents
Saga|A chain of local transactions, each with a way to undo it.|distributed-transactions
Schema registry|Keeps event formats and refuses changes that break readers.|event-streams
Serializable|Transactions behave as if they ran one at a time.|transactions
Server-sent events|A response that stays open so the server can keep sending.|realtime
Serverless|Code that runs on demand, with no machines for you to look after.|serverless
Service discovery|How services find each other's current addresses.|membership
Service mesh|Small proxies beside every service that handle encryption, retries and metrics.|proxies
Sharding|Splitting rows across machines.|sharding
Shuffle sharding|Giving each customer a random mix of machines, so few share the same mix.|multi-tenancy
Sidecar|A helper program running beside a service.|proxies
Single flight|Joining identical requests so the work is done once.|distributed-caching
Single point of failure|A part whose loss stops everything.|availability
Skew|One piece of the work being far larger than the others.|batch-and-stream
SLA|A contract with a penalty if you miss it.|availability
SLI|A measurement of how well you're doing.|availability
SLO|Your target for that measurement.|availability
Snapshot|A complete copy of the state at one moment.|disaster-recovery
Snowflake ID|A 64-bit ID made from time, machine and counter.|time-and-order
Split brain|Two machines both believing they're in charge.|replication
SQL injection|User input being run as part of a query.|security
SSRF|Tricking your server into calling an address it shouldn't.|security
SSTable|A sorted file that never changes, used by LSM engines.|storage-engines
Stale-while-revalidate|Serving the old copy while fetching a new one.|cdn
Star schema|One large table of events surrounded by small tables describing them.|analytics
Stateless|Keeping nothing on the server that another server would need.|scaling
Sticky session|Always sending a user to the same server.|scaling
Strangler pattern|Replacing an old system one route at a time.|migrations
Stream processing|Computing results continuously as events arrive.|batch-and-stream
Tail latency|The slowest few percent of requests.|latency-and-throughput
Throughput|How much is finished each second.|latency-and-throughput
Time series|Values recorded over time.|nosql
TLS|Encrypts a connection and proves who the server is.|request-journey
Token bucket|A rate limit that allows short bursts.|rate-limiting
Tombstone|A marker saying that something was deleted.|quorums
Trace|One request's path through every service.|observability
Training-serving skew|A model getting different inputs in production than in training.|ml-systems
Trie|A tree of letters, used for autocomplete.|search
TTL|Time to live: how long a copy may be used.|caching
Two-phase commit|Everyone promises first, then everyone commits.|distributed-transactions
Vacuum|Cleaning up old row versions in PostgreSQL.|storage-engines
Vector database|Finds the items most similar to a given one.|nosql
Version vector|A counter per machine that reveals conflicting changes.|time-and-order
Virtual node|One of many points a server has on a hash ring.|consistent-hashing
Visibility timeout|How long a queue hides a message while a worker handles it.|queues
VPC|Your own private network in the cloud.|networking
Watermark|A stream's estimate that it has seen everything up to a certain time.|batch-and-stream
Webhook|A call from another system to yours when something happens.|api-styles
WebSocket|A two-way connection that stays open.|realtime
Wide-column store|Rows sorted within partitions, for very heavy writing.|nosql
Write-ahead log|Describing a change on disk before making it.|storage-engines
Write amplification|Writing far more to disk than the data that changed.|storage-engines
Write-behind|Saving to the cache first and to the database later.|caching
Write skew|Two changes to different rows that together break a rule.|transactions
XSS|Someone else's script running in your page.|security
Zero trust|Checking every call, even those from inside the network.|security
`;

export interface Term { term: string; meaning: string; lesson: string }
export const GLOSSARY: Term[] = RAW.trim().split("\n").map((l) => {
  const [term, meaning, lesson] = l.split("|");
  return { term, meaning, lesson };
}).sort((a, b) => a.term.localeCompare(b.term));
