import { today } from "@/lib/dates";
import { db } from "@/lib/db";
import { Day, handle } from "@/lib/http";
import { getDay, getProfile } from "@/lib/repo";

export const GET = (req: Request) => handle(async () => {
  const q = await db();
  const now = today();
  const profile = await getProfile(q);
  if (!profile) return { today: now, profile: null };
  const d = new URL(req.url).searchParams.get("d");
  return getDay(q, profile, d ? Day.parse(d) : now, now);
});
