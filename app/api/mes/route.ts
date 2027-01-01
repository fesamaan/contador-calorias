import { z } from "zod";
import { withProfile } from "@/lib/http";
import { monthKcal } from "@/lib/repo";

const Month = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/);

export const GET = (req: Request) => withProfile((q, p) => monthKcal(q, p.id, Month.parse(new URL(req.url).searchParams.get("m"))));
