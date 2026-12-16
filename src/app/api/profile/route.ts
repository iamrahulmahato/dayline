import { fail, json, readJson, requireUser } from "@/lib/server/http";
import { profileSchema } from "@/lib/server/schemas";
import { DayWindowError, updateProfile } from "@/lib/server/users";

export async function PATCH(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, profileSchema);
  if (!body.ok) return body.response;
  try {
    const profile = await updateProfile(auth.user.id, body.data);
    if (!profile) return fail(401, "Sign in again to continue.");
    return json({ profile });
  } catch (err) {
    if (err instanceof DayWindowError) return fail(422, err.message);
    console.error("PATCH /api/profile", (err as Error).message);
    return fail(500, "Couldn't save your settings.");
  }
}
