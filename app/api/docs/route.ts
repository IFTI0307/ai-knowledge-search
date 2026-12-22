import { NextResponse } from "next/server";
import { listDocs } from "@/lib/knowledge";

export async function GET(req: Request) {
  const department = new URL(req.url).searchParams.get("department");
  let docs = listDocs();
  if (department) docs = docs.filter((d) => d.department === department);
  return NextResponse.json({ docs });
}