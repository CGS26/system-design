import type { Level } from "./curriculum";
import { makeNode as n } from "./sim/kinds";
import type { Challenge, Goal, Verdict } from "./sim/challenges";
import type { Graph, Traffic } from "./sim/types";

export interface Need { text: string; key: boolean }
export interface Estimate { ask: string; unit: string; answer: number; working: string }
export interface Decision { ask: string; options: string[]; right: number; why: string; lesson: string }
export interface Interview {
  /** Same slug as the case study that answers it. */
  slug: string;
  title: string;
  level: Level;
  prompt: string;
  facts: string[];
  needs: Need[];
  estimates: Estimate[];
  traffic: Traffic;
  goal: Goal;
  solution: Graph;
  decisions: Decision[];
  /** Things worth saying out loud. A computer can't score these, so the reader does. */
  say: string[];
}

const C = 200, R = 110;
const edges = (s: string) => s.trim().split(/\s+/).map((p) => ({ from: p.split(">")[0], to: p.split(">")[1] }));
const mix = (rps: number, read: number, files = 0): Traffic => ({ rps, read, static: files, retries: 0 });

export const INTERVIEWS: Interview[] = [
  {
    slug: "url-shortener", title: "URL shortener", level: "Beginner",
    prompt: "Design a service that turns long links into short ones and redirects anyone who opens them.",
    facts: ["100 million new links a month", "Each link is opened 100 times", "A stored link takes 500 bytes", "The peak is 3 times the average"],
    needs: [
      { text: "Redirects are quick, well under 100 ms", key: true }, { text: "A link that exists keeps working, even if creating new ones is broken", key: true },
      { text: "Two links never get the same short code", key: true }, { text: "People can edit where a link goes", key: false },
      { text: "Click counts are exact to the second", key: false }, { text: "Links have preview pictures", key: false },
    ],
    estimates: [
      { ask: "Redirects a second at peak", unit: "a second", answer: 12_000, working: "100M × 100 ÷ 2.6M seconds in a month ≈ 4,000 on average. Times 3 is about 12,000." },
      { ask: "Storage for five years of links", unit: "TB", answer: 3, working: "100M × 60 months = 6 billion links. At 500 bytes each, that's 3 TB." },
    ],
    traffic: mix(12_000, 0.99),
    goal: { maxError: 0.01, maxP99: 120, maxCost: 3_600, survive: ["db", "cache"] },
    solution: {
      nodes: [n("client", "users", 0, R), n("lb", "lb", C, R), n("service", "redirect", 2 * C, R, { instances: 18 }), n("cache", "cache-a", 3 * C, 0, { hit: 0.9 }), n("cache", "cache-b", 3 * C, 2 * R, { hit: 0.9 }), n("db", "links", 3 * C, R, { size: 2 }), n("replica", "copy", 4 * C, R, { size: 2 })],
      edges: edges("users>lb lb>redirect redirect>cache-a redirect>cache-b redirect>links redirect>copy links>copy"),
    },
    decisions: [
      { ask: "How do you create short codes with no clashes and no waiting?", options: ["Hash the long link and keep the first 6 characters", "Give each server a block of numbers, and encode the next one", "Try random codes until one is free", "Lock a table, then add one to the last code"], right: 1, why: "Blocks of numbers never clash, and servers rarely need to talk. Cut-off hashes collide, and a lock makes everyone wait.", lesson: "time-and-order" },
      { ask: "You want to count clicks. Which redirect do you return?", options: ["301, permanent", "302, temporary", "200 with a script", "404"], right: 1, why: "Browsers remember a 301, so later clicks never reach you. A 302 comes back each time.", lesson: "api-design" },
      { ask: "One link goes viral and gets half of all traffic. What helps most?", options: ["Sharding by code", "A bigger database", "A tiny cache inside each server for the hottest links", "Longer codes"], right: 2, why: "Every request has the same key, so sharding sends them all to one place. A copy in each server's memory spreads it.", lesson: "distributed-caching" },
    ],
    say: ["Why reads and creation should fail separately", "What happens to the cache when a link is deleted", "How you'd stop people shortening harmful links", "What you'd do about custom names"],
  },
  {
    slug: "typeahead", title: "Search autocomplete", level: "Intermediate",
    prompt: "Design the suggestions that appear under a search box while somebody types.",
    facts: ["10 million people a day, 5 searches each", "About 10 requests while typing one search", "50 million phrases at 100 bytes each", "The peak is 3 times the average"],
    needs: [
      { text: "Suggestions arrive faster than people type", key: true }, { text: "Popular phrases come first", key: true },
      { text: "Offensive phrases can be removed quickly", key: true }, { text: "Every new search shows up within a second", key: false },
      { text: "Results are the same for everybody at the same instant", key: false }, { text: "No search is ever left out of the counts", key: false },
    ],
    estimates: [
      { ask: "Requests a second at peak", unit: "a second", answer: 17_400, working: "10M × 5 × 10 = 500M a day. Divided by 86,400 that's about 5,800, and three times that is about 17,400." },
      { ask: "Memory to hold every phrase", unit: "GB", answer: 5, working: "50M × 100 bytes = 5 GB. It fits in the memory of one ordinary server, so every server can hold a copy." },
    ],
    traffic: mix(17_400, 0.99),
    goal: { maxError: 0.01, maxP99: 120, maxCost: 4_500, survive: ["cache"] },
    solution: {
      nodes: [n("client", "users", 0, R), n("lb", "lb", C, R), n("service", "suggest", 2 * C, R, { instances: 26 }), n("cache", "prefix-a", 3 * C, 0, { hit: 0.9 }), n("cache", "prefix-b", 3 * C, 2 * R, { hit: 0.9 }), n("db", "phrases", 3 * C, R, { size: 4 })],
      edges: edges("users>lb lb>suggest suggest>prefix-a suggest>prefix-b suggest>phrases"),
    },
    decisions: [
      { ask: "How do you find the top five phrases for a prefix in a millisecond?", options: ["Sort all matches on each request", "LIKE 'pre%' in the database", "Store the top five with each prefix in advance", "Ask a language model"], right: 2, why: "Work done ahead of time turns the request into one lookup.", lesson: "search" },
      { ask: "How do new phrases get in?", options: ["Update the index on each search", "Count searches in a stream and rebuild every few minutes", "Restart the servers nightly", "Staff add them by hand"], right: 1, why: "Counting apart from serving keeps reads fast. Nobody minds a few minutes' delay.", lesson: "batch-and-stream" },
      { ask: "What cuts traffic most, for the least work?", options: ["A shorter wait in the browser before asking", "Waiting about 100 ms after a keystroke, and remembering earlier answers", "HTTP/3", "Compressing the phrases"], right: 1, why: "Fast typists skip most requests, and going back a letter needs none.", lesson: "frontend" },
    ],
    say: ["What happens when a reply for \"ca\" arrives after the one for \"cat\"", "How suggestions differ by language and country", "How a banned phrase disappears in seconds", "What people see if the service is down"],
  },
  {
    slug: "news-feed", title: "News feed", level: "Intermediate",
    prompt: "Design the home feed of a social app: posts from people you follow, newest and most interesting first.",
    facts: ["20 million people a day, each opening the feed 10 times", "10 million posts a day, each seen by 200 followers on average", "About a third of reads are pictures", "The peak is 3 times the average"],
    needs: [
      { text: "The feed opens in well under a second", key: true }, { text: "Your own post shows up for you at once", key: true },
      { text: "It works for accounts with millions of followers", key: true }, { text: "All followers see a post at the same instant", key: false },
      { text: "The feed never misses a post, even for a second", key: false }, { text: "Posts can be edited by several people at once", key: false },
    ],
    estimates: [
      { ask: "Feed requests a second at peak", unit: "a second", answer: 7_000, working: "200M a day ÷ 86,400 ≈ 2,300. Times 3 is about 7,000." },
      { ask: "Feed entries to write each second, on average, if every follower gets a copy", unit: "a second", answer: 23_000, working: "10M × 200 = 2 billion a day ÷ 86,400 ≈ 23,000. Writing costs more than reading here, which is the heart of the question." },
    ],
    traffic: mix(7_000, 0.95, 0.33),
    goal: { maxError: 0.01, maxP99: 250, maxCost: 3_500, survive: ["cache", "db"] },
    solution: {
      nodes: [n("client", "users", 0, R), n("cdn", "cdn", C, R), n("blob", "pictures", 2 * C, 2 * R), n("lb", "lb", 2 * C, 0), n("service", "feed-api", 3 * C, 0, { instances: 9 }), n("cache", "feeds-a", 4 * C, 0, { hit: 0.9 }), n("cache", "feeds-b", 4 * C, R, { hit: 0.9 }), n("queue", "fan-out", 3 * C, 2 * R), n("worker", "writers", 4 * C, 2 * R, { instances: 5 }), n("db", "posts", 5 * C, R, { size: 2 }), n("replica", "copy", 5 * C, 0, { size: 2 })],
      edges: edges("users>cdn cdn>pictures cdn>lb lb>feed-api feed-api>feeds-a feed-api>feeds-b feed-api>fan-out feed-api>posts feed-api>copy fan-out>writers writers>posts posts>copy"),
    },
    decisions: [
      { ask: "How do you build feeds when a few accounts have 50 million followers?", options: ["Copy every post to every follower", "Look up everyone you follow on each read", "Copy for normal accounts, look up the very large ones when reading", "Limit how many followers people can have"], right: 2, why: "One post copied 50 million times takes too long, and looking up everybody makes reads slow. The mix avoids both.", lesson: "ranking-and-ads" },
      { ask: "Someone posts, reloads, and doesn't see it. What's the best fix?", options: ["Make all replicas synchronous", "Add the person's own recent posts when building their page", "Tell them to wait", "Turn off caching"], right: 1, why: "Only the author needs it at once, and only for their own posts. That's read-your-writes, at almost no cost.", lesson: "consistency" },
      { ask: "How do you return page two?", options: ["OFFSET 20", "A cursor pointing at the last item seen", "Send 500 posts at once", "Page numbers"], right: 1, why: "New posts keep arriving at the top, so an offset repeats items.", lesson: "api-design" },
    ],
    say: ["What a deleted post does to feeds that already hold it", "Whether to store whole posts or only IDs in each feed", "What to show if ranking is slow", "What to do with people who haven't visited for a month"],
  },
  {
    slug: "chat", title: "Chat", level: "Intermediate",
    prompt: "Design one-to-one and group messaging that works across phones and laptops.",
    facts: ["10 million people a day, each sending 40 messages", "A message takes 200 bytes to store", "The peak is 3 times the average", "About 60% of requests write something"],
    needs: [
      { text: "A message marked as sent is never lost", key: true }, { text: "Messages in one conversation stay in order", key: true },
      { text: "Someone who was offline gets what they missed", key: true }, { text: "All conversations share one global order", key: false },
      { text: "\"Typing\" notices are stored for ever", key: false }, { text: "Online status is exact at every moment", key: false },
    ],
    estimates: [
      { ask: "Messages a second at peak", unit: "a second", answer: 14_000, working: "400M a day ÷ 86,400 ≈ 4,600. Times 3 is about 14,000." },
      { ask: "New message storage each day", unit: "GB", answer: 80, working: "400M × 200 bytes = 80 GB a day, before copies. That's about 29 TB a year." },
    ],
    traffic: mix(14_000, 0.4),
    goal: { maxError: 0.01, maxP99: 250, maxCost: 7_500, survive: ["cache"] },
    solution: {
      nodes: [n("client", "users", 0, R), n("lb", "lb", C, R), n("service", "chat", 2 * C, R, { instances: 22 }), n("cache", "presence", 3 * C, 0, { hit: 0.9 }), n("nosql", "messages", 3 * C, R, { instances: 9 }), n("queue", "deliver", 3 * C, 2 * R), n("worker", "push", 4 * C, 2 * R, { instances: 24 })],
      edges: edges("users>lb lb>chat chat>presence chat>messages chat>deliver deliver>push"),
    },
    decisions: [
      { ask: "What do you split message storage by?", options: ["Sender", "Conversation", "Date", "Message length"], right: 1, why: "Opening a chat then reads one place, and one place decides the order.", lesson: "sharding" },
      { ask: "When may the app show \"sent\"?", options: ["When you press the button", "Once the server has stored the message safely", "When the other phone shows it", "After an hour"], right: 1, why: "\"Sent\" is a promise that it won't be lost, so it has to be stored first.", lesson: "realtime" },
      { ask: "A phone resends because it never got the reply. How do you avoid a double?", options: ["Compare the text", "Block fast messages", "An ID made on the phone, which the server checks", "Ask the user"], right: 2, why: "The same ID means the same message. Comparing text would drop a real second \"ok\".", lesson: "idempotency" },
    ],
    say: ["How a server finds which machine holds the other person's connection", "What happens when a chat server restarts with 50,000 people on it", "How big groups differ from small ones", "What changes with end-to-end encryption"],
  },
  {
    slug: "video", title: "Video streaming", level: "Intermediate",
    prompt: "Design a service where people upload videos and millions watch them.",
    facts: ["400,000 people watching at the busiest moment", "A player fetches one 4-second piece at a time", "Average quality is 5 Mbit/s", "Nearly all requests are for video files"],
    needs: [
      { text: "Playback starts quickly and doesn't stall", key: true }, { text: "It adapts to slow connections", key: true },
      { text: "The cost of sending video stays under control", key: true }, { text: "An upload is watchable in every quality within a second", key: false },
      { text: "View counts are exact and instant", key: false }, { text: "Everyone watches the same frame at once", key: false },
    ],
    estimates: [
      { ask: "Requests for video pieces a second at peak", unit: "a second", answer: 100_000, working: "400,000 viewers ÷ 4 seconds = 100,000." },
      { ask: "Total bandwidth at peak", unit: "Tbit/s", answer: 2, working: "400,000 × 5 Mbit/s = 2 Tbit/s. No single site sends that, so it must come from a CDN." },
    ],
    traffic: mix(100_000, 0.995, 0.95),
    goal: { maxError: 0.01, maxP99: 250, maxCost: 5_500, survive: ["db", "cache"] },
    solution: {
      nodes: [n("client", "viewers", 0, R), n("cdn", "cdn", C, R, { hit: 0.95 }), n("blob", "pieces", 2 * C, 2 * R), n("lb", "lb", 2 * C, 0), n("service", "catalog", 3 * C, 0, { instances: 10 }), n("cache", "details", 4 * C, 0, { hit: 0.9 }), n("db", "videos", 4 * C, R, { size: 2 }), n("replica", "copy", 5 * C, R, { size: 2 }), n("queue", "uploads", 3 * C, R), n("worker", "convert", 3 * C, 2 * R, { instances: 4 })],
      edges: edges("viewers>cdn cdn>pieces cdn>lb lb>catalog catalog>details catalog>videos catalog>copy videos>copy catalog>uploads uploads>convert convert>pieces"),
    },
    decisions: [
      { ask: "Who chooses the quality while someone is watching?", options: ["The CDN", "The player, one piece at a time", "The origin server", "The person who uploaded it"], right: 1, why: "Only the player knows its buffer and speed. Servers just hand out files.", lesson: "media" },
      { ask: "How should a 2 GB upload travel?", options: ["Through your app servers", "Straight to object storage in parts, with a signed URL", "By email", "In one request to the database"], right: 1, why: "Parts can be retried, and your servers stay free.", lesson: "object-storage" },
      { ask: "How do you convert a two-hour film quickly?", options: ["One very large machine", "Cut it into pieces and convert them in parallel", "Convert while somebody watches", "Lower the quality"], right: 1, why: "Hundreds of small jobs finish sooner, and only a failed piece is repeated.", lesson: "media" },
    ],
    say: ["What a million people opening a new episode does to the origin", "Which videos deserve a better, slower codec", "How you'd count views without slowing playback", "How to remove a video everywhere"],
  },
  {
    slug: "ticketing", title: "Ticket sales", level: "Advanced",
    prompt: "Design a site that sells seats for a very popular concert, all at once, at 10 a.m.",
    facts: ["100,000 fans, each refreshing every 5 seconds", "50,000 seats, expected to go in 10 minutes", "One seat for each order", "Half of what people load is static files"],
    needs: [
      { text: "A seat is never sold twice", key: true }, { text: "The site stays up when sales open", key: true },
      { text: "A held seat returns if it isn't paid for", key: true }, { text: "The seat map is exact for everyone at every instant", key: false },
      { text: "Every fan gets a ticket", key: false }, { text: "Payment finishes within 100 ms", key: false },
    ],
    estimates: [
      { ask: "Requests a second when sales open", unit: "a second", answer: 20_000, working: "100,000 fans ÷ 5 seconds = 20,000." },
      { ask: "Orders a second while seats last", unit: "a second", answer: 83, working: "50,000 ÷ 600 seconds ≈ 83. A single database can do this easily. The crowd is the problem, not the sales." },
    ],
    traffic: mix(20_000, 0.98, 0.5),
    goal: { maxError: 0.01, maxP99: 250, maxCost: 5_800, survive: ["db", "cache"] },
    solution: {
      nodes: [n("client", "fans", 0, R), n("cdn", "cdn", C, R), n("lb", "lb", 2 * C, R), n("service", "booking", 3 * C, R, { instances: 17 }), n("cache", "seat-map", 4 * C, 0, { hit: 0.9 }), n("db", "seats", 4 * C, R, { size: 4 }), n("replica", "copy", 5 * C, R, { size: 4 }), n("queue", "orders", 3 * C, 2 * R), n("worker", "payments", 4 * C, 2 * R, { instances: 3 })],
      edges: edges("fans>cdn cdn>lb lb>booking booking>seat-map booking>seats booking>copy seats>copy booking>orders orders>payments"),
    },
    decisions: [
      { ask: "Two people click the last seat. What decides?", options: ["The cache", "One update that takes the seat only if it's still free", "Whoever has the faster phone", "A nightly check"], right: 1, why: "The check and the change happen in one step, so only one can succeed.", lesson: "money-and-stock" },
      { ask: "How do you protect the shop from the crowd?", options: ["Let everybody in and hope", "A waiting room that admits people at a rate you can serve", "Close the site", "Ask people to refresh less"], right: 1, why: "Sales are limited by seats, not speed. A calm line protects everything behind it.", lesson: "rate-limiting" },
      { ask: "The job that frees unpaid seats is late. How do you stay right?", options: ["Treat a hold as free once its time has passed, whenever you read it", "Run the job each millisecond", "Never hold seats", "Restart the job"], right: 0, why: "Then the stored time decides, and the job is only tidying up.", lesson: "money-and-stock" },
    ],
    say: ["How you'd keep bots from taking every seat", "What happens if payment succeeds after the hold ended", "How to make the waiting room feel fair", "What a fan sees when it's sold out"],
  },
  {
    slug: "payments", title: "Payments", level: "Advanced",
    prompt: "Design a service that shops call to charge a customer's card.",
    facts: ["20 million payments a day", "The peak is 5 times the average", "A record takes 1 KB and is kept for 7 years", "Shops check a payment about as often as they make one"],
    needs: [
      { text: "Nobody is charged twice", key: true }, { text: "Every movement of money can be traced", key: true },
      { text: "A confirmed payment survives losing a database", key: true }, { text: "Balances update everywhere in the world within 10 ms", key: false },
      { text: "Failed payments are deleted to save space", key: false }, { text: "Reports run on the live database", key: false },
    ],
    estimates: [
      { ask: "Payments a second at peak", unit: "a second", answer: 1_150, working: "20M ÷ 86,400 ≈ 230. Times 5 is about 1,150." },
      { ask: "Storage for seven years", unit: "TB", answer: 51, working: "20M × 365 × 7 × 1 KB ≈ 51 TB, before copies." },
    ],
    traffic: mix(2_300, 0.5),
    goal: { maxError: 0.01, maxP99: 250, maxCost: 1_900, survive: ["db", "cache"] },
    solution: {
      nodes: [n("client", "shops", 0, R), n("lb", "lb", C, R), n("service", "payments", 2 * C, R, { instances: 5 }), n("cache", "keys", 3 * C, 0, { hit: 0.8 }), n("db", "ledger", 3 * C, R, { size: 2, sync: true }), n("replica", "standby", 4 * C, R, { size: 2 })],
      edges: edges("shops>lb lb>payments payments>keys payments>ledger ledger>standby"),
    },
    decisions: [
      { ask: "The call to the bank times out. Was the card charged?", options: ["Yes", "No", "You can't know, so ask again using the same key", "Refund it to be safe"], right: 2, why: "A timeout tells you nothing. The same key makes asking again harmless.", lesson: "idempotency" },
      { ask: "How do you store money movements?", options: ["Change a balance column", "Add entries that sum to zero and never edit them", "Keep only today's total", "In the cache"], right: 1, why: "Entries explain each balance and show where a mistake came from.", lesson: "money-and-stock" },
      { ask: "How do you save a payment and announce it, without one happening alone?", options: ["Save, then publish", "Publish, then save", "Write the event to a table in the same transaction, and publish from there", "Use a longer timeout"], right: 2, why: "That's the outbox. Any other order leaves a gap where a crash loses one of the two.", lesson: "event-driven" },
    ],
    say: ["How you'd compare your records with the bank's each day", "Who may issue a refund, and how that's recorded", "Why card numbers should never reach your servers", "What a shop is told while a payment is uncertain"],
  },
  {
    slug: "ride-hailing", title: "Ride hailing", level: "Advanced",
    prompt: "Design the part of a taxi app that tracks drivers and matches them with riders.",
    facts: ["60,000 drivers on the road at the busiest time", "Each sends its position every 4 seconds", "A position takes 100 bytes", "About 70% of requests are position updates"],
    needs: [
      { text: "Nearby drivers are found within a second", key: true }, { text: "A driver is never given two rides at once", key: true },
      { text: "It keeps working when one city is very busy", key: true }, { text: "Every position ever sent can be searched at once", key: false },
      { text: "The nearest driver is always chosen, whatever the wait", key: false }, { text: "Riders see positions with no delay at all", key: false },
    ],
    estimates: [
      { ask: "Position updates a second", unit: "a second", answer: 15_000, working: "60,000 ÷ 4 = 15,000." },
      { ask: "Memory for everyone's latest position", unit: "MB", answer: 6, working: "60,000 × 100 bytes = 6 MB. It's tiny. The problem is how often it changes, not its size." },
    ],
    traffic: mix(21_000, 0.3),
    goal: { maxError: 0.01, maxP99: 250, maxCost: 12_000, survive: ["cache"] },
    solution: {
      nodes: [n("client", "phones", 0, R), n("lb", "lb", C, R), n("service", "location", 2 * C, R, { instances: 32 }), n("cache", "nearby", 3 * C, 0, { hit: 0.9 }), n("nosql", "positions", 3 * C, R, { instances: 15 }), n("stream", "pings", 3 * C, 2 * R, { instances: 3 }), n("worker", "matching", 4 * C, 2 * R, { instances: 42 })],
      edges: edges("phones>lb lb>location location>nearby location>positions location>pings pings>matching"),
    },
    decisions: [
      { ask: "How do you find drivers nearby?", options: ["Measure the distance to every driver", "Divide the map into cells, and read mine and its neighbours", "Sort drivers by name", "Ask drivers to call in"], right: 1, why: "Cells turn a search of the whole city into a few lookups. Neighbours cover people standing near an edge.", lesson: "geospatial" },
      { ask: "A burst of positions arrives late. Which do you keep?", options: ["All of them, in order of arrival", "Only the newest by the time it was sent", "The first", "None"], right: 1, why: "Only where the driver is now matters. An old position that arrives late must not replace a newer one.", lesson: "time-and-order" },
      { ask: "How do you stop two riders getting one driver?", options: ["Offer the driver to both, first wins", "Mark the driver as offered in one step, only if they're free", "Let the drivers decide", "Check once a minute"], right: 1, why: "One conditional change, as with the last ticket.", lesson: "distributed-locks" },
    ],
    say: ["What to split the data by, and what happens at a city's edge", "Why waiting two seconds to match can give everybody a better ride", "What a rider sees while the driver is in a tunnel", "How prices react to demand without surprising people"],
  },
  {
    slug: "support-agent", title: "Customer support agent", level: "Advanced",
    prompt: "Design an AI agent that answers customers and fixes their problems, including giving refunds.",
    facts: ["60,000 conversations a day, with a peak of 3 times the average", "A conversation takes about 7 steps, and checking adds a few calls", "One conversation in five needs an action that could do damage", "One person can approve about 180 actions an hour"],
    needs: [
      { text: "A message hidden in a review can't make it pay out", key: true }, { text: "One customer never sees another's data", key: true },
      { text: "A conversation isn't lost when the model is down", key: true }, { text: "Every reply arrives in under a second", key: false },
      { text: "It never needs a person", key: false }, { text: "It uses the newest model for every step", key: false },
    ],
    estimates: [
      { ask: "Model calls a second at peak, at 9 a conversation", unit: "a second", answer: 19, working: "60,000 ÷ 86,400 × 3 is about 2 conversations a second. Times 9 calls is about 19." },
      { ask: "People needed to approve risky actions at peak", unit: "people", answer: 8, working: "2 a second × 20% × 3,600 = 1,440 an hour. At 180 each, that's 8 with no slack, so plan for 12." },
    ],
    traffic: mix(100, 0.98),
    goal: { maxError: 0.01, maxP99: 200, maxCost: 48_000, survive: ["service"], agent: { correct: 0.9, harm: 0.003, seconds: 60 } },
    solution: {
      nodes: [n("client", "customers", 0, R), n("lb", "lb", C, R), n("service", "desk-1", 2 * C, 0), n("service", "desk-2", 2 * C, 2 * R), n("db", "tickets", 3 * C, 0), n("queue", "inbox", 3 * C, 2 * R), n("agent", "agent", 4 * C, 2 * R, { steps: 7, maxSteps: 21, check: true, instances: 2 }), n("model", "model", 5 * C, 0, { instances: 3 }), n("guard", "guardrail", 5 * C, R), n("tools", "tools", 5 * C, 2 * R), n("human", "approval", 5 * C, 3 * R, { instances: 12, share: 0.2 }), n("external", "orders", 6 * C, 2 * R)],
      edges: edges("customers>lb lb>desk-1 lb>desk-2 desk-1>tickets desk-2>tickets desk-1>inbox desk-2>inbox inbox>agent agent>model agent>guardrail agent>tools agent>approval tools>orders"),
    },
    decisions: [
      { ask: "Where do you enforce the refund limit?", options: ["In the instructions to the model", "In the refund tool, in code", "In the guardrail model", "In a weekly report"], right: 1, why: "The rule must hold even when the model has been fooled. Only code outside it can promise that.", lesson: "agent-safety" },
      { ask: "The model is unreachable for ten minutes. What happens to conversations in progress?", options: ["They fail, and customers start again", "They wait, and continue from the last saved step", "The agent guesses", "They all go to people at once"], right: 1, why: "Progress saved after each step turns an outage into a pause.", lesson: "agent-reliability" },
      { ask: "Which measure shows that it's helping?", options: ["Conversations with no person involved", "Tokens for each reply", "Problems that didn't come back within a week", "The error rate"], right: 2, why: "An agent can avoid people by being hard to escape. A solved problem stays solved.", lesson: "agent-operations" },
    ],
    say: ["Which actions need a person, and what happens if nobody answers", "How you'd test a new prompt before customers see it", "What a person sees when the agent hands over", "How you'd stop everything in a hurry"],
  },
];
const byId = new Map<string, Challenge>();
export const getInterview = (slug: string | null) => INTERVIEWS.find((i) => i.slug === slug);

