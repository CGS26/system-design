---
title: Cloud networks
summary: Address ranges, subnets, private links and how to connect clouds, offices and data centres.
---
Your servers live in a private network that you design. Getting it right on day one is easy. Changing it later means renumbering everything.

## The layers people mention

The **OSI model** has seven layers. In practice you need four of them.

| Layer | Deals with | Example problem |
| --- | --- | --- |
| 2, link | Machines on one local network | Two devices with the same address |
| 3, network | IP addresses and routes | No path between two networks |
| 4, transport | TCP and UDP ports | A firewall blocks port 5432 |
| 7, application | HTTP, DNS, gRPC | A 404, or a bad certificate |

When something can't connect, go upwards: is there a route, is the port open, does the application answer?

## Address ranges

A range is written like `10.0.0.0/16`. The number after the slash says how many of the 32 bits are fixed. The rest are yours. This notation is called **CIDR**.

| Range | Addresses |
| --- | --- |
| /16 | 65,536 |
| /20 | 4,096 |
| /24 | 256 |
| /28 | 16 |

Each step smaller halves the size. Clouds keep a few in every subnet for themselves.

**Never use the same range twice**, not even in a test environment or an office. Two networks with overlapping ranges can't be joined directly, and one day you'll want to. Keep a list, and be generous: containers often use one address each.

## A sensible layout

A **virtual private cloud** (VPC) is your private network. Split it into **subnets**, and repeat them in at least two, better three, availability zones.

| Subnet | Holds | Reaches the internet |
| --- | --- | --- |
| Public | Load balancers, NAT gateway | Both ways |
| Private | App servers | Outwards only, through NAT |
| Data | Databases, caches | Not at all |

A **NAT gateway** lets private machines start connections to the outside while nobody outside can start one to them. It charges for each gigabyte, and it's a frequent surprise on the bill. Use one for each zone, so a zone failure doesn't cut off the others.

## Who may talk to whom

**Security groups** are rules attached to machines. They remember connections, so replies are allowed automatically. The best rules name groups, not addresses: "the database accepts port 5432 from the app group". New app servers then work without a change.

**Network ACLs** apply to a whole subnet and don't remember connections, so you must allow replies too. Most teams leave them open and use security groups.

Start by allowing nothing, and open what's needed. This is **least privilege**, applied to the network.

## Reaching private machines

A **bastion** is one hardened machine that people connect through. It works, but it needs patching and its keys get shared. Cloud **session managers** are better: people sign in with their normal company account, no port is open, and each session is recorded.

## Reaching cloud services privately

By default, calls from your private subnet to object storage may leave through the NAT gateway and cost you for each gigabyte. A **private endpoint** gives the service an address inside your network. It's often cheaper, and the traffic never touches the internet. **Private link** does the same between companies: a supplier appears as one address inside your network, without joining the two networks.

## Joining networks

| Method | Good for | Drawback |
| --- | --- | --- |
| Peering | Two or three networks | Each pair needs its own link |
| **Hub and spoke** (transit gateway) | Dozens | Charges per gigabyte |
| VPN | An office or another cloud, quickly | Runs over the internet, so speed varies |
| Dedicated line | Steady, heavy traffic | Weeks to install |

Peering doesn't pass traffic along. If A joins B and B joins C, A still can't reach C. With ten networks you'd need 45 links, which is when a hub pays off.

## How the internet finds you

Networks tell each other which addresses they can reach using **BGP**. It works on trust. A wrong announcement can pull a company's traffic to the other side of the world, and mistakes like this have taken large sites offline. Signed route records, called RPKI, reduce the danger. **Anycast** uses BGP on purpose, announcing one address from many places.

## Two small things that waste days

**Packet size.** Networks usually carry packets up to 1,500 bytes, the **MTU**. A VPN adds its own header, so a full packet no longer fits. If the message saying "too big" is blocked by a firewall, small requests work and large ones hang forever. When you see that pattern, check the MTU.

**Idle connections.** Balancers and NAT gateways forget quiet connections after a few minutes, without telling either side. The next request then stalls. Send keep-alives more often than the shortest limit on the path.

## Several clouds

**Hybrid cloud** joins your own data centre to a cloud. **Multi-cloud** uses several providers. Good reasons include a law, a purchase of another company, or one service you truly need. "To avoid vendor lock-in" is usually a weak one: you pay twice for skills, lose the best features, and pay for traffic between them.

A cheaper protection is to keep data in open formats, run in containers, and know roughly what leaving would take.

> **Remember:** choose address ranges that never overlap, keep databases with no route to the internet, and write rules about groups, not addresses.

```quiz
Q: Two companies merge. Both used 10.0.0.0/16 for everything. What's the problem?
- The networks are too small
* The ranges overlap, so they can't be joined directly
- Nothing, private addresses are private
> Each address exists twice, so routers can't tell which is meant. One side must renumber or translate.
Q: Over a new VPN, small requests work and large ones hang. What do you suspect?
- DNS
- The database
* Packets that are too large for the tunnel
> The VPN header leaves less room. Lower the packet size, or let the "too big" messages through.
```
