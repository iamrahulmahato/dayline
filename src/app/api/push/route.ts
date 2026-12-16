import { fail, json, readJson, requireUser } from "@/lib/server/http";
import { removeSubscription, saveSubscription } from "@/lib/server/push";
import { pushSubscriptionSchema, unsubscribeSchema } from "@/lib/server/schemas";

/** Saves this device's push subscription for the signed-in user. */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, pushSubscriptionSchema);
  if (!body.ok) return body.response;
  try {
    await saveSubscription(auth.user.id, body.data.endpoint, body.data.keys.p256dh, body.data.keys.auth);
    return json({ ok: true });
  } catch (err) {
    console.error("POST /api/push", (err as Error).message);
    return fail(500, "Couldn't turn on notifications.");
  }
}

export async function DELETE(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, unsubscribeSchema);
  if (!body.ok) return body.response;
  try {
    await removeSubscription(auth.user.id, body.data.endpoint);
    return json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/push", (err as Error).message);
    return fail(500, "Couldn't turn off notifications.");
  }
}
