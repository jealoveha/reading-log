// Supabase Edge Function: book-cover-search
// 독후감 서재(reading-log) 표지 검색용 중계 함수 — 리디 · 교보 · 알라딘(키 있을 때) 표지 검색 결과를 돌려준다.
//
//   GET /functions/v1/book-cover-search?q=검색어
//   OPTIONS (CORS preflight) → 204
//
// 응답:
//   { query, results: [{ source, label, title, author, cover }], sources: { ridi, kyobo, aladin } }
//   - source: 'ridi' | 'kyobo' | 'aladin', label: '리디' | '교보' | '알라딘', cover: https:// URL 만
//   - sources.<key>: { ok: true, count } 또는 { ok: false, reason } (reason: no_key | timeout | http_403 | network ...)
//
// 환경 변수(선택): ALADIN_TTB_KEY — 알라딘 TTB 오픈API 키. 없으면 알라딘은 조용히 { ok:false, reason:"no_key" }.

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

const SOURCE_TIMEOUT_MS = 7000;
const MAX_QUERY_LEN = 100;
const MAX_RESULTS_PER_SOURCE = 10;
// 리디 검색 API 는 평범한 HTTP 클라이언트 UA 에 403(Cloudflare challenge)을 주므로 브라우저 UA 를 보낸다.
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

type SourceKey = "ridi" | "kyobo" | "aladin";

type CoverResult = {
  source: SourceKey;
  label: string;
  title: string;
  author: string;
  cover: string;
};

type SourceStatus = { ok: boolean; count?: number; reason?: string };

const LABEL: Record<SourceKey, string> = { ridi: "리디", kyobo: "교보", aladin: "알라딘" };

function corsJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

/* ================= 문자열 도우미 ================= */

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos|nbsp);/g, (m: string, e: string): string => {
    switch (e) {
      case "amp":
        return "&";
      case "lt":
        return "<";
      case "gt":
        return ">";
      case "quot":
        return '"';
      case "apos":
        return "'";
      case "nbsp":
        return " ";
    }
    if (e.charAt(0) === "#") {
      const code = e.charAt(1).toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      if (isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch (_e) {
          return m;
        }
      }
    }
    return m;
  });
}

function cleanText(raw: unknown): string {
  const s = String(raw == null ? "" : raw)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return decodeEntities(s).replace(/\s+/g, " ").trim();
}

function normText(s: string): string {
  return String(s == null ? "" : s)
    .toLowerCase()
    .replace(/[\s\u00b7\u2019\u2018\u201c\u201d·\-_.,:;'"()[\]{}!?~\/\\]/g, "");
}

/* https:// URL 만 남긴다 (http:// 는 https:// 로 올림) */
function httpsUrl(raw: unknown): string {
  let s = String(raw == null ? "" : raw).trim();
  if (!s) return "";
  if (s.indexOf("//") === 0) s = "https:" + s;
  s = s.replace(/^http:\/\//i, "https://");
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" || !u.hostname) return "";
    return u.href;
  } catch (_e) {
    return "";
  }
}

function joinAuthors(parts: unknown[]): string {
  const out: string[] = [];
  for (const p of parts) {
    for (const piece of String(p == null ? "" : p).split(",")) {
      const v = cleanText(piece);
      if (v && out.indexOf(v) < 0) out.push(v);
    }
  }
  return out.join(", ");
}

/* 검색어와 관련 있는 결과만 남긴다. 관련 결과가 하나도 없으면 원래 목록을 그대로 돌려준다. */
function filterRelevant(items: CoverResult[], q: string): CoverResult[] {
  const nq = normText(q);
  if (!nq) return items;
  const toks = String(q)
    .toLowerCase()
    .split(/\s+/)
    .map((t) => normText(t))
    .filter((t) => t.length >= 2);
  const keep: CoverResult[] = [];
  for (const it of items) {
    const hay = normText(it.title) + "|" + normText(it.author);
    if (hay.indexOf(nq) >= 0) {
      keep.push(it);
      continue;
    }
    if (toks.length && toks.every((t) => hay.indexOf(t) >= 0)) keep.push(it);
  }
  return keep.length ? keep : items;
}

/* 정확한 제목 일치 → 제목이 검색어로 시작 → 제목에 포함 → 나머지 순으로 안정 정렬.
   "[개정판] | 채식주의자" 같은 판본 표기는 빼고 비교한다. */
function rankTitle(t: string): string {
  let s = t.replace(/\[[^\]]*\]/g, " ").replace(/\([^)]*\)/g, " ").replace(/\{[^}]*\}/g, " ");
  // "개정판 | 채식주의자" 처럼 앞에 붙은 판본 머리말도 떼고 비교한다.
  s = s.replace(/^\s*(?:개정판|개정|완결판|완결|합본판|합본|전자책|증보판|신판|특별판)\s*[|·:\-/]?\s*/, "");
  return normText(s);
}

