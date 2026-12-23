import { z } from "zod";
import { getPlayDeps } from "@/server/deps";
import { jsonError, playErrorResponse, withCaregiver } from "@/server/http";
import { respond } from "@/server/play";

const bodySchema = z.object({
  /** The scene the player was showing, so a late or repeated request changes nothing. */
  sceneKey: z.string().min(1).max(100),
  input: z.discriminatedUnion("type", [
    z.object({ type: z.literal("continue") }),
    z.object({ type: z.literal("tap"), choiceKey: z.string().min(1).max(100) }),
    z.object({ type: z.literal("say"), mode: z.enum(["text", "voice"]), text: z.string().max(500) }),
    z.object({ type: z.literal("stop") }),
    z.object({ type: z.literal("grown-up") }),
  ]),
});

export function POST(request: Request, context: RouteContext<"/api/play/sessions/[sessionId]/respond">) {
  return withCaregiver(request, async (caregiver) => {
    const { sessionId } = await context.params;
    // The body may hold what a child said. It is parsed, used once and never logged.
    const body = bodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return jsonError(400, "bad-input", "The request could not be read.");
    try {
      const turn = await respond(await getPlayDeps(), { caregiverId: caregiver.id, sessionId, ...body.data });
      return Response.json({ turn });
    } catch (error) {
      return playErrorResponse(error);
    }
  });
}
