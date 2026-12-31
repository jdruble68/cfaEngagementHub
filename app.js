/* PeaceHaven CFA Marketing Hub — Main App Controller */

const store = new HubStore();

const state = {
  view: "dashboard",
  settings: { ...DEFAULT_SETTINGS },
  leads: [],
  sequences: [],
  blitzes: [],
  orders: [],
  donations: [],
  events: [],
  marketingSpend: [],
  printables: [],
  crmPage: 1,
  crmPageSize: 25,
  selectedLeadIds: new Set(),
  activeSequenceId: null,
  calYear: new Date().getFullYear(),
  calMonth: new Date().getMonth(),
  parsedCsv: null,
  parsedEvtCsv: null,
  serverAiReady: false,
  users: [],
  currentUser: null,
  authRequired: false,
  adminTab: "settings",
  toolsTab: "flyer",
  toolsChecklistItems: [],
  toolsInitialized: false
};

const VIEW_META = {
  dashboard: { title: "Dashboard", subtitle: "Goal progress, pipeline & today's priorities" },
  crm: { title: "Catering CRM", subtitle: "Manage 1,000+ leads with instant filtering & CSV import" },
  queue: { title: "Daily Outreach Queue", subtitle: "One-click Gmail sending with automatic follow-up scheduling" },
  sequences: { title: "Email Sequences", subtitle: "Customize multi-step outreach templates & merge tags" },
  calendar: { title: "Blitzing Calendar", subtitle: "Schedule drop-bys, tastings & follow-up calls" },
  orders: { title: "Catering Revenue", subtitle: "Track actual orders toward your annual goal" },
  donations: { title: "Donations", subtitle: "Approve or deny requests, track what was given & manage monthly budget" },
  events: { title: "Events Radar", subtitle: "Turn local events around Peace Haven (01186) into catering leads & blitzes" },
  map: { title: "Trade Area Map", subtitle: "CFA PH Boundaries — live embedded Google My Maps view" },
  spend: { title: "Marketing Spend & ROI", subtitle: "Local marketing investments (% of sales) vs. regional averages" },
  tools: { title: "Printables & Tools", subtitle: "Catering flyers, shift checklists, QR signage & saved templates" },
  settings: { title: "Administration", subtitle: "Store settings, backup & restore, and user management" },
  "soon-team": { title: "Team Care", subtitle: "Phase 4 module" },
  "soon-guest": { title: "Guest Care (CARES & CEM)", subtitle: "Phase 5 module" }
};

const SOON_CONTENT = {
  "soon-events": {
    title: "Events & Social Media Planner",
    desc: "Plan community nights, spirit nights, and seasonal posts in one calendar — with caption drafts and checklists.",
    items: [
      "Monthly event & content calendar",
      "Reusable caption templates for Facebook & Instagram",
      "Event prep checklists (signage, setup, team roles)",
      "Cross-post reminders tied to catering promotions"
    ]
  },
  "soon-donations": {
    title: "Donation Request Tracker",
    desc: "Keep every community donation request organized with clear Operator approval status and monthly budget pacing.",
    items: [
      "Request intake log (school, church, nonprofit, sports)",
      "Needs Operator Approval / Approved / Declined workflow",
      "Monthly donation budget meter & YTD report",
      "1-click thank-you or approval email templates"
    ]
  },
  "soon-team": {
    title: "Team Care Hub",
    desc: "Strengthen retention and culture without letting milestones slip through the cracks.",
    items: [
      "Daily birthday & work-anniversary digest",
      "Quarterly pulse survey tracker",
      "Auto-summarized SWOT analysis builder",
      "Recognition & note log for leaders"
    ]
  },
  "soon-guest": {
    title: "Guest Care (CARES & CEM Reports)",
    desc: "Turn raw CARES and CEM exports into crisp weekly director-ready PDF reports in seconds.",
    items: [
      "Upload CSV/text exports from CARES & CEM",
      "Automatic breakdown by Front of House vs Back of House",
      "Weekly trend highlights & improvement actions",
      "1-click printable PDF leadership report"
    ]
  },
  "soon-tools": {
    title: "Printables & Ops Tools Builder",
    desc: "Create clean, brand-matched store flyers, checklists, trackers, and sign sheets right from the hub.",
    items: [
      "Customizable catering menu & blitz flyers",
      "Shift / event printable checklists",
      "QR code signage templates",
      "Save and reuse your store's favorite printables"
    ]
  }
};

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toast(msg, type = "info") {
  const wrap = document.getElementById("toastContainer");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, 3000);
}

function statusPillClass(status) {
  switch (status) {
    case "New Lead": return "pill-new";
    case "In Sequence": return "pill-sequence";
    case "Replied": return "pill-replied";
    case "Blitz Scheduled": return "pill-blitz";
    case "Proposal Sent": return "pill-proposal";
    case "Active Customer": return "pill-active";
    case "Dormant": return "pill-dormant";
    case "Do Not Contact": return "pill-dnc";
    default: return "pill-new";
  }
}

function getDueLeads(mode = "due") {
  const today = todayStr();
  const limit = addDays(today, 30);
  return state.leads
    .filter(l => l.sequenceId && l.status !== "Do Not Contact" && l.status !== "Active Customer" && l.nextTouchDate)
    .filter(l => (mode === "due" ? l.nextTouchDate <= today : l.nextTouchDate <= limit))
    .sort((a, b) => (a.nextTouchDate || "").localeCompare(b.nextTouchDate || ""));
}

async function refreshData() {
  state.settings = (await store.getSettings()) || { ...DEFAULT_SETTINGS };
  state.leads = await store.getAll("leads");
  state.sequences = await store.getAll("sequences");
  state.blitzes = await store.getAll("blitzes");
  state.orders = await store.getAll("orders");
  state.donations = await store.getAll("donations");
  state.events = await store.getAll("events");
  state.marketingSpend = await store.getAll("marketingSpend");
  state.printables = await store.getAll("printables");

  if (!state.activeSequenceId && state.sequences.length) {
    state.activeSequenceId = state.sequences[0].id;
  }

  updateChrome();
  renderCurrentView();
}

function updateChrome() {
  document.getElementById("sidebarStoreName").textContent = state.settings.storeName || "PeaceHaven CFA";
  document.getElementById("sidebarGoalYear").textContent = `${state.settings.goalYear || 2027} Goal`;

  const totalRev = state.orders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
  const goal = Math.max(1, Number(state.settings.annualGoal || 600000));
  const pct = Math.min(100, Math.round((totalRev / goal) * 100));
  document.getElementById("sidebarGoalPct").textContent = `${pct}%`;
  document.getElementById("sidebarGoalFill").style.width = `${pct}%`;

  document.getElementById("navLeadCount").textContent = state.leads.length;
  document.getElementById("navDueCount").textContent = getDueLeads("due").length;
  const savedBadge = document.getElementById("toolsSavedCount");
  if (savedBadge) savedBadge.textContent = state.printables.length;
  const pendingDonCount = state.donations.filter(d => d.status === "Pending Review" || d.status === "Needs Operator").length;
  const donBadge = document.getElementById("navDonationPending");
  if (donBadge) donBadge.textContent = pendingDonCount;
  const evtBadge = document.getElementById("navEventCount");
  if (evtBadge) evtBadge.textContent = state.events.filter(e => e.status !== "Passed").length;
  const syncEl = document.getElementById("sidebarSyncStatus");
  if (syncEl) {
    syncEl.textContent = store.mode === "remote" ? "☁️ Cloud Synced (PostgreSQL)" : "💾 Local Browser Storage";
    syncEl.style.color = store.mode === "remote" ? "#5eead4" : "var(--sidebar-muted)";
  }

  const meta = VIEW_META[state.view] || VIEW_META.dashboard;
  document.getElementById("pageTitle").textContent = meta.title;
  document.getElementById("pageSubtitle").textContent =
    state.view === "dashboard"
      ? `${state.settings.storeName} · ${state.settings.senderName}, ${state.settings.senderTitle}`
      : meta.subtitle;

  const banner = document.getElementById("demoBanner");
  if (state.settings.hasDemoData) {
    banner.style.display = "flex";
    banner.innerHTML = `
      <div class="banner-text"><strong>Sample data is loaded</strong> so you can test the CRM, daily queue, and blitzing calendar right away.</div>
      <div class="banner-actions">
        <button class="btn btn-secondary btn-sm" id="bannerRemoveDemo">Remove Sample Data</button>
      </div>`;
    banner.querySelector("#bannerRemoveDemo").onclick = async () => {
      await store.clearDemoData();
      toast("Sample data removed — ready for your real leads!", "success");
      await refreshData();
    };
  } else if (state.leads.length === 0) {
    banner.style.display = "flex";
    banner.innerHTML = `
      <div class="banner-text"><strong>Welcome, ${esc(state.settings.senderName)}!</strong> Your PeaceHaven CFA hub is ready. Import your catering lead sheet or load sample data to take a tour.</div>
      <div class="banner-actions">
        <button class="btn btn-primary btn-sm" id="bannerImportCsv">Import CSV</button>
        <button class="btn btn-secondary btn-sm" id="bannerLoadDemo">Load Sample Data</button>
      </div>`;
    banner.querySelector("#bannerImportCsv").onclick = () => openCsvModal();
    banner.querySelector("#bannerLoadDemo").onclick = async () => {
      await store.loadDemoData();
      toast("Sample data loaded!", "success");
      await refreshData();
    };
  } else {
    banner.style.display = "none";
  }
}

function switchView(view) {
  state.view = view;
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });
  document.querySelectorAll(".view").forEach(sec => {
    sec.classList.toggle("active", sec.id === `view-${view}`);
  });
  document.getElementById("sidebar").classList.remove("open");
  updateChrome();
  renderCurrentView();
}

function renderCurrentView() {
  switch (state.view) {
    case "dashboard": renderDashboard(); break;
    case "crm": renderCrm(); break;
    case "queue": renderQueue(); break;
    case "sequences": renderSequences(); break;
    case "calendar": renderCalendar(); break;
    case "orders": renderOrders(); break;
    case "donations": renderDonations(); break;
    case "events": renderEvents(); break;
    case "map": renderMap(); break;
    case "spend": renderSpend(); break;
    case "tools": renderTools(); break;
    case "settings": renderSettings(); break;
    default:
      if (SOON_CONTENT[state.view]) renderComingSoon(state.view);
      break;
  }
}

/* ================= DASHBOARD ================= */
function renderDashboard() {
  const goal = Math.max(1, Number(state.settings.annualGoal || 600000));
  const totalRev = state.orders.reduce((s, o) => s + Number(o.amount || 0), 0);
  const revPct = Math.min(100, (totalRev / goal) * 100);
  const monthlyTarget = goal / 12;

  const pipelineLeads = state.leads.filter(l => !["Do Not Contact", "Dormant", "Active Customer"].includes(l.status));
  const pipelineVal = pipelineLeads.reduce((s, l) => s + Number(l.estValue || 0), 0);
  const dueLeads = getDueLeads("due");
  const upcomingBlitzes = state.blitzes
    .filter(b => b.status === "Scheduled" && b.date >= todayStr())
    .sort((a, b) => a.date.localeCompare(b.date));

  document.getElementById("dashboardKpis").innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label"><span>${state.settings.goalYear} Revenue</span><span>${Math.round(revPct)}%</span></div>
      <div class="kpi-value">${formatCurrency(totalRev)}</div>
      <div class="kpi-bar"><span style="width:${revPct}%"></span></div>
      <div class="kpi-sub">Goal: ${formatCurrency(goal)} (${formatCurrency(monthlyTarget)}/mo)</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>Active Pipeline</span><span>${pipelineLeads.length} leads</span></div>
      <div class="kpi-value">${formatCurrency(pipelineVal)}</div>
      <div class="kpi-sub">Estimated value of open opportunities</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>Emails Due Today</span><span>Target: ${state.settings.dailyEmailTarget}/day</span></div>
      <div class="kpi-value">${dueLeads.length}</div>
      <div class="kpi-sub">${dueLeads.length ? "Ready for 1-click Gmail send" : "All caught up for today!"}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>Upcoming Blitzes</span><span>${state.leads.length} total leads</span></div>
      <div class="kpi-value">${upcomingBlitzes.length}</div>
      <div class="kpi-sub">${upcomingBlitzes.length ? `Next: ${upcomingBlitzes[0].date}` : "Schedule a drop-by this week"}</div>
    </div>
  `;

  renderGrowthLever();

  // Monthly chart
  const monthNames = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const monthTotals = new Array(12).fill(0);
  state.orders.forEach(o => {
    const m = parseInt((o.date || "").split("-")[1], 10) - 1;
    if (m >= 0 && m < 12) monthTotals[m] += Number(o.amount || 0);
  });
  const maxVal = Math.max(monthlyTarget * 1.1, ...monthTotals, 1000);
  const targetPct = Math.min(100, (monthlyTarget / maxVal) * 100);

  document.getElementById("monthlyChartSubtitle").textContent =
    `Dashed line = ${formatCurrency(monthlyTarget)}/mo target toward ${formatCurrency(goal)}`;
  document.getElementById("monthlyChart").innerHTML = monthNames.map((name, i) => {
    const h = Math.min(100, (monthTotals[i] / maxVal) * 100);
    return `
      <div class="month-col" title="${name}: ${formatCurrency(monthTotals[i])}">
        <div class="month-bar-track">
          <div class="month-bar-fill" style="height:${h}%"></div>
          <div class="month-bar-target" style="bottom:${targetPct}%"></div>
        </div>
        <span class="month-label">${name}</span>
      </div>`;
  }).join("");

  // Funnel
  const stages = [
    { label: "New Lead", color: "#64748b" },
    { label: "In Sequence", color: "#2563eb" },
    { label: "Replied", color: "#d97706" },
    { label: "Blitz Scheduled", color: "#7c3aed" },
    { label: "Proposal Sent", color: "#dd0031" },
    { label: "Active Customer", color: "#0f766e" }
  ];
  const maxCount = Math.max(1, ...stages.map(s => state.leads.filter(l => l.status === s.label).length));
  document.getElementById("funnelList").innerHTML = stages.map(s => {
    const count = state.leads.filter(l => l.status === s.label).length;
    const w = Math.round((count / maxCount) * 100);
    return `
      <div class="funnel-row">
        <span>${s.label}</span>
        <div class="funnel-track"><div class="funnel-fill" style="width:${w}%;background:${s.color}"></div></div>
        <span class="funnel-count">${count}</span>
      </div>`;
  }).join("");

  // Today's Due
  const dueEl = document.getElementById("dashDueList");
  if (!dueLeads.length) {
    dueEl.innerHTML = `<div class="empty-state" style="padding:18px;"><strong>All caught up!</strong>No sequence emails are due today.</div>`;
  } else {
    dueEl.innerHTML = dueLeads.slice(0, 5).map(l => {
      const seq = state.sequences.find(s => s.id === l.sequenceId);
      const stepNum = (l.sequenceStep || 0) + 1;
      return `
        <div class="action-row">
          <div class="action-info">
            <strong>${esc(l.company)}</strong>
            <span>${esc(l.contactName || l.email)} · ${esc(seq?.name || "Sequence")} (Step ${stepNum})</span>
          </div>
          <button class="btn btn-secondary btn-sm" data-open-lead="${esc(l.id)}">Open</button>
        </div>`;
    }).join("");
    dueEl.querySelectorAll("[data-open-lead]").forEach(btn => {
      btn.onclick = () => openLeadDrawer(btn.dataset.openLead);
    });
  }

  // Upcoming Blitzes
  const blitzEl = document.getElementById("dashBlitzList");
  if (!upcomingBlitzes.length) {
    blitzEl.innerHTML = `<div class="empty-state" style="padding:18px;"><strong>No blitzes scheduled</strong>Click "Schedule Blitz" to plan your next drop-by.</div>`;
  } else {
    blitzEl.innerHTML = upcomingBlitzes.slice(0, 5).map(b => `
      <div class="action-row">
        <div class="action-info">
          <strong>${esc(b.company)}</strong>
          <span>${esc(b.date)} ${b.time ? "at " + esc(b.time) : ""} · ${esc(b.type)}</span>
        </div>
        <a class="btn btn-secondary btn-sm" href="${buildGoogleCalendarUrl(b)}" target="_blank" rel="noopener">GCal</a>
      </div>`).join("");
  }
}

/* ================= CRM ================= */
function populateFilterOptions() {
  const statusSel = document.getElementById("crmFilterStatus");
  const catSel = document.getElementById("crmFilterCategory");
  const bulkStatus = document.getElementById("bulkStatusSelect");
  const leadStatus = document.getElementById("leadStatus");
  const leadCat = document.getElementById("leadCategory");

  if (statusSel.options.length <= 1) {
    LEAD_STATUSES.forEach(s => {
      statusSel.add(new Option(s, s));
      bulkStatus.add(new Option(s, s));
      leadStatus.add(new Option(s, s));
    });
  }
  if (catSel.options.length <= 1) {
    LEAD_CATEGORIES.forEach(c => {
      catSel.add(new Option(c, c));
      leadCat.add(new Option(c, c));
    });
  }
}

function getFilteredLeads() {
  const q = (document.getElementById("crmSearch").value || "").trim().toLowerCase();
  const st = document.getElementById("crmFilterStatus").value;
  const cat = document.getElementById("crmFilterCategory").value;
  const pr = document.getElementById("crmFilterPriority").value;

  return state.leads
    .filter(l => {
      if (st && l.status !== st) return false;
      if (cat && l.category !== cat) return false;
      if (pr && l.priority !== pr) return false;
      if (q) {
        const hay = [l.company, l.contactName, l.email, l.phone, l.category, ...(l.tags || [])].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (a.company || "").localeCompare(b.company || ""));
}

function renderCrm() {
  populateFilterOptions();

  // Populate sequence selects
  const bulkSeq = document.getElementById("bulkSequenceSelect");
  bulkSeq.innerHTML = `<option value="">Enroll in sequence...</option>` +
    state.sequences.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");

  const leads = getFilteredLeads();
  const totalPages = Math.max(1, Math.ceil(leads.length / state.crmPageSize));
  if (state.crmPage > totalPages) state.crmPage = totalPages;
  const start = (state.crmPage - 1) * state.crmPageSize;
  const pageLeads = leads.slice(start, start + state.crmPageSize);
  const today = todayStr();

  const tbody = document.getElementById("crmTableBody");
  if (!pageLeads.length) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><strong>No leads found</strong>Try clearing your filters or click "Add Lead" / "Import CSV".</div></td></tr>`;
  } else {
    tbody.innerHTML = pageLeads.map(l => {
      const dueClass = !l.nextTouchDate ? "" : l.nextTouchDate < today ? "overdue-text" : l.nextTouchDate === today ? "due-today-text" : "";
      const checked = state.selectedLeadIds.has(l.id) ? "checked" : "";
      return `
        <tr class="clickable" data-row-lead="${esc(l.id)}">
          <td onclick="event.stopPropagation()"><input type="checkbox" class="crm-row-check" data-id="${esc(l.id)}" ${checked} /></td>
          <td>
            <div class="cell-primary">${esc(l.company)}</div>
            <div class="cell-sub">${esc(l.contactName || "No contact")}${l.email ? " · " + esc(l.email) : ""}</div>
          </td>
          <td>${esc(l.category || "—")}</td>
          <td><span class="pill ${statusPillClass(l.status)}">${esc(l.status)}</span></td>
          <td><span class="priority-dot priority-${(l.priority || "B").toLowerCase()}"></span> ${esc(l.priority || "B")}</td>
          <td>${l.estValue ? formatCurrency(l.estValue) : "—"}</td>
          <td class="${dueClass}">${l.nextTouchDate || "—"}</td>
          <td style="text-align:right;" onclick="event.stopPropagation()">
            <button class="btn btn-ghost btn-sm" data-edit-lead="${esc(l.id)}">Edit</button>
          </td>
        </tr>`;
    }).join("");

    tbody.querySelectorAll("[data-row-lead]").forEach(tr => {
      tr.onclick = () => openLeadDrawer(tr.dataset.rowLead);
    });
    tbody.querySelectorAll("[data-edit-lead]").forEach(btn => {
      btn.onclick = () => openLeadModal(btn.dataset.editLead);
    });
    tbody.querySelectorAll(".crm-row-check").forEach(cb => {
      cb.onchange = () => {
        if (cb.checked) state.selectedLeadIds.add(cb.dataset.id);
        else state.selectedLeadIds.delete(cb.dataset.id);
        updateBulkBar();
      };
    });
  }

  document.getElementById("crmPageInfo").textContent =
    leads.length ? `Showing ${start + 1}–${Math.min(start + state.crmPageSize, leads.length)} of ${leads.length} leads` : "0 leads";
  document.getElementById("crmPrevPage").disabled = state.crmPage <= 1;
  document.getElementById("crmNextPage").disabled = state.crmPage >= totalPages;
  updateBulkBar();
}

