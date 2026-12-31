/* PeaceHaven CFA Engagement Hub — Railway Production Server
 * Zero external dependencies (built-in Node.js http/fs/path/fetch).
 * Environment Variables on Railway:
 *   PORT           - Set automatically by Railway
 *   GEMINI_API_KEY - Your Gemini API key (kept strictly server-side!)
 *   APP_PASSWORD   - Optional: if set, requires HTTP Basic Auth (any username + this password)
 */

const http = require("http");
const fs = require("fs");
const path = require("path");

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
      if (raw.length > 2 * 1024 * 1024) reject(new Error("Body too large"));
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

async function handleAiScout(req, res) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { message: "GEMINI_API_KEY is not set in Railway environment variables." } }));
    return;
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

    res.writeHead(upstream.status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(data));
  } catch (err) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { message: err.message || "Proxy error" } }));
  }
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", app: "PeaceHaven CFA Engagement Hub" }));
    return;
  }

  if (!checkAuth(req, res)) return;

  if (urlPath === "/api/config" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({
      hosted: true,
      serverAiReady: Boolean((process.env.GEMINI_API_KEY || "").trim())
    }));
    return;
  }

  if (urlPath === "/api/ai-scout" && req.method === "POST") {
    await handleAiScout(req, res);
    return;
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

server.listen(PORT, "0.0.0.0", () => {
  console.log(`PeaceHaven CFA Engagement Hub running on port ${PORT}`);
});