function rankByQuery(items: CoverResult[], q: string): CoverResult[] {
  const nq = normText(q);
  if (!nq) return items;
  const score = (nt: string): number => {
    if (nt === nq) return 0;
    if (nt.indexOf(nq) === 0) return 1;
    if (nt.indexOf(nq) >= 0) return 2;
    return 3;
  };
  return items
    .map((it, i) => {
      const nt = rankTitle(it.title);
      return { it, i, s: score(nt), len: nt.length };
    })
    .sort((a, b) => (a.s - b.s) || (a.len - b.len) || (a.i - b.i))
    .map((x) => x.it);
}

function finishSource(items: CoverResult[], q: string): CoverResult[] {
  const rel = filterRelevant(items, q);
  const ranked = rankByQuery(rel, q);
  return ranked.slice(0, MAX_RESULTS_PER_SOURCE);
}

/* ================= 리디 ================= */

type RidiBook = {
  b_id?: string | number;
  title?: string;
  web_title?: string;
  web_title_title?: string;
  author?: string;
  author2?: string;
  translator?: string;
};

const RIDI_ENDPOINT = "https://search-api.ridibooks.com/search";

async function searchRidi(q: string): Promise<CoverResult[]> {
  const url = RIDI_ENDPOINT +
    "?keyword=" + encodeURIComponent(q) +
    "&site=ridi-store&what=base&where=book&offset=0&limit=10";
  const res = await fetch(url, {
    signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS),
    redirect: "follow",
    headers: {
      "User-Agent": BROWSER_UA,
      "Accept": "application/json, text/plain, */*",
      "Accept-Language": "ko-KR,ko;q=0.9",
      "Referer": "https://ridibooks.com/",
      "Origin": "https://ridibooks.com",
    },
  });
  if (!res.ok) throw new Error("http_" + res.status);
  const data = await res.json();
  const books: RidiBook[] = Array.isArray(data && data.books) ? data.books : [];
  const out: CoverResult[] = [];
  const seen: Record<string, boolean> = {};
  for (const b of books) {
    const id = String(b && b.b_id != null ? b.b_id : "").trim();
    if (!/^\d+$/.test(id)) continue;
    const title = cleanText(b.title || b.web_title_title || b.web_title || "");
    if (!title) continue;
    const cover = httpsUrl("https://img.ridicdn.net/cover/" + id + "/large");
    if (!cover) continue;
    const key = id;
    if (seen[key]) continue;
    seen[key] = true;
    let author = joinAuthors([b.author, b.author2]);
    if (!author && b.translator) author = joinAuthors([b.translator]) + " 옮김";
    out.push({ source: "ridi", label: LABEL.ridi, title, author, cover });
  }
  return finishSource(out, q);
}

/* ================= 교보문고 ================= */

/* 교보 표지 CDN 은 상품코드(pid)가 아니라 data-bid(ISBN 등 도서 코드)로 찾는다:
   https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/{bid}.jpg (검색 페이지의 지연 로딩 이미지와 같은 주소) */
async function searchKyobo(q: string): Promise<CoverResult[]> {
  const url = "https://search.kyobobook.co.kr/search?keyword=" + encodeURIComponent(q);
  const res = await fetch(url, {
    signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS),
    redirect: "follow",
    headers: {
      "User-Agent": BROWSER_UA,
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ko-KR,ko;q=0.9",
    },
  });
  if (!res.ok) throw new Error("http_" + res.status);
  const html = await res.text();
  const chunks = html.split(/<li[^>]*class="[^"]*\bprod_item\b[^"]*"[^>]*>/i).slice(1);
  const out: CoverResult[] = [];
  const seen: Record<string, boolean> = {};
  for (const block of chunks) {
    const cmdt = block.match(/<span[^>]*id="cmdtName_([^"]+)"[^>]*>([\s\S]*?)<\/span>/);
    if (!cmdt) continue;
    const bidMatch = block.match(/data-bid="([^"]+)"/);
    const bid = bidMatch ? String(bidMatch[1] || "").trim() : "";
    if (!/^[A-Za-z0-9]{8,20}$/.test(bid)) continue;
    const title = cleanText(cmdt[2]);
    if (!title) continue;
    const cover = httpsUrl("https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/" + bid + ".jpg");
    if (!cover) continue;
    if (seen[bid]) continue;
    seen[bid] = true;
    const authorNames: string[] = [];
    const authorRe = /<a[^>]*class="[^"]*\bauthor\b[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
    let m: RegExpExecArray | null;
    while ((m = authorRe.exec(block)) !== null) {
      const a = cleanText(m[1]);
      if (a && authorNames.indexOf(a) < 0) authorNames.push(a);
    }
    const author = joinAuthors(authorNames);
    out.push({ source: "kyobo", label: LABEL.kyobo, title, author, cover });
  }
  return finishSource(out, q);
}