function updateBulkBar() {
  const bar = document.getElementById("crmBulkBar");
  const n = state.selectedLeadIds.size;
  bar.classList.toggle("show", n > 0);
  document.getElementById("bulkCountLabel").textContent = `${n} selected`;
}

/* ================= LEAD DRAWER ================= */
function openLeadDrawer(id) {
  const l = state.leads.find(x => x.id === id);
  if (!l) return;
  document.getElementById("drawerLeadCompany").textContent = l.company;
  document.getElementById("drawerLeadContact").textContent =
    [l.contactName, l.title, l.category].filter(Boolean).join(" · ");

  const seq = state.sequences.find(s => s.id === l.sequenceId);
  const step = seq?.steps?.[l.sequenceStep || 0];
  const emailSubject = step ? renderMergeTags(step.subject, l, state.settings) : `Hello from ${state.settings.storeName}`;
  const emailBody = step ? renderMergeTags(step.body, l, state.settings) : `Hi ${l.contactName ? l.contactName.split(" ")[0] : "there"},\n\n`;
  const gmailUrl = l.email ? buildGmailComposeUrl(l.email, emailSubject, emailBody) : "#";

  const history = [...(l.history || [])].reverse();

  document.getElementById("leadDrawerBody").innerHTML = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
      <span class="pill ${statusPillClass(l.status)}">${esc(l.status)}</span>
      <span class="pill pill-new">Tier ${esc(l.priority || "B")}</span>
      ${l.estValue ? `<span class="pill pill-active">${formatCurrency(l.estValue)} est.</span>` : ""}
    </div>

    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;">
      ${l.email ? `<a class="btn btn-primary btn-sm" href="${gmailUrl}" target="_blank" rel="noopener">Open in Gmail</a>` : ""}
      <button class="btn btn-secondary btn-sm" id="drwBlitzBtn">Schedule Blitz</button>
      <button class="btn btn-secondary btn-sm" id="drwOrderBtn">Log Order</button>
      <button class="btn btn-secondary btn-sm" id="drwEditBtn">Edit</button>
      <button class="btn btn-danger btn-sm" id="drwDncBtn">${l.status === "Do Not Contact" ? "Restore" : "Mark DNC"}</button>
    </div>

    <div class="card" style="margin-bottom:16px;">
      <div class="card-body" style="padding:14px 16px;font-size:13px;display:grid;gap:6px;">
        <div><strong>Email:</strong> ${esc(l.email || "—")}</div>
        <div><strong>Phone:</strong> ${esc(l.phone || "—")}</div>
        <div><strong>Address:</strong> ${esc(l.address || "—")}</div>
        <div><strong>Sequence:</strong> ${esc(seq ? `${seq.name} (Step ${(l.sequenceStep || 0) + 1} of ${seq.steps.length})` : "Not enrolled")}</div>
        <div><strong>Next Touch:</strong> ${esc(l.nextTouchDate || "—")}</div>
        ${l.tags?.length ? `<div><strong>Tags:</strong> ${l.tags.map(t => `<span class="tag-chip">${esc(t)}</span>`).join(" ")}</div>` : ""}
      </div>
    </div>

    ${l.notes ? `<div style="margin-bottom:16px;"><strong style="font-size:12.5px;">Notes</strong><p class="cell-sub" style="font-size:13px;margin:4px 0 0;white-space:pre-wrap;">${esc(l.notes)}</p></div>` : ""}

    <div style="margin-bottom:18px;">
      <strong style="font-size:12.5px;display:block;margin-bottom:6px;">Quick Note</strong>
      <div style="display:flex;gap:8px;">
        <input class="input" id="drwQuickNote" placeholder="Log a call, reply, or update..." style="flex:1;" />
        <button class="btn btn-secondary btn-sm" id="drwAddNoteBtn">Add</button>
      </div>
    </div>

    <div>
      <strong style="font-size:12.5px;">Activity Timeline</strong>
      <div class="timeline">
        ${history.length ? history.map(h => `
          <div class="timeline-item">
            <strong>${esc(h.type)}</strong>
            <span>${esc(h.date)}</span>
            <p>${esc(h.text)}</p>
          </div>`).join("") : `<p class="cell-sub">No activity logged yet.</p>`}
      </div>
    </div>
  `;

  document.getElementById("drwEditBtn").onclick = () => { closeLeadDrawer(); openLeadModal(l.id); };
  document.getElementById("drwBlitzBtn").onclick = () => { closeLeadDrawer(); openBlitzModal(null, l.id); };
  document.getElementById("drwOrderBtn").onclick = () => { closeLeadDrawer(); openOrderModal(l.id); };
  document.getElementById("drwDncBtn").onclick = async () => {
    const newStatus = l.status === "Do Not Contact" ? "New Lead" : "Do Not Contact";
    l.status = newStatus;
    if (newStatus === "Do Not Contact") {
      l.sequenceId = "";
      l.nextTouchDate = "";
    }
    l.history = [...(l.history || []), { date: todayStr(), type: "Status Changed", text: `Marked as ${newStatus}` }];
    await store.put("leads", l);
    toast(`Updated status to ${newStatus}`, "info");
    await refreshData();
    openLeadDrawer(l.id);
  };
  document.getElementById("drwAddNoteBtn").onclick = async () => {
    const txt = document.getElementById("drwQuickNote").value.trim();
    if (!txt) return;
    l.history = [...(l.history || []), { date: todayStr(), type: "Note", text: txt }];
    await store.put("leads", l);
    toast("Note added", "success");
    await refreshData();
    openLeadDrawer(l.id);
  };

  document.getElementById("leadDrawerOverlay").classList.add("open");
}

function closeLeadDrawer() {
  document.getElementById("leadDrawerOverlay").classList.remove("open");
}

/* ================= LEAD MODAL ================= */
function openLeadModal(id = null) {
  populateFilterOptions();
  const seqSel = document.getElementById("leadSequenceId");
  seqSel.innerHTML = `<option value="">None</option>` +
    state.sequences.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");

  const l = id ? state.leads.find(x => x.id === id) : null;
  document.getElementById("leadModalTitle").textContent = l ? "Edit Catering Lead" : "Add Catering Lead";
  document.getElementById("leadId").value = l?.id || "";
  document.getElementById("leadCompany").value = l?.company || "";
  document.getElementById("leadContactName").value = l?.contactName || "";
  document.getElementById("leadTitle").value = l?.title || "";
  document.getElementById("leadEmail").value = l?.email || "";
  document.getElementById("leadPhone").value = l?.phone || "";
  document.getElementById("leadCategory").value = l?.category || "Corporate";
  document.getElementById("leadStatus").value = l?.status || "New Lead";
  document.getElementById("leadPriority").value = l?.priority || "B";
  document.getElementById("leadEstValue").value = l?.estValue || "";
  document.getElementById("leadAddress").value = l?.address || "";
  document.getElementById("leadSequenceId").value = l?.sequenceId || "";
  document.getElementById("leadNextTouchDate").value = l?.nextTouchDate || "";
  document.getElementById("leadTags").value = (l?.tags || []).join(", ");
  document.getElementById("leadNotes").value = l?.notes || "";
  document.getElementById("leadModalOverlay").classList.add("open");
}

async function handleSaveLead(e) {
  e.preventDefault();
  const id = document.getElementById("leadId").value;
  const existing = id ? state.leads.find(x => x.id === id) : null;
  const sequenceId = document.getElementById("leadSequenceId").value;
  let nextTouchDate = document.getElementById("leadNextTouchDate").value;
  if (sequenceId && !nextTouchDate) nextTouchDate = todayStr();

  const lead = {
    id: existing?.id || makeId("lead"),
    company: document.getElementById("leadCompany").value.trim(),
    contactName: document.getElementById("leadContactName").value.trim(),
    title: document.getElementById("leadTitle").value.trim(),
    email: document.getElementById("leadEmail").value.trim(),
    phone: document.getElementById("leadPhone").value.trim(),
    category: document.getElementById("leadCategory").value,
    status: document.getElementById("leadStatus").value,
    priority: document.getElementById("leadPriority").value,
    estValue: Number(document.getElementById("leadEstValue").value || 0),
    address: document.getElementById("leadAddress").value.trim(),
    sequenceId,
    sequenceStep: existing && existing.sequenceId === sequenceId ? (existing.sequenceStep || 0) : 0,
    nextTouchDate,
    tags: document.getElementById("leadTags").value.split(",").map(t => t.trim()).filter(Boolean),
    notes: document.getElementById("leadNotes").value.trim(),
    isDemo: existing?.isDemo || false,
    createdAt: existing?.createdAt || todayStr(),
    history: existing?.history || [{ date: todayStr(), type: "Created", text: "Lead added to Catering CRM." }]
  };

  if (sequenceId && lead.status === "New Lead") lead.status = "In Sequence";

  await store.put("leads", lead);
  document.getElementById("leadModalOverlay").classList.remove("open");
  toast(existing ? "Lead updated" : "Lead added!", "success");
  await refreshData();
}

/* ================= DAILY OUTREACH QUEUE ================= */
function renderQueue() {
  const mode = document.getElementById("queueFilter").value;
  const due = getDueLeads(mode);
  document.getElementById("queueSummary").textContent =
    `${due.length} email${due.length === 1 ? "" : "s"} in queue`;

  const el = document.getElementById("queueList");
  if (!due.length) {
    el.innerHTML = `<div class="card"><div class="empty-state"><strong>Queue is clear!</strong>Enroll leads into an email sequence from the CRM to build your daily outreach list.</div></div>`;
    return;
  }

  el.innerHTML = due.map(l => {
    const seq = state.sequences.find(s => s.id === l.sequenceId);
    const stepIdx = l.sequenceStep || 0;
    const step = seq?.steps?.[stepIdx];
    if (!step) return "";
    const subject = renderMergeTags(step.subject, l, state.settings);
    const body = renderMergeTags(step.body, l, state.settings);
    const gmailUrl = buildGmailComposeUrl(l.email, subject, body);
    const isOverdue = l.nextTouchDate < todayStr();
    return `
      <div class="queue-card" data-qlead="${esc(l.id)}">
        <div class="queue-card-head">
          <div>
            <strong style="font-size:15px;">${esc(l.company)}</strong>
            <span class="cell-sub" style="display:block;">${esc(l.contactName || "—")} · ${esc(l.email || "No email on file")} · ${esc(seq.name)} (Step ${stepIdx + 1}/${seq.steps.length})</span>
          </div>
          <span class="pill ${isOverdue ? "pill-dnc" : "pill-proposal"}">${isOverdue ? "Overdue: " : "Due: "}${esc(l.nextTouchDate)}</span>
        </div>
        <div class="queue-preview">
          <div class="queue-subject">Subject: ${esc(subject)}</div>
          <div class="queue-body">${esc(body)}</div>
        </div>
        <div class="queue-actions">
          ${l.email ? `<a class="btn btn-primary btn-sm" href="${gmailUrl}" target="_blank" rel="noopener">Open in Gmail</a>` : `<span class="cell-sub">Add email in CRM first</span>`}
          <button class="btn btn-secondary btn-sm" data-q-copy="${esc(l.id)}">Copy Email</button>
          <button class="btn btn-success btn-sm" data-q-sent="${esc(l.id)}">Mark Sent →</button>
          <button class="btn btn-ghost btn-sm" data-q-snooze="${esc(l.id)}">Snooze +2d</button>
          <button class="btn btn-ghost btn-sm" data-q-open="${esc(l.id)}" style="margin-left:auto;">View Lead</button>
        </div>
      </div>`;
  }).join("");

  el.querySelectorAll("[data-q-copy]").forEach(btn => {
    btn.onclick = () => {
      const l = state.leads.find(x => x.id === btn.dataset.qCopy);
      const seq = state.sequences.find(s => s.id === l?.sequenceId);
      const step = seq?.steps?.[l?.sequenceStep || 0];
      if (!step) return;
      const text = `Subject: ${renderMergeTags(step.subject, l, state.settings)}\n\n${renderMergeTags(step.body, l, state.settings)}`;
      navigator.clipboard?.writeText(text);
      toast("Email copied to clipboard!", "success");
    };
  });

  el.querySelectorAll("[data-q-sent]").forEach(btn => {
    btn.onclick = async () => {
      const l = state.leads.find(x => x.id === btn.dataset.qSent);
      const seq = state.sequences.find(s => s.id === l?.sequenceId);
      if (!l || !seq) return;
      const currentIdx = l.sequenceStep || 0;
      const nextIdx = currentIdx + 1;
      l.history = [...(l.history || []), { date: todayStr(), type: "Email Sent", text: `Sent ${seq.name} — Step ${currentIdx + 1}` }];

      if (nextIdx < seq.steps.length) {
        const delay = Math.max(1, Number(seq.steps[nextIdx].dayOffset || 3) - Number(seq.steps[currentIdx].dayOffset || 0));
        l.sequenceStep = nextIdx;
        l.nextTouchDate = addDays(todayStr(), delay);
        toast(`Marked sent! Next step scheduled for ${l.nextTouchDate}.`, "success");
      } else {
        l.sequenceId = "";
        l.sequenceStep = 0;
        l.nextTouchDate = "";
        toast(`Sequence complete for ${l.company}!`, "success");
      }
      await store.put("leads", l);
      await refreshData();
    };
  });

  el.querySelectorAll("[data-q-snooze]").forEach(btn => {
    btn.onclick = async () => {
      const l = state.leads.find(x => x.id === btn.dataset.qSnooze);
      if (!l) return;
      l.nextTouchDate = addDays(todayStr(), 2);
      await store.put("leads", l);
      toast(`Snoozed ${l.company} until ${l.nextTouchDate}`, "info");
      await refreshData();
    };
  });

  el.querySelectorAll("[data-q-open]").forEach(btn => {
    btn.onclick = () => openLeadDrawer(btn.dataset.qOpen);
  });
}

/* ================= SEQUENCES EDITOR ================= */
function renderSequences() {
  const listEl = document.getElementById("sequenceList");
  listEl.innerHTML = state.sequences.map(s => `
    <button class="seq-item ${s.id === state.activeSequenceId ? "active" : ""}" data-seq-id="${esc(s.id)}">
      <strong>${esc(s.name)}</strong>
      <span>${s.steps.length} step${s.steps.length === 1 ? "" : "s"} · ${esc(s.category || "General")}</span>
    </button>
  `).join("");

  listEl.querySelectorAll("[data-seq-id]").forEach(btn => {
    btn.onclick = () => { state.activeSequenceId = btn.dataset.seqId; renderSequences(); };
  });

  const seq = state.sequences.find(s => s.id === state.activeSequenceId) || state.sequences[0];
  const card = document.getElementById("sequenceEditorCard");
  if (!seq) {
    card.innerHTML = `<div class="empty-state"><strong>No sequences yet</strong>Click "+ New" to create your first outreach sequence.</div>`;
    return;
  }

  const tags = ["{{FirstName}}","{{Company}}","{{SenderName}}","{{SenderTitle}}","{{SenderEmail}}","{{StoreName}}","{{CateringLink}}"];
  card.innerHTML = `
    <div class="card-header">
      <div>
        <h3>${esc(seq.name)}</h3>
        <p>${esc(seq.description || "Multi-step email sequence")}</p>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-secondary btn-sm" id="btnAddSeqStep">+ Add Step</button>
        <button class="btn btn-danger btn-sm" id="btnDeleteSeq">Delete</button>
      </div>
    </div>
    <div class="card-body">
      <div class="form-grid" style="margin-bottom:14px;">
        <div class="form-field">
          <label>Sequence Name</label>
          <input class="input" id="seqNameInput" value="${esc(seq.name)}" />
        </div>
        <div class="form-field">
          <label>Category</label>
          <input class="input" id="seqCatInput" value="${esc(seq.category || "General")}" />
        </div>
        <div class="form-field full">
          <label>Available Merge Tags (click to copy)</label>
          <div class="merge-tags">${tags.map(t => `<span class="tag-chip" data-copy-tag="${t}">${t}</span>`).join("")}</div>
        </div>
      </div>
      <div id="seqStepsContainer">
        ${seq.steps.map((st, idx) => `
          <div class="step-card" data-step-idx="${idx}">
            <div class="step-header">
              <strong>Step ${idx + 1}</strong>
              <div style="display:flex;align-items:center;gap:8px;">
                <label class="cell-sub">Send on Day:</label>
                <input class="input" type="number" min="0" style="width:70px;padding:4px 8px;" data-step-day="${idx}" value="${st.dayOffset || 0}" />
                ${seq.steps.length > 1 ? `<button class="btn btn-ghost btn-sm" data-del-step="${idx}">Remove</button>` : ""}
              </div>
            </div>
            <div class="form-field" style="margin-bottom:8px;">
              <label>Subject</label>
              <input class="input" data-step-subject="${idx}" value="${esc(st.subject)}" />
            </div>
            <div class="form-field">
              <label>Email Body</label>
              <textarea class="textarea" rows="6" data-step-body="${idx}">${esc(st.body)}</textarea>
            </div>
          </div>`).join("")}
      </div>
      <button class="btn btn-primary" id="btnSaveSequence">Save Sequence Changes</button>
    </div>
  `;

  card.querySelectorAll("[data-copy-tag]").forEach(el => {
    el.onclick = () => { navigator.clipboard?.writeText(el.dataset.copyTag); toast(`Copied ${el.dataset.copyTag}`, "info"); };
  });

  card.querySelector("#btnAddSeqStep").onclick = async () => {
    const lastDay = seq.steps.length ? Number(seq.steps[seq.steps.length - 1].dayOffset || 0) : 0;
    seq.steps.push({ dayOffset: lastDay + 5, subject: "Following up with {{Company}}", body: "Hi {{FirstName}},\n\n" });
    await store.put("sequences", seq);
    await refreshData();
  };

  card.querySelectorAll("[data-del-step]").forEach(btn => {
    btn.onclick = async () => {
      seq.steps.splice(Number(btn.dataset.delStep), 1);
      await store.put("sequences", seq);
      await refreshData();
    };
  });

  card.querySelector("#btnSaveSequence").onclick = async () => {
    seq.name = card.querySelector("#seqNameInput").value.trim() || seq.name;
    seq.category = card.querySelector("#seqCatInput").value.trim() || "General";
    seq.steps = seq.steps.map((_, idx) => ({
      dayOffset: Number(card.querySelector(`[data-step-day="${idx}"]`).value || 0),
      subject: card.querySelector(`[data-step-subject="${idx}"]`).value,
      body: card.querySelector(`[data-step-body="${idx}"]`).value
    }));
    await store.put("sequences", seq);
    toast("Sequence saved!", "success");
    await refreshData();
  };

  card.querySelector("#btnDeleteSeq").onclick = async () => {
    if (!confirm(`Delete sequence "${seq.name}"?`)) return;
    await store.delete("sequences", seq.id);
    state.activeSequenceId = null;
    toast("Sequence deleted", "info");
    await refreshData();
  };
}

/* ================= BLITZING CALENDAR ================= */
function renderCalendar() {
  const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  document.getElementById("calMonthTitle").textContent = `${monthNames[state.calMonth]} ${state.calYear}`;

  const first = new Date(state.calYear, state.calMonth, 1);
  const startDay = first.getDay();
  const daysInMonth = new Date(state.calYear, state.calMonth + 1, 0).getDate();
  const prevMonthDays = new Date(state.calYear, state.calMonth, 0).getDate();
  const today = todayStr();
  const pad = n => String(n).padStart(2, "0");

  let html = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => `<div class="cal-dow">${d}</div>`).join("");

  const cells = [];
  for (let i = startDay - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const m = state.calMonth === 0 ? 12 : state.calMonth;
    const y = state.calMonth === 0 ? state.calYear - 1 : state.calYear;
    cells.push({ date: `${y}-${pad(m)}-${pad(d)}`, day: d, other: true });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: `${state.calYear}-${pad(state.calMonth + 1)}-${pad(d)}`, day: d, other: false });
  }
  while (cells.length % 7 !== 0) {
    const d = cells.length - (startDay + daysInMonth) + 1;
    const m = state.calMonth === 11 ? 1 : state.calMonth + 2;
    const y = state.calMonth === 11 ? state.calYear + 1 : state.calYear;
    cells.push({ date: `${y}-${pad(m)}-${pad(d)}`, day: d, other: true });
  }

  html += cells.map(c => {
    const events = state.blitzes.filter(b => b.date === c.date);
    return `
      <div class="cal-day ${c.other ? "other-month" : ""} ${c.date === today ? "today" : ""}">
        <span class="cal-day-num">${c.day}</span>
        ${events.map(ev => {
          const cls = ev.status === "Completed" ? "done" : ev.type === "Tasting" ? "tasting" : ev.type === "Follow-Up Call" ? "call" : "";
          return `<button class="cal-event ${cls}" data-edit-blitz="${esc(ev.id)}" title="${esc(ev.company)} (${esc(ev.type)})">${ev.time ? esc(ev.time) + " " : ""}${esc(ev.company)}</button>`;
        }).join("")}
      </div>`;
  }).join("");

  const grid = document.getElementById("calendarGrid");
  grid.innerHTML = html;
  grid.querySelectorAll("[data-edit-blitz]").forEach(btn => {
    btn.onclick = () => openBlitzModal(btn.dataset.editBlitz);
  });

  // Table
  const sorted = [...state.blitzes].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const tbody = document.getElementById("blitzTableBody");
  if (!sorted.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><strong>No blitzes yet</strong>Click "+ Schedule Blitz" to add a drop-by, tasting, or follow-up call.</div></td></tr>`;
  } else {
    tbody.innerHTML = sorted.map(b => `
      <tr>
        <td><div class="cell-primary">${esc(b.date)}</div><div class="cell-sub">${esc(b.time || "")}</div></td>
        <td><div class="cell-primary">${esc(b.company)}</div><div class="cell-sub">${esc(b.contactName || "")}</div></td>
        <td>${esc(b.type)}</td>
        <td><span class="pill ${b.status === "Completed" ? "pill-active" : b.status === "Canceled" ? "pill-dormant" : "pill-blitz"}">${esc(b.status)}</span></td>
        <td class="cell-sub">${esc(b.samples || b.outcome || "—")}</td>
        <td style="text-align:right;white-space:nowrap;">
          <a class="btn btn-ghost btn-sm" href="${buildGoogleCalendarUrl(b)}" target="_blank" rel="noopener">GCal</a>
          <button class="btn btn-ghost btn-sm" data-ics-blitz="${esc(b.id)}">.ics</button>
          <button class="btn btn-secondary btn-sm" data-edit-blitz="${esc(b.id)}">Edit</button>
        </td>
      </tr>`).join("");
    tbody.querySelectorAll("[data-edit-blitz]").forEach(btn => btn.onclick = () => openBlitzModal(btn.dataset.editBlitz));
    tbody.querySelectorAll("[data-ics-blitz]").forEach(btn => {
      btn.onclick = () => {
        const b = state.blitzes.find(x => x.id === btn.dataset.icsBlitz);
        if (b) downloadFile(`blitz-${b.date}.ics`, buildIcsContent(b), "text/calendar;charset=utf-8");
      };
    });
  }
}

