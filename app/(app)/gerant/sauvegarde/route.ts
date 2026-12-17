import { toDateKey } from "@/lib/dates";
import { readDatabaseCopy } from "@/lib/server/backup";
import { requireRole } from "@/lib/server/session";

/** Downloads a copy of the whole database. Gérant only: it holds every file, payment and pay. */
export async function GET() {
  await requireRole("direction");
  return new Response(readDatabaseCopy(), {
    headers: {
      "Content-Type": "application/vnd.sqlite3",
      "Content-Disposition": `attachment; filename="auto-ecole-anis-${toDateKey()}.db"`,
      "Cache-Control": "private, no-store",
    },
  });
}
