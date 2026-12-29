"use client";
import { useState } from "react";
import { Glyph } from "../glyph";
import { Icon } from "./icons";
import { COMMON, COMMON_AGENTS } from "@/lib/sim/build";
import { GROUPS, KINDS, PALETTE } from "@/lib/sim/kinds";
import type { Kind } from "@/lib/sim/types";

export const kindName = (k: Kind) => (k === "client" ? "More users" : KINDS[k].name);
/** Words people type when they don't know our name for something. */
const ALSO: Partial<Record<Kind, string>> = {
  lb: "nginx haproxy elb", service: "server backend api microservice container ec2 node", cache: "redis memcached", db: "sql postgres mysql relational", cdn: "cloudflare cloudfront edge", replica: "read copy follower", queue: "sqs rabbitmq", stream: "kafka kinesis pubsub log",
  worker: "job consumer background", blob: "s3 files images storage bucket", search: "elasticsearch opensearch text", nosql: "dynamodb cassandra mongodb", fn: "lambda serverless", gateway: "rate limit kong", waf: "security ddos attack", socket: "websocket live", scheduler: "cron batch", auth: "login oauth sso", model: "ai llm gpu ml", vector: "embedding rag pinecone",
  warehouse: "bigquery snowflake redshift olap", push: "email sms phone", external: "stripe payment third party", coord: "zookeeper etcd lock leader", monitor: "logs prometheus grafana traces datadog", dns: "route53 domain", agent: "ai llm autonomous assistant bot loop agentic", tools: "mcp function calling actions plugins", memory: "context notes state checkpoint", guard: "guardrail safety moderation prompt injection filter", human: "approval review person in the loop hitl", router: "llm gateway small large model choose", client: "traffic region",
};

export function Palette({ onAdd, agents }: { onAdd: (k: Kind) => void; /** The design has agents, so offer what they need first. */ agents?: boolean }) {
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = words.length ? PALETTE.filter((k) => { const t = `${kindName(k)} ${KINDS[k].short} ${KINDS[k].group} ${ALSO[k] ?? ""}`.toLowerCase(); return words.every((w) => t.includes(w)); }) : null;
  const row = (k: Kind) => (
    <button key={k} draggable onDragStart={(e) => { e.dataTransfer.setData("application/x-part", k); e.dataTransfer.effectAllowed = "copy"; }} onClick={() => onAdd(k)} title={KINDS[k].about}
      className="flex min-h-11 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 text-left text-[15px] hover:bg-raised active:bg-sunk lg:min-h-9 lg:w-full lg:cursor-grab">
      <Glyph kind={k} size={18} />{kindName(k)}
    </button>
  );
  return (
    <>
      <label className="relative mb-2 block text-mute">
        <span className="sr-only">Find a part</span>
        <span className="absolute left-3 top-1/2 -translate-y-1/2"><Icon name="search" size={16} /></span>
        <input id="find-part" type="search" className="field !min-h-10 !pl-9 text-ink placeholder:text-mute sm:!text-[15px]" placeholder="Add a part" value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && hits?.length) { onAdd(hits[0]); setQ(""); } if (e.key === "Escape") { setQ(""); e.currentTarget.blur(); } }} />
      </label>
      {hits ? (
        hits.length ? <div className="flex gap-1 overflow-x-auto lg:grid" role="group" aria-label="Matches">{hits.map(row)}</div> : <p className="px-1 text-[15px] text-mute">Nothing matches “{q}”.</p>
      ) : (
        <div className="flex gap-1 overflow-x-auto lg:block">
          {all ? GROUPS.map((g) => (
            <div key={g} className="flex shrink-0 gap-1 lg:block lg:pb-2" role="group" aria-label={g}>
              <h3 className="hidden px-2.5 pb-0.5 pt-2 text-sm font-normal tracking-normal text-mute lg:block">{g}</h3>
              {PALETTE.filter((k) => KINDS[k].group === g).map(row)}
            </div>
          )) : <div className="flex gap-1 lg:block" role="group" aria-label="Common parts">{(agents ? COMMON_AGENTS : COMMON).map(row)}</div>}
          <button className="link min-h-11 shrink-0 whitespace-nowrap px-2.5 text-[15px] text-mute" onClick={() => setAll((a) => !a)}>{all ? "Show fewer" : `All ${PALETTE.length} parts`}</button>
        </div>
      )}
    </>
  );
}