function openBlitzModal(id = null, presetLeadId = "") {
  const leadSel = document.getElementById("blitzLeadId");
  leadSel.innerHTML = `<option value="">— Standalone / Enter manually —</option>` +
    state.leads.map(l => `<option value="${esc(l.id)}">${esc(l.company)}${l.contactName ? " (" + esc(l.contactName) + ")" : ""}</option>`).join("");

  const b = id ? state.blitzes.find(x => x.id === id) : null;
  document.getElementById("blitzModalTitle").textContent = b ? "Edit Blitz / Visit" : "Schedule Blitz / Visit";
  document.getElementById("blitzId").value = b?.id || "";
  document.getElementById("blitzLeadId").value = b?.leadId || presetLeadId || "";
  document.getElementById("blitzDate").value = b?.date || todayStr();
  document.getElementById("blitzTime").value = b?.time || "09:30";
  document.getElementById("blitzType").value = b?.type || "Drop-By Blitz";
  document.getElementById("blitzStatus").value = b?.status || "Scheduled";
  document.getElementById("blitzSamples").value = b?.samples || "";
  document.getElementById("blitzOutcome").value = b?.outcome || "";
  document.getElementById("blitzAutoEnroll").checked = !b;

  if (b) {
    document.getElementById("blitzCompany").value = b.company || "";
    document.getElementById("blitzContactName").value = b.contactName || "";
    document.getElementById("blitzLocation").value = b.location || "";
  } else if (presetLeadId) {
    const l = state.leads.find(x => x.id === presetLeadId);
    document.getElementById("blitzCompany").value = l?.company || "";
    document.getElementById("blitzContactName").value = l?.contactName || "";
    document.getElementById("blitzLocation").value = l?.address || "";
  } else {
    document.getElementById("blitzCompany").value = "";
    document.getElementById("blitzContactName").value = "";
    document.getElementById("blitzLocation").value = "";
  }

  document.getElementById("blitzModalOverlay").classList.add("open");
}

async function handleSaveBlitz(e) {
  e.preventDefault();
  const id = document.getElementById("blitzId").value;
  const existing = id ? state.blitzes.find(x => x.id === id) : null;
  const blitz = {
    id: existing?.id || makeId("blitz"),
    leadId: document.getElementById("blitzLeadId").value,
    company: document.getElementById("blitzCompany").value.trim(),
    contactName: document.getElementById("blitzContactName").value.trim(),
    date: document.getElementById("blitzDate").value,
    time: document.getElementById("blitzTime").value,
    type: document.getElementById("blitzType").value,
    status: document.getElementById("blitzStatus").value,
    location: document.getElementById("blitzLocation").value.trim(),
    samples: document.getElementById("blitzSamples").value.trim(),
    outcome: document.getElementById("blitzOutcome").value.trim(),
    isDemo: existing?.isDemo || false
  };

  await store.put("blitzes", blitz);

  if (blitz.leadId) {
    const lead = state.leads.find(l => l.id === blitz.leadId);
    if (lead) {
      if (blitz.status === "Scheduled" && ["New Lead", "In Sequence", "Replied"].includes(lead.status)) {
        lead.status = "Blitz Scheduled";
      }
      if (blitz.status === "Completed" && document.getElementById("blitzAutoEnroll").checked) {
        const postSeq = state.sequences.find(s => s.id === "seq-post-blitz");
        if (postSeq) {
          lead.sequenceId = postSeq.id;
          lead.sequenceStep = 0;
          lead.nextTouchDate = todayStr();
          lead.status = "In Sequence";
          lead.history = [...(lead.history || []), { date: todayStr(), type: "Blitz Completed", text: `Enrolled in ${postSeq.name}.` }];
          toast("Enrolled lead in Post-Blitz Follow-Up sequence!", "success");
        }
      }
      await store.put("leads", lead);
    }
  }

  document.getElementById("blitzModalOverlay").classList.remove("open");
  toast("Blitz saved!", "success");
  await refreshData();
}

/* ================= CATERING REVENUE / ORDERS ================= */
function renderOrders() {
  const goal = Math.max(1, Number(state.settings.annualGoal || 600000));
  const total = state.orders.reduce((s, o) => s + Number(o.amount || 0), 0);
  const avg = state.orders.length ? total / state.orders.length : 0;
  const remaining = Math.max(0, goal - total);

  document.getElementById("ordersKpis").innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Logged Revenue</div>
      <div class="kpi-value">${formatCurrency(total)}</div>
      <div class="kpi-sub">${Math.round((total / goal) * 100)}% of ${formatCurrency(goal)} goal</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Remaining to Goal</div>
      <div class="kpi-value">${formatCurrency(remaining)}</div>
      <div class="kpi-sub">${formatCurrency(remaining / 12)}/mo across 12 months</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Orders Logged</div>
      <div class="kpi-value">${state.orders.length}</div>
      <div class="kpi-sub">Total catering orders tracked</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Average Order</div>
      <div class="kpi-value">${formatCurrency(avg)}</div>
      <div class="kpi-sub">Per catering event</div>
    </div>
  `;

  const sorted = [...state.orders].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const tbody = document.getElementById("ordersTableBody");
  if (!sorted.length) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><strong>No orders logged yet</strong>Click "+ Log Order" to track revenue toward your ${formatCurrency(goal)} goal.</div></td></tr>`;
  } else {
    tbody.innerHTML = sorted.map(o => `
      <tr>
        <td>${esc(o.date)}</td>
        <td><strong>${esc(o.company)}</strong></td>
        <td><strong>${formatCurrency(o.amount)}</strong></td>
        <td class="cell-sub">${esc(o.notes || "—")}</td>
        <td style="text-align:right;">
          <button class="btn btn-danger btn-sm" data-del-order="${esc(o.id)}">Delete</button>
        </td>
      </tr>`).join("");
    tbody.querySelectorAll("[data-del-order]").forEach(btn => {
      btn.onclick = async () => {
        await store.delete("orders", btn.dataset.delOrder);
        toast("Order removed", "info");
        await refreshData();
      };
    });
  }
}

function openOrderModal(presetLeadId = "") {
  const leadSel = document.getElementById("orderLeadId");
  leadSel.innerHTML = `<option value="">— Enter manually —</option>` +
    state.leads.map(l => `<option value="${esc(l.id)}">${esc(l.company)}</option>`).join("");
  leadSel.value = presetLeadId || "";
  const l = presetLeadId ? state.leads.find(x => x.id === presetLeadId) : null;
  document.getElementById("orderCompany").value = l?.company || "";
  document.getElementById("orderDate").value = todayStr();
  document.getElementById("orderAmount").value = "";
  document.getElementById("orderNotes").value = "";
  document.getElementById("orderModalOverlay").classList.add("open");
}

async function handleSaveOrder(e) {
  e.preventDefault();
  const order = {
    id: makeId("ord"),
    leadId: document.getElementById("orderLeadId").value,
    company: document.getElementById("orderCompany").value.trim(),
    date: document.getElementById("orderDate").value,
    amount: Number(document.getElementById("orderAmount").value || 0),
    notes: document.getElementById("orderNotes").value.trim()
  };
  await store.put("orders", order);
  if (order.leadId) {
    const lead = state.leads.find(l => l.id === order.leadId);
    if (lead) {
      lead.status = "Active Customer";
      lead.history = [...(lead.history || []), { date: order.date, type: "Order Logged", text: `${formatCurrency(order.amount)} — ${order.notes || "Catering order"}` }];
      await store.put("leads", lead);
    }
  }
  document.getElementById("orderModalOverlay").classList.remove("open");
  toast(`Logged ${formatCurrency(order.amount)} order!`, "success");
  await refreshData();
}

/* ================= DONATIONS MODULE ================= */
function donationPillClass(status) {
  switch (status) {
    case "Pending Review": return "pill-pending";
    case "Needs Operator": return "pill-operator";
    case "Approved": return "pill-approved";
    case "Fulfilled": return "pill-fulfilled";
    case "Denied": return "pill-denied";
    default: return "pill-new";
  }
}

function buildDonationEmailUrl(d, kind) {
  const storeName = state.settings.storeName || "PeaceHaven CFA";
  const senderName = state.settings.senderName || "Dawn";
  const senderTitle = state.settings.senderTitle || "Community Engagement Director";
  const firstName = d.contactName ? d.contactName.split(/\s+/)[0] : "there";
  const itemsText = d.itemsGiven || d.itemsRequested || "your donation";

  if (kind === "operator") {
    return buildGmailComposeUrl(
      state.settings.operatorEmail || "",
      `Donation Approval Needed: ${d.organization} (${formatCurrency(d.requestedValue)})`,
      `Hi,\n\nI'd love your quick approval on this donation request for ${storeName}:\n\n` +
      `Organization: ${d.organization}\n` +
      `Category: ${d.category}\n` +
      `Type: ${d.donationType}\n` +
      `Requested: ${d.itemsRequested || "—"}\n` +
      `Requested Value: ${formatCurrency(d.requestedValue)}\n` +
      `Event Date: ${d.eventDate || "TBD"}\n` +
      `Tax ID: ${d.taxId || "Not provided"}\n` +
      `Notes: ${d.decisionNotes || "—"}\n\n` +
      `Please let me know if you'd like to approve, adjust, or decline.\n\nThanks,\n${senderName}`
    );
  }
  if (kind === "approved") {
    return buildGmailComposeUrl(
      d.email || "",
      `Good news about your donation request from ${storeName}!`,
      `Hi ${firstName},\n\nThank you for reaching out to ${storeName}! We're excited to support ${d.organization} with:\n\n` +
      `${itemsText}\n\n` +
      (d.pickupDate ? `Pickup Date: ${d.pickupDate}\n` : "") +
      `Please reply to confirm a pickup time or if you have any questions.\n\n` +
      `It's our pleasure to serve our community!\n\nWarmly,\n${senderName}\n${senderTitle} | ${storeName}`
    );
  }
  if (kind === "denied") {
    return buildGmailComposeUrl(
      d.email || "",
      `Regarding your donation request to ${storeName}`,
      `Hi ${firstName},\n\nThank you so much for thinking of ${storeName} and for the wonderful work ${d.organization} does in our community.\n\n` +
      `We receive a large number of requests each month and unfortunately aren't able to fulfill this request at this time.\n\n` +
      `We wish you a truly successful event and hope we can partner together in the future!\n\nWarmly,\n${senderName}\n${senderTitle} | ${storeName}`
    );
  }
  return buildGmailComposeUrl(
    d.email || "",
    `Thank you for partnering with ${storeName}!`,
    `Hi ${firstName},\n\nWe loved getting to support ${d.organization} with ${itemsText}! We hope your event went wonderfully.\n\n` +
    `If we can ever help with future events or catering, please keep us in mind: ${state.settings.cateringUrl}\n\nWarmly,\n${senderName}\n${senderTitle} | ${storeName}`
  );
}

function populateDonationFilters() {
  const stSel = document.getElementById("donFilterStatus");
  const catSel = document.getElementById("donFilterCategory");
  const typeSel = document.getElementById("donFilterType");
  const mSt = document.getElementById("donStatus");
  const mCat = document.getElementById("donCategory");
  const mType = document.getElementById("donType");

  if (stSel.options.length <= 1) {
    DONATION_STATUSES.forEach(s => { stSel.add(new Option(s, s)); mSt.add(new Option(s, s)); });
  }
  if (catSel.options.length <= 1) {
    DONATION_CATEGORIES.forEach(c => { catSel.add(new Option(c, c)); mCat.add(new Option(c, c)); });
  }
  if (typeSel.options.length <= 1) {
    DONATION_TYPES.forEach(t => { typeSel.add(new Option(t, t)); mType.add(new Option(t, t)); });
  }
}

