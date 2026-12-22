import fs from "fs";
import path from "path";

export type Chunk = {
  id: string;
  title: string;
  source: string;
  updated: string;
  department: string;
  text: string;
};

export type Result = Chunk & { score: number };

export type Filters = { department?: string; source?: string };

export type DocMeta = {
  title: string;
  source: string;
  department: string;
  updated: string;
  words: number;
  preview: string;
};

const STOP = new Set(
  "a an the is are was were be been of to in on at for from with by and or but if then so as it its this that these those do does did how what where when who which can could should would our we you your i my me us they them their there here about into over under up down out not no yes".split(
    " "
  )
);

function stem(w: string) {
  if (w.endsWith("ies") && w.length > 4) return w.slice(0, -3) + "y";
  if (w.endsWith("ing") && w.length > 5) return w.slice(0, -3);
  if (w.endsWith("ed") && w.length > 4) return w.slice(0, -2);
  if (w.endsWith("s") && !w.endsWith("ss") && w.length > 3) return w.slice(0, -1);
  return w;
}

function tokenize(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
}

export function parseDoc(raw: string) {
  const text = raw.replace(/\r\n/g, "\n");
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const meta: Record<string, string> = {};
  let body = text;
  if (m) {
    body = m[2];
    for (const line of m[1].split("\n")) {
      const i = line.indexOf(":");
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return { meta, body };
}

type DocInfo = {
  id: string;
  title: string;
  source: string;
  updated: string;
  department: string;
};

/** split a document body into chunks of ~600 characters */
export function chunkText(info: DocInfo, body: string): Chunk[] {
  const chunks: Chunk[] = [];
  let current = "";
  let n = 0;
  const push = () => {
    if (!current.trim()) return;
    chunks.push({
      id: info.id + "#" + n++,
      title: info.title,
      source: info.source,
      updated: info.updated,
      department: info.department,
      text: current.trim(),
    });
    current = "";
  };
  for (const para of body.split(/\n\s*\n/)) {
    if ((current + para).length > 600) push();
    current += para + "\n\n";
  }
  push();
  return chunks;
}

/** turn a file uploaded by a visitor into chunks */
export function chunksFromUpload(name: string, raw: string, index: number): Chunk[] {
  const { meta, body } = parseDoc(raw);
  return chunkText(
    {
      id: "upload-" + index,
      title: meta.title || name,
      source: "Upload",
      updated: "Uploaded by you",
      department: meta.department || "Uploaded",
    },
    body
  );
}

function loadChunks(): Chunk[] {
  const dir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dir)) return [];
  const chunks: Chunk[] = [];

  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".md")) continue;
    const raw = fs.readFileSync(path.join(dir, file), "utf8");
    const { meta, body } = parseDoc(raw);
    chunks.push(
      ...chunkText(
        {
          id: file,
          title: meta.title || file,
          source: meta.source || "Docs",
          updated: meta.updated || "",
          department: meta.department || "General",
        },
        body
      )
    );
  }
  return chunks;
}

let cache: Chunk[] | null = null;
function getChunks() {
  if (process.env.NODE_ENV === "production" && cache) return cache;
  cache = loadChunks();
  return cache;
}

/** one entry per built-in document (used by the Source Library + filters) */
export function listDocs(): DocMeta[] {
  const map = new Map<string, DocMeta>();
  for (const c of getChunks()) {
    const words = c.text.split(/\s+/).filter(Boolean).length;
    const prev = map.get(c.title);
    if (prev) {
      prev.words += words;
    } else {
      map.set(c.title, {
        title: c.title,
        source: c.source,
        department: c.department,
        updated: c.updated,
        words,
        preview: c.text.replace(/\s+/g, " ").slice(0, 140) + "...",
      });
    }
  }
  return Array.from(map.values());
}

/** BM25 ranking over the built-in docs + any extra (uploaded) chunks */
export function search(
  query: string,
  k = 5,
  extra: Chunk[] = [],
  filters: Filters = {}
): Result[] {
  let chunks = [...getChunks(), ...extra];
  if (filters.department) chunks = chunks.filter((c) => c.department === filters.department);
  if (filters.source) chunks = chunks.filter((c) => c.source === filters.source);

  const qTokens = Array.from(new Set(tokenize(query)));
  if (!chunks.length || !qTokens.length) return [];

  const docs = chunks.map((c) => tokenize(c.title + " " + c.title + " " + c.text));
  const N = docs.length;
  const avgdl = docs.reduce((a, d) => a + d.length, 0) / N;
  const k1 = 1.5;
  const b = 0.75;

  const df: Record<string, number> = {};
  for (const t of qTokens) df[t] = docs.filter((d) => d.includes(t)).length;

  const results: Result[] = chunks.map((c, i) => {
    const d = docs[i];
    let score = 0;
    for (const t of qTokens) {
      const tf = d.filter((x) => x === t).length;
      if (!tf) continue;
      const idf = Math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5));
      score += (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.length) / avgdl));
    }
    return { ...c, score };
  });

  return results
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}