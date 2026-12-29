---
title: Files, blocks and objects
summary: Where to keep large things cheaply, how eleven nines are possible, and how to upload properly.
---
Photos, videos, backups and logs make up most of the bytes in most systems. They don't belong in your database.

## Three kinds of storage

| | Block | File | Object |
| --- | --- | --- | --- |
| Looks like | A raw disk | Folders | Name and contents |
| Change part of it | Yes | Yes | No, replace it whole |
| Shared by many | Usually one machine | Yes | Yes, over HTTP |
| Delay | Under 1 ms | Around 1 ms | Tens of ms |
| Size limit | One disk | Large | Practically none |
| Cost | Highest | High | Lowest |
| Use | Databases | Shared files for old apps | Everything large |

Examples are EBS for block, EFS or NFS for file, and S3, Google Cloud Storage or R2 for objects.

## How an object store works

There are two parts:

- **Metadata**: name → where the pieces are, size and permissions. It's a sharded, strongly consistent database.
- **Data**: the pieces themselves, on thousands of disks.

Names look like folders (`photos/81/cat.jpg`), but there are none. It's one long sorted list of names, and "listing a folder" means finding names that begin the same way. That's why renaming a "folder" of a million files means copying a million files.

## Surviving failed disks

With 10,000 disks, some fail every week. Keeping three copies is simple, and costs three times the space.

**Erasure coding** is smarter. Split a file into, say, 10 pieces and compute 4 more. *Any* 10 of the 14 can rebuild it. You survive four losses and use only 1.4 times the space. The price is CPU, and slower reads while rebuilding. So new or small files are often copied, and older large ones are erasure coded.

That, along with constant checking and quick repair, gives "eleven nines" of **durability**: store ten million objects and expect to lose one every ten thousand years. **Availability** is different, usually 99.9 to 99.99%. Your file is safe, but might not be reachable this minute.

None of this protects you from deleting it yourself. Turn on **versioning** for anything that matters.

## Uploading well

```sim photo-gallery
Files go straight to storage. The app servers only handle small requests.
```

1. The client asks your server for permission.
2. Your server returns a **signed URL**, valid for minutes, for one name, one type and a maximum size.
3. The client uploads directly.
4. The store sends an event, and a worker checks the file and makes other versions.

For big files use **multipart** upload: split into 5 to 100 MB parts, send several at once, and retry only those that fail. Set a rule to delete unfinished uploads, because you pay for hidden parts.

**Treat uploads as hostile.** Check the actual contents, not the name. Scan for malware. Serve them from a separate domain, so that an uploaded page can't act as your site.

## Naming

- Never use the name the user gave. Use an ID.
- Naming by a hash of the contents removes duplicates automatically and makes caching safe forever.
- If you list by date, start the name with the date.

## Paying less

| Class | For | Catch |
| --- | --- | --- |
| Standard | Used often | |
| Infrequent | About once a month | You pay for each read |
| Archive | Once a year or never | Minutes to hours to retrieve |

**Lifecycle rules** move files automatically: standard for 30 days, infrequent for a year, then archive or delete. Watch out for millions of tiny files, since many classes have a minimum charge for each. Pack them together.

The surprise on most bills isn't storage. It's **egress**, the charge for data leaving. Put a [CDN](/learn/cdn) in front.

## Distributed file systems

**HDFS**, modelled on Google's GFS, was built to process huge files. Files are cut into 128 MB blocks with three copies, and one **NameNode** holds the list. Programs run on the machines that hold the data, so data needn't travel.

Today most new systems put data in object storage and compute elsewhere, and scale the two separately. The network became fast enough that moving the data stopped being the problem.

## The data lake

Object storage is cheap enough to keep everything. Tables in open formats such as Parquet, managed by Iceberg or Delta Lake, add transactions and history on top of plain files. [Analytics](/learn/analytics) continues from here.

## What's underneath

**Block storage** is a raw disk over the network. One machine attaches it and puts a database on it. **File storage** is a shared folder that many machines open at once. Both sit on groups of disks.

**RAID** joins disks in one machine. RAID 1 keeps two copies. RAID 5 and 6 survive one or two failed disks with less waste. RAID 10 combines copying with speed, and is the usual choice for databases. None of them is a backup, and none survives losing the machine.

**Content-addressed** storage names each piece by the hash of its contents. Equal pieces get equal names, so they're stored once. That's **deduplication**, and it's how Git, container images and backup tools save space.

```quiz
Q: Data is split into 10 pieces with 4 extra. How many disks can fail, and how much space does it use?
* 4 disks, 1.4 times the space
- 10 disks, 4 times the space
- 1 disk, 1.1 times the space
> Any 10 of 14 pieces are enough. Three full copies would survive only 2 losses and use 3 times the space.
Q: Eleven nines of durability means you don't need backups. True?
- True
* False. It doesn't protect against your own mistakes or a stolen account
- Only for small files
> The store will faithfully keep your deletion. Use versioning, and a copy in another account.
```