function renderDonations() {
  populateDonationFilters();
  const budget = Math.max(1, Number(state.settings.monthlyDonationBudget || 1500));
  const now = new Date();
  const thisMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const thisYearPrefix = `${now.getFullYear()}-`;

  const activeGiven = state.donations.filter(d => d.status === "Approved" || d.status === "Fulfilled");
  const donDate = d => d.pickupDate || d.eventDate || d.receivedDate || "";
  const monthGiven = activeGiven
    .filter(d => donDate(d).startsWith(thisMonthPrefix))
    .reduce((sum, d) => sum + Number(d.givenValue || 0), 0);
  const yearGiven = activeGiven
    .filter(d => donDate(d).startsWith(thisYearPrefix))
    .reduce((sum, d) => sum + Number(d.givenValue || 0), 0);
  const budgetPct = Math.min(100, Math.round((monthGiven / budget) * 100));
  const isOverBudget = monthGiven > budget;

  const pendingCount = state.donations.filter(d => d.status === "Pending Review" || d.status === "Needs Operator").length;
  const decidedCount = state.donations.filter(d => ["Approved", "Fulfilled", "Denied"].includes(d.status)).length;
  const approvedCount = activeGiven.length;
  const approvalRate = decidedCount ? Math.round((approvedCount / decidedCount) * 100) : 0;

  document.getElementById("donationKpis").innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label"><span>Given This Month</span><span>${budgetPct}%</span></div>
      <div class="kpi-value">${formatCurrency(monthGiven)}</div>
      <div class="kpi-bar"><span class="${isOverBudget ? "over-budget" : ""}" style="width:${budgetPct}%"></span></div>
      <div class="kpi-sub">${isOverBudget ? "Over" : "Budget:"} ${formatCurrency(budget)}/mo</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>Given This Year (YTD)</span><span>${approvedCount} gifts</span></div>
      <div class="kpi-value">${formatCurrency(yearGiven)}</div>
      <div class="kpi-sub">Approved &amp; fulfilled value</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>Needs Decision</span><span>Action queue</span></div>
      <div class="kpi-value">${pendingCount}</div>
      <div class="kpi-sub">Pending review or Operator approval</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>Approval Rate</span><span>${decidedCount} decided</span></div>
      <div class="kpi-value">${approvalRate}%</div>
      <div class="kpi-sub">${approvedCount} approved · ${decidedCount - approvedCount} denied</div>
    </div>
  `;

  // Breakdown charts
  const renderBreakdown = (elId, keyFn, color) => {
    const totals = {};
    activeGiven.forEach(d => {
      const k = keyFn(d) || "Other";
      totals[k] = (totals[k] || 0) + Number(d.givenValue || 0);
    });
    const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    const el = document.getElementById(elId);
    if (!entries.length) {
      el.innerHTML = `<div class="cell-sub" style="padding:10px 0;">Approve or fulfill a donation to see the breakdown.</div>`;
      return;
    }
    const max = Math.max(1, ...entries.map(e => e[1]));
    el.innerHTML = entries.map(([label, val]) => `
      <div class="funnel-row" style="grid-template-columns:150px 1fr 68px;">
        <span>${esc(label)}</span>
        <div class="funnel-track"><div class="funnel-fill" style="width:${Math.round((val / max) * 100)}%;background:${color}"></div></div>
        <span class="funnel-count">${formatCurrency(val)}</span>
      </div>`).join("");
  };
  renderBreakdown("donationByType", d => d.donationType, "#dd0031");
  renderBreakdown("donationByCategory", d => d.category, "#0f766e");

  // Filtered table
  const q = (document.getElementById("donSearch").value || "").trim().toLowerCase();
  const st = document.getElementById("donFilterStatus").value;
  const cat = document.getElementById("donFilterCategory").value;
  const typ = document.getElementById("donFilterType").value;

  const list = state.donations
    .filter(d => {
      if (st && d.status !== st) return false;
      if (cat && d.category !== cat) return false;
      if (typ && d.donationType !== typ) return false;
      if (q) {
        const hay = [d.organization, d.contactName, d.email, d.itemsRequested, d.itemsGiven, d.decisionNotes].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (b.receivedDate || "").localeCompare(a.receivedDate || ""));

  const tbody = document.getElementById("donationsTableBody");
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><strong>No donation requests found</strong>Click "+ Log Request" to add a request and track what you give.</div></td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(d => {
    const canApprove = d.status === "Pending Review" || d.status === "Needs Operator";
    const canFulfill = d.status === "Approved";
    return `
      <tr>
        <td>
          <div class="cell-primary">${esc(d.organization)}</div>
          <div class="cell-sub">${esc(d.contactName || "No contact")} · ${esc(d.category)}</div>
        </td>
        <td>
          <div class="cell-primary">${esc(d.donationType)}</div>
          <div class="cell-sub">${esc(d.itemsGiven || d.itemsRequested || "—")}</div>
        </td>
        <td>
          <div class="cell-primary">${d.givenValue ? formatCurrency(d.givenValue) + " given" : "—"}</div>
          <div class="cell-sub">Req: ${formatCurrency(d.requestedValue || 0)}</div>
        </td>
        <td>${esc(d.eventDate || "—")}</td>
        <td><span class="pill ${donationPillClass(d.status)}">${esc(d.status)}</span></td>
        <td style="text-align:right;white-space:nowrap;">
          <div class="don-quick-btns">
            ${canApprove ? `<button class="btn btn-success btn-sm" data-don-status="Approved" data-don-id="${esc(d.id)}" title="Approve">Approve</button>` : ""}
            ${canApprove ? `<button class="btn btn-danger btn-sm" data-don-status="Denied" data-don-id="${esc(d.id)}" title="Deny">Deny</button>` : ""}
            ${canFulfill ? `<button class="btn btn-success btn-sm" data-don-status="Fulfilled" data-don-id="${esc(d.id)}">Fulfilled</button>` : ""}
            <button class="btn btn-secondary btn-sm" data-edit-don="${esc(d.id)}">Edit</button>
          </div>
        </td>
      </tr>`;
  }).join("");

  tbody.querySelectorAll("[data-edit-don]").forEach(btn => {
    btn.onclick = () => openDonationModal(btn.dataset.editDon);
  });
  tbody.querySelectorAll("[data-don-status]").forEach(btn => {
    btn.onclick = async () => {
      const d = state.donations.find(x => x.id === btn.dataset.donId);
      if (!d) return;
      const newStatus = btn.dataset.donStatus;
      d.status = newStatus;
      if (newStatus === "Approved" && !d.givenValue && d.requestedValue) {
        d.givenValue = Number(d.requestedValue);
        if (!d.itemsGiven) d.itemsGiven = d.itemsRequested;
      }
      if (newStatus === "Denied") {
        d.givenValue = 0;
      }
      await store.put("donations", d);
      toast(`${d.organization} marked as ${newStatus}`, newStatus === "Denied" ? "info" : "success");
      await refreshData();
    };
  });
}

function openDonationModal(id = null) {
  populateDonationFilters();
  const d = id ? state.donations.find(x => x.id === id) : null;
  document.getElementById("donationModalTitle").textContent = d ? "Edit Donation Request" : "Log Donation Request";
  document.getElementById("donId").value = d?.id || "";
  document.getElementById("donOrganization").value = d?.organization || "";
  document.getElementById("donContactName").value = d?.contactName || "";
  document.getElementById("donEmail").value = d?.email || "";
  document.getElementById("donPhone").value = d?.phone || "";
  document.getElementById("donTaxId").value = d?.taxId || "";
  document.getElementById("donCategory").value = d?.category || "School";
  document.getElementById("donType").value = d?.donationType || "Biscuit / Entree Cards";
  document.getElementById("donStatus").value = d?.status || "Pending Review";
  document.getElementById("donReceivedDate").value = d?.receivedDate || todayStr();
  document.getElementById("donEventDate").value = d?.eventDate || "";
  document.getElementById("donPickupDate").value = d?.pickupDate || "";
  document.getElementById("donItemsRequested").value = d?.itemsRequested || "";
  document.getElementById("donRequestedValue").value = d?.requestedValue || "";
  document.getElementById("donGivenValue").value = d?.givenValue || "";
  document.getElementById("donItemsGiven").value = d?.itemsGiven || "";
  document.getElementById("donDecisionNotes").value = d?.decisionNotes || "";

  const emailBox = document.getElementById("donModalEmailActions");
  if (d) {
    emailBox.innerHTML = `
      <a class="btn btn-secondary btn-sm" href="${buildDonationEmailUrl(d, "operator")}" target="_blank" rel="noopener">Ask Operator</a>
      ${d.email ? `<a class="btn btn-secondary btn-sm" href="${buildDonationEmailUrl(d, "approved")}" target="_blank" rel="noopener">Email Approval</a>` : ""}
      ${d.email ? `<a class="btn btn-secondary btn-sm" href="${buildDonationEmailUrl(d, "denied")}" target="_blank" rel="noopener">Email Decline</a>` : ""}
      ${d.email && d.status === "Fulfilled" ? `<a class="btn btn-secondary btn-sm" href="${buildDonationEmailUrl(d, "thanks")}" target="_blank" rel="noopener">Thank You</a>` : ""}
      <button type="button" class="btn btn-danger btn-sm" id="btnDeleteDonation">Delete</button>
    `;
    emailBox.querySelector("#btnDeleteDonation").onclick = async () => {
      if (!confirm(`Delete donation request from "${d.organization}"?`)) return;
      await store.delete("donations", d.id);
      document.getElementById("donationModalOverlay").classList.remove("open");
      toast("Donation request deleted", "info");
      await refreshData();
    };
  } else {
    emailBox.innerHTML = "";
  }

  document.getElementById("donationModalOverlay").classList.add("open");
}

async function handleSaveDonation(e) {
  e.preventDefault();
  const id = document.getElementById("donId").value;
  const existing = id ? state.donations.find(x => x.id === id) : null;
  const donation = {
    id: existing?.id || makeId("don"),
    organization: document.getElementById("donOrganization").value.trim(),
    contactName: document.getElementById("donContactName").value.trim(),
    email: document.getElementById("donEmail").value.trim(),
    phone: document.getElementById("donPhone").value.trim(),
    taxId: document.getElementById("donTaxId").value.trim(),
    category: document.getElementById("donCategory").value,
    donationType: document.getElementById("donType").value,
    status: document.getElementById("donStatus").value,
    receivedDate: document.getElementById("donReceivedDate").value,
    eventDate: document.getElementById("donEventDate").value,
    pickupDate: document.getElementById("donPickupDate").value,
    itemsRequested: document.getElementById("donItemsRequested").value.trim(),
    requestedValue: Number(document.getElementById("donRequestedValue").value || 0),
    givenValue: Number(document.getElementById("donGivenValue").value || 0),
    itemsGiven: document.getElementById("donItemsGiven").value.trim(),
    decisionNotes: document.getElementById("donDecisionNotes").value.trim(),
    isDemo: existing?.isDemo || false
  };
  await store.put("donations", donation);
  document.getElementById("donationModalOverlay").classList.remove("open");
  toast(existing ? "Donation request updated!" : "Donation request logged!", "success");
  await refreshData();
}

function exportDonationsCsv() {
  const headers = ["Organization","Contact","Email","Phone","Category","Type","Status","Items Requested","Requested Value","Items Given","Given Value","Received Date","Event Date","Pickup Date","Tax ID","Decision Notes"];
  const rows = state.donations.map(d => [
    d.organization, d.contactName, d.email, d.phone, d.category, d.donationType, d.status,
    d.itemsRequested, d.requestedValue || 0, d.itemsGiven, d.givenValue || 0,
    d.receivedDate, d.eventDate, d.pickupDate, d.taxId, d.decisionNotes
  ]);
  downloadFile(`peacehaven-donations-${todayStr()}.csv`, toCSV(headers, rows), "text/csv;charset=utf-8");
  toast("Donations CSV exported!", "success");
}

/* ================= GROWTH LEVER CALCULATOR ================= */
function renderGrowthLever() {
  const goal = Math.max(1, Number(state.settings.annualGoal || 600000));
  const baseSales = Math.max(1, Number(state.settings.baselineSales2026 || 378513));
  const baseTx = Math.max(1, Number(state.settings.baselineTx2026 || 2581));
  const baseCheck = baseSales / baseTx;
  const opDays = Math.max(1, Number(state.settings.baselineDays2026 || 306));

  const slider = document.getElementById("leverAvgCheck");
  if (!slider) return;
  const targetCheck = Number(slider.value || 185);
  document.getElementById("leverAvgCheckVal").textContent = formatCurrency(targetCheck);

  const pctNeeded = (((goal - baseSales) / baseSales) * 100).toFixed(1);
  document.getElementById("leverSubtitle").textContent =
    `2026 Peace Haven (${state.settings.storeNumber || "01186"}): ${formatCurrency(baseSales)} sales · ${baseTx.toLocaleString()} orders · $${baseCheck.toFixed(2)} avg check`;
  document.getElementById("leverDeltaPill").textContent = `+${pctNeeded}% vs 2026`;

  const ordersNeeded = Math.ceil(goal / targetCheck);
  const ordersPerDay = (ordersNeeded / opDays).toFixed(1);
  const ordersAtBaseCheck = Math.ceil(goal / baseCheck);
  const ordersSaved = ordersAtBaseCheck - ordersNeeded;
  const txDeltaPct = (((ordersNeeded - baseTx) / baseTx) * 100).toFixed(1);

  document.getElementById("leverStats").innerHTML = `
    <div class="lever-stat-box">
      <span>Orders Needed / Year</span>
      <strong>${ordersNeeded.toLocaleString()}</strong>
      <small>${txDeltaPct >= 0 ? "+" : ""}${txDeltaPct}% vs 2026 (${baseTx.toLocaleString()})</small>
    </div>
    <div class="lever-stat-box">
      <span>Avg Orders / Day</span>
      <strong>${ordersPerDay}</strong>
      <small>vs ${(baseTx / opDays).toFixed(1)}/day in 2026</small>
    </div>
    <div class="lever-stat-box">
      <span>Orders Saved vs $${baseCheck.toFixed(0)} Avg</span>
      <strong style="color:${ordersSaved >= 0 ? "var(--success)" : "var(--danger)"}">${ordersSaved >= 0 ? ordersSaved.toLocaleString() + " fewer" : Math.abs(ordersSaved).toLocaleString() + " more"}</strong>
      <small>At $${baseCheck.toFixed(2)} avg you need ${ordersAtBaseCheck.toLocaleString()}</small>
    </div>
  `;
}

/* ================= EVENTS RADAR ================= */
function eventPillClass(status) {
  switch (status) {
    case "Watching": return "pill-new";
    case "Outreach Sent": return "pill-sequence";
    case "Blitz Planned": return "pill-blitz";
    case "Partnered": return "pill-active";
    case "Passed": return "pill-dormant";
    default: return "pill-new";
  }
}

function populateEventFilters() {
  const catSel = document.getElementById("evtFilterCategory");
  const stSel = document.getElementById("evtFilterStatus");
  const mCat = document.getElementById("evtCategory");
  const mSt = document.getElementById("evtStatus");
  if (catSel.options.length <= 1) {
    EVENT_CATEGORIES.forEach(c => { catSel.add(new Option(c, c)); mCat.add(new Option(c, c)); });
  }
  if (stSel.options.length <= 1) {
    EVENT_STATUSES.forEach(s => { stSel.add(new Option(s, s)); mSt.add(new Option(s, s)); });
  }
}

function renderEvents() {
  populateEventFilters();
  const activeEvts = state.events.filter(e => e.status !== "Passed");
  renderAiScoutPresets();
  const totalAttendance = activeEvts.reduce((s, e) => s + Number(e.attendance || 0), 0);
  const partneredCount = state.events.filter(e => e.status === "Partnered").length;
  const outreachCount = state.events.filter(e => e.status === "Outreach Sent" || e.status === "Blitz Planned").length;

  document.getElementById("eventKpis").innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Tracked Events</div>
      <div class="kpi-value">${activeEvts.length}</div>
      <div class="kpi-sub">Active local opportunities (10 mi)</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Potential Reach</div>
      <div class="kpi-value">${totalAttendance.toLocaleString()}</div>
      <div class="kpi-sub">Combined estimated attendance</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">In Outreach / Blitz</div>
      <div class="kpi-value">${outreachCount}</div>
      <div class="kpi-sub">Events actively worked</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Partnered Events</div>
      <div class="kpi-value">${partneredCount}</div>
      <div class="kpi-sub">Confirmed catering/community ties</div>
    </div>
  `;

  const q = (document.getElementById("evtSearch").value || "").trim().toLowerCase();
  const cat = document.getElementById("evtFilterCategory").value;
  const st = document.getElementById("evtFilterStatus").value;
  const bnd = document.getElementById("evtFilterBoundary")?.value || "";
  const sortBy = document.getElementById("evtSortBy").value;

  const list = state.events
    .filter(e => {
      if (cat && e.category !== cat) return false;
      if (st && e.status !== st) return false;
      const inside = e.inTradeArea ?? isPointInTradeArea(e.lat, e.lng);
      if (bnd === "inside" && inside !== true) return false;
      if (bnd === "nearby" && inside === true) return false;
      if (q) {
        const hay = [e.name, e.venue, e.category, e.notes, e.promoIdea].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "date") return (a.date || "").localeCompare(b.date || "");
      if (sortBy === "distance") return Number(a.distanceMi || 999) - Number(b.distanceMi || 999);
      return Number(b.attendance || 0) - Number(a.attendance || 0);
    });

  const tbody = document.getElementById("eventsTableBody");
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><strong>No events found</strong>Click "+ Add Event" to track another local event.</div></td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(ev => {
    const inside = ev.inTradeArea ?? isPointInTradeArea(ev.lat, ev.lng);
    const bndBadge = inside === true
      ? `<span class="pill pill-active" style="margin-left:6px;font-size:10.5px;">In Boundary</span>`
      : inside === false
        ? `<span class="pill pill-new" style="margin-left:6px;font-size:10.5px;">Nearby</span>`
        : "";
    return `
    <tr>
      <td>
        <div class="cell-primary">${esc(ev.name)}${bndBadge}</div>
        <div class="cell-sub">${esc(ev.venue || "TBD")} · ${esc(ev.category)}</div>
      </td>
      <td>${esc(ev.date || "—")}${ev.endDate && ev.endDate !== ev.date ? `<div class="cell-sub">to ${esc(ev.endDate)}</div>` : ""}</td>
      <td>${ev.distanceMi ? `${Number(ev.distanceMi).toFixed(2)} mi` : "—"}</td>
      <td><strong>${ev.attendance ? Number(ev.attendance).toLocaleString() : "—"}</strong></td>
      <td><span class="pill ${eventPillClass(ev.status)}">${esc(ev.status)}</span></td>
      <td style="text-align:right;white-space:nowrap;">
        <div class="don-quick-btns">
          <button class="btn btn-primary btn-sm" data-evt-lead="${esc(ev.id)}">+ Lead</button>
          <button class="btn btn-secondary btn-sm" data-evt-blitz="${esc(ev.id)}">Blitz</button>
          <button class="btn btn-ghost btn-sm" data-edit-evt="${esc(ev.id)}">Edit</button>
        </div>
      </td>
    </tr>
  `;
  }).join("");

  tbody.querySelectorAll("[data-edit-evt]").forEach(btn => btn.onclick = () => openEventModal(btn.dataset.editEvt));
  tbody.querySelectorAll("[data-evt-lead]").forEach(btn => {
    btn.onclick = async () => {
      const ev = state.events.find(x => x.id === btn.dataset.evtLead);
      if (!ev) return;
      const newLead = {
        id: makeId("lead"),
        company: `${ev.name} (${ev.venue || "Local Event"})`,
        contactName: "",
        title: "Event Coordinator",
        email: "",
        phone: "",
        category: "Event Venue",
        status: "New Lead",
        priority: Number(ev.attendance || 0) >= 10000 ? "A" : "B",
        estValue: Number(ev.attendance || 0) >= 10000 ? 2500 : 1200,
        address: ev.venue || "",
        sequenceId: "",
        sequenceStep: 0,
        nextTouchDate: todayStr(),
        tags: ["event-radar", ev.category.toLowerCase().replace(/\s+/g, "-")],
        notes: `Created from Events Radar (${ev.date}, ${Number(ev.attendance || 0).toLocaleString()} est. attendance).\n${ev.notes || ""}\nPromo idea: ${ev.promoIdea || ""}`,
        createdAt: todayStr(),
        history: [{ date: todayStr(), type: "From Events Radar", text: `Converted ${ev.name} into a catering lead.` }]
      };
      await store.put("leads", newLead);
      ev.status = "Outreach Sent";
      await store.put("events", ev);
      toast(`Created CRM lead for "${ev.name}"!`, "success");
      await refreshData();
      openLeadDrawer(newLead.id);
    };
  });
  tbody.querySelectorAll("[data-evt-blitz]").forEach(btn => {
    btn.onclick = async () => {
      const ev = state.events.find(x => x.id === btn.dataset.evtBlitz);
      if (!ev) return;
      ev.status = "Blitz Planned";
      await store.put("events", ev);
      openBlitzModal();
      document.getElementById("blitzCompany").value = ev.name;
      if (ev.date) document.getElementById("blitzDate").value = ev.date;
      document.getElementById("blitzLocation").value = ev.venue || "";
      document.getElementById("blitzOutcome").value = ev.promoIdea || `Event outreach for ${ev.date}`;
    };
  });
}

function openEventModal(id = null) {
  populateEventFilters();
  const ev = id ? state.events.find(x => x.id === id) : null;
  document.getElementById("eventModalTitle").textContent = ev ? "Edit Local Event" : "Add Local Event";
  document.getElementById("evtId").value = ev?.id || "";
  document.getElementById("evtName").value = ev?.name || "";
  document.getElementById("evtVenue").value = ev?.venue || "";
  document.getElementById("evtCategory").value = ev?.category || "Festival";
  document.getElementById("evtDate").value = ev?.date || todayStr();
  document.getElementById("evtEndDate").value = ev?.endDate || "";
  document.getElementById("evtDistance").value = ev?.distanceMi ?? "";
  document.getElementById("evtAttendance").value = ev?.attendance ?? "";
  document.getElementById("evtStatus").value = ev?.status || "Watching";
  document.getElementById("evtLat").value = ev?.lat ?? "";
  document.getElementById("evtLng").value = ev?.lng ?? "";
  document.getElementById("evtNotes").value = ev?.notes || "";
  document.getElementById("evtPromoIdea").value = ev?.promoIdea || "";

  const danger = document.getElementById("evtModalDanger");
  if (ev) {
    danger.innerHTML = `<button type="button" class="btn btn-danger btn-sm" id="btnDeleteEvt">Delete</button>`;
    danger.querySelector("#btnDeleteEvt").onclick = async () => {
      if (!confirm(`Delete event "${ev.name}"?`)) return;
      await store.delete("events", ev.id);
      document.getElementById("eventModalOverlay").classList.remove("open");
      toast("Event deleted", "info");
      await refreshData();
    };
  } else {
    danger.innerHTML = "";
  }
  document.getElementById("eventModalOverlay").classList.add("open");
}

