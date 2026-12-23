import { getPlayDeps } from "@/server/deps";
import { playErrorResponse, withCaregiver } from "@/server/http";
import { endSession } from "@/server/play";

export function POST(request: Request, context: RouteContext<"/api/play/sessions/[sessionId]/end">) {
  return withCaregiver(request, async (caregiver) => {
    const { sessionId } = await context.params;
    try {
      await endSession(await getPlayDeps(), { caregiverId: caregiver.id, sessionId });
      return Response.json({ ok: true });
    } catch (error) {
      return playErrorResponse(error);
    }
  });
}
