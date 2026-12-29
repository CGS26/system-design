---
title: Email, push and text messages
summary: Get messages delivered, not marked as spam, and not sent twice. SPF, DKIM, push tokens and quiet hours.
---
Sending a message is one API call. Getting it *read*, once, at a sensible hour, by someone who wanted it, is a system.

## Pick the channel

| Channel | Arrives | Rough cost | Use for |
| --- | --- | --- | --- |
| In the app | When they open it | Nothing | Everything, as a record |
| Push | Seconds | Nearly nothing | Timely and personal |
| Email | Seconds to minutes | $0.10 to $1 per thousand | Receipts, summaries |
| Text message | Seconds | 1 to 10 cents each | Urgent things, codes |

Prices vary by provider and country. None of these is guaranteed to arrive. If a message really matters, show it in the app too.

## The pipeline

```text
event -> who and what -> preferences -> queue per channel -> provider -> status
```

1. A service announces a fact, such as "order sent". It doesn't write the email itself.
2. The notification service decides who should hear and picks a template in their language.
3. It checks preferences, quiet hours and limits.
4. It places one job on a queue *for each channel*, so a slow text provider can't delay email.
5. Workers call the provider and store the result.

Keep urgent and bulk messages in separate queues. A password reset must not wait behind two million newsletters.

Here it is running. Raise the traffic and see where messages wait.

```sim notifications
```

## Not twice

Queues deliver at least once, so duplicates will come. Make a key from the event, the person and the channel, such as `order-81:sent:u_42:email`, and store it before sending. If it's already there, stop.

One gap remains. If you crash after the provider accepted the message but before you noted it, you can't tell. Pass your key to providers that accept one. Otherwise choose: for a receipt, a rare duplicate is better than none.

## Email: proving who you are

Anyone can write any "From" address. Three DNS records let receivers check.

| Record | Says |
| --- | --- |
| **SPF** | These servers may send for my domain |
| **DKIM** | This message was signed with my key and hasn't been changed |
| **DMARC** | If the checks fail, reject it, and send me reports |

Large mailbox providers now require these from anyone sending in bulk, along with one-click unsubscribe and a low rate of complaints. Without them your mail goes to spam or nowhere.

## Email: reputation

Receivers score your domain and addresses.

- **Warm up.** A new address that sends a million messages on day one looks like a spammer. Increase over several weeks.
- **Separate.** Send receipts from `mail.shop.com` and marketing from `news.shop.com`, so one can't harm the other.
- **Listen.** A **hard bounce** means that the address doesn't exist, so never use it again. A **soft bounce** means try later. A complaint means stop at once.
- **Let go.** Stop writing to people who haven't opened anything for a year.

Running your own mail servers is rarely worth it. Use a provider, and own the domain.

Open rates mislead, by the way. Some mail apps load every image in advance, so "opened" may mean nothing.

## Push

Apple's **APNs** and Google's **FCM** hold the only connection to the phone. Your app asks the user, receives a **token**, and sends it to you. You send messages to that token.

- One person has several devices, so store many tokens for each user.
- Tokens change and die. When the provider says a token is no longer registered, delete it.
- Set a **time to live**. "Your taxi is here" is useless after an hour.
- Use a **collapse key**, so that ten score updates become one.
- Keep private text out of it. It appears on a locked screen.

People get asked for permission once. Ask when it makes sense, such as after a first order, and never on first launch.

## Text messages

Each country has its own rules, and some require registering before you can send. A message holds 160 plain characters, or 70 if it includes a single emoji or many non-Latin letters, after which you pay for two.

Watch for **pumping fraud**: criminals request thousands of codes to expensive numbers and take a share of the fee. Limit by number, address and country, and block countries you don't serve.

Texts are also the weakest second factor, because a number can be stolen. Prefer passkeys or an app.

## Respecting attention

- **Preferences** by topic and channel, on one page
- **Quiet hours** in the *person's* time zone
- **Limits**, such as at most three pushes a day
- **Grouping**: "Ana and 11 others liked your photo"
- Security alerts skip these rules, and nothing else does

Every message you send makes the next one worth a little less. Measure how many people turn you off, not just how many tap.

## Sending to ten million

At 5,000 a second, ten million messages take 33 minutes. Ask whether that's acceptable before you build more. Read users in batches and note your position, so a restart continues where it stopped. Check just before sending that the campaign hasn't been cancelled. And prepare for your *own* success: a push to ten million people is a traffic spike that you scheduled yourself.

> **Remember:** separate urgent from bulk, give every message a key, and treat attention as something that runs out.

```quiz
Q: Password resets arrive 40 minutes late whenever marketing sends a campaign. What's the fix?
- A faster email provider
* A separate queue and workers for urgent messages
- Send campaigns less often
> They share a line. Give urgent mail its own, and ideally its own sending domain.
Q: What does DKIM prove?
* The message was signed by the domain and not changed on the way
- The reader opened it
- The content is safe
> It's a signature. Spammers can sign their own domains too, which is why reputation matters as well.
```