async function handleSaveEvent(e) {
  e.preventDefault();
  const id = document.getElementById("evtId").value;
  const existing = id ? state.events.find(x => x.id === id) : null;
  const latRaw = document.getElementById("evtLat").value.trim();
  const lngRaw = document.getElementById("evtLng").value.trim();
  const lat = latRaw !== "" ? Number(latRaw) : null;
  const lng = lngRaw !== "" ? Number(lngRaw) : null;
  const ev = {
    id: existing?.id || makeId("evt"),
    name: document.getElementById("evtName").value.trim(),
    venue: document.getElementById("evtVenue").value.trim(),
    category: document.getElementById("evtCategory").value,
    date: document.getElementById("evtDate").value,
    endDate: document.getElementById("evtEndDate").value,
    distanceMi: Number(document.getElementById("evtDistance").value || 0),
    attendance: Number(document.getElementById("evtAttendance").value || 0),
    lat,
    lng,
    inTradeArea: isPointInTradeArea(lat, lng),
    status: document.getElementById("evtStatus").value,
    notes: document.getElementById("evtNotes").value.trim(),
    promoIdea: document.getElementById("evtPromoIdea").value.trim()
  };
  await store.put("events", ev);
  document.getElementById("eventModalOverlay").classList.remove("open");
  toast(existing ? "Event updated!" : "Event added!", "success");
  await refreshData();
}

function exportEventsCsv() {
  const headers = ["Event Name","Venue","Category","Start Date","End Date","Distance (mi)","Est Attendance","In Trade Area","Latitude","Longitude","Status","Notes","Promo Idea"];
  const rows = state.events.map(e => [
    e.name, e.venue, e.category, e.date, e.endDate, e.distanceMi, e.attendance,
    e.inTradeArea === true ? "Yes" : e.inTradeArea === false ? "No" : "",
    e.lat ?? "", e.lng ?? "", e.status, e.notes, e.promoIdea
  ]);
  downloadFile(`peacehaven-events-${todayStr()}.csv`, toCSV(headers, rows), "text/csv;charset=utf-8");
  toast("Events CSV exported!", "success");
}

function openEvtCsvModal() {
  state.parsedEvtCsv = null;
  document.getElementById("evtCsvFileInput").value = "";
  document.getElementById("evtCsvMapArea").style.display = "none";
  document.getElementById("btnRunEvtCsvImport").disabled = true;
  document.getElementById("evtCsvOnlyInside").checked = false;
  document.getElementById("evtCsvModalOverlay").classList.add("open");
}

function handleEvtCsvFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const parsed = parseCSV(String(reader.result || ""));
    if (!parsed.headers.length || !parsed.rows.length) {
      toast("No event rows found in CSV.", "error");
      return;
    }
    state.parsedEvtCsv = parsed;
    document.getElementById("evtCsvPreviewCount").textContent = `Found ${parsed.rows.length} events. Match your columns below:`;
    const targets = [
      { key: "name", label: "Event Name *", match: /event|title|name/i },
      { key: "venue", label: "Venue / Location", match: /venue|loc|place|addr/i },
      { key: "date", label: "Event Date", match: /start|date/i },
      { key: "attendance", label: "Est. Attendance", match: /attend|crowd|size|guest/i },
      { key: "distanceMi", label: "Distance (miles)", match: /dist|mile/i },
      { key: "category", label: "Category", match: /cat|type/i },
      { key: "lat", label: "Latitude (for KML check)", match: /^lat|latitude/i },
      { key: "lng", label: "Longitude (for KML check)", match: /^lon|^lng|longitude/i },
      { key: "notes", label: "Description / Notes", match: /desc|note/i }
    ];
    document.getElementById("evtCsvMapFields").innerHTML = targets.map(t => {
      const autoIdx = parsed.headers.findIndex(h => t.match.test(h));
      return `
        <div class="form-field">
          <label>${t.label}</label>
          <select class="select" data-evt-csv-map="${t.key}">
            <option value="-1">— Skip —</option>
            ${parsed.headers.map((h, idx) => `<option value="${idx}" ${idx === autoIdx ? "selected" : ""}>${esc(h)}</option>`).join("")}
          </select>
        </div>`;
    }).join("");
    document.getElementById("evtCsvMapArea").style.display = "block";
    document.getElementById("btnRunEvtCsvImport").disabled = false;
  };
  reader.readAsText(file);
}

function normalizeDateStr(raw) {
  if (!raw) return "";
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  return "";
}

async function runEvtCsvImport() {
  if (!state.parsedEvtCsv) return;
  const map = {};
  document.querySelectorAll("[data-evt-csv-map]").forEach(sel => { map[sel.dataset.evtCsvMap] = Number(sel.value); });
  if (map.name < 0) {
    toast("Please map the Event Name column.", "error");
    return;
  }
  const onlyInside = document.getElementById("evtCsvOnlyInside").checked;
  const existingKeys = new Set(state.events.map(e => `${(e.name || "").toLowerCase()}|${e.date || ""}`));
  let added = 0, skippedOutside = 0, skippedDup = 0;

  for (const row of state.parsedEvtCsv.rows) {
    const name = (row[map.name] || "").trim();
    if (!name) continue;
    const date = map.date >= 0 ? normalizeDateStr(row[map.date]) : "";
    const key = `${name.toLowerCase()}|${date}`;
    if (existingKeys.has(key)) { skippedDup++; continue; }

    const lat = map.lat >= 0 && row[map.lat] ? Number(row[map.lat]) : null;
    const lng = map.lng >= 0 && row[map.lng] ? Number(row[map.lng]) : null;
    const inside = (lat != null && lng != null && !isNaN(lat) && !isNaN(lng)) ? isPointInTradeArea(lat, lng) : null;
    if (onlyInside && inside === false) { skippedOutside++; continue; }

    await store.put("events", {
      id: makeId("evt"),
      name,
      venue: map.venue >= 0 ? (row[map.venue] || "").trim() : "",
      category: map.category >= 0 && row[map.category] ? row[map.category].trim() : "Community",
      date,
      endDate: date,
      distanceMi: map.distanceMi >= 0 ? Number(String(row[map.distanceMi] || "").replace(/[^0-9.]/g, "") || 0) : 0,
      attendance: map.attendance >= 0 ? Number(String(row[map.attendance] || "").replace(/[^0-9]/g, "") || 0) : 0,
      lat: !isNaN(lat) ? lat : null,
      lng: !isNaN(lng) ? lng : null,
      inTradeArea: inside,
      status: "Watching",
      notes: map.notes >= 0 ? (row[map.notes] || "").trim() : "",
      promoIdea: ""
    });
    existingKeys.add(key);
    added++;
  }

  document.getElementById("evtCsvModalOverlay").classList.remove("open");
  toast(`Imported ${added} events (${skippedOutside} outside boundary, ${skippedDup} duplicates skipped).`, "success");
  await refreshData();
}

/* ================= GEMINI AI SCOUT ================= */
let lastAiResults = [];

function renderAiScoutPresets() {
  const row = document.getElementById("aiPresetRow");
  const pill = document.getElementById("aiScoutStatusPill");
  if (!row || typeof AI_SCOUT_PRESETS === "undefined") return;

  const hasKey = Boolean(state.serverAiReady || (state.settings.geminiApiKey || "").trim() || (state.settings.aiProxyUrl || "").trim());
  if (pill) {
    pill.textContent = state.serverAiReady ? "Gemini Connected (Server)" : hasKey ? "Gemini Connected" : "Add API Key in Settings";
    pill.className = `pill ${hasKey ? "pill-active" : "pill-pending"}`;
  }

  if (!row.children.length) {
    row.innerHTML = AI_SCOUT_PRESETS.map(p =>
      `<button type="button" class="btn btn-secondary btn-sm" data-ai-preset="${esc(p.id)}">⚡ ${esc(p.label)}</button>`
    ).join("");
    row.querySelectorAll("[data-ai-preset]").forEach(btn => {
      btn.onclick = () => {
        const preset = AI_SCOUT_PRESETS.find(x => x.id === btn.dataset.aiPreset);
        if (!preset) return;
        document.getElementById("aiScoutMode").value = preset.mode;
        document.getElementById("aiScoutQuery").value = preset.prompt;
        executeAiScout();
      };
    });
  }
}

async function executeAiScout() {
  const query = (document.getElementById("aiScoutQuery")?.value || "").trim();
  const mode = document.getElementById("aiScoutMode")?.value || "events";
  const box = document.getElementById("aiScoutResults");
  const btn = document.getElementById("btnRunAiScout");
  const pill = document.getElementById("aiScoutStatusPill");

  if (!query) {
    toast("Type what you want Gemini to scout or click a preset button.", "info");
    return;
  }

  btn.disabled = true;
  btn.textContent = "Scouting...";
  if (pill) { pill.textContent = "Searching live web..."; pill.className = "pill pill-sequence"; }
  box.innerHTML = `<div class="cell-sub" style="padding:10px 0;">Searching Google via Gemini for live schedules &amp; local info...</div>`;

  try {
    const effectiveSettings = state.serverAiReady
      ? { ...state.settings, aiProxyUrl: "/api/ai-scout" }
      : state.settings;
    const res = await runGeminiScout({ query, mode, settings: effectiveSettings });
    lastAiResults = res.items || [];

    if (!lastAiResults.length) {
      box.innerHTML = `
        <div class="ai-result-item">
          <strong>Gemini Response</strong>
          <div class="cell-sub" style="white-space:pre-wrap;">${esc(res.rawText || "No structured results returned.")}</div>
        </div>`;
    } else {
      const cardsHtml = lastAiResults.map((item, idx) => {
        if (mode === "leads") {
          return `
            <div class="ai-result-item">
              <div class="ai-result-item-head">
                <div>
                  <strong>${esc(item.company || "Local Business")}</strong>
                  <div class="cell-sub">${esc(item.category || "Healthcare")}</div>
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-ai-add-lead="${idx}">+ Add to CRM</button>
              </div>
              ${item.address ? `<div class="cell-sub">📍 ${esc(item.address)}</div>` : ""}
              ${item.phone ? `<div class="cell-sub">📞 ${esc(item.phone)}</div>` : ""}
              ${item.notes ? `<div class="cell-sub">${esc(item.notes)}</div>` : ""}
            </div>`;
        }
        return `
          <div class="ai-result-item">
            <div class="ai-result-item-head">
              <div>
                <strong>${esc(item.name || "Local Event")}</strong>
                <div class="cell-sub">${esc(item.date || "Date TBD")} · ${esc(item.venue || "Local Venue")} · ${esc(item.category || "Sports")}</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-ai-add-evt="${idx}">+ Add Event</button>
            </div>
            ${item.notes ? `<div class="cell-sub">${esc(item.notes)}</div>` : ""}
            ${item.promoIdea ? `<div class="cell-sub" style="color:var(--brand-dark);">💡 ${esc(item.promoIdea)}</div>` : ""}
          </div>`;
      }).join("");

      const sourcesHtml = res.sources.length
        ? `<div class="ai-sources"><span>Sources:</span>${res.sources.slice(0, 6).map(s => `<a href="${esc(s.uri)}" target="_blank" rel="noopener">${esc(s.title)} ↗</a>`).join("")}</div>`
        : "";

      const groundingNote = res.usedGrounding === false
        ? `<div class="cell-sub" style="margin-top:8px;">Note: Live Google Search grounding hit this key's free-tier quota, so Gemini 3 answered from model knowledge (enable billing on the key for live web schedules).</div>`
        : "";

      box.innerHTML = `<div class="ai-result-grid">${cardsHtml}</div>${sourcesHtml}${groundingNote}`;

      box.querySelectorAll("[data-ai-add-evt]").forEach(b => {
        b.onclick = async () => {
          const item = lastAiResults[Number(b.dataset.aiAddEvt)];
          if (!item) return;
          await store.put("events", {
            id: makeId("evt"),
            name: item.name || "Local Event",
            venue: item.venue || "",
            category: EVENT_CATEGORIES.includes(item.category) ? item.category : "Sports",
            date: normalizeDateStr(item.date),
            endDate: normalizeDateStr(item.date),
            distanceMi: 0,
            attendance: Number(item.attendance || 0),
            lat: null,
            lng: null,
            inTradeArea: true,
            status: "Watching",
            notes: item.notes || "Found via Gemini AI Scout",
            promoIdea: item.promoIdea || ""
          });
          b.disabled = true;
          b.textContent = "Added ✓";
          toast(`Added "${item.name}" to Events Radar!`, "success");
          await refreshData();
        };
      });

      box.querySelectorAll("[data-ai-add-lead]").forEach(b => {
        b.onclick = async () => {
          const item = lastAiResults[Number(b.dataset.aiAddLead)];
          if (!item) return;
          await store.put("leads", {
            id: makeId("lead"),
            company: item.company || "Local Business",
            contactName: "",
            title: "",
            email: "",
            phone: item.phone || "",
            category: LEAD_CATEGORIES.includes(item.category) ? item.category : "Healthcare",
            status: "New Lead",
            priority: "B",
            estValue: 1000,
            address: item.address || "",
            sequenceId: "",
            sequenceStep: 0,
            nextTouchDate: "",
            tags: ["ai-scout", "trade-area"],
            notes: item.notes || "Found via Gemini AI Scout",
            isDemo: false,
            createdAt: todayStr(),
            history: [{ date: todayStr(), type: "AI Scout", text: "Added from Gemini AI Event & Lead Scout." }]
          });
          b.disabled = true;
          b.textContent = "Added ✓";
          toast(`Added "${item.company}" to Catering CRM!`, "success");
          await refreshData();
        };
      });
    }
    if (pill) { pill.textContent = `Found ${lastAiResults.length} results`; pill.className = "pill pill-active"; }
  } catch (err) {
    box.innerHTML = `<div class="ai-result-item" style="border-color:var(--danger);"><strong style="color:var(--danger);">Could not run AI Scout</strong><div class="cell-sub">${esc(err.message)}</div></div>`;
    if (pill) { pill.textContent = "Needs API Key"; pill.className = "pill pill-dnc"; }
  } finally {
    btn.disabled = false;
    btn.textContent = "Run AI Scout";
  }
}

/* ================= TRADE AREA MAP (NATIVE LEAFLET + KML) ================= */
let leafletMap = null;
let leafletBoundaryLayer = null;
let leafletMarkerLayer = null;

function mapPinColor(category) {
  switch (category) {
    case "Healthcare": return "#dd0031";
    case "School": return "#1d4ed8";
    case "Corporate": return "#d97706";
    case "Church": return "#7c3aed";
    case "Nonprofit": return "#0f766e";
    default: return "#57534e";
  }
}

function renderMap() {
  const editUrl = state.settings.tradeAreaMapEditUrl || DEFAULT_SETTINGS.tradeAreaMapEditUrl;
  const openBtn = document.getElementById("btnOpenFullMap");
  if (openBtn) openBtn.setAttribute("href", editUrl);

  const canvas = document.getElementById("tradeAreaMapCanvas");
  if (!canvas) return;

  if (typeof L === "undefined") {
    canvas.innerHTML = `<div class="empty-state"><strong>Map library needs an internet connection</strong>Connect to the internet to load map tiles, or click "Google My Maps ↗" above.</div>`;
    return;
  }

  if (!leafletMap) {
    leafletMap = L.map("tradeAreaMapCanvas", { zoomControl: true }).setView([36.17, -80.44], 11);
    const streetLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 19,
      attribution: "&copy; Esri &mdash; World Street Map"
    });
    const satelliteLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 19,
      attribution: "&copy; Esri &mdash; World Imagery"
    });
    streetLayer.addTo(leafletMap);
    L.control.layers({ "Street Map": streetLayer, "Satellite": satelliteLayer }).addTo(leafletMap);

    leafletBoundaryLayer = L.layerGroup().addTo(leafletMap);
    leafletMarkerLayer = L.layerGroup().addTo(leafletMap);

    if (typeof TRADE_AREA_POLYGON !== "undefined" && TRADE_AREA_POLYGON.length) {
      L.polygon(TRADE_AREA_POLYGON, {
        color: "#a52714",
        weight: 3,
        fillColor: "#dd0031",
        fillOpacity: 0.06
      }).addTo(leafletBoundaryLayer);
    }
    if (typeof TRADE_AREA_KML_LINES !== "undefined") {
      TRADE_AREA_KML_LINES.forEach(seg => {
        if (seg.coords && seg.coords.length >= 2) {
          L.polyline(seg.coords, { color: "#a52714", weight: 4, opacity: 0.9 })
            .bindTooltip(seg.name, { sticky: true })
            .addTo(leafletBoundaryLayer);
        }
      });
    }
  }

  setTimeout(() => {
    leafletMap.invalidateSize();
    fitTradeAreaBounds();
  }, 80);

  renderMapMarkers();
}

function fitTradeAreaBounds() {
  if (!leafletMap || typeof TRADE_AREA_POLYGON === "undefined" || !TRADE_AREA_POLYGON.length) return;
  leafletMap.fitBounds(L.latLngBounds(TRADE_AREA_POLYGON), { padding: [24, 24] });
}

function renderMapMarkers() {
  if (!leafletMarkerLayer) return;
  leafletMarkerLayer.clearLayers();
  const catFilter = document.getElementById("mapFilterCategory")?.value || "";

  let bizCount = 0;
  if (catFilter !== "EVENTS_ONLY" && typeof TRADE_AREA_OSM_BUSINESSES !== "undefined") {
    const items = TRADE_AREA_OSM_BUSINESSES.filter(b => !catFilter || b.category === catFilter);
    bizCount = items.length;
    items.forEach(b => {
      const color = mapPinColor(b.category);
      const marker = L.circleMarker([b.lat, b.lng], {
        radius: b.category === "Healthcare" || b.category === "School" ? 7 : 5.5,
        fillColor: color,
        color: "#ffffff",
        weight: 1.5,
        fillOpacity: 0.92
      });
      const popupHtml = `
        <div style="min-width:200px;font-family:inherit;">
          <strong style="font-size:13.5px;display:block;margin-bottom:2px;">${esc(b.company)}</strong>
          <div style="font-size:11.5px;color:#57534e;margin-bottom:6px;">${esc(b.category)} · ${esc(b.subType || "")}</div>
          ${b.address ? `<div style="font-size:12px;margin-bottom:3px;">📍 ${esc(b.address)}</div>` : ""}
          ${b.phone ? `<div style="font-size:12px;margin-bottom:3px;">📞 ${esc(b.phone)}</div>` : ""}
          ${b.website ? `<div style="font-size:12px;margin-bottom:6px;"><a href="${esc(b.website)}" target="_blank" rel="noopener">Website ↗</a></div>` : ""}
          <div style="display:flex;gap:6px;margin-top:8px;">
            <button type="button" class="btn btn-primary btn-sm" onclick="window._openMapLead('${esc(b.id)}')">Open Lead</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="window._blitzMapLead('${esc(b.id)}')">Blitz</button>
          </div>
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.addTo(leafletMarkerLayer);
    });
  }

  let evtCount = 0;
  if (!catFilter || catFilter === "EVENTS_ONLY") {
    const geoEvents = state.events.filter(e => e.lat != null && e.lng != null && !isNaN(Number(e.lat)) && !isNaN(Number(e.lng)));
    evtCount = geoEvents.length;
    geoEvents.forEach(ev => {
      const icon = L.divIcon({
        className: "evt-star-pin",
        html: `<div style="width:24px;height:24px;border-radius:50%;background:#eab308;color:#1c1917;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:grid;place-items:center;font-size:13px;font-weight:800;">★</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });
      const marker = L.marker([Number(ev.lat), Number(ev.lng)], { icon });
      const inside = ev.inTradeArea ?? isPointInTradeArea(ev.lat, ev.lng);
      marker.bindPopup(`
        <div style="min-width:210px;font-family:inherit;">
          <strong style="font-size:13.5px;display:block;margin-bottom:2px;">★ ${esc(ev.name)}</strong>
          <div style="font-size:11.5px;color:#57534e;margin-bottom:6px;">${esc(ev.date || "TBD")} · ${ev.attendance ? Number(ev.attendance).toLocaleString() + " est." : ""} ${inside === true ? "· In Boundary" : ""}</div>
          ${ev.venue ? `<div style="font-size:12px;margin-bottom:4px;">📍 ${esc(ev.venue)}</div>` : ""}
          ${ev.promoIdea ? `<div style="font-size:11.5px;color:#57534e;margin-bottom:6px;">💡 ${esc(ev.promoIdea)}</div>` : ""}
          <div style="display:flex;gap:6px;margin-top:8px;">
            <button type="button" class="btn btn-primary btn-sm" onclick="window._editMapEvent('${esc(ev.id)}')">Edit Event</button>
          </div>
        </div>
      `);
      marker.addTo(leafletMarkerLayer);
    });
  }

  const sub = document.getElementById("mapSubtitle");
  if (sub) {
    sub.textContent = `Showing ${bizCount} places & ${evtCount} Events Radar pins around CFA PH Boundaries.kml`;
  }
}

