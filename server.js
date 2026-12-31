/* PeaceHaven CFA Engagement Hub — Railway Production Server
 * Supports optional PostgreSQL shared sync (DATABASE_URL) + Gemini AI proxy (GEMINI_API_KEY) + Basic Auth (APP_PASSWORD).
 * Environment Variables on Railway:
 *   PORT           - Set automatically by Railway
 *   DATABASE_URL   - Set automatically when you attach Railway PostgreSQL
 *   GEMINI_API_KEY - Your Gemini API key (kept strictly server-side!)
 *   APP_PASSWORD   - Optional: if set, requires HTTP Basic Auth (any username + this password)
 */

const http = require("http");
const fs = require("fs");
const path = require("path");

let Pool = null;
try {
  ({ Pool } = require("pg"));
} catch {
  // pg not installed locally; server still runs cleanly in static/proxy mode
}

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".kml": "application/vnd.google-earth.kml+xml",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon"
};

const ALLOWED_STATIC = new Set([
  "index.html",
  "styles.css",
  "app.js",
  "db.js",
  "sequences.js",
  "boundary-data.js",
  "ai-scout.js",
  "peacehaven-trade-area-leads.csv",
  "peacehaven-trade-area-all-businesses.csv"
]);

const ALLOWED_COLLECTIONS = new Set([
  "leads",
  "sequences",
  "blitzes",
  "orders",
  "donations",
  "events",
  "marketingSpend",
  "meta"
]);

let dbPool = null;
let dbReady = false;

