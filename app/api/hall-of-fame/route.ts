import { connection } from "next/server";
import { checkName, checkRun } from "@/lib/leaderboard";
import { addEntry, listEntries } from "@/lib/leaderboard-store";

// Lets the installed app (a different origin) read and post scores.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function GET() {
  // Always read the live database; never bake the list into the build.
  await connection();
  return Response.json({ entries: listEntries() }, { headers: { ...CORS, "Cache-Control": "no-store" } });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(request: Request) {
  let body: { name?: unknown; misses?: unknown; timeMs?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send JSON." }, { status: 400, headers: CORS });
  }

  const name = checkName(typeof body.name === "string" ? body.name : "");
  if (!name.ok) return Response.json({ error: name.reason }, { status: 400, headers: CORS });
  const runError = checkRun(body.misses, body.timeMs);
  if (runError) return Response.json({ error: runError }, { status: 400, headers: CORS });

  const result = addEntry(name.name, body.misses as number, Math.round(body.timeMs as number));
  return Response.json(result, { status: 201, headers: CORS });
}