window._editMapEvent = function(id) {
  openEventModal(id);
};

window._openMapLead = function(id) {
  const found = state.leads.find(l => l.id === id);
  if (found) openLeadDrawer(found.id);
};

window._blitzMapLead = function(id) {
  const found = state.leads.find(l => l.id === id);
  if (found) openBlitzModal(null, found.id);
};

/* ================= MARKETING SPEND & ROI ================= */
function renderSpend() {
  const storeSales = Math.max(1, Number(state.settings.totalStoreSalesEstimate || 9500000));
  const totalSpend = state.marketingSpend.reduce((s, sp) => s + Number(sp.amount || 0), 0);
  const totalAttr = state.marketingSpend.reduce((s, sp) => s + Number(sp.attributedRevenue || 0), 0);
  const pctOfSales = (totalSpend / storeSales) * 100;
  const roi = totalSpend > 0 && totalAttr > 0 ? (totalAttr / totalSpend).toFixed(1) + "x" : "—";

  document.getElementById("spendKpis").innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Total Logged Spend</div>
      <div class="kpi-value">${formatCurrency(totalSpend)}</div>
      <div class="kpi-sub">Across ${state.marketingSpend.length} entries</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">% of Store Sales</div>
      <div class="kpi-value">${pctOfSales.toFixed(2)}%</div>
      <div class="kpi-sub">Est. store sales: ${formatCurrency(storeSales)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Attributed Revenue</div>
      <div class="kpi-value">${formatCurrency(totalAttr)}</div>
      <div class="kpi-sub">Revenue tied to campaigns</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Tracked ROI</div>
      <div class="kpi-value">${roi}</div>
      <div class="kpi-sub">Add attributed revenue to measure</div>
    </div>
  `;

  // Benchmark bars matching CFA portal
  const maxPct = Math.max(
    0.25,
    ...MARKETING_ACCOUNTS.map(a => {
      const sum = state.marketingSpend.filter(sp => sp.account === a.key).reduce((s, sp) => s + Number(sp.amount || 0), 0);
      return Math.max(a.regionAvgPct, (sum / storeSales) * 100);
    })
  );

  document.getElementById("spendBenchmarkChart").innerHTML = MARKETING_ACCOUNTS.map(acc => {
    const sum = state.marketingSpend.filter(sp => sp.account === acc.key).reduce((s, sp) => s + Number(sp.amount || 0), 0);
    const pct = (sum / storeSales) * 100;
    const widthPct = Math.min(100, (pct / maxPct) * 100);
    const markerPct = Math.min(100, (acc.regionAvgPct / maxPct) * 100);
    const isAbove = pct > acc.regionAvgPct + 0.005;
    return `
      <div class="spend-bench-row">
        <div>
          <strong style="font-size:13px;">${esc(acc.key)}</strong>
          <div class="cell-sub">${formatCurrency(sum)} logged</div>
        </div>
        <div class="spend-bench-track" title="${pct.toFixed(2)}% vs ${acc.regionAvgPct.toFixed(2)}% Region Avg">
          <div class="spend-bench-fill ${isAbove ? "above" : "at"}" style="width:${widthPct}%"></div>
          <div class="spend-bench-marker" style="left:${markerPct}%"></div>
        </div>
        <div class="spend-bench-vals">
          <strong>${pct.toFixed(2)}% of sales</strong>
          <span class="cell-sub">Region Avg: ${acc.regionAvgPct.toFixed(2)}%</span>
        </div>
      </div>
    `;
  }).join("");

  // Table
  const sorted = [...state.marketingSpend].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const tbody = document.getElementById("spendTableBody");
  if (!sorted.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><strong>No marketing spend logged</strong>Click "+ Log Spend" to track investments and ROI.</div></td></tr>`;
    return;
  }
  tbody.innerHTML = sorted.map(sp => `
    <tr>
      <td>${esc(sp.date)}</td>
      <td><span class="pill pill-new">${esc(sp.account)}</span></td>
      <td><div class="cell-primary">${esc(sp.campaign)}</div><div class="cell-sub">${esc(sp.notes || "")}</div></td>
      <td><strong>${formatCurrency(sp.amount)}</strong></td>
      <td>${sp.attributedRevenue ? formatCurrency(sp.attributedRevenue) : "—"}</td>
      <td style="text-align:right;white-space:nowrap;">
        <button class="btn btn-secondary btn-sm" data-edit-sp="${esc(sp.id)}">Edit</button>
        <button class="btn btn-danger btn-sm" data-del-sp="${esc(sp.id)}">Delete</button>
      </td>
    </tr>
  `).join("");
  tbody.querySelectorAll("[data-edit-sp]").forEach(btn => btn.onclick = () => openSpendModal(btn.dataset.editSp));
  tbody.querySelectorAll("[data-del-sp]").forEach(btn => {
    btn.onclick = async () => {
      await store.delete("marketingSpend", btn.dataset.delSp);
      toast("Spend entry deleted", "info");
      await refreshData();
    };
  });
}

function openSpendModal(id = null) {
  const accSel = document.getElementById("spAccount");
  if (accSel.options.length === 0) {
    MARKETING_ACCOUNTS.forEach(a => accSel.add(new Option(a.key, a.key)));
  }
  const sp = id ? state.marketingSpend.find(x => x.id === id) : null;
  document.getElementById("spendModalTitle").textContent = sp ? "Edit Marketing Spend" : "Log Marketing Spend";
  document.getElementById("spId").value = sp?.id || "";
  document.getElementById("spDate").value = sp?.date || todayStr();
  document.getElementById("spAccount").value = sp?.account || MARKETING_ACCOUNTS[0].key;
  document.getElementById("spCampaign").value = sp?.campaign || "";
  document.getElementById("spAmount").value = sp?.amount ?? "";
  document.getElementById("spRevenue").value = sp?.attributedRevenue ?? "";
  document.getElementById("spNotes").value = sp?.notes || "";
  document.getElementById("spendModalOverlay").classList.add("open");
}

async function handleSaveSpend(e) {
  e.preventDefault();
  const id = document.getElementById("spId").value;
  const existing = id ? state.marketingSpend.find(x => x.id === id) : null;
  const sp = {
    id: existing?.id || makeId("mkt"),
    date: document.getElementById("spDate").value,
    account: document.getElementById("spAccount").value,
    campaign: document.getElementById("spCampaign").value.trim(),
    amount: Number(document.getElementById("spAmount").value || 0),
    attributedRevenue: Number(document.getElementById("spRevenue").value || 0),
    notes: document.getElementById("spNotes").value.trim()
  };
  await store.put("marketingSpend", sp);
  document.getElementById("spendModalOverlay").classList.remove("open");
  toast(existing ? "Spend entry updated!" : "Spend entry logged!", "success");
  await refreshData();
}

function exportSpendCsv() {
  const headers = ["Date","Account","Campaign","Amount Spent","Attributed Revenue","Notes"];
  const rows = state.marketingSpend.map(sp => [sp.date, sp.account, sp.campaign, sp.amount, sp.attributedRevenue || 0, sp.notes]);
  downloadFile(`peacehaven-marketing-spend-${todayStr()}.csv`, toCSV(headers, rows), "text/csv;charset=utf-8");
  toast("Marketing spend CSV exported!", "success");
}

/* ================= CSV IMPORT / EXPORT ================= */
function openCsvModal() {
  state.parsedCsv = null;
  document.getElementById("csvFileInput").value = "";
  document.getElementById("csvMapArea").style.display = "none";
  document.getElementById("btnRunCsvImport").disabled = true;
  document.getElementById("csvEnrollSeq").innerHTML =
    state.sequences.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
  document.getElementById("csvModalOverlay").classList.add("open");
}

function handleCsvFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const parsed = parseCSV(String(reader.result || ""));
    if (!parsed.headers.length || !parsed.rows.length) {
      toast("No data rows found in CSV.", "error");
      return;
    }
    state.parsedCsv = parsed;
    document.getElementById("csvPreviewCount").textContent = `Found ${parsed.rows.length} rows. Match your columns below:`;
    const targets = [
      { key: "company", label: "Company / Organization *", match: /company|org|business|school|account/i },
      { key: "contactName", label: "Contact Name", match: /contact|name|person/i },
      { key: "email", label: "Email", match: /email|e-mail/i },
      { key: "phone", label: "Phone", match: /phone|tel|mobile/i },
      { key: "category", label: "Category", match: /cat|type|industry/i },
      { key: "address", label: "Address", match: /addr|street|loc/i },
      { key: "notes", label: "Notes", match: /note|comment/i }
    ];
    document.getElementById("csvMapFields").innerHTML = targets.map(t => {
      const autoIdx = parsed.headers.findIndex(h => t.match.test(h));
      return `
        <div class="form-field">
          <label>${t.label}</label>
          <select class="select" data-csv-map="${t.key}">
            <option value="-1">— Skip —</option>
            ${parsed.headers.map((h, idx) => `<option value="${idx}" ${idx === autoIdx ? "selected" : ""}>${esc(h)}</option>`).join("")}
          </select>
        </div>`;
    }).join("");
    document.getElementById("csvMapArea").style.display = "block";
    document.getElementById("btnRunCsvImport").disabled = false;
  };
  reader.readAsText(file);
}

async function runCsvImport() {
  if (!state.parsedCsv) return;
  const map = {};
  document.querySelectorAll("[data-csv-map]").forEach(sel => { map[sel.dataset.csvMap] = Number(sel.value); });
  if (map.company < 0) {
    toast("Please map the Company / Organization column.", "error");
    return;
  }

  const existingEmails = new Set(state.leads.map(l => (l.email || "").toLowerCase()).filter(Boolean));
  const enroll = document.getElementById("csvEnrollCheck").checked;
  const seqId = enroll ? document.getElementById("csvEnrollSeq").value : "";
  let added = 0, skipped = 0;

  for (const row of state.parsedCsv.rows) {
    const company = row[map.company]?.trim();
    if (!company) { skipped++; continue; }
    const email = map.email >= 0 ? (row[map.email] || "").trim() : "";
    if (email && existingEmails.has(email.toLowerCase())) { skipped++; continue; }

    await store.put("leads", {
      id: makeId("lead"),
      company,
      contactName: map.contactName >= 0 ? (row[map.contactName] || "").trim() : "",
      title: "",
      email,
      phone: map.phone >= 0 ? (row[map.phone] || "").trim() : "",
      category: map.category >= 0 ? (row[map.category] || "Corporate").trim() : "Corporate",
      status: seqId ? "In Sequence" : "New Lead",
      priority: "B",
      estValue: 0,
      address: map.address >= 0 ? (row[map.address] || "").trim() : "",
      sequenceId: seqId,
      sequenceStep: 0,
      nextTouchDate: seqId ? todayStr() : "",
      tags: ["csv-import"],
      notes: map.notes >= 0 ? (row[map.notes] || "").trim() : "",
      createdAt: todayStr(),
      history: [{ date: todayStr(), type: "Imported", text: "Imported from CSV spreadsheet." }]
    });
    if (email) existingEmails.add(email.toLowerCase());
    added++;
  }

  document.getElementById("csvModalOverlay").classList.remove("open");
  toast(`Imported ${added} leads (${skipped} duplicates/blanks skipped).`, "success");
  await refreshData();
}

function exportLeadsCsv() {
  const headers = ["Company","Contact Name","Title","Email","Phone","Category","Status","Priority","Est Value","Address","Next Touch","Tags","Notes"];
  const rows = state.leads.map(l => [
    l.company, l.contactName, l.title, l.email, l.phone, l.category, l.status, l.priority,
    l.estValue || 0, l.address, l.nextTouchDate, (l.tags || []).join("; "), l.notes
  ]);
  downloadFile(`peacehaven-catering-leads-${todayStr()}.csv`, toCSV(headers, rows), "text/csv;charset=utf-8");
  toast("CSV exported!", "success");
}

/* ================= SETTINGS & COMING SOON ================= */
function renderSettings() {
  document.getElementById("setStoreName").value = state.settings.storeName || "";
  document.getElementById("setSenderName").value = state.settings.senderName || "";
  document.getElementById("setSenderTitle").value = state.settings.senderTitle || "";
  document.getElementById("setSenderEmail").value = state.settings.senderEmail || "";
  document.getElementById("setCateringUrl").value = state.settings.cateringUrl || "";
  document.getElementById("setAnnualGoal").value = state.settings.annualGoal || 600000;
  document.getElementById("setGoalYear").value = state.settings.goalYear || 2027;
  document.getElementById("setDailyTarget").value = state.settings.dailyEmailTarget || 15;
  document.getElementById("setDonationBudget").value = state.settings.monthlyDonationBudget ?? 1500;
  document.getElementById("setOperatorEmail").value = state.settings.operatorEmail || "";
  document.getElementById("setBaselineSales").value = state.settings.baselineSales2026 ?? 378513;
  document.getElementById("setBaselineTx").value = state.settings.baselineTx2026 ?? 2581;
  document.getElementById("setTotalStoreSales").value = state.settings.totalStoreSalesEstimate ?? 9500000;
  document.getElementById("setMapEmbedUrl").value = state.settings.tradeAreaMapEmbedUrl || DEFAULT_SETTINGS.tradeAreaMapEmbedUrl;
  document.getElementById("setGeminiKey").value = state.settings.geminiApiKey || "";
  const curModel = state.settings.geminiModel === "gemini-2.5-flash" ? "gemini-3-flash-preview" : (state.settings.geminiModel || "gemini-3-flash-preview");
  document.getElementById("setGeminiModel").value = curModel;
  switchAdminTab(state.adminTab || "settings");
  renderUserManagement();
}

const ADMIN_TAB_LABELS = {
  settings: "Store & Sender Settings",
  backup: "Backup, Restore & Sample Data",
  users: "User Management"
};

function switchAdminTab(tabKey) {
  const key = ADMIN_TAB_LABELS[tabKey] ? tabKey : "settings";
  state.adminTab = key;
  const crumb = document.getElementById("adminCrumbLabel");
  if (crumb) crumb.textContent = ADMIN_TAB_LABELS[key];
  document.querySelectorAll(".admin-crumb-btn[data-admin-tab]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.adminTab === key);
  });
  const panels = {
    settings: document.getElementById("adminPanelSettings"),
    backup: document.getElementById("adminPanelBackup"),
    users: document.getElementById("adminPanelUsers")
  };
  for (const [k, el] of Object.entries(panels)) {
    if (el) el.style.display = k === key ? "" : "none";
  }
}

/* ================= PRINTABLES & TOOLS ================= */
const TOOLS_TAB_LABELS = {
  flyer: "Catering & Blitz Flyers",
  checklist: "Event & Shift Checklists",
  qr: "QR Code Signage",
  saved: "Saved Printables"
};

const FLYER_PRESETS = {
  corporate: {
    headline: "Elevate Your Next Team Lunch",
    subheadline: "Fresh, hot Chick-fil-A® Catering delivered on time from PeaceHaven",
    offer: "Complimentary Chocolate Chunk Cookie Tray on your first $150+ catering order!",
    bullets: "Hot Chick-fil-A® Nuggets, Chick-n-Strips™ & Sandwich Trays\nIndividually packaged meals for meetings & trainings\nSetup plates, napkins, utensils & sauces included\nReliable on-time delivery across Winston-Salem & Clemmons"
  },
  school: {
    headline: "Thanking Our Local Teachers & Staff",
    subheadline: "Custom breakfast & lunch catering packages for schools & PTOs",
    offer: "Ask about our School & Educator Appreciation Bundle Pricing!",
    bullets: "Chick-n-Minis™ & Biscuit Trays for morning staff meetings\nBoxed lunches & nugget trays for teacher workdays\nSpirit Night fundraising partnerships available\nEasy online ordering & tax-exempt invoicing"
  },
  church: {
    headline: "Fellowship Made Effortless",
    subheadline: "Delicious Chick-fil-A® Catering for church gatherings, youth & small groups",
    offer: "Serving groups of 10 to 500+ with warm, generous hospitality",
    bullets: "Packaged meals or family-style hot trays\nFresh-brewed Iced Tea & Lemonade gallons\nCookie & Brownie trays for fellowship events\nFlexible pickup or local delivery"
  },
  spirit: {
    headline: "Join Us for Spirit Night!",
    subheadline: "Dine in or mobile order to support our community partner",
    offer: "Mention this flyer or use the event code in the Chick-fil-A® App!",
    bullets: "Bring your family, friends, and teammates\nApplies to Drive-Thru, Carry-Out & Mobile Orders\nA portion of event sales goes directly to your organization\nHosted by Chick-fil-A PeaceHaven Road"
  }
};

const CHECKLIST_PRESETS = {
  blitz: {
    title: "Catering Blitz Drop-By Kit",
    items: [
      "Print 25 current Catering Menus & Promo Flyers",
      "Pack 25 Dawn business cards & sample menu magnets",
      "Prepare fresh cookie/nugget sample trays (check temp & labels)",
      "Verify Blitz route list & addresses from Blitzing Calendar",
      "Bring tablet/phone with PeaceHaven Hub open to log notes",
      "Confirm follow-up sequence enrollment for every stop"
    ]
  },
  spirit: {
    title: "Spirit Night / Community Event Setup",
    items: [
      "Confirm Spirit Night flyer & QR code signage at registers",
      "Brief Front-of-House team on event code & greeting",
      "Set up community table / cow mascot photo spot (if scheduled)",
      "Verify social media reminder post went live",
      "Track total event receipts & submit recap to Operator"
    ]
  },
  delivery: {
    title: "Large Catering Order Prep & Delivery",
    items: [
      "Double-check order ticket: trays, sauces, utensils, plates & napkins",
      "Confirm gallons of Iced Tea / Lemonade + ice & cups",
      "Verify delivery address, contact phone & gate/suite instructions",
      "Load hot bags cleanly & depart 15 minutes early",
      "Send thank-you & re-order QR card with delivery"
    ]
  },
  school: {
    title: "School / Teacher Appreciation Setup",
    items: [
      "Confirm school front-office check-in & parking instructions",
      "Pack Teacher Appreciation flyers & catering QR cards",
      "Label all trays clearly (dietary / gluten-free items separated)",
      "Bring serving tongs, napkins, plates & tablecloth",
      "Take a quick setup photo for social & log order in Hub"
    ]
  }
};

