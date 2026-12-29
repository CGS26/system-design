import { searchItems } from "@/lib/content";

// Built once and fetched when search first opens, so pages don't carry it.
export const dynamic = "force-static";
export const GET = () => Response.json(searchItems());
