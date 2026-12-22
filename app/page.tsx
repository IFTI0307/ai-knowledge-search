"use client";

import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  BookOpen,
  Users,
  Clock,
  ShieldCheck,
  Activity,
  CircleHelp,
  Bell,
  ChevronDown,
  Paperclip,
  Settings,
  Zap,
  Layers,
  Copy,
  ThumbsUp,
  ThumbsDown,
  Bookmark,
  RefreshCw,
  Building2,
  DollarSign,
  Wrench,
  Target,
  EllipsisVertical,
  Gem,
  Filter,
  Calendar,
  FileText,
  X,
  Trash2,
} from "lucide-react";

/* ---------- static data ---------- */

type View = "ask" | "history" | "library";

const NAV: { label: string; icon: typeof Sparkles; view?: View }[] = [
  { label: "Ask AI", icon: Sparkles, view: "ask" },
  { label: "Source Library", icon: BookOpen, view: "library" },
  { label: "Department Knowledge", icon: Users },
  { label: "Answer History", icon: Clock, view: "history" },
  { label: "Access Control", icon: ShieldCheck },
  { label: "Admin Analytics", icon: Activity },
];

const VIEW_TEXT: Record<View, { title: string; sub: string }> = {
  ask: { title: "Ask AI", sub: "Get accurate answers from your company knowledge." },
  library: { title: "Source Library", sub: "Every document the AI can search." },
  history: { title: "Answer History", sub: "Your recent answers, saved in this browser." },
};

const CHIPS = ["Slack", "Notion", "Google Drive", "Wikis", "Docs"];

const SUGGESTED = [
  { q: "What is our remote work policy?", icon: Building2 },
  { q: "How do I request budget approval?", icon: DollarSign },
  { q: "What tools do we use for analytics?", icon: Wrench },
  { q: "Where can I find the OKR process?", icon: Target },
];

const DEFAULT_FOLLOW_UPS = [
  "What are the in-office expectations?",
  "How do I request remote work?",
  "What equipment is provided?",
  "How is performance measured remotely?",
];

const MAX_FILES = 5;
const MAX_BYTES = 50_000;
const UPLOADS_KEY = "kb_uploads_v1";
const HISTORY_KEY = "kb_history_v1";
const MAX_HISTORY = 30;

function srcStyle(name: string) {
  switch (name) {
    case "Slack":
      return { cls: "bg-fuchsia-500 text-white", icon: "#" };
    case "Notion":
      return { cls: "bg-white text-black", icon: "N" };
    case "Google Drive":
      return { cls: "bg-emerald-500 text-white", icon: "▲" };
    case "Wikis":
      return { cls: "bg-slate-500 text-white", icon: "W" };
    case "Docs":
      return { cls: "bg-blue-500 text-white", icon: "D" };
    case "Upload":
      return { cls: "bg-amber-400 text-black", icon: "↑" };
    default:
      return { cls: "bg-indigo-500 text-white", icon: "•" };
  }
}

/* ---------- types ---------- */

type Source = { title: string; source: string; updated: string; snippet: string };
type Upload = { name: string; text: string };

type Doc = {
  title: string;
  source: string;
  department: string;
  updated: string;
  words: number;
  preview: string;
  fileName?: string; // only for uploads
};

type Answer = {
  question: string;
  time: string;
  seconds: number;
  summary: string;
  points: string[];
  related: string[];
  followUps: string[];
  confidence: number;
  sources: Source[];
};

type HistoryItem = { id: number; answer: Answer };

/* ---------- helpers ---------- */

function confidenceLabel(c: number) {
  if (c >= 80) return { text: "High confidence", dot: "bg-emerald-400" };
  if (c >= 60) return { text: "Medium confidence", dot: "bg-amber-400" };
  return { text: "Low confidence", dot: "bg-rose-400" };
}

function formatWhen(ts: number) {
  const d = new Date(ts);
  return (
    d.toLocaleDateString([], { day: "numeric", month: "short" }) +
    ", " +
    d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  );
}