const QR_PRESETS = {
  catering: {
    title: "Order Chick-fil-A® Catering",
    subtitle: "Scan to view our catering menu & schedule pickup or delivery",
    footer: "Chick-fil-A® PeaceHaven Road · Store #01186"
  },
  blitz: {
    title: "Book a Free Office Tasting",
    subtitle: "Scan to request catering info or a complimentary sample drop-by",
    footer: "Hosted by Dawn · Community Engagement Director"
  },
  custom: {
    title: "Connect With PeaceHaven CFA",
    subtitle: "Scan this code with your phone camera",
    footer: "Chick-fil-A® PeaceHaven Road"
  }
};

function makeQrSvg(url, cellSize = 4) {
  const safeUrl = (url || "").trim() || "https://www.chick-fil-a.com/catering";
  if (typeof window.qrcode === "function") {
    try {
      const qr = window.qrcode(0, "M");
      qr.addData(safeUrl);
      qr.make();
      return qr.createSvgTag({ cellSize, margin: 2 });
    } catch {
      // Fallback below
    }
  }
  const encoded = encodeURIComponent(safeUrl);
  return `<img src="https://api.qrserver.com/v1/create-qr-code/?size=${cellSize * 38}x${cellSize * 38}&data=${encoded}" alt="QR Code" style="display:block;width:${cellSize * 36}px;height:${cellSize * 36}px;" />`;
}

function printPrintableElement(el) {
  if (!el) return;
  el.classList.add("printing-active");
  const cleanup = () => el.classList.remove("printing-active");
  window.addEventListener("afterprint", cleanup, { once: true });
  window.print();
  setTimeout(cleanup, 1500);
}

function applyFlyerPreset(key) {
  const p = FLYER_PRESETS[key] || FLYER_PRESETS.corporate;
  const s = state.settings;
  document.getElementById("flyerHeadline").value = p.headline;
  document.getElementById("flyerSubheadline").value = p.subheadline;
  document.getElementById("flyerOffer").value = p.offer;
  document.getElementById("flyerBullets").value = p.bullets;
  document.getElementById("flyerContact").value = `${s.senderName || "Dawn"} · ${s.senderTitle || "Community Engagement Director"} · ${s.senderEmail || "peacehavencfa@gmail.com"}`;
  renderFlyerPreview();
}

function renderFlyerPreview() {
  const el = document.getElementById("flyerPreview");
  if (!el) return;
  const s = state.settings;
  const headline = document.getElementById("flyerHeadline").value.trim() || "Chick-fil-A® Catering";
  const subheadline = document.getElementById("flyerSubheadline").value.trim();
  const offer = document.getElementById("flyerOffer").value.trim();
  const bullets = (document.getElementById("flyerBullets").value || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const contact = document.getElementById("flyerContact").value.trim();
  const qrSvg = makeQrSvg(s.cateringUrl, 3);

  el.innerHTML = `
    <div class="flyer-top-brand">
      <div class="flyer-brand-left">
        <div class="brand-mark">PH</div>
        <div>
          <strong style="font-size:16px;display:block;">${esc(s.storeName || "PeaceHaven CFA")}</strong>
          <span style="font-size:12px;color:#57534e;">Store #${esc(s.storeNumber || "01186")} · Catering &amp; Community Engagement</span>
        </div>
      </div>
      <span class="badge badge-brand">Catering</span>
    </div>
    <div>
      <h2 class="flyer-headline">${esc(headline)}</h2>
      ${subheadline ? `<p class="flyer-subheadline">${esc(subheadline)}</p>` : ""}
    </div>
    ${offer ? `<div class="flyer-offer-box">${esc(offer)}</div>` : ""}
    <div class="flyer-body-grid">
      <ul class="flyer-bullets">
        ${bullets.map(b => `<li>${esc(b)}</li>`).join("")}
      </ul>
      <div class="flyer-qr-box">
        ${qrSvg}
        <span>Scan to Order Online</span>
      </div>
    </div>
    <div class="flyer-footer">
      <span>${esc(contact)}</span>
      <strong>${esc(s.cateringUrl || "https://www.chick-fil-a.com/catering")}</strong>
    </div>
  `;
}

function applyChecklistPreset(key) {
  const p = CHECKLIST_PRESETS[key] || CHECKLIST_PRESETS.blitz;
  document.getElementById("checklistTitle").value = p.title;
  if (!document.getElementById("checklistDate").value) {
    document.getElementById("checklistDate").value = todayStr();
  }
  if (!document.getElementById("checklistOwner").value) {
    document.getElementById("checklistOwner").value = state.settings.senderName || "Dawn";
  }
  state.toolsChecklistItems = p.items.map(text => ({ id: makeId("chk"), text, done: false }));
  renderChecklistPreview();
}

function renderChecklistPreview() {
  const el = document.getElementById("checklistPreview");
  const prog = document.getElementById("checklistProgressLabel");
  if (!el) return;
  const title = document.getElementById("checklistTitle").value.trim() || "Event / Shift Checklist";
  const date = document.getElementById("checklistDate").value;
  const owner = document.getElementById("checklistOwner").value.trim();
  const items = state.toolsChecklistItems || [];
  const doneCount = items.filter(i => i.done).length;
  if (prog) prog.textContent = `${doneCount} of ${items.length} completed`;

  el.innerHTML = `
    <div class="flyer-top-brand">
      <div>
        <h2 style="margin:0;font-size:20px;">${esc(title)}</h2>
        <div style="font-size:12.5px;color:#57534e;margin-top:4px;">
          ${esc(state.settings.storeName || "PeaceHaven CFA")}
          ${date ? ` · Date: <strong>${esc(date)}</strong>` : ""}
          ${owner ? ` · Lead: <strong>${esc(owner)}</strong>` : ""}
        </div>
      </div>
      <span class="badge badge-neutral">${doneCount}/${items.length}</span>
    </div>
    <ul class="checklist-items-list">
      ${items.length ? items.map(it => `
        <li class="checklist-item-row ${it.done ? "checked" : ""}">
          <label>
            <input type="checkbox" data-chk-toggle="${esc(it.id)}" ${it.done ? "checked" : ""} />
            <span>${esc(it.text)}</span>
          </label>
          <button type="button" class="btn btn-ghost btn-sm no-print" data-chk-del="${esc(it.id)}" title="Remove item">✕</button>
        </li>
      `).join("") : `<li class="cell-sub" style="padding:12px 0;">No items yet. Add one on the left!</li>`}
    </ul>
    <div style="margin-top:20px;padding-top:12px;border-top:1px dashed #d6d3d1;font-size:12px;color:#57534e;display:flex;justify-content:space-between;">
      <span>Verified By: ___________________________</span>
      <span>Time Completed: ____________</span>
    </div>
  `;
}

function applyQrPreset(key) {
  const p = QR_PRESETS[key] || QR_PRESETS.catering;
  document.getElementById("qrTitle").value = p.title;
  document.getElementById("qrSubtitle").value = p.subtitle;
  document.getElementById("qrUrl").value = state.settings.cateringUrl || "https://www.chick-fil-a.com/catering";
  document.getElementById("qrFooter").value = p.footer;
  renderQrPreview();
}

function renderQrPreview() {
  const el = document.getElementById("qrPreview");
  if (!el) return;
  const title = document.getElementById("qrTitle").value.trim() || "Order Catering Online";
  const subtitle = document.getElementById("qrSubtitle").value.trim();
  const url = document.getElementById("qrUrl").value.trim() || state.settings.cateringUrl || "https://www.chick-fil-a.com/catering";
  const format = document.getElementById("qrFormat").value || "counter";
  const footer = document.getElementById("qrFooter").value.trim();
  const cellSize = format === "stuffer" ? 4 : format === "tent" ? 5 : 6;

  el.className = `printable-sheet printable-qr format-${format}`;
  el.innerHTML = `
    <div class="brand-mark" style="width:44px;height:44px;font-size:17px;">PH</div>
    <div>
      <h2 style="margin:0;font-size:${format === "stuffer" ? "20px" : "24px"};">${esc(title)}</h2>
      ${subtitle ? `<p style="margin:6px 0 0;color:#57534e;font-size:14px;">${esc(subtitle)}</p>` : ""}
    </div>
    <div class="qr-render-box">${makeQrSvg(url, cellSize)}</div>
    <div style="font-size:12px;color:#57534e;word-break:break-all;">${esc(url)}</div>
    ${footer ? `<div style="font-size:13px;font-weight:600;color:#1c1917;border-top:1px solid #e7e5e4;padding-top:10px;width:100%;">${esc(footer)}</div>` : ""}
  `;
}

function renderSavedPrintables() {
  const tbody = document.getElementById("savedPrintablesBody");
  if (!tbody) return;
  const list = [...(state.printables || [])].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="4" class="cell-sub" style="text-align:center;padding:18px;">No saved printables yet. Build a Flyer, Checklist, or QR Sign and click <strong>Save to Favorites</strong>.</td></tr>`;
    return;
  }
  const typeLabels = { flyer: "Flyer", checklist: "Checklist", qr: "QR Sign" };
  tbody.innerHTML = list.map(p => `
    <tr>
      <td><span class="badge badge-brand">${esc(typeLabels[p.type] || p.type)}</span></td>
      <td><strong>${esc(p.title)}</strong></td>
      <td class="cell-sub">${esc((p.updatedAt || "").slice(0, 10))}</td>
      <td style="text-align:right;">
        <div style="display:flex;gap:6px;justify-content:flex-end;">
          <button type="button" class="btn btn-secondary btn-sm" data-printable-load="${esc(p.id)}">Load &amp; Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-printable-del="${esc(p.id)}">Delete</button>
        </div>
      </td>
    </tr>
  `).join("");
}

function switchToolsTab(tabKey) {
  const key = TOOLS_TAB_LABELS[tabKey] ? tabKey : "flyer";
  state.toolsTab = key;
  const crumb = document.getElementById("toolsCrumbLabel");
  if (crumb) crumb.textContent = TOOLS_TAB_LABELS[key];
  document.querySelectorAll(".admin-crumb-btn[data-tools-tab]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.toolsTab === key);
  });
  const panels = {
    flyer: document.getElementById("toolsPanelFlyer"),
    checklist: document.getElementById("toolsPanelChecklist"),
    qr: document.getElementById("toolsPanelQr"),
    saved: document.getElementById("toolsPanelSaved")
  };
  for (const [k, el] of Object.entries(panels)) {
    if (el) el.style.display = k === key ? "" : "none";
  }
  if (key === "saved") renderSavedPrintables();
}

function renderTools() {
  if (!state.toolsInitialized) {
    state.toolsInitialized = true;
    applyFlyerPreset("corporate");
    applyChecklistPreset("blitz");
    applyQrPreset("catering");
  } else {
    renderFlyerPreview();
    renderChecklistPreview();
    renderQrPreview();
  }
  renderSavedPrintables();
  switchToolsTab(state.toolsTab || "flyer");
}

function renderSidebarUser() {
  const bar = document.getElementById("sidebarUserBar");
  if (!bar) return;
  if (state.authRequired && state.currentUser) {
    document.getElementById("sidebarUserName").textContent = state.currentUser.name || state.currentUser.username;
    document.getElementById("sidebarUserRole").textContent = state.currentUser.role === "admin" ? "Admin" : "Team Member";
    bar.style.display = "flex";
  } else {
    bar.style.display = "none";
  }
}

async function loadUsers() {
  if (store.mode === "remote") {
    try {
      const res = await fetch("/api/users");
      if (res.ok) {
        state.users = await res.json();
        return;
      }
    } catch {
      // Fallback below
    }
  }
  state.users = await store.getAll("users");
}

function formatUserLastLogin(iso) {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Never";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function renderUserManagement() {
  const tbody = document.getElementById("usersTableBody");
  const note = document.getElementById("userMgmtModeNote");
  const addBtn = document.getElementById("btnAddUser");
  if (!tbody) return;

  const isAdmin = !state.currentUser || state.currentUser.role === "admin";
  if (addBtn) addBtn.style.display = isAdmin ? "" : "none";
  if (note) {
    note.textContent = store.mode === "remote"
      ? "Manage team logins, roles, and password resets for PeaceHaven CFA Hub (synced with Railway PostgreSQL)."
      : "Manage team accounts locally. Deploy to Railway with PostgreSQL to enforce sign-in across devices.";
  }

  if (!state.users.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="cell-sub" style="text-align:center;padding:18px;">No users configured yet. Click <strong>+ Add User</strong> to create one.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.users.map(u => {
    const isSelf = state.currentUser && state.currentUser.id === u.id;
    const roleBadge = u.role === "admin"
      ? `<span class="badge badge-brand">Admin</span>`
      : `<span class="badge badge-neutral">Team Member</span>`;
    const statusBadge = u.active !== false
      ? `<span class="badge badge-success">Active</span>`
      : `<span class="badge badge-danger">Disabled</span>`;
    const passHint = store.mode === "remote" && !u.hasPassword
      ? `<span class="cell-sub" style="display:block;color:#b45309;">No personal password set (uses APP_PASSWORD)</span>`
      : "";
    const actions = isAdmin ? `
      <div style="display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap;">
        <button type="button" class="btn btn-secondary btn-sm" data-user-edit="${esc(u.id)}">Edit / Reset Password</button>
        ${isSelf ? "" : `<button type="button" class="btn btn-ghost btn-sm" data-user-toggle="${esc(u.id)}">${u.active !== false ? "Disable" : "Enable"}</button>`}
        ${isSelf ? "" : `<button type="button" class="btn btn-danger btn-sm" data-user-delete="${esc(u.id)}">Delete</button>`}
      </div>
    ` : `<span class="cell-sub">Admin only</span>`;

    return `
      <tr>
        <td>
          <strong>${esc(u.name)}</strong>
          ${isSelf ? `<span class="badge badge-neutral" style="margin-left:6px;">You</span>` : ""}
        </td>
        <td>
          <code>${esc(u.username)}</code>
          ${u.email ? `<div class="cell-sub">${esc(u.email)}</div>` : ""}
          ${passHint}
        </td>
        <td>${roleBadge}</td>
        <td>${statusBadge}</td>
        <td class="cell-sub">${esc(formatUserLastLogin(u.lastLogin))}</td>
        <td style="text-align:right;">${actions}</td>
      </tr>
    `;
  }).join("");
}

function openUserModal(user = null) {
  const isEdit = Boolean(user);
  document.getElementById("userModalTitle").textContent = isEdit ? `Edit User — ${user.name}` : "Add User";
  document.getElementById("userEditId").value = isEdit ? user.id : "";
  document.getElementById("userNameInput").value = isEdit ? user.name : "";
  document.getElementById("userUsernameInput").value = isEdit ? user.username : "";
  document.getElementById("userEmailInput").value = isEdit ? (user.email || "") : "";
  document.getElementById("userRoleInput").value = isEdit ? (user.role || "staff") : "staff";
  document.getElementById("userActiveInput").checked = isEdit ? user.active !== false : true;
  const passInput = document.getElementById("userPasswordInput");
  passInput.value = "";
  passInput.type = "password";
  document.getElementById("btnToggleUserPass").textContent = "Show";
  document.getElementById("userPasswordLabel").textContent = isEdit ? "Reset Password (leave blank to keep current)" : "Password";
  document.getElementById("userPasswordHint").textContent = isEdit
    ? "Enter a new password to reset it, or leave blank to keep the existing password."
    : "Set a password for this user (minimum 4 characters).";
  document.getElementById("userModalOverlay").classList.add("open");
}

function renderComingSoon(viewKey) {
  const c = SOON_CONTENT[viewKey];
  document.getElementById(`view-${viewKey}`).innerHTML = `
    <div class="card soon-card">
      <div class="soon-icon">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
      </div>
      <h2 style="margin:0 0 8px;">${esc(c.title)}</h2>
      <p class="cell-sub" style="font-size:14px;max-width:520px;margin:0 auto;">${esc(c.desc)}</p>
      <ul class="soon-features">${c.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>
      <p class="cell-sub" style="margin-top:20px;">Ready to build this module next? Just ask in our AntiGravity chat and we'll plug it right into this sidebar.</p>
    </div>
  `;
}

/* ================= WIRE EVENTS ================= */
function bindEvents() {
  // Navigation
  document.querySelectorAll(".nav-item[data-view]").forEach(btn => {
    btn.onclick = () => switchView(btn.dataset.view);
  });
  document.addEventListener("click", e => {
    const goto = e.target.closest("[data-goto]");
    if (goto) switchView(goto.dataset.goto);
    const closeBtn = e.target.closest("[data-close-modal]");
    if (closeBtn) document.getElementById(closeBtn.dataset.closeModal).classList.remove("open");
  });

  document.getElementById("mobileMenuBtn").onclick = () => {
    if (window.innerWidth <= 820) {
      document.getElementById("sidebar").classList.toggle("open");
    } else {
      const shell = document.querySelector(".app-shell");
      const collapsed = shell.classList.toggle("sidebar-collapsed");
      try { localStorage.setItem("ph_sidebar_collapsed", collapsed ? "1" : "0"); } catch {}
      setTimeout(() => window.dispatchEvent(new Event("resize")), 220);
    }
  };
  document.querySelectorAll(".admin-crumb-btn[data-admin-tab]").forEach(btn => {
    btn.onclick = () => switchAdminTab(btn.dataset.adminTab);
  });
  document.querySelectorAll(".admin-crumb-btn[data-tools-tab]").forEach(btn => {
    btn.onclick = () => switchToolsTab(btn.dataset.toolsTab);
  });

  // Printables & Tools events
  document.getElementById("flyerPresetSelect").onchange = e => applyFlyerPreset(e.target.value);
  ["flyerHeadline", "flyerSubheadline", "flyerOffer", "flyerBullets", "flyerContact"].forEach(id => {
    document.getElementById(id).oninput = renderFlyerPreview;
  });
  document.getElementById("btnPrintFlyer").onclick = () => printPrintableElement(document.getElementById("flyerPreview"));
  document.getElementById("btnSaveFlyer").onclick = async () => {
    const title = document.getElementById("flyerHeadline").value.trim() || "Catering Flyer";
    await store.put("printables", {
      id: makeId("prt"),
      type: "flyer",
      title,
      data: {
        headline: title,
        subheadline: document.getElementById("flyerSubheadline").value.trim(),
        offer: document.getElementById("flyerOffer").value.trim(),
        bullets: document.getElementById("flyerBullets").value,
        contact: document.getElementById("flyerContact").value.trim()
      },
      updatedAt: new Date().toISOString()
    });
    toast("Flyer saved to Favorites!", "success");
    await refreshData();
  };

  document.getElementById("checklistPresetSelect").onchange = e => applyChecklistPreset(e.target.value);
  ["checklistTitle", "checklistDate", "checklistOwner"].forEach(id => {
    document.getElementById(id).oninput = renderChecklistPreview;
  });
  document.getElementById("btnAddChecklistItem").onclick = () => {
    const inp = document.getElementById("checklistNewItem");
    const text = inp.value.trim();
    if (!text) return;
    state.toolsChecklistItems.push({ id: makeId("chk"), text, done: false });
    inp.value = "";
    renderChecklistPreview();
  };
  document.getElementById("checklistNewItem").onkeydown = e => {
    if (e.key === "Enter") {
      e.preventDefault();
      document.getElementById("btnAddChecklistItem").click();
    }
  };
  document.getElementById("checklistPreview").onclick = e => {
    const toggle = e.target.closest("[data-chk-toggle]");
    if (toggle) {
      const it = state.toolsChecklistItems.find(x => x.id === toggle.dataset.chkToggle);
      if (it) {
        it.done = toggle.checked;
        renderChecklistPreview();
      }
      return;
    }
    const del = e.target.closest("[data-chk-del]");
    if (del) {
      state.toolsChecklistItems = state.toolsChecklistItems.filter(x => x.id !== del.dataset.chkDel);
      renderChecklistPreview();
    }
  };
  document.getElementById("btnResetChecklist").onclick = () => {
    state.toolsChecklistItems.forEach(i => { i.done = false; });
    renderChecklistPreview();
  };
  document.getElementById("btnPrintChecklist").onclick = () => printPrintableElement(document.getElementById("checklistPreview"));
  document.getElementById("btnSaveChecklist").onclick = async () => {
    const title = document.getElementById("checklistTitle").value.trim() || "Shift Checklist";
    await store.put("printables", {
      id: makeId("prt"),
      type: "checklist",
      title,
      data: {
        title,
        date: document.getElementById("checklistDate").value,
        owner: document.getElementById("checklistOwner").value.trim(),
        items: state.toolsChecklistItems
      },
      updatedAt: new Date().toISOString()
    });
    toast("Checklist saved to Favorites!", "success");
    await refreshData();
  };

  document.getElementById("qrPresetSelect").onchange = e => applyQrPreset(e.target.value);
  ["qrTitle", "qrSubtitle", "qrUrl", "qrFormat", "qrFooter"].forEach(id => {
    document.getElementById(id).oninput = renderQrPreview;
  });
  document.getElementById("btnPrintQr").onclick = () => printPrintableElement(document.getElementById("qrPreview"));
  document.getElementById("btnSaveQr").onclick = async () => {
    const title = document.getElementById("qrTitle").value.trim() || "QR Code Sign";
    await store.put("printables", {
      id: makeId("prt"),
      type: "qr",
      title,
      data: {
        title,
        subtitle: document.getElementById("qrSubtitle").value.trim(),
        url: document.getElementById("qrUrl").value.trim(),
        format: document.getElementById("qrFormat").value,
        footer: document.getElementById("qrFooter").value.trim()
      },
      updatedAt: new Date().toISOString()
    });
    toast("QR Sign saved to Favorites!", "success");
    await refreshData();
  };

  document.getElementById("savedPrintablesBody").onclick = async e => {
    const loadBtn = e.target.closest("[data-printable-load]");
    if (loadBtn) {
      const p = state.printables.find(x => x.id === loadBtn.dataset.printableLoad);
      if (!p) return;
      state.toolsInitialized = true;
      if (p.type === "flyer") {
        document.getElementById("flyerHeadline").value = p.data.headline || "";
        document.getElementById("flyerSubheadline").value = p.data.subheadline || "";
        document.getElementById("flyerOffer").value = p.data.offer || "";
        document.getElementById("flyerBullets").value = p.data.bullets || "";
        document.getElementById("flyerContact").value = p.data.contact || "";
        renderFlyerPreview();
        switchToolsTab("flyer");
      } else if (p.type === "checklist") {
        document.getElementById("checklistTitle").value = p.data.title || "";
        document.getElementById("checklistDate").value = p.data.date || "";
        document.getElementById("checklistOwner").value = p.data.owner || "";
        state.toolsChecklistItems = (p.data.items || []).map(i => ({ ...i }));
        renderChecklistPreview();
        switchToolsTab("checklist");
      } else if (p.type === "qr") {
        document.getElementById("qrTitle").value = p.data.title || "";
        document.getElementById("qrSubtitle").value = p.data.subtitle || "";
        document.getElementById("qrUrl").value = p.data.url || "";
        document.getElementById("qrFormat").value = p.data.format || "counter";
        document.getElementById("qrFooter").value = p.data.footer || "";
        renderQrPreview();
        switchToolsTab("qr");
      }
      toast(`Loaded "${p.title}"`, "info");
      return;
    }

    const delBtn = e.target.closest("[data-printable-del]");
    if (delBtn) {
      const p = state.printables.find(x => x.id === delBtn.dataset.printableDel);
      if (!p || !confirm(`Delete saved printable "${p.title}"?`)) return;
      await store.delete("printables", p.id);
      toast("Saved printable deleted.", "info");
      await refreshData();
    }
  };
  document.getElementById("closeDrawerBtn").onclick = closeLeadDrawer;
  document.getElementById("leadDrawerOverlay").onclick = e => { if (e.target.id === "leadDrawerOverlay") closeLeadDrawer(); };

  // Quick top buttons
  document.getElementById("btnQuickAddLead").onclick = () => openLeadModal();
  document.getElementById("btnQuickBlitz").onclick = () => openBlitzModal();
  document.getElementById("btnCalAddBlitz").onclick = () => openBlitzModal();
  document.getElementById("btnDashLogOrder").onclick = () => openOrderModal();
  document.getElementById("btnOrdersAdd").onclick = () => openOrderModal();

  // Forms
  document.getElementById("leadForm").onsubmit = handleSaveLead;
  document.getElementById("blitzForm").onsubmit = handleSaveBlitz;
  document.getElementById("orderForm").onsubmit = handleSaveOrder;
  document.getElementById("donationForm").onsubmit = handleSaveDonation;
  document.getElementById("eventForm").onsubmit = handleSaveEvent;
  document.getElementById("spendForm").onsubmit = handleSaveSpend;

  // Growth lever slider
  const leverSlider = document.getElementById("leverAvgCheck");
  if (leverSlider) leverSlider.addEventListener("input", renderGrowthLever);

  // Events controls
  document.getElementById("btnAddEvent").onclick = () => openEventModal();
  document.getElementById("btnRunAiScout").onclick = executeAiScout;
  document.getElementById("aiScoutQuery").addEventListener("keydown", e => { if (e.key === "Enter") executeAiScout(); });
  document.getElementById("btnImportEventsCsv").onclick = openEvtCsvModal;
  document.getElementById("evtCsvFileInput").onchange = e => handleEvtCsvFile(e.target.files[0]);
  document.getElementById("btnRunEvtCsvImport").onclick = runEvtCsvImport;
  document.getElementById("btnExportEventsCsv").onclick = exportEventsCsv;
  ["evtSearch","evtFilterCategory","evtFilterStatus","evtFilterBoundary","evtSortBy"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(id === "evtSearch" ? "input" : "change", renderEvents);
  });

  // Spend controls
  document.getElementById("btnAddSpend").onclick = () => openSpendModal();
  document.getElementById("btnExportSpendCsv").onclick = exportSpendCsv;

  // Map controls
  const mapCat = document.getElementById("mapFilterCategory");
  if (mapCat) mapCat.onchange = renderMapMarkers;
  const mapFit = document.getElementById("btnMapFitBounds");
  if (mapFit) mapFit.onclick = fitTradeAreaBounds;

  // Donations controls
  document.getElementById("btnAddDonation").onclick = () => openDonationModal();
  document.getElementById("btnExportDonationsCsv").onclick = exportDonationsCsv;
  ["donSearch","donFilterStatus","donFilterCategory","donFilterType"].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener(id === "donSearch" ? "input" : "change", renderDonations);
  });

  document.getElementById("blitzLeadId").onchange = e => {
    const l = state.leads.find(x => x.id === e.target.value);
    if (!l) return;
    document.getElementById("blitzCompany").value = l.company || "";
    document.getElementById("blitzContactName").value = l.contactName || "";
    document.getElementById("blitzLocation").value = l.address || "";
  };
  document.getElementById("orderLeadId").onchange = e => {
    const l = state.leads.find(x => x.id === e.target.value);
    if (l) document.getElementById("orderCompany").value = l.company || "";
  };

  // CRM controls
  ["crmSearch","crmFilterStatus","crmFilterCategory","crmFilterPriority"].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener(id === "crmSearch" ? "input" : "change", () => { state.crmPage = 1; renderCrm(); });
  });
  document.getElementById("crmPrevPage").onclick = () => { state.crmPage--; renderCrm(); };
  document.getElementById("crmNextPage").onclick = () => { state.crmPage++; renderCrm(); };
  document.getElementById("crmSelectAll").onchange = e => {
    const pageLeads = getFilteredLeads().slice((state.crmPage - 1) * state.crmPageSize, state.crmPage * state.crmPageSize);
    pageLeads.forEach(l => e.target.checked ? state.selectedLeadIds.add(l.id) : state.selectedLeadIds.delete(l.id));
    renderCrm();
  };
  document.getElementById("btnBulkClear").onclick = () => { state.selectedLeadIds.clear(); renderCrm(); };
  document.getElementById("btnBulkEnroll").onclick = async () => {
    const seqId = document.getElementById("bulkSequenceSelect").value;
    if (!seqId) return;
    for (const id of state.selectedLeadIds) {
      const l = state.leads.find(x => x.id === id);
      if (l && l.status !== "Do Not Contact") {
        l.sequenceId = seqId;
        l.sequenceStep = 0;
        l.nextTouchDate = todayStr();
        l.status = "In Sequence";
        await store.put("leads", l);
      }
    }
    state.selectedLeadIds.clear();
    toast("Selected leads enrolled in sequence!", "success");
    await refreshData();
  };
  document.getElementById("btnBulkStatus").onclick = async () => {
    const st = document.getElementById("bulkStatusSelect").value;
    if (!st) return;
    for (const id of state.selectedLeadIds) {
      const l = state.leads.find(x => x.id === id);
      if (l) { l.status = st; await store.put("leads", l); }
    }
    state.selectedLeadIds.clear();
    toast(`Updated status to ${st}`, "success");
    await refreshData();
  };
  document.getElementById("btnBulkDelete").onclick = async () => {
    if (!confirm(`Delete ${state.selectedLeadIds.size} selected leads?`)) return;
    for (const id of state.selectedLeadIds) await store.delete("leads", id);
    state.selectedLeadIds.clear();
    toast("Selected leads deleted", "info");
    await refreshData();
  };

  // CSV
  document.getElementById("btnImportCsv").onclick = openCsvModal;
  document.getElementById("btnExportCsv").onclick = exportLeadsCsv;
  document.getElementById("csvFileInput").onchange = e => handleCsvFile(e.target.files[0]);
  document.getElementById("btnRunCsvImport").onclick = runCsvImport;

  // Queue
  document.getElementById("queueFilter").onchange = renderQueue;

  // Sequences
  document.getElementById("btnNewSequence").onclick = async () => {
    const seq = {
      id: makeId("seq"),
      name: "New Sequence",
      category: "General",
      description: "Custom outreach sequence",
      steps: [{ dayOffset: 0, subject: "Quick note for {{Company}}", body: "Hi {{FirstName}},\n\n" }]
    };
    await store.put("sequences", seq);
    state.activeSequenceId = seq.id;
    await refreshData();
  };

  // Calendar nav
  document.getElementById("calPrevBtn").onclick = () => {
    state.calMonth--;
    if (state.calMonth < 0) { state.calMonth = 11; state.calYear--; }
    renderCalendar();
  };
  document.getElementById("calNextBtn").onclick = () => {
    state.calMonth++;
    if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; }
    renderCalendar();
  };
  document.getElementById("calTodayBtn").onclick = () => {
    const now = new Date();
    state.calYear = now.getFullYear();
    state.calMonth = now.getMonth();
    renderCalendar();
  };

  // Settings & backups
  document.getElementById("settingsForm").onsubmit = async e => {
    e.preventDefault();
    const updated = {
      ...state.settings,
      storeName: document.getElementById("setStoreName").value.trim(),
      senderName: document.getElementById("setSenderName").value.trim(),
      senderTitle: document.getElementById("setSenderTitle").value.trim(),
      senderEmail: document.getElementById("setSenderEmail").value.trim(),
      cateringUrl: document.getElementById("setCateringUrl").value.trim(),
      annualGoal: Number(document.getElementById("setAnnualGoal").value || 600000),
      goalYear: Number(document.getElementById("setGoalYear").value || 2027),
      dailyEmailTarget: Number(document.getElementById("setDailyTarget").value || 15),
      monthlyDonationBudget: Number(document.getElementById("setDonationBudget").value || 1500),
      operatorEmail: document.getElementById("setOperatorEmail").value.trim(),
      baselineSales2026: Number(document.getElementById("setBaselineSales").value || 378513),
      baselineTx2026: Number(document.getElementById("setBaselineTx").value || 2581),
      totalStoreSalesEstimate: Number(document.getElementById("setTotalStoreSales").value || 9500000),
      tradeAreaMapEmbedUrl: document.getElementById("setMapEmbedUrl").value.trim() || DEFAULT_SETTINGS.tradeAreaMapEmbedUrl,
      geminiApiKey: document.getElementById("setGeminiKey").value.trim(),
      geminiModel: document.getElementById("setGeminiModel").value || "gemini-3-flash-preview"
    };
    await store.saveSettings(updated);
    toast("Settings saved!", "success");
    await refreshData();
  };

  document.getElementById("btnExportBackup").onclick = async () => {
    const data = await store.exportAll();
    downloadFile(`peacehaven-hub-backup-${todayStr()}.json`, JSON.stringify(data, null, 2), "application/json");
    toast("JSON backup downloaded!", "success");
  };
  document.getElementById("btnImportBackup").onclick = () => document.getElementById("backupFileInput").click();
  document.getElementById("backupFileInput").onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      await store.importAll(parsed);
      toast("Backup restored successfully!", "success");
      await refreshData();
    } catch (err) {
      toast("Could not restore backup: " + err.message, "error");
    }
  };
  document.getElementById("btnLoadDemo").onclick = async () => {
    await store.loadDemoData();
    toast("Sample data loaded!", "success");
    await refreshData();
  };
  document.getElementById("btnClearDemo").onclick = async () => {
    await store.clearDemoData();
    toast("Sample data removed", "info");
    await refreshData();
  };

  // User Management
  document.getElementById("btnAddUser").onclick = () => openUserModal(null);

  document.getElementById("btnToggleUserPass").onclick = () => {
    const inp = document.getElementById("userPasswordInput");
    const btn = document.getElementById("btnToggleUserPass");
    const isPass = inp.type === "password";
    inp.type = isPass ? "text" : "password";
    btn.textContent = isPass ? "Hide" : "Show";
  };

  document.getElementById("userForm").onsubmit = async e => {
    e.preventDefault();
    const editId = document.getElementById("userEditId").value.trim();
    const payload = {
      name: document.getElementById("userNameInput").value.trim(),
      username: document.getElementById("userUsernameInput").value.trim().toLowerCase(),
      email: document.getElementById("userEmailInput").value.trim(),
      role: document.getElementById("userRoleInput").value,
      active: document.getElementById("userActiveInput").checked,
      password: document.getElementById("userPasswordInput").value
    };

    try {
      if (store.mode === "remote") {
        const res = await fetch(editId ? `/api/users/${encodeURIComponent(editId)}` : "/api/users", {
          method: editId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not save user.");
      } else {
        const existing = editId ? state.users.find(u => u.id === editId) : null;
        const record = {
          id: editId || makeId("user"),
          name: payload.name,
          username: payload.username,
          email: payload.email,
          role: payload.role,
          active: payload.active,
          hasPassword: Boolean(payload.password || existing?.hasPassword),
          lastLogin: existing?.lastLogin || null,
          createdAt: existing?.createdAt || new Date().toISOString()
        };
        await store.put("users", record);
      }
      document.getElementById("userModalOverlay").classList.remove("open");
      await loadUsers();
      renderUserManagement();
      toast(editId ? "User updated!" : "User added!", "success");
    } catch (err) {
      toast(err.message || "Failed to save user.", "error");
    }
  };

  document.getElementById("usersTableBody").onclick = async e => {
    const editBtn = e.target.closest("[data-user-edit]");
    if (editBtn) {
      const u = state.users.find(x => x.id === editBtn.dataset.userEdit);
      if (u) openUserModal(u);
      return;
    }

    const toggleBtn = e.target.closest("[data-user-toggle]");
    if (toggleBtn) {
      const u = state.users.find(x => x.id === toggleBtn.dataset.userToggle);
      if (!u) return;
      try {
        if (store.mode === "remote") {
          const res = await fetch(`/api/users/${encodeURIComponent(u.id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ active: u.active === false })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || "Could not update user.");
        } else {
          await store.put("users", { ...u, active: u.active === false });
        }
        await loadUsers();
        renderUserManagement();
        toast(u.active === false ? "User enabled." : "User disabled.", "info");
      } catch (err) {
        toast(err.message, "error");
      }
      return;
    }

    const delBtn = e.target.closest("[data-user-delete]");
    if (delBtn) {
      const u = state.users.find(x => x.id === delBtn.dataset.userDelete);
      if (!u || !confirm(`Delete user "${u.name}" (${u.username})?`)) return;
      try {
        if (store.mode === "remote") {
          const res = await fetch(`/api/users/${encodeURIComponent(u.id)}`, { method: "DELETE" });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || "Could not delete user.");
        } else {
          await store.delete("users", u.id);
        }
        await loadUsers();
        renderUserManagement();
        toast("User deleted.", "info");
      } catch (err) {
        toast(err.message, "error");
      }
    }
  };

  const logoutBtn = document.getElementById("btnLogout");
  if (logoutBtn) {
    logoutBtn.onclick = async () => {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
      window.location.reload();
    };
  }
}

