/* PeaceHaven CFA Marketing Hub — IndexedDB Layer & CSV Helpers */

const DB_NAME = "PeaceHavenMarketingDB";
const DB_VERSION = 5;

const DEFAULT_SETTINGS = {
  storeName: "PeaceHaven CFA",
  storeNumber: "01186",
  senderName: "Dawn",
  senderTitle: "Community Engagement Director",
  senderEmail: "peacehavencfa@gmail.com",
  operatorEmail: "",
  cateringUrl: "https://www.chick-fil-a.com/catering",
  tradeAreaMapEmbedUrl: "https://www.google.com/maps/d/embed?mid=1gwTV0-q_vNc4TRcrPx6Ziv_O_PrRo0ks&ll=36.172510733818555,-80.43753170000001&z=11",
  tradeAreaMapEditUrl: "https://www.google.com/maps/d/edit?mid=1gwTV0-q_vNc4TRcrPx6Ziv_O_PrRo0ks&ll=36.172510733818555%2C-80.43753170000001&z=11",
  annualGoal: 600000,
  goalYear: 2027,
  dailyEmailTarget: 15,
  monthlyDonationBudget: 1500,
  baselineSales2026: 378513,
  baselineTx2026: 2581,
  baselineAvgCheck2026: 146.65,
  baselineDays2026: 306,
  totalStoreSalesEstimate: 9500000,
  geminiApiKey: "",
  geminiModel: "gemini-3-flash-preview",
  aiProxyUrl: "",
  initialized: true,
  hasDemoData: false
};

const EVENT_CATEGORIES = [
  "Concert / Arena",
  "Comedy / Arena",
  "Sports",
  "Festival",
  "School / University",
  "Community",
  "Conference / Expo",
  "Other"
];

const EVENT_STATUSES = [
  "Watching",
  "Outreach Sent",
  "Blitz Planned",
  "Partnered",
  "Passed"
];

const MARKETING_ACCOUNTS = [
  { key: "Restaurant Advertising", regionAvgPct: 0.13 },
  { key: "CFA Merchandise", regionAvgPct: 0.08 },
  { key: "Sponsorships", regionAvgPct: 0.03 },
  { key: "Services", regionAvgPct: 0.03 },
  { key: "Fundraising", regionAvgPct: 0.03 }
];

const PORTAL_SEED_EVENTS = [
  {
    id: "evt-riverrun-2027",
    name: "RiverRun International Film Festival",
    venue: "Downtown Winston-Salem",
    date: "2027-04-17",
    endDate: "2027-04-18",
    distanceMi: 3.3,
    attendance: 18000,
    lat: 36.0999,
    lng: -80.2442,
    category: "Festival",
    status: "Watching",
    notes: "Flagship regional film festival. Great opportunity for volunteer/staff catering, VIP hospitality, or social tie-in.",
    promoIdea: "Staff & filmmaker boxed lunch package pitch + Instagram story tie-in."
  },
  {
    id: "evt-bulls-bands-2027",
    name: "Bulls, Bands, and Barrels - Sam Barber",
    venue: "LJVM Coliseum",
    date: "2027-01-30",
    endDate: "2027-01-30",
    distanceMi: 3.19,
    attendance: 14407,
    lat: 36.1277,
    lng: -80.2564,
    category: "Concert / Arena",
    status: "Watching",
    notes: "High-attendance Saturday evening arena event near PeaceHaven.",
    promoIdea: "Pre-show family pack social post + arena crew catering outreach."
  },
  {
    id: "evt-gabriel-iglesias-2027",
    name: "Gabriel Iglesias Live",
    venue: "Lawrence Joel Veterans Memorial Coliseum",
    date: "2027-04-23",
    endDate: "2027-04-23",
    distanceMi: 3.19,
    attendance: 14407,
    lat: 36.1277,
    lng: -80.2564,
    category: "Comedy / Arena",
    status: "Watching",
    notes: "Major national stand-up tour at the 14,407-seat arena.",
    promoIdea: "Pitch backstage/production catering + pre-show dinner promo."
  },
  {
    id: "evt-wfu-pitt-2027",
    name: "NCAA Div I: Pittsburgh vs Wake Forest",
    venue: "LJVM Coliseum",
    date: "2027-02-13",
    endDate: "2027-02-13",
    distanceMi: 3.19,
    attendance: 11062,
    lat: 36.1277,
    lng: -80.2564,
    category: "Sports",
    status: "Watching",
    notes: "Major ACC basketball matchup drawing visiting fans and arena staff.",
    promoIdea: "Tailgate/watch-party nugget tray promo + visiting team hotel/media outreach."
  },
  {
    id: "evt-wfu-unc-2027",
    name: "NCAA Div I: North Carolina vs Wake Forest",
    venue: "LJVM Coliseum",
    date: "2027-02-20",
    endDate: "2027-02-20",
    distanceMi: 3.19,
    attendance: 11062,
    lat: 36.1277,
    lng: -80.2564,
    category: "Sports",
    status: "Watching",
    notes: "Peak rivalry basketball game — high local buzz and group orders.",
    promoIdea: "Game-day catering bundle push 10 days prior + social countdown."
  },
  {
    id: "evt-shallowford-memorial-2027",
    name: "Lewisville Military Appreciation Concert",
    venue: "Shallowford Square, Lewisville",
    date: "2027-05-31",
    endDate: "2027-05-31",
    distanceMi: 5.8,
    attendance: 2500,
    lat: 36.0958,
    lng: -80.4227,
    category: "Community",
    status: "Watching",
    notes: "Annual Memorial Day patriotic concert inside PeaceHaven trade area — great community & veteran tie-in.",
    promoIdea: "Sponsor/volunteer boxed lunches + veteran appreciation post."
  },
  {
    id: "evt-shallowford-streetparty-2027",
    name: "Lewisville Street Party & Food Truck Festival",
    venue: "Shallowford Square, Lewisville",
    date: "2027-06-19",
    endDate: "2027-06-19",
    distanceMi: 5.8,
    attendance: 4000,
    lat: 36.0958,
    lng: -80.4227,
    category: "Festival",
    status: "Watching",
    notes: "Major summer family gathering right in the heart of Lewisville.",
    promoIdea: "Family catering bundle promo + community booth/biscuit card giveaway."
  },
  {
    id: "evt-shallowford-starlight-2027",
    name: "Shallowford Square Starlight Movie Nights",
    venue: "Shallowford Square, Lewisville",
    date: "2027-07-16",
    endDate: "2027-09-18",
    distanceMi: 5.8,
    attendance: 1500,
    lat: 36.0958,
    lng: -80.4227,
    category: "Community",
    status: "Watching",
    notes: "Recurring free outdoor family movie series hosted by Town of Lewisville & local scout troops.",
    promoIdea: "Partner with scout troops / family picnic nugget tray promo."
  },
  {
    id: "evt-shallowford-shalloween-2027",
    name: "Lewisville Shalloween Festival",
    venue: "Shallowford Square, Lewisville",
    date: "2027-10-30",
    endDate: "2027-10-30",
    distanceMi: 5.8,
    attendance: 3000,
    lat: 36.0958,
    lng: -80.4227,
    category: "Festival",
    status: "Watching",
    notes: "Heavily attended family Halloween festival for kids ages 0–12.",
    promoIdea: "Cow appearance / kids meal card handouts + social reel."
  },
  {
    id: "evt-shallowford-treelighting-2027",
    name: "Lewisville Holiday Open House & Tree Lighting",
    venue: "Shallowford Square & Mary Alice Warren Center",
    date: "2027-12-04",
    endDate: "2027-12-04",
    distanceMi: 5.8,
    attendance: 2500,
    lat: 36.0958,
    lng: -80.4227,
    category: "Community",
    status: "Watching",
    notes: "Annual town tree lighting inside trade area.",
    promoIdea: "Holiday cookie & hot cocoa / catering tray push."
  },
  {
    id: "evt-bethabara-living-2027",
    name: "Colonial Living History Days",
    venue: "Historic Bethabara Park",
    date: "2027-04-10",
    endDate: "2027-04-11",
    distanceMi: 2.9,
    attendance: 2000,
    lat: 36.1558,
    lng: -80.3016,
    category: "Festival",
    status: "Watching",
    notes: "18th-century living history event right inside the Bethabara border of Dawn's trade area.",
    promoIdea: "Volunteer/reenactor lunch catering outreach."
  },
  {
    id: "evt-bethabara-apple-2027",
    name: "Bethabara Apple & Colonial Heritage Festival",
    venue: "Historic Bethabara Park",
    date: "2027-09-25",
    endDate: "2027-09-25",
    distanceMi: 2.9,
    attendance: 4500,
    lat: 36.1558,
    lng: -80.3016,
    category: "Festival",
    status: "Watching",
    notes: "Major fall harvest festival right inside PeaceHaven's trade area.",
    promoIdea: "Staff/vendor catering + fall family meal social push."
  },
  {
    id: "evt-bethabara-christmas-2027",
    name: "Four Christmases at Bethabara",
    venue: "Historic Bethabara Park",
    date: "2027-12-05",
    endDate: "2027-12-05",
    distanceMi: 2.9,
    attendance: 2500,
    lat: 36.1558,
    lng: -80.3016,
    category: "Community",
    status: "Watching",
    notes: "Beloved regional holiday tradition inside Dawn's trade area.",
    promoIdea: "Holiday party tray awareness + community sponsorship."
  }
];

