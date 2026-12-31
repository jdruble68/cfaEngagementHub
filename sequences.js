/* PeaceHaven CFA Marketing Hub — Starter Sequences & Helpers */

const DEFAULT_SEQUENCES = [
  {
    id: "seq-cold-corp",
    name: "Cold Corporate Intro",
    category: "Corporate",
    description: "4-step outreach for local offices, banks, law firms, and businesses.",
    steps: [
      {
        dayOffset: 0,
        subject: "Quick catering idea for {{Company}}",
        body:
`Hi {{FirstName}},

I'm {{SenderName}}, {{SenderTitle}} at {{StoreName}}. I reach out to local teams around town to help make office lunches, client meetings, and appreciation events effortless.

Whether you need individually boxed lunches for a meeting or hot nugget trays for the whole crew, we can handle setup and delivery so you don't have to lift a finger.

If you ever want to take a peek at our menu or grab an easy quote, here's our link:
{{CateringLink}}

I'd love to drop by {{Company}} one morning with a quick menu packet (and maybe a treat!). Would next week work?

Warmly,
{{SenderName}}
{{SenderTitle}} | {{StoreName}}
{{SenderEmail}}`
      },
      {
        dayOffset: 4,
        subject: "Re: Quick catering idea for {{Company}}",
        body:
`Hi {{FirstName}},

Just floating this back to the top of your inbox in case you're planning any team lunches or meetings this month.

Most offices we serve start with a simple box-lunch drop-off or breakfast biscuit tray. We always arrive on time, labeled clearly, and ready to serve.

You can browse packages anytime at {{CateringLink}}, or just reply with a date and headcount and I'll handle the rest!

Best,
{{SenderName}}
{{StoreName}}`
      },
      {
        dayOffset: 9,
        subject: "Planning your next team lunch at {{Company}}?",
        body:
`Hi {{FirstName}},

Quick question — who on your team usually coordinates lunches, trainings, or employee appreciation days? If that's someone else at {{Company}}, I'd be grateful if you pointed me their way.

Whenever an event pops up, {{StoreName}} is ready to help you keep the team fed and happy.

Order or explore options here: {{CateringLink}}

Thanks so much!
{{SenderName}}
{{SenderTitle}} | {{StoreName}}`
      },
      {
        dayOffset: 18,
        subject: "I'll keep this short, {{FirstName}}",
        body:
`Hi {{FirstName}},

I know how busy things get, so I won't crowd your inbox. If {{Company}} ever needs easy, crowd-pleasing catering for a meeting, holiday party, or team celebration, please keep {{StoreName}} in mind.

Menu & online ordering: {{CateringLink}}

Just hit reply anytime I can help. Have a wonderful week!

{{SenderName}}
{{SenderTitle}} | {{StoreName}}`
      }
    ]
  },
  {
    id: "seq-post-blitz",
    name: "Post-Blitz Follow-Up",
    category: "General",
    description: "Warm 3-step follow-up triggered right after a drop-by blitz or tasting.",
    steps: [
      {
        dayOffset: 0,
        subject: "Great stopping by {{Company}} today!",
        body:
`Hi {{FirstName}},

It was so great meeting you (and dropping off some Chick-fil-A goodies!) at {{Company}} today!

As promised, here is our direct catering link so it's handy whenever your next meeting, training, or appreciation day rolls around:
{{CateringLink}}

If you have a date in mind or want help building a custom order for your group, just reply here — I'm happy to take care of everything personally.

My pleasure,
{{SenderName}}
{{SenderTitle}} | {{StoreName}}
{{SenderEmail}}`
      },
      {
        dayOffset: 5,
        subject: "Any upcoming events at {{Company}}?",
        body:
`Hi {{FirstName}},

Hope your week is going great! Following up on our visit last week — do you have any meetings, client lunches, or team celebrations coming up in the next month or two?

We'd love to be your go-to partner at {{StoreName}}. Even a quick headcount estimate helps me put together an easy quote for you.

Warmly,
{{SenderName}}
{{StoreName}}`
      },
      {
        dayOffset: 14,
        subject: "Here whenever {{Company}} needs catering",
        body:
`Hi {{FirstName}},

Just checking in one more time after my stop at {{Company}}. Keep my email handy for busy seasons, quarterly meetings, or whenever you want to treat your team.

Quick catering link: {{CateringLink}}

Wishing you and the whole crew a fantastic rest of the month!

{{SenderName}}
{{SenderTitle}} | {{StoreName}}`
      }
    ]
  },
  {
    id: "seq-reengage",
    name: "Re-Engage Past Customer",
    category: "General",
    description: "Bring back previous catering guests with a friendly check-in.",
    steps: [
      {
        dayOffset: 0,
        subject: "We miss serving {{Company}}!",
        body:
`Hi {{FirstName}},

It's been a little while since we last got to serve {{Company}}, so I wanted to reach out and say hello from all of us at {{StoreName}}!

We'd love to help make your next team lunch, breakfast meeting, or celebration effortless again. Ordering online is faster than ever:
{{CateringLink}}

Do you have anything coming up on the calendar where we can help?

Warmly,
{{SenderName}}
{{SenderTitle}} | {{StoreName}}`
      },
      {
        dayOffset: 7,
        subject: "Easy breakfast or lunch for {{Company}}",
        body:
`Hi {{FirstName}},

Just circling back in case your calendar has filled up with meetings lately! From hot Chicken Biscuit trays in the morning to boxed lunches and Mac & Cheese trays at noon, we can tailor an order to any budget.

Reply anytime with your date and I'll handle the details.

Best,
{{SenderName}}
{{StoreName}}`
      }
    ]
  },
  {
    id: "seq-school-church",
    name: "School & Church Outreach",
    category: "School",
    description: "Tailored for schools, nonprofits, churches, and youth sports groups.",
    steps: [
      {
        dayOffset: 0,
        subject: "Supporting {{Company}}'s upcoming events",
        body:
`Hi {{FirstName}},

I'm {{SenderName}}, {{SenderTitle}} at {{StoreName}}. Serving our local schools, churches, and community groups is one of our favorite parts of what we do!

Whether you're planning teacher appreciation, volunteer lunches, board meetings, or a big event, we'd love to make feeding your group simple and stress-free.

Take a look at our catering options here:
{{CateringLink}}

I'd love to connect for a quick 5-minute chat or stop by with a menu packet. What does your next few weeks look like?

Warmly,
{{SenderName}}
{{SenderTitle}} | {{StoreName}}`
      },
      {
        dayOffset: 6,
        subject: "Re: Supporting {{Company}}'s upcoming events",
        body:
`Hi {{FirstName}},

Checking back in as you plan the rest of the season at {{Company}}. We offer easy pickup and delivery options for groups of 10 to 500+, and I'm always happy to help build a plan around your budget.

Feel free to reply anytime with questions or dates!

Best,
{{SenderName}}
{{StoreName}}`
      }
    ]
  }
];

