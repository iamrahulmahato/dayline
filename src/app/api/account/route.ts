import { fail, json, requireUser } from "@/lib/server/http";
import { endSession } from "@/lib/server/session";
import { deleteAccount } from "@/lib/server/users";

/** Deletes the account. Tasks, settings, and subscriptions go with it. */
export async function DELETE(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  try {
    await deleteAccount(auth.user.id);
  } catch (err) {
    console.error("DELETE /api/account", (err as Error).message);
    return fail(500, "Couldn't delete the account.");
  }
  await endSession();
  return json({ ok: true });
}
