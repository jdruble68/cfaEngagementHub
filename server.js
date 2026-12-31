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
const crypto = require("crypto");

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
  "printables",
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
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS hub_users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        email TEXT DEFAULT '',
        role TEXT NOT NULL DEFAULT 'staff',
        password_hash TEXT NOT NULL DEFAULT '',
        active BOOLEAN NOT NULL DEFAULT TRUE,
        last_login TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    const { rows: countRows } = await dbPool.query("SELECT COUNT(*)::int AS cnt FROM hub_users");
    if ((countRows[0]?.cnt || 0) === 0) {
      const appPass = (process.env.APP_PASSWORD || "").trim();
      const initialHash = appPass ? hashPassword(appPass) : "";
      await dbPool.query(
        `INSERT INTO hub_users (id, username, name, email, role, password_hash, active)
         VALUES
           ('user-admin', 'admin', 'Jon Ruble (Admin)', 'jruble@wcatrojans.org', 'admin', $1, TRUE),
           ('user-dawn', 'dawn', 'Dawn', 'peacehavencfa@gmail.com', 'admin', $1, TRUE)
         ON CONFLICT (id) DO NOTHING`,
        [initialHash]
      );
    }
    dbReady = true;
    console.log("PostgreSQL connected and hub_records / hub_users tables ready.");
  } catch (err) {
    console.error("PostgreSQL init failed:", err.message);
    dbReady = false;
  }
}

const SESSION_COOKIE = "ph_hub_session";

function getSessionSecret() {
  const raw = (process.env.SESSION_SECRET || process.env.APP_PASSWORD || process.env.DATABASE_URL || "peacehaven-cfa-hub-local-secret").trim();
  return crypto.createHash("sha256").update(raw).digest();
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.startsWith("scrypt$")) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function createSessionToken(user, maxAgeSec) {
  const payload = {
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email || "",
    role: user.role || "staff",
    exp: Math.floor(Date.now() / 1000) + maxAgeSec
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function buildCookieHeader(req, token, maxAgeSec) {
  const isHttps = req.headers["x-forwarded-proto"] === "https" || Boolean(req.socket && req.socket.encrypted);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

async function isAuthRequired() {
  if ((process.env.APP_PASSWORD || "").trim()) return true;
  if (!dbReady || !dbPool) return false;
  try {
    const { rows } = await dbPool.query(
      "SELECT COUNT(*)::int AS cnt FROM hub_users WHERE active = TRUE AND password_hash <> ''"
    );
    return (rows[0]?.cnt || 0) > 0;
  } catch {
    return false;
  }
}

async function getSessionUser(req) {
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE]) {
    const tokenUser = verifySessionToken(cookies[SESSION_COOKIE]);
    if (tokenUser) {
      if (dbReady && dbPool && tokenUser.id !== "env-admin") {
        try {
          const { rows } = await dbPool.query(
            "SELECT id, username, name, email, role, active FROM hub_users WHERE id = $1",
            [tokenUser.id]
          );
          if (!rows.length || !rows[0].active) return null;
          return {
            id: rows[0].id,
            username: rows[0].username,
            name: rows[0].name,
            email: rows[0].email || "",
            role: rows[0].role || "staff"
          };
        } catch {
          return tokenUser;
        }
      }
      return tokenUser;
    }
  }

  const requiredPass = (process.env.APP_PASSWORD || "").trim();
  const auth = req.headers.authorization || "";
  if (requiredPass && auth.startsWith("Basic ")) {
    const decoded = Buffer.from(auth.slice(6), "base64").toString("utf8");
    const idx = decoded.indexOf(":");
    const user = idx >= 0 ? decoded.slice(0, idx).trim() : "admin";
    const pass = idx >= 0 ? decoded.slice(idx + 1) : decoded;
    if (pass === requiredPass) {
      return { id: "env-admin", username: user || "admin", name: user || "Admin", email: "", role: "admin" };
    }
  }
  return null;
}

async function requireAuth(req, res) {
  const required = await isAuthRequired();
  if (!required) return { id: "local", username: "local", name: "Local User", email: "", role: "admin" };
  const user = await getSessionUser(req);
  if (user) return user;
  sendJson(res, 401, { error: "Authentication required." });
  return null;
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

async function handleAuthApi(req, res, urlPath) {
  if (urlPath === "/api/auth/me" && req.method === "GET") {
    const authRequired = await isAuthRequired();
    const user = authRequired ? await getSessionUser(req) : { id: "local", username: "local", name: "Local User", email: "", role: "admin" };
    return sendJson(res, 200, {
      authenticated: Boolean(user),
      authRequired,
      dbReady,
      user: user ? { id: user.id, username: user.username, name: user.name, email: user.email || "", role: user.role } : null
    });
  }

  if (urlPath === "/api/auth/login" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const identifier = String(body.identifier || "").trim();
      const password = String(body.password || "");
      const rememberMe = body.rememberMe !== false;

      if (!identifier || !password) {
        return sendJson(res, 400, { error: "Please enter your username/email and password." });
      }

      let matchedUser = null;
      const appPass = (process.env.APP_PASSWORD || "").trim();

      if (dbReady && dbPool) {
        const { rows } = await dbPool.query(
          `SELECT id, username, name, email, role, password_hash, active
           FROM hub_users
           WHERE LOWER(username) = LOWER($1) OR (email <> '' AND LOWER(email) = LOWER($1))
           LIMIT 1`,
          [identifier]
        );
        if (rows.length) {
          const u = rows[0];
          if (!u.active) {
            return sendJson(res, 403, { error: "This account has been disabled. Contact an admin." });
          }
          const validUserPass = u.password_hash ? verifyPassword(password, u.password_hash) : false;
          const validAppFallback = Boolean(appPass && password === appPass && !u.password_hash);
          if (!validUserPass && !validAppFallback) {
            return sendJson(res, 401, { error: "Invalid username/email or password." });
          }
          await dbPool.query("UPDATE hub_users SET last_login = NOW() WHERE id = $1", [u.id]);
          matchedUser = { id: u.id, username: u.username, name: u.name, email: u.email || "", role: u.role || "staff" };
        }
      }

      if (!matchedUser && appPass && password === appPass) {
        matchedUser = {
          id: "env-admin",
          username: identifier.toLowerCase(),
          name: identifier,
          email: identifier.includes("@") ? identifier : "",
          role: "admin"
        };
      }

      if (!matchedUser) {
        return sendJson(res, 401, { error: "Invalid username/email or password." });
      }

      const maxAgeSec = rememberMe ? 30 * 24 * 60 * 60 : 24 * 60 * 60;
      const token = createSessionToken(matchedUser, maxAgeSec);
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Set-Cookie": buildCookieHeader(req, token, maxAgeSec)
      });
      res.end(JSON.stringify({ ok: true, user: matchedUser }));
      return;
    } catch (err) {
      return sendJson(res, 400, { error: err.message || "Login failed." });
    }
  }

  if (urlPath === "/api/auth/logout" && req.method === "POST") {
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Set-Cookie": buildCookieHeader(req, "", 0)
    });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  return sendJson(res, 405, { error: "Method not allowed" });
}