function showLoginScreen() {
  return new Promise(resolve => {
    const overlay = document.getElementById("loginOverlay");
    const form = document.getElementById("loginForm");
    const errBox = document.getElementById("loginError");
    const passInput = document.getElementById("loginPassword");
    const toggleBtn = document.getElementById("btnToggleLoginPass");
    const submitBtn = document.getElementById("btnLoginSubmit");

    overlay.style.display = "flex";
    errBox.style.display = "none";

    toggleBtn.onclick = () => {
      const isPass = passInput.type === "password";
      passInput.type = isPass ? "text" : "password";
      toggleBtn.textContent = isPass ? "Hide" : "Show";
    };

    form.onsubmit = async e => {
      e.preventDefault();
      errBox.style.display = "none";
      submitBtn.disabled = true;
      submitBtn.textContent = "Signing in...";
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            identifier: document.getElementById("loginIdentifier").value.trim(),
            password: passInput.value,
            rememberMe: document.getElementById("loginRememberMe").checked
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Sign in failed.");
        state.currentUser = data.user;
        overlay.style.display = "none";
        resolve();
      } catch (err) {
        errBox.textContent = err.message || "Invalid username or password.";
        errBox.style.display = "block";
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Sign In";
      }
    };
  });
}

/* ================= BOOT ================= */
(async function boot() {
  try {
    let useRemoteDb = false;
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      try {
        const authRes = await fetch("/api/auth/me");
        if (authRes.ok) {
          const authInfo = await authRes.json();
          state.authRequired = Boolean(authInfo.authRequired);
          state.currentUser = authInfo.user || null;
          if (state.authRequired && !authInfo.authenticated) {
            await showLoginScreen();
          }
        }
      } catch {
        // Ignore if served from a static server without /api/auth/me
      }
      try {
        const cfgRes = await fetch("/api/config");
        if (cfgRes.ok) {
          const cfg = await cfgRes.json();
          state.serverAiReady = Boolean(cfg.serverAiReady);
          useRemoteDb = Boolean(cfg.dbReady);
          if (cfg.currentUser) state.currentUser = cfg.currentUser;
        }
      } catch {
        // Ignore if served from a static server without /api/config
      }
    }
    await store.init({ useRemote: useRemoteDb });
    try {
      if (window.innerWidth > 820 && localStorage.getItem("ph_sidebar_collapsed") === "1") {
        document.querySelector(".app-shell")?.classList.add("sidebar-collapsed");
      }
    } catch {}
    await loadUsers();
    renderSidebarUser();
    bindEvents();
    await refreshData();
  } catch (err) {
    console.error("Failed to initialize PeaceHaven Hub:", err);
    alert("Could not open local browser storage. Please open in Chrome or Edge.");
  }
})();