async function initDatabase() {
  const dbUrl = (process.env.DATABASE_URL || "").trim();
  if (!dbUrl || !Pool) {
    console.log("PostgreSQL not configured — running in browser-storage mode.");
    return;
  }
  try {
    const useSsl = !/localhost|127\.0\.0\.1/.test(dbUrl);
    dbPool = new Pool({
      connectionString: dbUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : false
    });
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS hub_records (
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        data JSONB NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        PRIMARY KEY (collection, id)
      );
    `);
    dbReady = true;
    console.log("PostgreSQL connected and hub_records table ready.");
  } catch (err) {
    console.error("PostgreSQL init failed:", err.message);
    dbReady = false;
  }
}

function checkAuth(req, res) {
  const requiredPass = (process.env.APP_PASSWORD || "").trim();
  if (!requiredPass) return true;

  const auth = req.headers.authorization || "";
  if (auth.startsWith("Basic ")) {
    const decoded = Buffer.from(auth.slice(6), "base64").toString("utf8");
    const idx = decoded.indexOf(":");
    const pass = idx >= 0 ? decoded.slice(idx + 1) : decoded;
    if (pass === requiredPass) return true;
  }

  res.writeHead(401, {
    "WWW-Authenticate": 'Basic realm="PeaceHaven CFA Engagement Hub"',
    "Content-Type": "text/plain; charset=utf-8"
  });
  res.end("Authentication required.");
  return false;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) reject(new Error("Body too large"));
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

async function handleStoreApi(req, res, urlPath) {
  if (!dbReady || !dbPool) {
    return sendJson(res, 503, { error: "PostgreSQL database is not connected." });
  }

  const parts = urlPath.replace(/^\/api\/store\//, "").split("/").filter(Boolean);
  const collection = decodeURIComponent(parts[0] || "");
  if (!ALLOWED_COLLECTIONS.has(collection)) {
    return sendJson(res, 400, { error: "Unknown collection." });
  }

  try {
    // GET /api/store/:collection
    if (req.method === "GET" && parts.length === 1) {
      const { rows } = await dbPool.query(
        "SELECT data FROM hub_records WHERE collection = $1 ORDER BY updated_at ASC",
        [collection]
      );
      return sendJson(res, 200, rows.map(r => r.data));
    }

    // GET /api/store/:collection/:id
    if (req.method === "GET" && parts.length === 2) {
      const id = decodeURIComponent(parts[1]);
      const { rows } = await dbPool.query(
        "SELECT data FROM hub_records WHERE collection = $1 AND id = $2",
        [collection, id]
      );
      return sendJson(res, 200, rows.length ? rows[0].data : null);
    }

    // POST /api/store/:collection/bulk
    if (req.method === "POST" && parts.length === 2 && parts[1] === "bulk") {
      const body = await readJsonBody(req);
      const items = Array.isArray(body.items) ? body.items : [];
      const client = await dbPool.connect();
      try {
        await client.query("BEGIN");
        for (const item of items) {
          const itemId = String(collection === "meta" ? item.key : item.id || "");
          if (!itemId) continue;
          await client.query(
            `INSERT INTO hub_records (collection, id, data, updated_at)
             VALUES ($1, $2, $3::jsonb, NOW())
             ON CONFLICT (collection, id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
            [collection, itemId, JSON.stringify(item)]
          );
        }
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
      return sendJson(res, 200, { ok: true, count: items.length });
    }

    // PUT /api/store/:collection/:id
    if (req.method === "PUT" && parts.length === 2) {
      const id = decodeURIComponent(parts[1]);
      const item = await readJsonBody(req);
      await dbPool.query(
        `INSERT INTO hub_records (collection, id, data, updated_at)
         VALUES ($1, $2, $3::jsonb, NOW())
         ON CONFLICT (collection, id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [collection, id, JSON.stringify(item)]
      );
      return sendJson(res, 200, item);
    }

    // DELETE /api/store/:collection/:id
    if (req.method === "DELETE" && parts.length === 2) {
      const id = decodeURIComponent(parts[1]);
      await dbPool.query(
        "DELETE FROM hub_records WHERE collection = $1 AND id = $2",
        [collection, id]
      );
      return sendJson(res, 200, { ok: true });
    }

    // DELETE /api/store/:collection (clear all records in collection)
    if (req.method === "DELETE" && parts.length === 1) {
      await dbPool.query("DELETE FROM hub_records WHERE collection = $1", [collection]);
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (err) {
    console.error("Store API error:", err);
    return sendJson(res, 500, { error: err.message || "Database error" });
  }
}

async function handleAiScout(req, res) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return sendJson(res, 503, { error: { message: "GEMINI_API_KEY is not set in Railway environment variables." } });
  }

  try {
    const payload = await readJsonBody(req);
    const model = String(payload.model || "gemini-3-flash-preview").replace(/[^a-zA-Z0-9._-]/g, "");
    const geminiBody = {
      contents: payload.contents,
      tools: payload.tools,
      generationConfig: payload.generationConfig || { temperature: 0.2 }
    };

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    let usedGrounding = Boolean(geminiBody.tools && geminiBody.tools.length);
    let upstream = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(geminiBody)
    });

    if (upstream.status === 429 && usedGrounding) {
      usedGrounding = false;
      const fallbackBody = {
        contents: geminiBody.contents,
        generationConfig: geminiBody.generationConfig
      };
      upstream = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fallbackBody)
      });
    }

    const data = await upstream.json().catch(() => ({}));
    if (upstream.ok && typeof data === "object" && data !== null) {
      data._usedGrounding = usedGrounding;
    }

    return sendJson(res, upstream.status, data);
  } catch (err) {
    return sendJson(res, 500, { error: { message: err.message || "Proxy error" } });
  }
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath === "/health") {
    return sendJson(res, 200, { status: "ok", dbReady, app: "PeaceHaven CFA Engagement Hub" });
  }

  if (!checkAuth(req, res)) return;

  if (urlPath === "/api/config" && req.method === "GET") {
    return sendJson(res, 200, {
      hosted: true,
      serverAiReady: Boolean((process.env.GEMINI_API_KEY || "").trim()),
      dbReady
    });
  }

  if (urlPath === "/api/ai-scout" && req.method === "POST") {
    return handleAiScout(req, res);
  }

  if (urlPath.startsWith("/api/store/")) {
    return handleStoreApi(req, res, urlPath);
  }

  const fileName = urlPath === "/" ? "index.html" : path.basename(urlPath);
  if (!ALLOWED_STATIC.has(fileName)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const filePath = path.join(ROOT, fileName);
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("File not found");
      return;
    }
    const ext = path.extname(fileName).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=300"
    });
    res.end(content);
  });
});

initDatabase().then(() => {
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`PeaceHaven CFA Engagement Hub running on port ${PORT} (dbReady=${dbReady})`);
  });
});
