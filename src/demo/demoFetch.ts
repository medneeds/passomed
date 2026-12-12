import { buildDemoStore, type Row, type Store } from "./demoData";
import { DEMO_AUTH_KEY, DEMO_STORE_KEY, DEMO_UNIT_ID, DEMO_USER_ID } from "./demoMode";

/**
 * Banco simulado da demonstração: responde às chamadas do supabase-js (REST, RPC e Auth) com os
 * dados do Hospital Modelo guardados nesta aba. Leitura com filtros, ordem e limite; gravação
 * (insert, upsert, update, delete) altera só a cópia local. Nenhuma requisição sai para a rede.
 */
let store: Store | null = null;

function load(): Store {
  if (store) return store;
  try {
    const raw = sessionStorage.getItem(DEMO_STORE_KEY);
    if (raw) { store = JSON.parse(raw) as Store; return store; }
  } catch { /* recomeça */ }
  store = buildDemoStore();
  save();
  return store;
}
function save() {
  try { sessionStorage.setItem(DEMO_STORE_KEY, JSON.stringify(store)); } catch { /* sem espaço: segue em memória */ }
}
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status, headers: { "content-type": "application/json", ...headers },
  });
}

// ── filtros no formato do PostgREST ────────────────────────────────────────
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

function field(row: Row, key: string): unknown {
  const arrow = key.indexOf("->>");
  if (arrow < 0) return row[key];
  const base = row[key.slice(0, arrow)];
  const sub = key.slice(arrow + 3);
  return base && typeof base === "object" ? String((base as Row)[sub] ?? "") : undefined;
}
function splitList(raw: string): string[] {
  const inner = raw.replace(/^\(/, "").replace(/\)$/, "");
  return inner.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
}
function test(value: unknown, expr: string): boolean {
  const neg = expr.startsWith("not.");
  const e = neg ? expr.slice(4) : expr;
  const dot = e.indexOf(".");
  const op = e.slice(0, dot);
  const arg = decodeURIComponent(e.slice(dot + 1));
  const s = value === null || value === undefined ? null : typeof value === "object" ? JSON.stringify(value) : String(value);
  let ok: boolean;
  switch (op) {
    case "eq": ok = s === arg; break;
    case "neq": ok = s !== arg; break;
    case "is": ok = arg === "null" ? value === null || value === undefined : String(value) === arg; break;
    case "in": ok = s !== null && splitList(arg).includes(s); break;
    case "gt": ok = s !== null && s > arg; break;
    case "gte": ok = s !== null && s >= arg; break;
    case "lt": ok = s !== null && s < arg; break;
    case "lte": ok = s !== null && s <= arg; break;
    case "like": case "ilike": {
      const re = new RegExp("^" + arg.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/%/g, ".*") + "$", op === "ilike" ? "i" : "");
      ok = s !== null && re.test(s); break;
    }
    case "cs": ok = Array.isArray(value) && splitList(arg.replace(/^\{|\}$/g, "")).every((v) => (value as unknown[]).map(String).includes(v)); break;
    default: ok = true;
  }
  return neg ? !ok : ok;
}
function matches(row: Row, params: URLSearchParams): boolean {
  for (const [key, expr] of params) {
    if (RESERVED.has(key)) continue;
    if (key === "or") {
      const parts = expr.replace(/^\(|\)$/g, "").split(",");
      if (!parts.some((p) => { const [k, ...rest] = p.split("."); return test(field(row, k), rest.join(".")); })) return false;
      continue;
    }
    if (key === "and") continue;
    if (!test(field(row, key), expr)) return false;
  }
  return true;
}
function ordered(rows: Row[], order: string | null): Row[] {
  if (!order) return rows;
  const keys = order.split(",").map((part) => {
    const [k, dir, nulls] = part.split(".");
    return { k, desc: dir === "desc", nullsFirst: nulls === "nullsfirst" };
  });
  return [...rows].sort((a, b) => {
    for (const { k, desc } of keys) {
      const x = a[k] as never, y = b[k] as never;
      if (x === y) continue;
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return (x > y ? 1 : -1) * (desc ? -1 : 1);
    }
    return 0;
  });
}

// ── RPCs usadas pelas telas ────────────────────────────────────────────────
function rpc(name: string, body: Row): Response {
  const s = load();
  switch (name) {
    case "my_access": return json({ is_platform_admin: false, unit_ids: [DEMO_UNIT_ID] });
    case "get_public_branding": return json(s.institution_branding?.[0] ?? null);
    case "has_role": return json(true);
    case "is_platform_admin": return json(false);
    default: void body; return json(null);
  }
}