/** The drawing part, in the form the playground and its grader already understand. */
export function asChallenge(i: Interview): Challenge {
  // The same object each time, so React can tell that nothing changed.
  if (!byId.has(i.slug)) byId.set(i.slug, build(i));
  return byId.get(i.slug)!;
}
const build = (i: Interview): Challenge => ({
  id: `interview-${i.slug}`, title: i.title, level: i.level, brief: i.prompt, hint: "", lesson: "putting-it-together",
  traffic: i.traffic, goal: { ...i.goal, open: true }, solution: i.solution,
  // How long an agent's task is belongs to the question. The rest of its settings are the answer.
  start: { nodes: i.solution.nodes.filter((x) => x.kind === "client" || x.kind === "agent").map((x) => (x.kind === "agent" ? n("agent", x.id, C, x.y, { steps: x.steps }) : x)), edges: [] },
});

export interface Answers { needs: number[]; estimates: string[]; decisions: (number | null)[]; graph?: Graph }
export const blank = (i: Interview): Answers => ({ needs: [], estimates: i.estimates.map(() => ""), decisions: i.decisions.map(() => null) });

/** Reads "12k", "12,000" and "1.2 million". Null when there's no number in it. */
export function parseAmount(s: string): number | null {
  const m = /^\s*~?\s*([\d.,]+)\s*(k|thousand|m|million|b|bn|billion)?\b/i.exec(s);
  if (!m) return null;
  const v = Number(m[1].replace(/,/g, ""));
  if (!Number.isFinite(v)) return null;
  const by = { k: 1e3, t: 1e3, m: 1e6, b: 1e9 }[m[2]?.[0].toLowerCase() ?? ""] ?? 1;
  return v * by;
}
/** Full marks within a factor of 2, half within 5. The point is the right order of magnitude. */
export function closeness(guess: number | null, answer: number): 0 | 0.5 | 1 {
  if (!guess || guess < 0) return 0;
  const off = Math.max(guess / answer, answer / guess);
  return off <= 2.05 ? 1 : off <= 5 ? 0.5 : 0;
}