function isPointInTradeArea(lat, lng) {
  if (lat == null || lng == null || isNaN(Number(lat)) || isNaN(Number(lng))) return null;
  if (typeof TRADE_AREA_POLYGON === "undefined" || !TRADE_AREA_POLYGON.length) return null;
  const y = Number(lat), x = Number(lng);
  let inside = false;
  for (let i = 0, j = TRADE_AREA_POLYGON.length - 1; i < TRADE_AREA_POLYGON.length; j = i++) {
    const yi = TRADE_AREA_POLYGON[i][0], xi = TRADE_AREA_POLYGON[i][1];
    const yj = TRADE_AREA_POLYGON[j][0], xj = TRADE_AREA_POLYGON[j][1];
    const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

const TRADE_AREA_LEADS = [
  // High Schools, Private Schools & University
  { id: "ta-reagan-hs", company: "Ronald W. Reagan High School", category: "School", priority: "A", estValue: 1800, address: "Pfafftown, NC", notes: "Public high school in trade area — teacher appreciation, athletics, band, clubs." },
  { id: "ta-mttabor-hs", company: "Mount Tabor High School", category: "School", priority: "A", estValue: 1800, address: "Winston-Salem, NC", notes: "Public high school in trade area — faculty lunches, sports teams, PTA." },
  { id: "ta-forbush-hs", company: "Forbush High School", category: "School", priority: "A", estValue: 1600, address: "Falcon Rd, East Bend, NC", notes: "East Bend / Yadkin trade area high school — athletics & faculty events." },
  { id: "ta-calvary-day", company: "Calvary Day School", category: "School", priority: "A", estValue: 2000, address: "Peace Haven Rd, Winston-Salem, NC", notes: "Major private Pre-K–12 school right on Peace Haven Rd." },
  { id: "ta-fcds", company: "Forsyth Country Day School", category: "School", priority: "A", estValue: 2200, address: "Lewisville, NC", notes: "Large independent Pre-K–12 school — high-value events & catering." },
  { id: "ta-wfu", company: "Wake Forest University", category: "School", priority: "A", estValue: 3500, address: "Winston-Salem, NC", notes: "Major campus inside trade area — departments, athletics & student groups." },

  // Middle Schools
  { id: "ta-meadowlark-ms", company: "Meadowlark Middle School", category: "School", priority: "B", estValue: 1100, address: "Winston-Salem / Lewisville, NC", notes: "Public middle school — PTA & teacher lunches." },
  { id: "ta-lewisville-ms", company: "Lewisville Middle School", category: "School", priority: "B", estValue: 1100, address: "Lewisville, NC", notes: "Public middle school — staff meetings & sports." },
  { id: "ta-jefferson-ms", company: "Jefferson Middle School", category: "School", priority: "B", estValue: 1100, address: "Winston-Salem, NC", notes: "Public middle school — teacher appreciation & clubs." },
  { id: "ta-forbush-ms", company: "Forbush Middle School", category: "School", priority: "B", estValue: 1000, address: "East Bend, NC", notes: "Yadkin trade area middle school." },

  // Elementary Schools
  { id: "ta-vienna-es", company: "Vienna Elementary School", category: "School", priority: "B", estValue: 850, address: "Pfafftown, NC", notes: "Public elementary — PTA, spirit nights & teacher appreciation." },
  { id: "ta-lewisville-es", company: "Lewisville Elementary School", category: "School", priority: "B", estValue: 850, address: "Lewisville, NC", notes: "Public elementary — PTA & staff lunches." },
  { id: "ta-meadowlark-es", company: "Meadowlark Elementary School", category: "School", priority: "B", estValue: 850, address: "Winston-Salem / Lewisville, NC", notes: "Public elementary — PTA & faculty." },
  { id: "ta-old-richmond-es", company: "Old Richmond Elementary School", category: "School", priority: "B", estValue: 800, address: "Pfafftown / Winston-Salem, NC", notes: "Public elementary inside trade area." },
  { id: "ta-jefferson-es", company: "Jefferson Elementary School", category: "School", priority: "B", estValue: 800, address: "Winston-Salem, NC", notes: "Public elementary inside trade area." },
  { id: "ta-east-bend-es", company: "East Bend Elementary School", category: "School", priority: "B", estValue: 750, address: "East Bend, NC", notes: "Yadkin County trade area elementary." },
  { id: "ta-forbush-es", company: "Forbush Elementary School", category: "School", priority: "B", estValue: 750, address: "East Bend, NC", notes: "Yadkin County trade area elementary." },
  { id: "ta-fall-creek-es", company: "Fall Creek Elementary School", category: "School", priority: "B", estValue: 750, address: "East Bend, NC", notes: "Yadkin County trade area elementary." },

  // Major Employers & Businesses (incl. Unifi)
  { id: "ta-unifi", company: "Unifi, Inc. (Yadkin Industrial)", category: "Corporate", priority: "A", estValue: 3000, address: "Unifi Industrial Rd, Yadkinville, NC", notes: "Major global textile employer marked directly on Dawn's boundary map — shift lunches, safety meetings & appreciation." },
  { id: "ta-cannon-co", company: "Cannon & Company LLP", category: "Corporate", priority: "B", estValue: 1200, address: "Country Club Rd, Winston-Salem, NC", notes: "Local accounting firm — tax season lunches & client meetings." },
  { id: "ta-wilson-ins", company: "Wilson Insurance Agency", category: "Corporate", priority: "B", estValue: 800, address: "Robinhood Rd, Winston-Salem, NC", notes: "Robinhood Rd corridor professional office." },
  { id: "ta-publix-ph", company: "Publix at Peace Haven Village", category: "Corporate", priority: "B", estValue: 950, address: "Peace Haven Rd, Winston-Salem, NC", notes: "High-volume retail anchor — team appreciation lunches." },

  // Healthcare & Senior Living
  { id: "ta-wfb-family", company: "Atrium Health Wake Forest Baptist – Family Medicine (Peace Haven)", category: "Healthcare", priority: "A", estValue: 1400, address: "1930 N. Peace Haven Rd, Winston-Salem, NC 27106", notes: "Comprehensive primary care, pediatrics, women's health & labs right on Peace Haven Rd." },
  { id: "ta-wfb-internal", company: "Atrium Health Wake Forest Baptist – Internal Medicine (Peace Haven)", category: "Healthcare", priority: "A", estValue: 1400, address: "1930 N. Peace Haven Rd, Winston-Salem, NC 27106", notes: "Adult primary care office right in the Peace Haven medical hub." },
  { id: "ta-novant-peds-rh", company: "Novant Health Pediatrics Robinhood", category: "Healthcare", priority: "A", estValue: 1200, address: "1350 Whitaker Ridge Dr NW, Winston-Salem, NC 27106", notes: "Pediatric clinic right off Robinhood Rd / N. Peace Haven Rd." },
  { id: "ta-westgate-derm", company: "Westgate Dermatology & Laser Center", category: "Healthcare", priority: "B", estValue: 1000, address: "2020 N. Peace Haven Rd, Winston-Salem, NC 27106", notes: "Specialty medical & surgical dermatology clinic on Peace Haven Rd." },
  { id: "ta-ph-family-dent", company: "Peace Haven Family Dentistry", category: "Healthcare", priority: "B", estValue: 900, address: "1086 Whitaker Rd, Winston-Salem, NC 27106", notes: "Family & cosmetic dental office just off Peace Haven near Robinhood." },
  { id: "ta-happy-kids-dent", company: "Happy Kids Dental", category: "Healthcare", priority: "B", estValue: 850, address: "1544 N. Peace Haven Rd, Winston-Salem, NC 27104", notes: "Pediatric dental office on N. Peace Haven Rd — great for staff lunch & learns." },
  { id: "ta-bcr-ortho", company: "Bisig + Chermak + Rudnicke Orthodontics", category: "Healthcare", priority: "B", estValue: 900, address: "1564 N. Peace Haven Rd, Winston-Salem, NC 27104", notes: "Orthodontics office on N. Peace Haven Rd." },
  { id: "ta-forsyth-eye", company: "Forsyth Family Eye Care", category: "Healthcare", priority: "B", estValue: 850, address: "5305 Robinhood Village Dr, Winston-Salem, NC 27106", notes: "Optometry & medical eye care office off Robinhood Rd." },
  { id: "ta-brookdale-ws", company: "Brookdale Winston-Salem", category: "Healthcare", priority: "A", estValue: 1600, address: "S. Peace Haven Rd, Winston-Salem, NC", notes: "Large senior living & care staff employer." },
  { id: "ta-arbor-acres", company: "Arbor Acres United Methodist Retirement Community", category: "Healthcare", priority: "A", estValue: 2200, address: "Country Club Rd area, Winston-Salem, NC", notes: "Major retirement community employer — staff & resident events." },

  // Churches
  { id: "ta-calvary-baptist", company: "Calvary Baptist Church", category: "Church", priority: "A", estValue: 2500, address: "Peace Haven Rd, Winston-Salem, NC", notes: "One of the largest churches in the Piedmont Triad — right on Peace Haven Rd." },
  { id: "ta-pinedale-cc", company: "Pinedale Christian Church", category: "Church", priority: "A", estValue: 1800, address: "Reynolda Rd, Winston-Salem, NC", notes: "Large active NW Winston-Salem congregation." },
  { id: "ta-lewisville-umc", company: "Lewisville United Methodist Church", category: "Church", priority: "B", estValue: 1100, address: "Lewisville, NC", notes: "Key Lewisville community church & events hub." },
  { id: "ta-pfafftown-cc", company: "Pfafftown Christian Church", category: "Church", priority: "B", estValue: 950, address: "Pfafftown, NC", notes: "Local Pfafftown church partner." },
  { id: "ta-vienna-baptist", company: "Vienna Baptist Church", category: "Church", priority: "B", estValue: 900, address: "Pfafftown, NC", notes: "Historic community church in Vienna area." },
  { id: "ta-east-bend-baptist", company: "East Bend Baptist Church", category: "Church", priority: "B", estValue: 850, address: "East Bend, NC", notes: "Key East Bend congregation." },
  { id: "ta-forbush-baptist", company: "Forbush Baptist Church", category: "Church", priority: "B", estValue: 850, address: "East Bend, NC", notes: "Key Forbush area congregation." },

  // Nonprofits & First Responders
  { id: "ta-shallow-ford", company: "Shallow Ford Foundation", category: "Nonprofit", priority: "B", estValue: 1200, address: "Yadkin County, NC", notes: "Local foundation partnering with schools & businesses." },
  { id: "ta-yadkin-ed-found", company: "Yadkin County Education Foundation", category: "Nonprofit", priority: "B", estValue: 1000, address: "Yadkin County, NC", notes: "Supports grants & teacher appreciation in Forbush/East Bend cluster." },
  { id: "ta-bethabara-park", company: "Historic Bethabara Park", category: "Nonprofit", priority: "B", estValue: 1200, address: "Bethabara Rd, Winston-Salem, NC", notes: "Hosts major heritage & holiday festivals inside trade area." },
  { id: "ta-east-bend-vfd", company: "East Bend Volunteer Fire Department", category: "Nonprofit", priority: "B", estValue: 900, address: "East Bend, NC", notes: "First responder appreciation & community fundraisers." },
  { id: "ta-forbush-fd", company: "Forbush Fire Department", category: "Nonprofit", priority: "B", estValue: 900, address: "East Bend, NC", notes: "First responder appreciation & community events." }
];

const DONATION_STATUSES = [
  "Pending Review",
  "Needs Operator",
  "Approved",
  "Fulfilled",
  "Denied"
];

const DONATION_TYPES = [
  "Food / Trays",
  "Biscuit / Entree Cards",
  "Gift Cards",
  "Catering Discount",
  "Sponsorship",
  "Monetary",
  "Other"
];

const DONATION_CATEGORIES = [
  "School",
  "Church",
  "Nonprofit",
  "Youth Sports",
  "Healthcare",
  "First Responders",
  "Community Event",
  "Other"
];

const LEAD_STATUSES = [
  "New Lead",
  "In Sequence",
  "Replied",
  "Blitz Scheduled",
  "Proposal Sent",
  "Active Customer",
  "Dormant",
  "Do Not Contact"
];

const LEAD_CATEGORIES = [
  "Corporate",
  "Healthcare",
  "School",
  "Church",
  "Sports",
  "Real Estate",
  "Event Venue",
  "Nonprofit",
  "Other"
];

function todayStr() {
  const d = new Date();
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDays(dateStr, days) {
  const base = dateStr ? new Date(`${dateStr}T12:00:00`) : new Date();
  base.setDate(base.getDate() + Number(days || 0));
  const pad = n => String(n).padStart(2, "0");
  return `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}`;
}

function makeId(prefix = "id") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function formatCurrency(num) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(Number(num || 0));
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("leads")) {
        const s = db.createObjectStore("leads", { keyPath: "id" });
        s.createIndex("email", "email", { unique: false });
        s.createIndex("status", "status", { unique: false });
      }
      if (!db.objectStoreNames.contains("sequences")) {
        db.createObjectStore("sequences", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("blitzes")) {
        db.createObjectStore("blitzes", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("orders")) {
        db.createObjectStore("orders", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta", { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains("donations")) {
        const d = db.createObjectStore("donations", { keyPath: "id" });
        d.createIndex("status", "status", { unique: false });
      }
      if (!db.objectStoreNames.contains("events")) {
        db.createObjectStore("events", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("marketingSpend")) {
        db.createObjectStore("marketingSpend", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("users")) {
        db.createObjectStore("users", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("printables")) {
        db.createObjectStore("printables", { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

class HubStore {
  constructor() {
    this.db = null;
    this.mode = "local"; // "remote" (Railway PostgreSQL) or "local" (IndexedDB)
  }

  async init(options = {}) {
    if (options.useRemote) {
      this.mode = "remote";
    } else {
      this.mode = "local";
      this.db = await openDatabase();
    }

    const settings = await this.getSettings();
    if (!settings) {
      await this.saveSettings(DEFAULT_SETTINGS);
    }
    if (this.mode === "local") {
      const localUsers = await this.getAll("users");
      if (!localUsers.length) {
        const now = new Date().toISOString();
        await this.bulkPut("users", [
          { id: "user-admin", username: "admin", name: "Jon Ruble (Admin)", email: "jruble@wcatrojans.org", role: "admin", active: true, hasPassword: false, lastLogin: null, createdAt: now },
          { id: "user-dawn", username: "dawn", name: "Dawn", email: "peacehavencfa@gmail.com", role: "admin", active: true, hasPassword: false, lastLogin: null, createdAt: now }
        ]);
      }
    }
    const seqs = await this.getAll("sequences");
    if (!seqs.length) {
      await this.bulkPut("sequences", DEFAULT_SEQUENCES);
    }
    const evts = await this.getAll("events");
    const existingEvtIds = new Set(evts.map(e => e.id));
    const eventsToSeed = [];
    for (const ev of PORTAL_SEED_EVENTS) {
      if (!existingEvtIds.has(ev.id)) {
        eventsToSeed.push({ ...ev, inTradeArea: isPointInTradeArea(ev.lat, ev.lng) });
      } else {
        const cur = evts.find(e => e.id === ev.id);
        if (cur && cur.lat == null && ev.lat != null) {
          cur.lat = ev.lat;
          cur.lng = ev.lng;
          cur.inTradeArea = isPointInTradeArea(ev.lat, ev.lng);
          eventsToSeed.push(cur);
        }
      }
    }
    if (eventsToSeed.length) await this.bulkPut("events", eventsToSeed);

    const spend = await this.getAll("marketingSpend");
    if (!spend.length) {
      const y = new Date().getFullYear();
      const base = [
        { id: "mkt-seed-1", date: `${y}-01-15`, account: "Restaurant Advertising", campaign: "Local Digital & Billboard (Portal Baseline)", amount: 19950, attributedRevenue: 0, notes: "Matches 0.21% vs 0.13% regional avg from CFA portal." },
        { id: "mkt-seed-2", date: `${y}-01-15`, account: "CFA Merchandise", campaign: "Community & Team Merch (Portal Baseline)", amount: 7600, attributedRevenue: 0, notes: "Matches 0.08% vs 0.08% regional avg." },
        { id: "mkt-seed-3", date: `${y}-01-15`, account: "Sponsorships", campaign: "Local Schools & Sports Sponsorships (Portal Baseline)", amount: 5700, attributedRevenue: 0, notes: "Matches 0.06% vs 0.03% regional avg." },
        { id: "mkt-seed-4", date: `${y}-01-15`, account: "Services", campaign: "Marketing Services & Design (Portal Baseline)", amount: 2850, attributedRevenue: 0, notes: "Matches 0.03% vs 0.03% regional avg." },
        { id: "mkt-seed-5", date: `${y}-01-15`, account: "Fundraising", campaign: "Community Fundraising Support (Portal Baseline)", amount: 2850, attributedRevenue: 0, notes: "Matches 0.03% regional avg." }
      ];
      await this.bulkPut("marketingSpend", base);
    }

    const existingLeads = await this.getAll("leads");
    const existingLeadIds = new Set(existingLeads.map(l => l.id));
    const existingLeadNames = new Set(existingLeads.map(l => (l.company || "").trim().toLowerCase()));
    const today = todayStr();
    const leadsToSeed = [];

    for (const tl of TRADE_AREA_LEADS) {
      if (!existingLeadIds.has(tl.id) && !existingLeadNames.has(tl.company.toLowerCase())) {
        leadsToSeed.push({
          id: tl.id,
          company: tl.company,
          contactName: "",
          title: "",
          email: "",
          phone: "",
          category: tl.category,
          status: "New Lead",
          priority: tl.priority,
          estValue: tl.estValue,
          address: tl.address,
          sequenceId: "",
          sequenceStep: 0,
          nextTouchDate: "",
          tags: ["trade-area", "ph-boundaries"],
          notes: tl.notes,
          isDemo: false,
          createdAt: today,
          history: [{ date: today, type: "Trade Area Seed", text: "Pulled from PeaceHaven CFA PH Boundaries trade area." }]
        });
        existingLeadIds.add(tl.id);
        existingLeadNames.add(tl.company.toLowerCase());
      }
    }
    if (typeof TRADE_AREA_OSM_BUSINESSES !== "undefined" && Array.isArray(TRADE_AREA_OSM_BUSINESSES)) {
      for (const b of TRADE_AREA_OSM_BUSINESSES) {
        const normName = (b.company || "").trim().toLowerCase();
        if (!normName || existingLeadIds.has(b.id) || existingLeadNames.has(normName)) continue;
        leadsToSeed.push({
          id: b.id,
          company: b.company,
          contactName: "",
          title: "",
          email: b.email || "",
          phone: b.phone || "",
          category: b.category || "Corporate",
          status: "New Lead",
          priority: b.priority || "B",
          estValue: b.estValue || 900,
          address: b.address || "",
          lat: b.lat,
          lng: b.lng,
          sequenceId: "",
          sequenceStep: 0,
          nextTouchDate: "",
          tags: ["trade-area", "kml-pull", (b.subType || "business").toLowerCase().replace(/\s+/g, "-")],
          notes: b.notes || "",
          isDemo: false,
          createdAt: today,
          history: [{ date: today, type: "KML Boundary Pull", text: "Auto-pulled inside CFA PH Boundaries.kml." }]
        });
        existingLeadIds.add(b.id);
        existingLeadNames.add(normName);
      }
    }
    if (leadsToSeed.length) await this.bulkPut("leads", leadsToSeed);
  }

  tx(storeName, mode = "readonly") {
    return this.db.transaction(storeName, mode).objectStore(storeName);
  }

  async getAll(storeName) {
    if (this.mode === "remote") {
      const res = await fetch(`/api/store/${encodeURIComponent(storeName)}`);
      if (!res.ok) throw new Error(`Sync read failed (${res.status})`);
      return await res.json();
    }
    return new Promise((resolve, reject) => {
      const req = this.tx(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async get(storeName, key) {
    if (this.mode === "remote") {
      const res = await fetch(`/api/store/${encodeURIComponent(storeName)}/${encodeURIComponent(key)}`);
      if (!res.ok) throw new Error(`Sync get failed (${res.status})`);
      return await res.json();
    }
    return new Promise((resolve, reject) => {
      const req = this.tx(storeName).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async put(storeName, value) {
    if (this.mode === "remote") {
      const key = storeName === "meta" ? value.key : value.id;
      const res = await fetch(`/api/store/${encodeURIComponent(storeName)}/${encodeURIComponent(key)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value)
      });
      if (!res.ok) throw new Error(`Sync save failed (${res.status})`);
      return value;
    }
    return new Promise((resolve, reject) => {
      const req = this.tx(storeName, "readwrite").put(value);
      req.onsuccess = () => resolve(value);
      req.onerror = () => reject(req.error);
    });
  }

  async bulkPut(storeName, items) {
    if (!items || !items.length) return;
    if (this.mode === "remote") {
      const res = await fetch(`/api/store/${encodeURIComponent(storeName)}/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items })
      });
      if (!res.ok) throw new Error(`Sync bulk save failed (${res.status})`);
      return;
    }
    for (const item of items) {
      await this.put(storeName, item);
    }
  }

  async delete(storeName, key) {
    if (this.mode === "remote") {
      const res = await fetch(`/api/store/${encodeURIComponent(storeName)}/${encodeURIComponent(key)}`, {
        method: "DELETE"
      });
      if (!res.ok) throw new Error(`Sync delete failed (${res.status})`);
      return;
    }
    return new Promise((resolve, reject) => {
      const req = this.tx(storeName, "readwrite").delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async clear(storeName) {
    if (this.mode === "remote") {
      const res = await fetch(`/api/store/${encodeURIComponent(storeName)}`, {
        method: "DELETE"
      });
      if (!res.ok) throw new Error(`Sync clear failed (${res.status})`);
      return;
    }
    return new Promise((resolve, reject) => {
      const req = this.tx(storeName, "readwrite").clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async getSettings() {
    const rec = await this.get("meta", "settings");
    return rec ? { ...DEFAULT_SETTINGS, ...rec.value } : null;
  }

  async saveSettings(settings) {
    await this.put("meta", { key: "settings", value: settings });
    return settings;
  }

  async exportAll() {
    return {
      app: "PeaceHaven CFA Marketing Hub",
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: await this.getSettings(),
      leads: await this.getAll("leads"),
      sequences: await this.getAll("sequences"),
      blitzes: await this.getAll("blitzes"),
      orders: await this.getAll("orders"),
      donations: await this.getAll("donations"),
      events: await this.getAll("events"),
      marketingSpend: await this.getAll("marketingSpend")
    };
  }

  async importAll(payload) {
    if (!payload || !Array.isArray(payload.leads)) {
      throw new Error("Invalid backup file format.");
    }
    await this.clear("leads");
    await this.clear("sequences");
    await this.clear("blitzes");
    await this.clear("orders");
    await this.clear("donations");
    await this.clear("events");
    await this.clear("marketingSpend");

    if (payload.settings) {
      await this.saveSettings({ ...DEFAULT_SETTINGS, ...payload.settings });
    }
    for (const l of payload.leads || []) await this.put("leads", l);
    for (const s of (payload.sequences && payload.sequences.length ? payload.sequences : DEFAULT_SEQUENCES)) {
      await this.put("sequences", s);
    }
    for (const b of payload.blitzes || []) await this.put("blitzes", b);
    for (const o of payload.orders || []) await this.put("orders", o);
    for (const d of payload.donations || []) await this.put("donations", d);
    for (const ev of payload.events || []) await this.put("events", ev);
    for (const sp of payload.marketingSpend || []) await this.put("marketingSpend", sp);
  }

  async loadDemoData() {
    const today = todayStr();
    const demoLeads = [
      {
        id: "demo-1",
        company: "Triad Regional Medical Clinic",
        contactName: "Hannah Brooks",
        title: "Office Manager",
        email: "h.brooks@example.com",
        phone: "(336) 555-0142",
        category: "Healthcare",
        status: "In Sequence",
        priority: "A",
        estValue: 1200,
        address: "1120 Peace Haven Rd, Winston-Salem, NC",
        sequenceId: "seq-cold-corp",
        sequenceStep: 0,
        nextTouchDate: today,
        tags: ["breakfast", "monthly-meeting"],
        notes: "Large staff of ~45 nurses and admin. Great fit for monthly breakfast trays.",
        isDemo: true,
        createdAt: addDays(today, -10),
        history: [{ date: addDays(today, -10), type: "Created", text: "Added from local healthcare prospect list." }]
      },
      {
        id: "demo-2",
        company: "Piedmont Oak Financial",
        contactName: "Marcus Reid",
        title: "Branch Director",
        email: "mreid@example.com",
        phone: "(336) 555-0188",
        category: "Corporate",
        status: "In Sequence",
        priority: "A",
        estValue: 850,
        address: "420 Robinhood Rd, Winston-Salem, NC",
        sequenceId: "seq-cold-corp",
        sequenceStep: 1,
        nextTouchDate: today,
        tags: ["lunch", "client-events"],
        notes: "Hosts quarterly client seminars.",
        isDemo: true,
        createdAt: addDays(today, -7),
        history: [
          { date: addDays(today, -7), type: "Created", text: "Lead added." },
          { date: addDays(today, -4), type: "Email Sent", text: "Sent Step 1: Cold Corporate Intro" }
        ]
      },
      {
        id: "demo-3",
        company: "Westview Elementary PTA",
        contactName: "Kelly Morales",
        title: "PTA President",
        email: "pta@example.com",
        phone: "(336) 555-0124",
        category: "School",
        status: "Blitz Scheduled",
        priority: "A",
        estValue: 1500,
        address: "880 Westview Dr, Winston-Salem, NC",
        sequenceId: "seq-school-church",
        sequenceStep: 0,
        nextTouchDate: addDays(today, 1),
        tags: ["teacher-appreciation", "spring-event"],
        notes: "Asked for samples before spring teacher appreciation week.",
        isDemo: true,
        createdAt: addDays(today, -5),
        history: [{ date: addDays(today, -5), type: "Replied", text: "Interested in teacher appreciation lunch." }]
      },
      {
        id: "demo-4",
        company: "Summit Ridge Realty",
        contactName: "Devon Patel",
        title: "Managing Broker",
        email: "devon@example.com",
        phone: "(336) 555-0175",
        category: "Real Estate",
        status: "Active Customer",
        priority: "A",
        estValue: 2400,
        address: "2900 Country Club Rd, Winston-Salem, NC",
        sequenceId: "",
        sequenceStep: 0,
        nextTouchDate: addDays(today, 14),
        tags: ["repeat", "box-lunch"],
        notes: "Orders monthly sales meeting lunches (35–40 people).",
        isDemo: true,
        createdAt: addDays(today, -40),
        history: [
          { date: addDays(today, -18), type: "Order Logged", text: "$1,450 — Monthly sales meeting boxed lunches" },
          { date: addDays(today, -2), type: "Note", text: "Loved the mac & cheese trays!" }
        ]
      },
      {
        id: "demo-5",
        company: "Grace Fellowship Church",
        contactName: "Pastor Tim Wallace",
        title: "Operations Pastor",
        email: "twallace@example.com",
        phone: "(336) 555-0119",
        category: "Church",
        status: "In Sequence",
        priority: "B",
        estValue: 950,
        address: "1540 Reynolda Rd, Winston-Salem, NC",
        sequenceId: "seq-school-church",
        sequenceStep: 0,
        nextTouchDate: addDays(today, -1),
        tags: ["volunteer-lunch"],
        notes: "Hosts volunteer trainings every quarter.",
        isDemo: true,
        createdAt: addDays(today, -8),
        history: [{ date: addDays(today, -8), type: "Created", text: "Added from community partners." }]
      },
      {
        id: "demo-6",
        company: "Carolina Orthopedic Group",
        contactName: "Sandra Nguyen",
        title: "Practice Admin",
        email: "snguyen@example.com",
        phone: "(336) 555-0161",
        category: "Healthcare",
        status: "Proposal Sent",
        priority: "A",
        estValue: 1850,
        address: "610 Hawthorne Rd, Winston-Salem, NC",
        sequenceId: "",
        sequenceStep: 0,
        nextTouchDate: addDays(today, 2),
        tags: ["delivery", "staff-appreciation"],
        notes: "Sent quote for 65-person staff luncheon.",
        isDemo: true,
        createdAt: addDays(today, -15),
        history: [{ date: addDays(today, -3), type: "Proposal", text: "Sent $1,850 catering proposal." }]
      },
      {
        id: "demo-7",
        company: "Clemmons Youth Soccer Club",
        contactName: "Brian Carter",
        title: "Tournament Director",
        email: "bcarter@example.com",
        phone: "(336) 555-0190",
        category: "Sports",
        status: "Replied",
        priority: "B",
        estValue: 3200,
        address: "200 Sports Pkwy, Clemmons, NC",
        sequenceId: "",
        sequenceStep: 0,
        nextTouchDate: addDays(today, 3),
        tags: ["tournament", "bulk-sandwiches"],
        notes: "Needs 200+ boxed meals for spring weekend tournament.",
        isDemo: true,
        createdAt: addDays(today, -12),
        history: [{ date: addDays(today, -1), type: "Replied", text: "Asked about morning delivery times." }]
      },
      {
        id: "demo-8",
        company: "Northstar Logistics",
        contactName: "Tasha Coleman",
        title: "HR Manager",
        email: "tcoleman@example.com",
        phone: "(336) 555-0133",
        category: "Corporate",
        status: "Dormant",
        priority: "B",
        estValue: 1100,
        address: "950 Enterprise Blvd, Winston-Salem, NC",
        sequenceId: "seq-reengage",
        sequenceStep: 0,
        nextTouchDate: today,
        tags: ["past-customer"],
        notes: "Ordered twice last summer; haven't heard back recently.",
        isDemo: true,
        createdAt: addDays(today, -95),
        history: [{ date: addDays(today, -95), type: "Order Logged", text: "$1,120 — Warehouse safety lunch" }]
      },
      {
        id: "demo-9",
        company: "The Gardens at Hawthorne",
        contactName: "Rachel Bennett",
        title: "Events Coordinator",
        email: "rbennett@example.com",
        phone: "(336) 555-0155",
        category: "Event Venue",
        status: "New Lead",
        priority: "B",
        estValue: 2000,
        address: "310 Brookstown Ave, Winston-Salem, NC",
        sequenceId: "",
        sequenceStep: 0,
        nextTouchDate: "",
        tags: ["weddings", "rehearsals"],
        notes: "Potential preferred late-night snack partner.",
        isDemo: true,
        createdAt: addDays(today, -2),
        history: [{ date: addDays(today, -2), type: "Created", text: "Spotted on local venue directory." }]
      },
      {
        id: "demo-10",
        company: "Blue Ridge Dental Studio",
        contactName: "Dr. Alan Kim",
        title: "Owner",
        email: "akim@example.com",
        phone: "(336) 555-0148",
        category: "Healthcare",
        status: "Active Customer",
        priority: "A",
        estValue: 1600,
        address: "780 Peace Haven Rd, Winston-Salem, NC",
        sequenceId: "",
        sequenceStep: 0,
        nextTouchDate: addDays(today, 20),
        tags: ["repeat", "lunch-and-learn"],
        notes: "Right down the street from PeaceHaven CFA!",
        isDemo: true,
        createdAt: addDays(today, -60),
        history: [{ date: addDays(today, -12), type: "Order Logged", text: "$980 — Team lunch & learn" }]
      }
    ];

    const demoBlitzes = [
      {
        id: "demo-blitz-1",
        leadId: "demo-3",
        company: "Westview Elementary PTA",
        contactName: "Kelly Morales",
        date: addDays(today, 1),
        time: "09:30",
        type: "Drop-By Blitz",
        location: "880 Westview Dr, Winston-Salem, NC",
        samples: "Biscuit card + catering menu packet",
        status: "Scheduled",
        outcome: "Confirm spring teacher appreciation date.",
        isDemo: true
      },
      {
        id: "demo-blitz-2",
        leadId: "demo-6",
        company: "Carolina Orthopedic Group",
        contactName: "Sandra Nguyen",
        date: addDays(today, 3),
        time: "11:00",
        type: "Tasting",
        location: "610 Hawthorne Rd, Winston-Salem, NC",
        samples: "Mini nugget tray + cookies",
        status: "Scheduled",
        outcome: "Review 65-person luncheon quote.",
        isDemo: true
      },
      {
        id: "demo-blitz-3",
        leadId: "demo-1",
        company: "Triad Regional Medical Clinic",
        contactName: "Hannah Brooks",
        date: addDays(today, -3),
        time: "08:45",
        type: "Drop-By Blitz",
        location: "1120 Peace Haven Rd, Winston-Salem, NC",
        samples: "Chicken mini sample card + flyer",
        status: "Completed",
        outcome: "Left packet with front desk; Hannah requested email follow-up.",
        isDemo: true
      },
      {
        id: "demo-blitz-4",
        leadId: "demo-7",
        company: "Clemmons Youth Soccer Club",
        contactName: "Brian Carter",
        date: addDays(today, 6),
        time: "14:00",
        type: "Follow-Up Call",
        location: "Phone Call",
        samples: "",
        status: "Scheduled",
        outcome: "Finalize morning delivery windows for tournament.",
        isDemo: true
      }
    ];

    const y = new Date().getFullYear();
    const pad = n => String(n).padStart(2, "0");
    const demoOrders = [
      { id: "demo-ord-1", leadId: "demo-4", company: "Summit Ridge Realty", date: `${y}-01-18`, amount: 1450, notes: "January sales lunch", isDemo: true },
      { id: "demo-ord-2", leadId: "demo-10", company: "Blue Ridge Dental Studio", date: `${y}-02-11`, amount: 980, notes: "Lunch & learn", isDemo: true },
      { id: "demo-ord-3", leadId: "demo-4", company: "Summit Ridge Realty", date: `${y}-03-14`, amount: 1820, notes: "Quarterly broker summit", isDemo: true },
      { id: "demo-ord-4", leadId: "demo-7", company: "Clemmons Youth Soccer Club", date: `${y}-04-22`, amount: 3150, notes: "Spring opener boxed meals", isDemo: true },
      { id: "demo-ord-5", leadId: "demo-10", company: "Blue Ridge Dental Studio", date: `${y}-${pad(new Date().getMonth() + 1)}-05`, amount: 1340, notes: "Patient appreciation day", isDemo: true },
      { id: "demo-ord-6", leadId: "demo-4", company: "Summit Ridge Realty", date: `${y}-${pad(new Date().getMonth() + 1)}-12`, amount: 2290, notes: "Holiday team brunch", isDemo: true }
    ];

    for (const l of demoLeads) await this.put("leads", l);
    for (const b of demoBlitzes) await this.put("blitzes", b);
    for (const o of demoOrders) await this.put("orders", o);

    const demoDonations = [
      {
        id: "demo-don-1",
        organization: "Westview Elementary PTA",
        contactName: "Kelly Morales",
        email: "pta@example.com",
        phone: "(336) 555-0124",
        category: "School",
        donationType: "Biscuit / Entree Cards",
        itemsRequested: "50 Chicken Biscuit cards for teacher appreciation",
        itemsGiven: "50 Chicken Biscuit cards",
        requestedValue: 250,
        givenValue: 250,
        status: "Fulfilled",
        receivedDate: `${y}-${pad(new Date().getMonth() + 1)}-02`,
        eventDate: `${y}-${pad(new Date().getMonth() + 1)}-14`,
        pickupDate: `${y}-${pad(new Date().getMonth() + 1)}-13`,
        taxId: "56-1234567",
        decisionNotes: "Great community partner school right near PeaceHaven.",
        isDemo: true
      },
      {
        id: "demo-don-2",
        organization: "Piedmont Youth Baseball League",
        contactName: "Coach Dan Miller",
        email: "dmiller@example.com",
        phone: "(336) 555-0168",
        category: "Youth Sports",
        donationType: "Sponsorship",
        itemsRequested: "Outfield banner sponsorship ($500)",
        itemsGiven: "",
        requestedValue: 500,
        givenValue: 0,
        status: "Needs Operator",
        receivedDate: addDays(today, -3),
        eventDate: addDays(today, 35),
        pickupDate: "",
        taxId: "56-7654321",
        decisionNotes: "Above typical monthly food donation threshold — forwarded to Operator.",
        isDemo: true
      },
      {
        id: "demo-don-3",
        organization: "Grace Fellowship Food Pantry",
        contactName: "Sarah Jenkins",
        email: "pantry@example.com",
        phone: "(336) 555-0112",
        category: "Church",
        donationType: "Food / Trays",
        itemsRequested: "2 Large Nugget Trays + 2 gallons tea for volunteer day",
        itemsGiven: "2 Medium Nugget Trays + 2 gallons tea",
        requestedValue: 260,
        givenValue: 185,
        status: "Approved",
        receivedDate: addDays(today, -6),
        eventDate: addDays(today, 5),
        pickupDate: addDays(today, 5),
        taxId: "56-4455667",
        decisionNotes: "Approved medium trays to stay within monthly budget.",
        isDemo: true
      },
      {
        id: "demo-don-4",
        organization: "Forsyth Community Theater",
        contactName: "Elena Cruz",
        email: "elena@example.com",
        phone: "(336) 555-0199",
        category: "Nonprofit",
        donationType: "Gift Cards",
        itemsRequested: "2 x $25 gift cards for silent auction basket",
        itemsGiven: "",
        requestedValue: 50,
        givenValue: 0,
        status: "Pending Review",
        receivedDate: addDays(today, -1),
        eventDate: addDays(today, 22),
        pickupDate: "",
        taxId: "56-9988776",
        decisionNotes: "",
        isDemo: true
      },
      {
        id: "demo-don-5",
        organization: "Wake Forest Fire Station #4",
        contactName: "Capt. Ryan Hayes",
        email: "rhayes@example.com",
        phone: "(336) 555-0144",
        category: "First Responders",
        donationType: "Food / Trays",
        itemsRequested: "Boxed lunches for 18 firefighters",
        itemsGiven: "18 Chicken Sandwich boxed lunches + cookies",
        requestedValue: 240,
        givenValue: 240,
        status: "Fulfilled",
        receivedDate: `${y}-${pad(new Date().getMonth() + 1)}-04`,
        eventDate: `${y}-${pad(new Date().getMonth() + 1)}-09`,
        pickupDate: `${y}-${pad(new Date().getMonth() + 1)}-09`,
        taxId: "",
        decisionNotes: "Annual first responder appreciation drop-off.",
        isDemo: true
      },
      {
        id: "demo-don-6",
        organization: "Downtown Bowling Charity Night",
        contactName: "Mike Ross",
        email: "mross@example.com",
        phone: "(336) 555-0177",
        category: "Community Event",
        donationType: "Monetary",
        itemsRequested: "$300 cash sponsorship",
        itemsGiven: "",
        requestedValue: 300,
        givenValue: 0,
        status: "Denied",
        receivedDate: addDays(today, -9),
        eventDate: addDays(today, 12),
        pickupDate: "",
        taxId: "",
        decisionNotes: "Outside primary PeaceHaven service area; sent polite decline.",
        isDemo: true
      }
    ];
    for (const d of demoDonations) await this.put("donations", d);

    const settings = await this.getSettings();
    settings.hasDemoData = true;
    await this.saveSettings(settings);
  }

  async clearDemoData() {
    const leads = await this.getAll("leads");
    for (const l of leads.filter(x => x.isDemo)) await this.delete("leads", l.id);
    const blitzes = await this.getAll("blitzes");
    for (const b of blitzes.filter(x => x.isDemo)) await this.delete("blitzes", b.id);
    const orders = await this.getAll("orders");
    for (const o of orders.filter(x => x.isDemo)) await this.delete("orders", o.id);
    const donations = await this.getAll("donations");
    for (const d of donations.filter(x => x.isDemo)) await this.delete("donations", d.id);

    const settings = await this.getSettings();
    settings.hasDemoData = false;
    await this.saveSettings(settings);
  }
}

/* CSV Parser & Exporter */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field.trim());
        field = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(field.trim());
        if (row.some(c => c !== "")) rows.push(row);
        row = [];
        field = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(field.trim());
        if (row.some(c => c !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
  }
  row.push(field.trim());
  if (row.some(c => c !== "")) rows.push(row);
  if (!rows.length) return { headers: [], rows: [] };
  return { headers: rows[0], rows: rows.slice(1) };
}

function toCSV(headers, rows) {
  const esc = val => {
    const s = String(val ?? "");
    if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  return [headers.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))].join("\r\n");
}

function downloadFile(filename, content, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 150);
}
