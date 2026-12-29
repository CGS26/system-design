/** One line per term: name | meaning | lesson that explains it. */
const RAW = `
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