/* ================= 알라딘 (선택 — ALADIN_TTB_KEY 가 있을 때만) ================= */

type AladinItem = { title?: string; author?: string; cover?: string };

function parseAladinJson(text: string): { item?: AladinItem[] } | null {
  const t = text.trim();
  if (!t) return null;
  try {
    return JSON.parse(t);
  } catch (_e) {
    // 알라딘이 드물게 JS 래퍼/후행 문자를 붙여 보내면 첫 JSON 객체만 떼어 낸다.
    const start = t.indexOf("{");
    const end = t.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(t.slice(start, end + 1));
      } catch (_e2) {
        return null;
      }
    }
    return null;
  }
}

async function searchAladin(q: string): Promise<CoverResult[] | "no_key"> {
  const keyRaw = Deno.env.get("ALADIN_TTB_KEY");
  const key = (keyRaw || "").trim();
  if (!key) return "no_key";
  const url = "https://www.aladin.co.kr/ttb/api/ItemSearch.aspx" +
    "?ttbkey=" + encodeURIComponent(key) +
    "&Query=" + encodeURIComponent(q) +
    "&Output=JS&Version=20131101&Cover=Big&MaxResults=10";
  const res = await fetch(url, {
    signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS),
    redirect: "follow",
    headers: {
      "User-Agent": BROWSER_UA,
      "Accept": "application/json, text/javascript, */*",
    },
  });
  if (!res.ok) throw new Error("http_" + res.status);
  const text = await res.text();
  const data = parseAladinJson(text);
  if (!data) throw new Error("parse");
  const list: AladinItem[] = Array.isArray(data.item) ? data.item : [];
  const out: CoverResult[] = [];
  for (const it of list) {
    const title = cleanText(it.title || "");
    if (!title) continue;
    let cover = String(it.cover || "").trim();
    // 알라딘 표지 URL 은 http:// 로 오는 경우가 있어 https:// 로 올린다.
    cover = httpsUrl(cover);
    if (!cover) continue;
    out.push({
      source: "aladin",
      label: LABEL.aladin,
      title,
      author: cleanText(it.author || ""),
      cover,
    });
  }
  return finishSource(out, q);
}

/* ================= 실행 ================= */

function reasonOf(e: unknown): string {
  const name = e && (e as { name?: string }).name ? String((e as { name?: string }).name) : "";
  if (name === "TimeoutError" || name === "AbortError") return "timeout";
  const msg = e instanceof Error ? e.message : String(e);
  if (/^http_\d+$/.test(msg)) return msg;
  if (msg === "parse") return "parse";
  return "network";
}

function buildNoKeyResult(): { items: CoverResult[]; status: SourceStatus } {
  return { items: [], status: { ok: false, reason: "no_key" } };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    return corsJson({ ok: false, error: "method_not_allowed" }, 405);
  }
  let rawQuery = "";
  try {
    rawQuery = new URL(req.url).searchParams.get("q") || "";
  } catch (_e) {
    rawQuery = "";
  }
  let q = rawQuery.replace(/\s+/g, " ").trim();
  if (!q) {
    return corsJson({ ok: false, error: "query_required" }, 400);
  }
  q = Array.from(q).slice(0, MAX_QUERY_LEN).join("");

  const tasks: Promise<{ items: CoverResult[]; status: SourceStatus }>[] = [
    (async () => {
      try {
        const items = await searchRidi(q);
        return { items, status: { ok: true, count: items.length } as SourceStatus };
      } catch (e) {
        return { items: [], status: { ok: false, reason: reasonOf(e) } as SourceStatus };
      }
    })(),
    (async () => {
      try {
        const items = await searchKyobo(q);
        return { items, status: { ok: true, count: items.length } as SourceStatus };
      } catch (e) {
        return { items: [], status: { ok: false, reason: reasonOf(e) } as SourceStatus };
      }
    })(),
    (async () => {
      try {
        const r = await searchAladin(q);
        if (r === "no_key") return buildNoKeyResult();
        return { items: r, status: { ok: true, count: r.length } as SourceStatus };
      } catch (e) {
        return { items: [], status: { ok: false, reason: reasonOf(e) } as SourceStatus };
      }
    })(),
  ];

  const settled = await Promise.allSettled(tasks);
  const picked: { items: CoverResult[]; status: SourceStatus }[] = settled.map((s) => {
    if (s.status === "fulfilled") return s.value;
    return { items: [], status: { ok: false, reason: "network" } };
  });

  const results: CoverResult[] = [];
  const sources: Record<SourceKey, SourceStatus> = {
    ridi: picked[0].status,
    kyobo: picked[1].status,
    aladin: picked[2].status,
  };
  // 리디 → 교보 → 알라딘 순서로 담는다(앞쪽 출처가 중복 제목의 표지가 된다).
  for (const p of picked) {
    for (const it of p.items) results.push(it);
  }

  return corsJson({ query: q, results, sources });
});