function serializeUserRow(r) {
  return {
    id: r.id,
    username: r.username,
    name: r.name,
    email: r.email || "",
    role: r.role || "staff",
    active: Boolean(r.active),
    hasPassword: Boolean(r.password_hash),
    lastLogin: r.last_login || null,
    createdAt: r.created_at || null
  };
}

async function handleUsersApi(req, res, urlPath, currentUser) {
  if (!dbReady || !dbPool) {
    return sendJson(res, 503, { error: "PostgreSQL database is not connected." });
  }

  const parts = urlPath.replace(/^\/api\/users\/?/, "").split("/").filter(Boolean);

  try {
    if (req.method === "GET" && parts.length === 0) {
      const { rows } = await dbPool.query(
        "SELECT id, username, name, email, role, active, password_hash, last_login, created_at FROM hub_users ORDER BY created_at ASC"
      );
      return sendJson(res, 200, rows.map(serializeUserRow));
    }

    if (currentUser.role !== "admin") {
      return sendJson(res, 403, { error: "Only Admins can manage users." });
    }

    if (req.method === "POST" && parts.length === 0) {
      const body = await readJsonBody(req);
      const username = String(body.username || "").trim().toLowerCase();
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim();
      const role = body.role === "admin" ? "admin" : "staff";
      const password = String(body.password || "");
      const active = body.active !== false;

      if (!username || !name) {
        return sendJson(res, 400, { error: "Username and Name are required." });
      }
      if (!/^[a-z0-9._@-]+$/.test(username)) {
        return sendJson(res, 400, { error: "Username can only contain letters, numbers, ., _, @, and -." });
      }
      if (password && password.length < 4) {
        return sendJson(res, 400, { error: "Password must be at least 4 characters." });
      }

      const id = "user-" + crypto.randomBytes(6).toString("hex");
      const passwordHash = password ? hashPassword(password) : "";

      const { rows } = await dbPool.query(
        `INSERT INTO hub_users (id, username, name, email, role, password_hash, active)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, username, name, email, role, active, password_hash, last_login, created_at`,
        [id, username, name, email, role, passwordHash, active]
      );
      return sendJson(res, 201, serializeUserRow(rows[0]));
    }

    if (req.method === "PUT" && parts.length === 1) {
      const id = decodeURIComponent(parts[0]);
      const body = await readJsonBody(req);
      const { rows: existingRows } = await dbPool.query("SELECT * FROM hub_users WHERE id = $1", [id]);
      if (!existingRows.length) return sendJson(res, 404, { error: "User not found." });
      const existing = existingRows[0];

      const username = body.username != null ? String(body.username).trim().toLowerCase() : existing.username;
      const name = body.name != null ? String(body.name).trim() : existing.name;
      const email = body.email != null ? String(body.email).trim() : existing.email;
      const role = body.role != null ? (body.role === "admin" ? "admin" : "staff") : existing.role;
      const active = body.active != null ? Boolean(body.active) : existing.active;
      const newPassword = body.password != null ? String(body.password) : "";

      if (!username || !name) {
        return sendJson(res, 400, { error: "Username and Name are required." });
      }
      if (newPassword && newPassword.length < 4) {
        return sendJson(res, 400, { error: "Password must be at least 4 characters." });
      }

      if (existing.role === "admin" && (role !== "admin" || !active)) {
        const { rows: adminCountRows } = await dbPool.query(
          "SELECT COUNT(*)::int AS cnt FROM hub_users WHERE role = 'admin' AND active = TRUE AND id <> $1",
          [id]
        );
        if ((adminCountRows[0]?.cnt || 0) === 0) {
          return sendJson(res, 400, { error: "Cannot disable or demote the last active Admin." });
        }
      }

      const passwordHash = newPassword ? hashPassword(newPassword) : existing.password_hash;
      const { rows } = await dbPool.query(
        `UPDATE hub_users
         SET username = $1, name = $2, email = $3, role = $4, active = $5, password_hash = $6, updated_at = NOW()
         WHERE id = $7
         RETURNING id, username, name, email, role, active, password_hash, last_login, created_at`,
        [username, name, email, role, active, passwordHash, id]
      );
      return sendJson(res, 200, serializeUserRow(rows[0]));
    }

    if (req.method === "DELETE" && parts.length === 1) {
      const id = decodeURIComponent(parts[0]);
      if (id === currentUser.id) {
        return sendJson(res, 400, { error: "You cannot delete the account you are currently signed in with." });
      }
      const { rows: existingRows } = await dbPool.query("SELECT * FROM hub_users WHERE id = $1", [id]);
      if (!existingRows.length) return sendJson(res, 404, { error: "User not found." });
      if (existingRows[0].role === "admin") {
        const { rows: adminCountRows } = await dbPool.query(
          "SELECT COUNT(*)::int AS cnt FROM hub_users WHERE role = 'admin' AND active = TRUE AND id <> $1",
          [id]
        );
        if ((adminCountRows[0]?.cnt || 0) === 0) {
          return sendJson(res, 400, { error: "Cannot delete the last active Admin." });
        }
      }
      await dbPool.query("DELETE FROM hub_users WHERE id = $1", [id]);
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (err) {
    if (err && err.code === "23505") {
      return sendJson(res, 409, { error: "A user with that username already exists." });
    }
    console.error("Users API error:", err);
    return sendJson(res, 500, { error: err.message || "Database error" });
  }
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath === "/health") {
    return sendJson(res, 200, { status: "ok", dbReady, app: "PeaceHaven CFA Engagement Hub" });
  }

  if (urlPath.startsWith("/api/auth/")) {
    return handleAuthApi(req, res, urlPath);
  }

  if (urlPath === "/api/config" && req.method === "GET") {
    const user = await requireAuth(req, res);
    if (!user) return;
    return sendJson(res, 200, {
      hosted: true,
      serverAiReady: Boolean((process.env.GEMINI_API_KEY || "").trim()),
      dbReady,
      currentUser: user
    });
  }

  if (urlPath === "/api/ai-scout" && req.method === "POST") {
    const user = await requireAuth(req, res);
    if (!user) return;
    return handleAiScout(req, res);
  }

  if (urlPath.startsWith("/api/users")) {
    const user = await requireAuth(req, res);
    if (!user) return;
    return handleUsersApi(req, res, urlPath, user);
  }

  if (urlPath.startsWith("/api/store/")) {
    const user = await requireAuth(req, res);
    if (!user) return;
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