function uploadToDoc(u: Upload): Doc {
  const text = u.text.replace(/\r\n/g, "\n");
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  const meta: Record<string, string> = {};
  if (m) {
    for (const line of m[1].split("\n")) {
      const i = line.indexOf(":");
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  const body = text.replace(/^---\n[\s\S]*?\n---\n/, "");
  return {
    title: meta.title || u.name,
    source: "Upload",
    department: meta.department || "Uploaded",
    updated: "Uploaded by you",
    words: body.split(/\s+/).filter(Boolean).length,
    preview: body.replace(/\s+/g, " ").trim().slice(0, 140) + "...",
    fileName: u.name,
  };
}

/* ---------- page ---------- */

export default function Home() {
  const [view, setView] = useState<View>("ask");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentQ, setCurrentQ] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [copied, setCopied] = useState(false);
  const [vote, setVote] = useState<"up" | "down" | null>(null);

  const [uploads, setUploads] = useState<Upload[]>([]);
  const [uploadMsg, setUploadMsg] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [docs, setDocs] = useState<Doc[]>([]);
  const [docsLoaded, setDocsLoaded] = useState(false);
  const [department, setDepartment] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");

  // load saved uploads + history from the browser
  useEffect(() => {
    try {
      const raw = localStorage.getItem(UPLOADS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setUploads(
            parsed
              .filter((u) => u && typeof u.name === "string" && typeof u.text === "string")
              .slice(0, MAX_FILES)
          );
        }
      }
    } catch {
      // ignore
    }
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setHistory(
            parsed
              .filter(
                (h) =>
                  h &&
                  typeof h.id === "number" &&
                  h.answer &&
                  typeof h.answer.question === "string" &&
                  typeof h.answer.summary === "string"
              )
              .slice(0, MAX_HISTORY)
          );
        }
      }
    } catch {
      // ignore
    }
    setLoaded(true);
  }, []);

  // load the built-in document list
  useEffect(() => {
    fetch("/api/docs")
      .then((r) => r.json())
      .then((d) => setDocs(Array.isArray(d.docs) ? d.docs : []))
      .catch(() => setDocs([]))
      .finally(() => setDocsLoaded(true));
  }, []);

  // save uploads
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(UPLOADS_KEY, JSON.stringify(uploads));
    } catch {
      // ignore
    }
  }, [uploads, loaded]);

  // save history
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history, loaded]);

  /* ---- filters ---- */
  const allDocs: Doc[] = [...docs, ...uploads.map(uploadToDoc)];
  const departments = Array.from(new Set(allDocs.map((d) => d.department))).sort();
  const sourcesList = Array.from(new Set(allDocs.map((d) => d.source))).sort();
  const effDept = departments.includes(department) ? department : "";
  const effSource = sourcesList.includes(sourceFilter) ? sourceFilter : "";
  const filtersActive = !!(effDept || effSource);
  const visibleDocs = allDocs.filter(
    (d) => (!effDept || d.department === effDept) && (!effSource || d.source === effSource)
  );

  function clearFilters() {
    setDepartment("");
    setSourceFilter("");
  }

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const next = [...uploads];
    const problems: string[] = [];

    for (const f of files) {
      if (!/\.(txt|md|markdown)$/i.test(f.name)) {
        problems.push(`${f.name}: only .txt or .md files`);
        continue;
      }
      if (f.size > MAX_BYTES) {
        problems.push(`${f.name}: too big (max 50 KB)`);
        continue;
      }
      const text = (await f.text()).slice(0, MAX_BYTES);
      if (!text.trim()) {
        problems.push(`${f.name}: file is empty`);
        continue;
      }
      const existing = next.findIndex((u) => u.name === f.name);
      if (existing >= 0) {
        next[existing] = { name: f.name, text };
      } else {
        if (next.length >= MAX_FILES) {
          problems.push(`Max ${MAX_FILES} files`);
          break;
        }
        next.push({ name: f.name, text });
      }
    }
    setUploads(next);
    setUploadMsg(problems.join(" • "));
  }

  function removeUpload(name: string) {
    setUploads((prev) => prev.filter((u) => u.name !== name));
    setUploadMsg("");
  }

  async function ask(q: string) {
    const question = q.trim();
    if (!question || loading) return;

    setView("ask");
    setLoading(true);
    setError("");
    setCurrentQ(question);
    setInput("");
    setVote(null);
    setShowAll(false);
    const t0 = Date.now();

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          uploads,
          filters: { department: effDept, source: effSource },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");

      const newAnswer: Answer = {
        question,
        time:
          "Today at " +
          new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        seconds: Math.round(((Date.now() - t0) / 1000) * 10) / 10,
        summary: data.summary,
        points: data.points ?? [],
        related: data.related ?? [],
        followUps: data.followUps?.length ? data.followUps : DEFAULT_FOLLOW_UPS,
        confidence: data.confidence ?? 0,
        sources: data.sources ?? [],
      };
      setAnswer(newAnswer);
      setHistory((prev) => [{ id: Date.now(), answer: newAnswer }, ...prev].slice(0, MAX_HISTORY));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function openFromHistory(item: HistoryItem) {
    setAnswer({ ...item.answer, time: formatWhen(item.id) });
    setCurrentQ(item.answer.question);
    setError("");
    setVote(null);
    setShowAll(false);
    setView("ask");
  }

  function deleteHistory(id: number) {
    setHistory((prev) => prev.filter((h) => h.id !== id));
  }

  function clearHistory() {
    setHistory([]);
  }

  function copyAnswer() {
    if (!answer) return;
    const text =
      answer.summary + "\n\n" + answer.points.map((p) => "- " + p).join("\n");
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const conf = answer ? confidenceLabel(answer.confidence) : null;
  const shownSources = answer ? (showAll ? answer.sources : answer.sources.slice(0, 3)) : [];
  const hiddenCount = answer ? Math.max(0, answer.sources.length - 3) : 0;
  const followUps = answer?.followUps ?? DEFAULT_FOLLOW_UPS;

  /* ---- shared filter bar (used in Ask + Library) ---- */
  const filterBar = (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <div className="mb-1 text-[11px] text-slate-500">Department</div>
        <div className="relative">
          <Users
            size={13}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <select
            value={effDept}
            onChange={(e) => setDepartment(e.target.value)}
            style={{ colorScheme: "dark" }}
            className="w-48 appearance-none rounded-lg border border-white/10 bg-[#11141d] py-2 pl-9 pr-8 text-xs text-slate-200 outline-none hover:border-indigo-500/50 focus:border-indigo-500"
          >
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <ChevronDown
            size={13}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
        </div>
      </div>

      <div title="Coming soon" className="opacity-50">
        <div className="mb-1 text-[11px] text-slate-500">Date range (soon)</div>
        <button
          disabled
          className="flex w-48 cursor-not-allowed items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-200"
        >
          <span className="flex items-center gap-2">
            <Calendar size={13} className="text-slate-400" /> Last 30 days
          </span>
          <ChevronDown size={13} className="text-slate-400" />
        </button>
      </div>

      <div>
        <div className="mb-1 text-[11px] text-slate-500">Sources</div>
        <div className="relative">
          <Filter
            size={13}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <select
            value={effSource}
            onChange={(e) => setSourceFilter(e.target.value)}
            style={{ colorScheme: "dark" }}
            className="w-48 appearance-none rounded-lg border border-white/10 bg-[#11141d] py-2 pl-9 pr-8 text-xs text-slate-200 outline-none hover:border-indigo-500/50 focus:border-indigo-500"
          >
            <option value="">All sources</option>
            {sourcesList.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <ChevronDown
            size={13}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
        </div>
      </div>

      <button
        onClick={clearFilters}
        disabled={!filtersActive}
        className="ml-auto flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 disabled:opacity-40"
      >
        <RefreshCw size={12} /> Clear filters
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#05060a] p-3 md:p-5">
      <div className="mx-auto flex h-[calc(100vh-1.5rem)] max-w-[1400px] overflow-hidden rounded-3xl border border-white/10 bg-[#0b0d14] md:h-[calc(100vh-2.5rem)]">
        {/* ---------- SIDEBAR ---------- */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-white/[0.06] bg-[#0a0c13] p-4 lg:flex">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
              <Sparkles size={20} />
            </div>
            <div className="text-sm font-semibold leading-tight">
              AI Internal
              <br />
              Knowledge Search
            </div>
          </div>

          <button className="mb-5 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm">
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-[10px] font-bold">
                AC
              </span>
              Acme Corp
            </span>
            <ChevronDown size={16} className="text-slate-400" />
          </button>

          <nav className="flex flex-col gap-1">
            {NAV.map(({ label, icon: Icon, view: target }) => {
              const active = target === view;
              return (
                <button
                  key={label}
                  onClick={() => target && setView(target)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                    active
                      ? "bg-indigo-500/20 text-white"
                      : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                  }`}
                >
                  <Icon size={17} />
                  {label}
                  {target === "history" && history.length > 0 && (
                    <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">
                      {history.length}
                    </span>
                  )}
                  {target === "library" && allDocs.length > 0 && (
                    <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">
                      {allDocs.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-auto space-y-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                <Gem size={15} className="text-indigo-400" /> Pro Plan
              </div>
              <div className="mb-1 flex justify-between text-xs text-slate-400">
                <span>Usage this month</span>
                <span>78%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10">
                <div className="h-1.5 w-[78%] rounded-full bg-indigo-500" />
              </div>
              <div className="mt-2 text-xs text-slate-500">Resets in 12 days</div>
            </div>

            <div className="flex items-center gap-3 rounded-xl p-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-orange-300 text-sm font-bold text-black">
                O
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">Olivia Rhye</div>
                <div className="truncate text-xs text-slate-500">olivia@acme.com</div>
              </div>
              <EllipsisVertical size={16} className="text-slate-500" />
            </div>
          </div>
        </aside>

        {/* ---------- MAIN ---------- */}
        <main className="min-w-0 flex-1 overflow-y-auto p-5 md:p-7">
          {/* header */}
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h1 className="text-xl font-semibold">{VIEW_TEXT[view].title}</h1>
              <p className="text-sm text-slate-400">{VIEW_TEXT[view].sub}</p>
            </div>
            <div className="flex items-center gap-3">
              <button className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-300">
                <CircleHelp size={16} />
              </button>
              <button className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-300">
                <Bell size={16} />
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-500 text-[10px] font-bold text-white">
                  3
                </span>
              </button>
              <div className="hidden items-center gap-2 rounded-xl border border-white/10 px-3 py-1.5 sm:flex">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-orange-300 text-xs font-bold text-black">
                  O
                </div>
                <div className="text-xs leading-tight">
                  <div className="font-medium text-slate-200">Olivia Rhye</div>
                  <div className="text-slate-500">Product Team</div>
                </div>
                <ChevronDown size={14} className="text-slate-400" />
              </div>
            </div>
          </div>

          {/* mobile tabs (sidebar is hidden on small screens) */}
          <div className="mb-5 flex w-fit rounded-full border border-white/10 p-0.5 text-xs lg:hidden">
            {(["ask", "library", "history"] as View[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`rounded-full px-4 py-1.5 capitalize ${
                  view === v ? "bg-indigo-500/30 text-white" : "text-slate-400"
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          {view === "history" ? (
            /* ---------- HISTORY VIEW ---------- */
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm text-slate-400">
                  {history.length} saved answer{history.length === 1 ? "" : "s"} (max {MAX_HISTORY})
                </div>
                {history.length > 0 && (
                  <button
                    onClick={clearHistory}
                    className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-rose-300 hover:border-rose-400/50"
                  >
                    <Trash2 size={13} /> Clear all
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 p-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300">
                    <Clock size={22} />
                  </div>
                  <div className="text-sm font-medium">No history yet</div>
                  <div className="max-w-sm text-xs text-slate-400">
                    Ask a question and your answers will show up here. They are stored only in
                    this browser.
                  </div>
                  <button
                    onClick={() => setView("ask")}
                    className="mt-1 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
                  >
                    Ask a question
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {history.map((h) => {
                    const c = confidenceLabel(h.answer.confidence);
                    return (
                      <div
                        key={h.id}
                        className="group flex items-start gap-3 rounded-2xl border border-white/10 bg-[#0d1019] p-4 transition hover:border-indigo-500/50"
                      >
                        <button
                          onClick={() => openFromHistory(h)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-3">
                            <div className="truncate text-sm font-medium text-slate-100">
                              {h.answer.question}
                            </div>
                            <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-300">
                              <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
                              {h.answer.confidence}%
                            </span>
                          </div>
                          <div className="mt-1 line-clamp-2 text-xs text-slate-400">
                            {h.answer.summary}
                          </div>
                          <div className="mt-2 text-[11px] text-slate-500">
                            {formatWhen(h.id)} • {h.answer.sources.length} source
                            {h.answer.sources.length === 1 ? "" : "s"}
                          </div>
                        </button>
                        <button
                          onClick={() => deleteHistory(h.id)}
                          aria-label="Delete this answer"
                          className="rounded-lg border border-white/10 p-2 text-slate-400 hover:border-rose-400/50 hover:text-rose-300"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : view === "library" ? (
            /* ---------- LIBRARY VIEW ---------- */
            <div>
              <div className="mb-4">{filterBar}</div>
              <div className="mb-3 text-sm text-slate-400">
                {visibleDocs.length} document{visibleDocs.length === 1 ? "" : "s"}
                {filtersActive ? " (filtered)" : ""}
              </div>

              {!docsLoaded ? (
                <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-xs text-slate-500">
                  Loading documents...
                </div>
              ) : visibleDocs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-xs text-slate-500">
                  No documents match these filters.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleDocs.map((d) => {
                    const st = srcStyle(d.source);
                    return (
                      <div
                        key={d.source + d.title}
                        className="flex flex-col rounded-2xl border border-white/10 bg-[#0d1019] p-4"
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${st.cls}`}
                          >
                            {st.icon}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium">{d.title}</div>
                            <div className="text-[11px] text-slate-500">
                              {d.source} {d.updated ? `• ${d.updated}` : ""}
                            </div>
                          </div>
                          {d.fileName && (
                            <button
                              onClick={() => removeUpload(d.fileName as string)}
                              aria-label={`Remove ${d.title}`}
                              className="rounded-lg border border-white/10 p-1.5 text-slate-400 hover:border-rose-400/50 hover:text-rose-300"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                        <div className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-400">
                          {d.preview}
                        </div>
                        <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-500">
                          <span className="rounded-full border border-white/10 px-2 py-0.5 text-slate-300">
                            {d.department}
                          </span>
                          <span>{d.words} words</span>
                        </div>
                        <button
                          onClick={() => ask(`Summarize ${d.title}`)}
                          disabled={loading}
                          className="mt-3 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200 transition hover:border-indigo-500/50 disabled:opacity-60"
                        >
                          ✨ Ask about this
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* ---------- ASK VIEW ---------- */
            <>
              {/* search box */}
              <div className="rounded-2xl border border-indigo-500/60 bg-[#0d1019] p-4 shadow-[0_0_30px_-10px_rgba(99,102,241,0.5)]">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) ask(input);
                  }}
                  placeholder="Ask a question about company knowledge..."
                  rows={2}
                  maxLength={300}
                  className="w-full resize-none bg-transparent text-sm text-slate-200 placeholder-slate-500 outline-none"
                />

                {uploads.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {uploads.map((u) => (
                      <span
                        key={u.name}
                        className="flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-xs text-amber-200"
                      >
                        <FileText size={12} />
                        {u.name}
                        <span className="text-amber-200/60">
                          {Math.max(1, Math.round(u.text.length / 1000))} KB
                        </span>
                        <button
                          onClick={() => removeUpload(u.name)}
                          aria-label={`Remove ${u.name}`}
                          className="text-amber-200/70 hover:text-white"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                {uploadMsg && <div className="mt-2 text-xs text-rose-300">⚠️ {uploadMsg}</div>}

                <div className="mt-2 flex items-center justify-between">
                  <div className="flex gap-2">
                    <button className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300">
                      <Sparkles size={13} /> Focus <ChevronDown size={12} />
                    </button>
                    <button
                      onClick={() => fileRef.current?.click()}
                      className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:border-amber-400/50 hover:text-amber-200"
                    >
                      <Paperclip size={13} /> Attach{uploads.length ? ` (${uploads.length})` : ""}
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept=".txt,.md,.markdown,text/plain,text/markdown"
                      multiple
                      className="hidden"
                      onChange={handleFiles}
                    />
                  </div>
                  <button
                    onClick={() => ask(input)}
                    disabled={loading}
                    className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
                  >
                    <Sparkles size={15} />
                    {loading ? "Thinking..." : "Ask AI"}
                    <span className="rounded bg-white/15 px-1.5 text-[10px]">Ctrl ⏎</span>
                  </button>
                </div>
                <div className="mt-2 text-[11px] text-slate-500">
                  📎 Attach up to {MAX_FILES} .txt / .md files (50 KB each). Files and answer history
                  stay in your browser. Don&apos;t upload sensitive data.
                </div>
              </div>

              {/* source chips */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {CHIPS.map((c) => {
                  const s = srcStyle(c);
                  return (
                    <div
                      key={c}
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-200"
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${s.cls}`}
                      >
                        {s.icon}
                      </span>
                      {c}
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    </div>
                  );
                })}
                <button className="ml-auto flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200">
                  <Settings size={13} /> Manage sources
                </button>
              </div>

              {/* suggested */}
              <div className="mt-5">
                <div className="mb-2 text-xs text-slate-400">Suggested questions</div>
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  {SUGGESTED.map(({ q, icon: Icon }) => (
                    <button
                      key={q}
                      onClick={() => ask(q)}
                      disabled={loading}
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left text-xs text-slate-200 transition hover:border-indigo-500/50 hover:bg-white/[0.06] disabled:opacity-60"
                    >
                      <Icon size={14} className="shrink-0 text-slate-400" />
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* filters */}
              <div className="mt-5">
                {filterBar}
                {filtersActive && (
                  <div className="mt-2 text-[11px] text-indigo-300">
                    🔎 Searching only: {[effDept, effSource].filter(Boolean).join(" • ")}
                  </div>
                )}
              </div>

              {/* error */}
              {error && (
                <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  ⚠️ {error}
                </div>
              )}

              {/* answer + sources */}
              <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_340px]">
                {/* answer card */}
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d1019]">
                  {!answer && !loading ? (
                    <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 p-8 text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300">
                        <Sparkles size={22} />
                      </div>
                      <div className="text-sm font-medium">Ask your first question</div>
                      <div className="max-w-sm text-xs text-slate-400">
                        Pick a suggested question above or type your own. Answers come from the
                        company documents, with sources.
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 border-b border-white/[0.06] p-4">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500/30 text-xs font-bold text-indigo-200">
                          O
                        </div>
                        <div>
                          <div className="text-sm font-medium">
                            {loading ? currentQ : answer?.question}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {loading ? "Searching knowledge..." : answer?.time}
                          </div>
                        </div>
                      </div>

                      <div className="p-4">
                        <div className="mb-3 flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
                              <Sparkles size={15} />
                            </div>
                            <div>
                              <div className="text-sm font-medium text-indigo-300">AI Answer</div>
                              <div className="text-[11px] text-slate-500">
                                {loading ? "Thinking..." : `${answer?.time} • ${answer?.seconds}s`}
                              </div>
                            </div>
                          </div>
                          {!loading && conf && answer && (
                            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] text-slate-200">
                              <span className={`h-2 w-2 rounded-full ${conf.dot}`} />
                              {conf.text}
                              <span className="rounded bg-white/10 px-1.5">{answer.confidence}%</span>
                            </div>
                          )}
                        </div>

                        {loading ? (
                          <div className="space-y-2 py-4">
                            <div className="h-3 w-3/4 animate-pulse rounded bg-white/10" />
                            <div className="h-3 w-full animate-pulse rounded bg-white/10" />
                            <div className="h-3 w-2/3 animate-pulse rounded bg-white/10" />
                          </div>
                        ) : (
                          answer && (
                            <>
                              <p className="text-sm leading-relaxed text-slate-200">{answer.summary}</p>

                              {answer.points.length > 0 && (
                                <>
                                  <div className="mt-4 text-xs font-medium text-indigo-300">
                                    Key points
                                  </div>
                                  <ul className="mt-2 space-y-1.5 text-sm text-slate-200">
                                    {answer.points.map((p) => (
                                      <li key={p} className="flex gap-2">
                                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-indigo-400" />
                                        {p}
                                      </li>
                                    ))}
                                  </ul>
                                </>
                              )}

                              {answer.related.length > 0 && (
                                <>
                                  <div className="mt-4 text-xs font-medium text-indigo-300">
                                    Related policies
                                  </div>
                                  <ul className="mt-2 space-y-1 text-sm text-indigo-400">
                                    {answer.related.map((r) => (
                                      <li key={r} className="flex gap-2">
                                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-indigo-400" />
                                        <span className="cursor-pointer hover:underline">{r}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </>
                              )}
                            </>
                          )
                        )}
                      </div>

                      <div className="flex items-center gap-5 border-t border-white/[0.06] px-4 py-3 text-xs text-slate-400">
                        <button onClick={copyAnswer} className="flex items-center gap-1.5 hover:text-slate-200">
                          <Copy size={13} /> {copied ? "Copied!" : "Copy"}
                        </button>
                        <button
                          onClick={() => setVote("up")}
                          className={`flex items-center gap-1.5 hover:text-slate-200 ${
                            vote === "up" ? "text-emerald-400" : ""
                          }`}
                        >
                          <ThumbsUp size={13} /> Good answer
                        </button>
                        <button
                          onClick={() => setVote("down")}
                          className={`flex items-center gap-1.5 hover:text-slate-200 ${
                            vote === "down" ? "text-rose-400" : ""
                          }`}
                        >
                          <ThumbsDown size={13} /> Not useful
                        </button>
                        <button className="ml-auto hover:text-slate-200">
                          <Bookmark size={14} />
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* stats + sources */}
                <div className="rounded-2xl border border-white/10 bg-[#0d1019] p-4">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      {
                        v: answer && !loading ? `${answer.seconds}s` : "—",
                        l: "Response time",
                        icon: Zap,
                        c: "text-indigo-400",
                      },
                      {
                        v: answer && !loading ? String(answer.sources.length) : "—",
                        l: "Sources used",
                        icon: Layers,
                        c: "text-blue-400",
                      },
                      {
                        v: answer && !loading ? `${answer.confidence}%` : "—",
                        l: "Confidence",
                        icon: ShieldCheck,
                        c: "text-emerald-400",
                      },
                    ].map(({ v, l, icon: Icon, c }) => (
                      <div key={l} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                        <div className="flex items-center justify-between">
                          <div className="text-lg font-semibold">{v}</div>
                          <Icon size={15} className={c} />
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">{l}</div>
                      </div>
                    ))}
                  </div>

                  <div className="mb-2 mt-4 flex items-center justify-between">
                    <div className="text-sm font-medium">Sources</div>
                    {answer && answer.sources.length > 3 && (
                      <button
                        onClick={() => setShowAll(!showAll)}
                        className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-slate-300"
                      >
                        {showAll ? "Show less" : "View all"}
                      </button>
                    )}
                  </div>

                  {!answer || loading ? (
                    <div className="rounded-xl border border-dashed border-white/10 p-4 text-xs text-slate-500">
                      Sources used for the answer will appear here.
                    </div>
                  ) : answer.sources.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/10 p-4 text-xs text-slate-500">
                      No matching sources found.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {shownSources.map((s, i) => {
                        const st = srcStyle(s.source);
                        return (
                          <div
                            key={s.title}
                            className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
                          >
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/20 text-[10px] text-slate-400">
                              {i + 1}
                            </div>
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${st.cls}`}
                            >
                              {st.icon}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium">{s.title}</div>
                              <div className="text-[11px] text-slate-500">
                                {s.source} • {s.updated}
                              </div>
                              <div className="mt-1 text-[11px] leading-snug text-slate-400">
                                {s.snippet}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {answer && !showAll && hiddenCount > 0 && (
                    <button
                      onClick={() => setShowAll(true)}
                      className="mt-2 text-xs text-indigo-400 hover:underline"
                    >
                      +{hiddenCount} more sources
                    </button>
                  )}
                </div>
              </div>

              {/* follow-ups */}
              <div className="mt-4 rounded-2xl border border-white/10 bg-[#0d1019] p-4">
                <div className="mb-2 text-sm font-medium">Follow-up questions</div>
                <div className="flex flex-wrap items-center gap-2">
                  {followUps.map((f) => (
                    <button
                      key={f}
                      onClick={() => ask(f)}
                      disabled={loading}
                      className="rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2 text-xs text-slate-200 transition hover:border-indigo-500/50 disabled:opacity-60"
                    >
                      {f}
                    </button>
                  ))}
                  <button
                    onClick={() => setAnswer(null)}
                    className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-400"
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}