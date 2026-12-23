import { getDb } from "@/db/client";
import { jsonError, withCaregiver } from "@/server/http";
import { exportCaregiverData } from "@/server/privacy";

/** Everything stored for the signed-in account, as a JSON download. */
export function GET(request: Request) {
  return withCaregiver(request, async (caregiver) => {
    const data = await exportCaregiverData(getDb(), caregiver.id);
    if (!data) return jsonError(404, "not-found", "Account not found.");
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": 'attachment; filename="storyturn-export.json"',
        "cache-control": "no-store",
      },
    });
  });
}