function renderMergeTags(template, lead, settings) {
  const safe = (v, fallback = "") => (v !== undefined && v !== null && String(v).trim() !== "" ? String(v) : fallback);
  const fullName = safe(lead?.contactName, "");
  const firstName = fullName ? fullName.split(/\s+/)[0] : "there";
  const map = {
    FirstName: firstName,
    FullName: fullName || "there",
    Company: safe(lead?.company, "your team"),
    Category: safe(lead?.category, "organization"),
    Email: safe(lead?.email, ""),
    SenderName: safe(settings?.senderName, "Dawn"),
    SenderTitle: safe(settings?.senderTitle, "Community Engagement Director"),
    SenderEmail: safe(settings?.senderEmail, "peacehavencfa@gmail.com"),
    StoreName: safe(settings?.storeName, "PeaceHaven CFA"),
    CateringLink: safe(settings?.cateringUrl, "https://www.chick-fil-a.com/catering")
  };
  return String(template || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) =>
    Object.prototype.hasOwnProperty.call(map, key) ? map[key] : `{{${key}}}`
  );
}

function buildGmailComposeUrl(to, subject, body) {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: to || "",
    su: subject || "",
    body: body || ""
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

function formatGCalDate(dateObj) {
  const pad = n => String(n).padStart(2, "0");
  return (
    dateObj.getUTCFullYear() +
    pad(dateObj.getUTCMonth() + 1) +
    pad(dateObj.getUTCDate()) +
    "T" +
    pad(dateObj.getUTCHours()) +
    pad(dateObj.getUTCMinutes()) +
    "00Z"
  );
}

function buildGoogleCalendarUrl(blitz) {
  const start = new Date(`${blitz.date}T${blitz.time || "09:30"}:00`);
  const end = new Date(start.getTime() + 45 * 60 * 1000);
  const title = `${blitz.type}: ${blitz.company || "Catering Visit"}`;
  const details = [
    blitz.contactName ? `Contact: ${blitz.contactName}` : "",
    blitz.outcome ? `Notes: ${blitz.outcome}` : "",
    blitz.samples ? `Samples: ${blitz.samples}` : "",
    "Created from PeaceHaven CFA Catering Growth Hub"
  ].filter(Boolean).join("\n");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${formatGCalDate(start)}/${formatGCalDate(end)}`,
    details,
    location: blitz.location || ""
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function buildIcsContent(blitz) {
  const start = new Date(`${blitz.date}T${blitz.time || "09:30"}:00`);
  const end = new Date(start.getTime() + 45 * 60 * 1000);
  const esc = s => String(s || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PeaceHaven CFA//Catering Growth Hub//EN",
    "BEGIN:VEVENT",
    `UID:${blitz.id}@peacehavencfa`,
    `DTSTAMP:${formatGCalDate(new Date())}`,
    `DTSTART:${formatGCalDate(start)}`,
    `DTEND:${formatGCalDate(end)}`,
    `SUMMARY:${esc(`${blitz.type}: ${blitz.company || "Catering Visit"}`)}`,
    `DESCRIPTION:${esc([blitz.contactName ? `Contact: ${blitz.contactName}` : "", blitz.outcome || "", blitz.samples ? `Samples: ${blitz.samples}` : ""].filter(Boolean).join("\n"))}`,
    `LOCATION:${esc(blitz.location || "")}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");
}
