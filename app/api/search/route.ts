import { NextResponse } from "next/server";
import { search } from "@/lib/knowledge";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const results = search(q.slice(0, 300), 5);
  return NextResponse.json({ query: q, count: results.length, results });
}