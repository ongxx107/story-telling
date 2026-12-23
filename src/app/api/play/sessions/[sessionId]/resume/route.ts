import { getPlayDeps } from "@/server/deps";
import { playErrorResponse, withCaregiver } from "@/server/http";
import { resumeSession } from "@/server/play";

export function POST(request: Request, context: RouteContext<"/api/play/sessions/[sessionId]/resume">) {
  return withCaregiver(request, async (caregiver) => {
    const { sessionId } = await context.params;
    try {
      const turn = await resumeSession(await getPlayDeps(), { caregiverId: caregiver.id, sessionId });
      return Response.json({ turn });
    } catch (error) {
      return playErrorResponse(error);
    }
  });
}
