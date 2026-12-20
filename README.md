# 🔎 AI-Powered Knowledge Search System

An internal "Ask AI" tool that answers questions from company documents, with sources and a confidence score. Built as a **RAG (Retrieval-Augmented Generation)** app.

🌍 **Live demo:** https://ai-knowledge-search-seven.vercel.app

![Screenshot](docs/screenshot.png)

## ✨ Features
- Ask questions in natural language and get a short answer with key points
- Sources panel showing exactly which documents were used
- Confidence score based on how well the question matches the documents
- Honest "I couldn't find that" answers instead of made-up ones
- AI-generated follow-up questions
- Dark dashboard UI (Next.js + Tailwind CSS)

## 🧠 How it works
1. **Retrieve:** the question is matched against document chunks using a BM25 ranking algorithm (`lib/knowledge.ts`).
2. **Filter:** only strong matches are kept.
3. **Generate:** the best chunks are sent to the Gemini API, which must answer using only that context and return structured JSON (`app/api/ask/route.ts`).
4. **Display:** the UI shows the answer, key points, sources, and follow-ups.

## 🛡️ Security
- The API key lives only in server-side environment variables, never in the browser or the repo.
- Per-visitor and daily rate limits protect the API quota.
- The AI is told to treat document text as data and ignore any instructions inside it (prompt-injection defence).
- Input length is capped.

## 🧰 Tech stack
Next.js 16 · React 19 · TypeScript · Tailwind CSS · Gemini API · Vercel

## 🚀 Run locally
```bash
git clone https://github.com/IFTI0307/ai-knowledge-search.git
cd ai-knowledge-search
npm install
```

Create a file named `.env.local`:

```
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

Then:

```bash
node seed.js   # creates sample documents in /data
npm run dev
```

Open http://localhost:3000

## 📂 Adding your own knowledge
Put `.md` files in `/data` with this header:

```
---
title: My Document
source: Notion
updated: Today
department: HR
---
Your text here...
```

## ⚠️ Limitations
- The Slack / Notion / Google Drive chips are demo labels, not real integrations.
- Documents are loaded from the `/data` folder, with no database or upload yet.
- Each question is answered independently (no chat memory).
- Search is keyword-based (BM25), not semantic embeddings.

## 🗺️ Roadmap
- [ ] Upload your own documents
- [ ] Answer history
- [ ] Working department and source filters
- [ ] Chat memory for follow-ups
- [ ] Semantic search with embeddings
- [ ] Real integrations (Google Drive, Notion)

## 👤 Author
Built by **Ifti** · Cyber Security student at APU