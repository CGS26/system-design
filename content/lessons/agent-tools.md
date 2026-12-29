---
title: Tools an agent can use
summary: Designing the functions a model may call, connecting them with MCP, and making every call safe to repeat.
---
A model can only write text. **Tools** are the functions your code will run when that text asks for them. They decide what an agent can know, what it can change, and how badly a bad day can go.

## What a tool call looks like

You send the model a list of tools with the conversation. Each has a name, a description and a schema for its arguments:

```json
{
  "name": "find_orders",
  "description": "Orders for the signed-in customer, newest first. Use before answering any question about a delivery.",
  "input": { "status": "open | delivered | returned", "limit": "1 to 20" }
}
```

The model answers with a name and arguments. Your code checks them, runs the function, and adds the result to the conversation. Then the loop goes round again.

## The description is the interface

A person reads documentation once. A model reads your description *on every call*, and it's all it has. Most "the agent is stupid" problems are really "the tool is unclear" problems.

| Weak | Better | Why |
| --- | --- | --- |
| `query(sql)` | `find_orders(status, limit)` | Fewer ways to be wrong, and nothing to inject |
| "Gets data" | "Use before answering questions about a delivery" | Says *when*, not only what |
| `update(type, id, json)` | `change_address(order, address)` | One tool, one job |
| Returns 4,000 rows | Returns 20 and says how many more exist | Results fill the prompt |
| `Error 500` | "No order 812. Try find_orders first." | An error can teach the next step |

**Keep the list short.** With five tools the model picks well. With eighty similar ones it picks badly, and their descriptions fill the prompt before the task begins. When you have many, group them and load only those that fit the task, or give the agent one tool that searches for other tools.

## One door

Don't let each agent hold its own keys to the database. Put a **tool server** between them:

1. The agent asks the tool server to run something.
2. The server checks *who the task is for* and whether they may do this.
3. It checks the arguments, applies limits, and writes a log line.
4. Only then does it touch the real system.

You now have one place for permissions, limits and records, and one place to switch a tool off during an incident.

## MCP

Every AI app used to need its own connector for every tool. Ten apps and ten tools meant a hundred connectors. The **Model Context Protocol** (MCP) is an open standard that makes it twenty: each tool is wrapped once as a *server*, and each app speaks the protocol once as a *client*.

An MCP server can offer **tools** to call, **resources** to read and **prompts** to reuse. It runs beside the app on the same machine, or far away over HTTP.

A connector you didn't write deserves the suspicion you'd give any dependency. Its descriptions go straight into your prompt, so a hostile server can plant instructions there. Pin the version, read what it asks for, and give it only the access it needs.

A2A, short for Agent2Agent, is a related open protocol. MCP connects an agent to tools. A2A connects an agent to *other agents*, possibly run by another company.

## Reading is cheap, changing is not

Sort your tools into three piles, because they need different care:

| Kind | Examples | Care |
| --- | --- | --- |
| Look up | Search, read a record | Check permissions, limit the size |
| Change, can be undone | Draft an email, add a label | Log it, make undo easy |
| Change, can't be undone | Pay, send, delete | Ask a person, limit the amount |

An agent whose tools can *only* look things up can be wrong, but it can't do damage. Start there. Add the second pile when you trust it, and the third one tool at a time.

## Every call may happen twice

Networks fail halfway. The refund went through, the reply was lost, and the agent, seeing an error, tries again. It *will* try again, because retrying is the sensible next step.

So give each change a key made from the task and the step, such as `task-91-step-6`, and have the tool ignore a key it has already handled. This is ordinary [idempotency](/learn/idempotency), but agents make it matter more: they retry on their own, and they get creative. An agent told "refund failed" may look for a different way to give the money back.

Also decide what each tool does when it's slow. A time limit with a clear message ("search took too long, try fewer words") keeps the loop moving. Hanging for a minute stops the whole task.

## Running code

One tool deserves its own warning: "run this program". It makes an agent far more capable, and it lets a stranger's text end up as code on your machine. Run it in a **sandbox**: a throwaway machine with no secrets, no way to reach your network, and limits on time, memory and disk. Destroy it afterwards.

See what happens when tools vanish. In this design the agent saves its progress, so tasks wait. Without that, it would carry on and guess.

```sim agent-guarded
Take the tools down, then bring them back. Then try the guardrail.
```

> **Remember:** the tools are the agent's powers. Make them few, narrow and clearly described, check every call as the user, and make every change safe to repeat.

```quiz
Q: An agent keeps choosing the wrong one of 60 tools. What do you try first?
- A larger model
* Fewer tools for each task, with clearer descriptions
- A higher step limit
> Similar tools are hard to tell apart, and long lists fill the prompt. Load only those that fit the task.
Q: A payment tool times out after charging the card, and the agent retries. What prevents a second charge?
- Telling the agent to be careful
- A longer timeout
* A key for this step, which the tool refuses to handle twice
> Retries will happen. The tool has to recognise a repeat, because the agent can't know that the first try worked.
Q: What does MCP standardise?
* How AI apps connect to tools and data
- How models are trained
- How prompts are written
> Each tool is wrapped once and works with any app that speaks the protocol.
```