// ── Auth (sessão fixa da demonstração) ─────────────────────────────────────
function auth(path: string): Response {
  let session: Row | null = null;
  try { session = JSON.parse(sessionStorage.getItem(DEMO_AUTH_KEY) ?? "null"); } catch { session = null; }
  if (path.endsWith("/user")) return json(session?.user ?? { id: DEMO_USER_ID });
  if (path.endsWith("/logout")) return json({}, 204);
  return json(session ?? {});
}

export async function demoFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const req = input instanceof Request ? input : null;
  const url = new URL(req ? req.url : String(input));
  const method = (init?.method || req?.method || "GET").toUpperCase();
  const headers = new Headers(init?.headers || req?.headers || {});
  let bodyText: string | null = null;
  if (init?.body && typeof init.body === "string") bodyText = init.body;
  else if (req && method !== "GET" && method !== "HEAD") bodyText = await req.clone().text();
  const body = (() => { try { return bodyText ? JSON.parse(bodyText) : null; } catch { return null; } })();

  const path = url.pathname;
  if (path.startsWith("/auth/v1")) return auth(path);
  if (path.startsWith("/storage/v1") || path.startsWith("/functions/v1")) {
    return json({ message: "Indisponível na demonstração" }, method === "GET" ? 404 : 400);
  }
  if (!path.startsWith("/rest/v1/")) return json({}, 404);

  const resource = path.slice("/rest/v1/".length);
  if (resource.startsWith("rpc/")) return rpc(resource.slice(4), body ?? {});

  const s = load();
  const table = (s[resource] ??= []);
  const params = url.searchParams;
  const accept = headers.get("accept") || "";
  const single = accept.includes("vnd.pgrst.object");
  const prefer = headers.get("prefer") || "";
  const wantsRows = prefer.includes("return=representation");
  const reply = (rows: Row[], status = 200) => {
    if (single) return rows.length ? json(rows[0], status) : json({ code: "PGRST116", message: "Nenhuma linha", details: "", hint: "" }, 406);
    return json(rows, status, { "content-range": `0-${Math.max(rows.length - 1, 0)}/${rows.length}` });
  };

  if (method === "GET" || method === "HEAD") {
    let rows = ordered(table.filter((r) => matches(r, params)), params.get("order"));
    const offset = Number(params.get("offset") || 0);
    const limit = params.get("limit");
    const total = rows.length;
    rows = rows.slice(offset, limit ? offset + Number(limit) : undefined);
    if (method === "HEAD") return new Response(null, { status: 200, headers: { "content-range": `0-${Math.max(total - 1, 0)}/${total}` } });
    if (accept.includes("vnd.pgrst.object") && rows.length === 0 && headers.get("accept")?.includes("nulls=stripped")) return json(null);
    return reply(rows);
  }

  if (method === "POST") {
    const incoming: Row[] = Array.isArray(body) ? body : body ? [body] : [];
    const conflict = params.get("on_conflict")?.split(",");
    const upsert = prefer.includes("resolution=merge-duplicates") || prefer.includes("resolution=ignore-duplicates");
    const out: Row[] = [];
    for (const raw of incoming) {
      const keys = conflict ?? (raw.id ? ["id"] : null);
      const existing = upsert && keys ? table.find((r) => keys.every((k) => String(r[k]) === String(raw[k]))) : undefined;
      if (existing) {
        if (!prefer.includes("ignore-duplicates")) Object.assign(existing, raw, { updated_at: new Date().toISOString() });
        out.push(existing);
      } else {
        const row: Row = { id: uuid(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...raw };
        if (resource === "clinical_notes") row.author_name ??= "Gestor Demonstração";
        table.push(row);
        out.push(row);
      }
    }
    save();
    return wantsRows || single ? reply(out, 201) : new Response(null, { status: 201 });
  }

  if (method === "PATCH") {
    const hit = table.filter((r) => matches(r, params));
    hit.forEach((r) => Object.assign(r, body ?? {}, { updated_at: new Date().toISOString() }));
    save();
    return wantsRows || single ? reply(hit) : new Response(null, { status: 204 });
  }

  if (method === "DELETE") {
    const hit = table.filter((r) => matches(r, params));
    s[resource] = table.filter((r) => !hit.includes(r));
    save();
    return wantsRows || single ? reply(hit) : new Response(null, { status: 204 });
  }

  return json({}, 405);
}