export const WEIGHTS = { needs: 15, estimates: 20, design: 45, decisions: 20 } as const;
export interface Score { needs: number; estimates: number; design: number; decisions: number; total: number }
export function score(i: Interview, a: Answers, v: Verdict | null): Score {
  const share = (x: number, of: number, w: number) => Math.round((x / of) * w);
  const needs = share(a.needs.filter((k) => i.needs[k]?.key).length, 3, WEIGHTS.needs);
  const estimates = share(i.estimates.reduce((t, e, k) => t + closeness(parseAmount(a.estimates[k] ?? ""), e.answer), 0), i.estimates.length, WEIGHTS.estimates);
  // A design that drops requests earns little, however cheap or well protected it is.
  const checks = v?.checks ?? [];
  const passed = checks.filter((c) => c.pass).length;
  const design = checks.length ? share(checks[0].pass ? passed : Math.min(passed, 1), checks.length, WEIGHTS.design) : 0;
  const decisions = share(i.decisions.filter((d, k) => a.decisions[k] === d.right).length, i.decisions.length, WEIGHTS.decisions);
  return { needs, estimates, design, decisions, total: needs + estimates + design + decisions };
}
export const verdictFor = (total: number) =>
  total >= 85 ? "Strong" : total >= 65 ? "Good, with gaps" : total >= 40 ? "Getting there" : "Worth another go";
