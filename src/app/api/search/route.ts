import { z } from "zod";
import { getDb } from "@/db/client";
import { LANGS } from "@/lib/content/schema";
import { getEmbedder } from "@/lib/embeddings";
import { NODE_TYPES } from "@/lib/graph/build";
import { jsonError } from "@/server/http";
import { hybridSearch, MAX_QUERY_LENGTH } from "@/server/search";

const querySchema = z.object({
  q: z.string().trim().min(1).max(MAX_QUERY_LENGTH),
  lang: z.enum(LANGS).default("en"),
  type: z.enum(NODE_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

/**
 * Hybrid search over the story library: GET /api/search?q=shy+hello&lang=en
 * Public, because it only reads reviewed content and never anything about an
 * account or a child.
 */
export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = querySchema.safeParse(params);
  if (!parsed.success) return jsonError(400, "bad-input", "Use ?q=<text>&lang=en|de&type=<node type>&limit=<1-30>.");
  const { q, lang, type, limit } = parsed.data;
  const result = await hybridSearch(getDb(), await getEmbedder(), { query: q, lang, limit, types: type ? [type] : undefined });
  return Response.json(result);
}
