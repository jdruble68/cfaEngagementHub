/* PeaceHaven CFA Marketing Hub — Gemini AI Scout (Google Search Grounding)
 * Ready for both local browser use (API key in Settings) and future Railway hosting (set aiProxyUrl to "/api/ai-scout").
 */

const AI_SCOUT_PRESETS = [
  {
    id: "hs-sports",
    label: "High School Home Games",
    mode: "events",
    prompt: "Find upcoming varsity home sporting events (basketball, football, baseball, soccer, wrestling, tournaments) over the next 45 days for Ronald W. Reagan High School (Pfafftown), Mount Tabor High School (Winston-Salem), Forbush High School (East Bend), Calvary Day School (Winston-Salem), and Forsyth Country Day School (Lewisville) in North Carolina."
  },
  {
    id: "wfu-coliseum",
    label: "WFU & LJVM Coliseum",
    mode: "events",
    prompt: "Find upcoming concerts, shows, ACC games, and large public events over the next 60 days at Wake Forest University and Lawrence Joel Veterans Memorial (LJVM) Coliseum in Winston-Salem, NC."
  },
  {
    id: "local-festivals",
    label: "Lewisville / Pfafftown / East Bend Events",
    mode: "events",
    prompt: "Find upcoming community festivals, charity 5Ks, school fundraisers, church events, and town gatherings over the next 60 days in Lewisville NC, Pfafftown NC, East Bend NC, and Northwest Winston-Salem (Peace Haven / Bethabara / Robinhood area)."
  },
  {
    id: "medical-offices",
    label: "Doctor & Dental Offices",
    mode: "leads",
    prompt: "Find doctor offices, medical clinics, dentists, orthodontists, chiropractors, physical therapy clinics, and optometrists located along Peace Haven Rd, Robinhood Rd, Country Club Rd, Lewisville NC, Pfafftown NC, or East Bend NC."
  }
];

function extractJsonBlock(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1].trim() : text.trim();
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function runGeminiScout({ query, mode = "events", settings }) {
  const apiKey = (settings?.geminiApiKey || "").trim();
  const proxyUrl = (settings?.aiProxyUrl || "").trim();
  const model = (settings?.geminiModel || "gemini-3-flash-preview").trim();

  if (!proxyUrl && !apiKey) {
    throw new Error("Add your Gemini API key in Settings & Backup first (free from aistudio.google.com/apikey).");
  }

  const today = todayStr();
  const schemaInstruction = mode === "leads"
    ? `Return ONLY a JSON array of objects (no extra prose) with these exact keys:
[
  {
    "company": "Practice or Business Name",
    "category": "Healthcare | School | Corporate | Church | Nonprofit | Real Estate | Other",
    "address": "Street address, City, NC",
    "phone": "Phone number or empty string",
    "notes": "Brief description + catering angle (e.g. staff size, specialty, website)"
  }
]`
    : `Return ONLY a JSON array of objects (no extra prose) with these exact keys:
[
  {
    "name": "Specific Event or Game Name (e.g. Reagan HS vs Mount Tabor Varsity Basketball)",
    "venue": "School, Stadium, Arena, or Park name",
    "date": "YYYY-MM-DD (exact date if found, or empty string)",
    "category": "Sports | Concert / Arena | Comedy / Arena | Festival | School / University | Community | Other",
    "attendance": 500,
    "notes": "Short details (sport/time/opponent or organizer)",
    "promoIdea": "1-sentence Chick-fil-A catering or community outreach idea"
  }
]`;

  const fullPrompt = `You are a local marketing & catering scout for Chick-fil-A Peace Haven (Store #01186) in Winston-Salem, NC.
Today's date is ${today}.
Trade area: Northwest Winston-Salem (Peace Haven Rd, Robinhood Rd, Country Club Rd, Bethabara, Wake Forest University, LJVM Coliseum), Pfafftown, Vienna, Lewisville, and eastern Yadkin County (East Bend, Forbush, Unifi Industrial).

User request: ${query}

Use Google Search to find real, verified, current information. Prioritize accuracy — do not invent dates or fake businesses.
${schemaInstruction}`;

  const body = {
    model,
    contents: [{ role: "user", parts: [{ text: fullPrompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: { temperature: 0.2 }
  };

  const url = proxyUrl
    ? proxyUrl
    : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const sendPayload = proxyUrl ? body : { contents: body.contents, tools: body.tools, generationConfig: body.generationConfig };
  let usedGrounding = true;
  let res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sendPayload)
  });

  // If direct browser call hits Google Search grounding 429 quota, retry cleanly without the grounding tool
  if (!proxyUrl && res.status === 429) {
    usedGrounding = false;
    const fallbackBody = {
      contents: body.contents,
      generationConfig: body.generationConfig
    };
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fallbackBody)
    });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Gemini API error: ${msg}`);
  }
  if (typeof data._usedGrounding === "boolean") {
    usedGrounding = data._usedGrounding;
  }

  const candidate = data?.candidates?.[0];
  const rawText = (candidate?.content?.parts || []).map(p => p.text || "").join("\n").trim();
  const items = extractJsonBlock(rawText) || [];

  const chunks = candidate?.groundingMetadata?.groundingChunks || [];
  const sources = chunks
    .map(c => c.web)
    .filter(w => w && w.uri)
    .map(w => ({ title: w.title || w.uri, uri: w.uri }));

  // Deduplicate sources
  const seenUri = new Set();
  const uniqueSources = sources.filter(s => {
    if (seenUri.has(s.uri)) return false;
    seenUri.add(s.uri);
    return true;
  });

  return { items, rawText, sources: uniqueSources, mode, usedGrounding };
}
