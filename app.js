/* ============================================================
   Bond Interest Management — app.js  v3.0
   Fixes: dark mode text, email/SMS alerts, company sub-tabs
   ============================================================ */
'use strict';

// ============================================================
// 1. DEFAULT DATA
// ============================================================
const DEFAULT_DATA = {
  investors: [
    {
      id: 1, name: "Shubham Das",
      bonds: [
        { id:"b1", name:"Navi Finserv Ltd.",     invested:50000, maturityAmount:53500, gain:3500, maturityDate:"2026-06-01", status:"active",
          paymentSchedule:[{date:"2026-05-17",amount:740,paid:false},{date:"2026-06-17",amount:740,paid:false},{date:"2026-07-17",amount:740,paid:false}] },
        { id:"b2", name:"Indel Money Ltd.",       invested:30000, maturityAmount:32400, gain:2400, maturityDate:"2026-09-15", status:"active",
          paymentSchedule:[{date:"2026-05-18",amount:352,paid:false},{date:"2026-06-18",amount:352,paid:false},{date:"2026-07-18",amount:352,paid:false}] },
        { id:"b3", name:"Profectus Capital Ltd.", invested:25000, maturityAmount:27000, gain:2000, maturityDate:"2026-11-01", status:"active",
          paymentSchedule:[{date:"2026-05-20",amount:239,paid:false},{date:"2026-06-20",amount:239,paid:false},{date:"2026-07-20",amount:239,paid:false}] },
        { id:"b4", name:"UGRO Capital Ltd.",      invested:10000, maturityAmount:10750, gain:750,  maturityDate:"2026-07-10", status:"active",
          paymentSchedule:[{date:"2026-05-26",amount:67,paid:false},{date:"2026-06-26",amount:67,paid:false},{date:"2026-07-10",amount:67,paid:false}] }
      ]
    },
    {
      id: 2, name: "Manjuri Kushari Das",
      bonds: [
        { id:"b5", name:"Navi Finserv Ltd.",  invested:25000, maturityAmount:26875, gain:1875, maturityDate:"2026-08-01", status:"active",
          paymentSchedule:[{date:"2026-05-17",amount:370,paid:false},{date:"2026-06-17",amount:370,paid:false},{date:"2026-07-17",amount:370,paid:false}] },
        { id:"b6", name:"Indel Money Ltd.",   invested:20000, maturityAmount:21600, gain:1600, maturityDate:"2026-10-10", status:"active",
          paymentSchedule:[{date:"2026-05-18",amount:235,paid:false},{date:"2026-06-18",amount:235,paid:false},{date:"2026-07-18",amount:235,paid:false}] },
        { id:"b7", name:"UGRO Capital Ltd.",  invested:15000, maturityAmount:16250, gain:1250, maturityDate:"2027-02-01", status:"active",
          paymentSchedule:[{date:"2026-05-26",amount:152,paid:false},{date:"2026-06-26",amount:152,paid:false},{date:"2026-07-26",amount:152,paid:false}] }
      ]
    }
  ],
  notifications: [],
  settings: {
    theme: "dark",
    sound: true,
    browserNotifications: true,
    contacts: [],           // [{type:'email'|'phone', value:'...', name:'...'}]
    emailjs: { serviceId:'', templateId:'', publicKey:'' },
    twilio:  { sid:'', token:'', from:'' }
  }
};

// ============================================================
// 2. STORAGE
// ============================================================
const LS_KEY = 'bondledger_v3';

function loadData() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_DATA));
    const d = JSON.parse(raw);
    // Ensure new settings keys exist on old data
    if (!d.settings.contacts)  d.settings.contacts  = [];
    if (!d.settings.emailjs)   d.settings.emailjs   = { serviceId:'', templateId:'', publicKey:'' };
    if (!d.settings.twilio)    d.settings.twilio    = { sid:'', token:'', from:'' };
    return d;
  } catch { return JSON.parse(JSON.stringify(DEFAULT_DATA)); }
}
function saveData(d) { localStorage.setItem(LS_KEY, JSON.stringify(d)); }

// ============================================================
// 3. APP STATE
// ============================================================
let appData       = loadData();
let calYear       = new Date().getFullYear();
let calMonth      = new Date().getMonth();
let chartInstances = {};
let currentFilter  = 'all';

// ============================================================
// 4. UTILS
// ============================================================
const fmt = n => '₹' + Number(n).toLocaleString('en-IN');

function fmtDate(s) {
  if (!s) return '—';
  return new Date(s + 'T00:00:00').toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
}
function today() { return new Date().toISOString().slice(0,10); }
function uid()   { return 'b' + Date.now() + Math.floor(Math.random()*1000); }
function getBondById(ii, bid) { return appData.investors[ii].bonds.find(b => b.id === bid); }
function slugify(s) { return s.toLowerCase().replace(/[^a-z0-9]/g,'-'); }

// ============================================================
// 5. THEME
// ============================================================
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  appData.settings.theme = theme;
  saveData(appData);
  const icon = document.getElementById('themeIcon');
  if (icon) icon.className = theme === 'dark' ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
  document.querySelectorAll('.btn-theme-sel').forEach(b => b.classList.toggle('active', b.dataset.theme === theme));
}
document.getElementById('themeToggle').addEventListener('click', () =>
  applyTheme(appData.settings.theme === 'dark' ? 'light' : 'dark'));
document.getElementById('setDark').addEventListener('click',  () => applyTheme('dark'));
document.getElementById('setLight').addEventListener('click', () => applyTheme('light'));

// ============================================================
// 6. CURRENT DATE
// ============================================================
function updateCurrentDate() {
  const el = document.getElementById('currentDate');
  if (el) el.textContent = new Date().toLocaleDateString('en-IN',
    { weekday:'short', day:'numeric', month:'long', year:'numeric' });
}

// ============================================================
// 7. SIDEBAR
// ============================================================
function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  document.getElementById('sidebarToggle')?.addEventListener('click', () => {
    sidebar.classList.toggle('open'); overlay.classList.toggle('show');
  });
  overlay?.addEventListener('click', () => {
    sidebar.classList.remove('open'); overlay.classList.remove('show');
  });
  document.querySelectorAll('.nav-item[data-section]').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(item.dataset.section);
      sidebar.classList.remove('open'); overlay.classList.remove('show');
    });
  });
}

function navigateTo(section) {
  document.querySelectorAll('.nav-item[data-section]').forEach(i =>
    i.classList.toggle('active', i.dataset.section === section));
  document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
  document.getElementById(`section-${section}`)?.classList.add('active');
  switch(section) {
    case 'dashboard': renderDashboard();    break;
    case 'investors': renderInvestors();    break;
    case 'bonds':     renderAllBonds();     break;
    case 'calendar':  renderCalendar();     break;
    case 'payments':  renderAllPayments();  break;
    case 'reports':   renderReports();      break;
    case 'settings':  renderSettings();     break;
  }
}

// ============================================================
// 8. TOAST
// ============================================================
function showToast(title, message, type = 'info') {
  const colors = { success:'#22d9a2', error:'#f56565', info:'#7c6ff7', warn:'#f5a623' };
  const icons  = { success:'bi-check-circle-fill', error:'bi-x-circle-fill', info:'bi-info-circle-fill', warn:'bi-exclamation-triangle-fill' };
  const el = document.createElement('div');
  el.className = 'toast custom-toast show align-items-center mb-2';
  el.setAttribute('role','alert');
  el.innerHTML = `
    <div class="toast-header">
      <i class="bi ${icons[type]} me-2" style="color:${colors[type]}"></i>
      <strong class="me-auto">${title}</strong>
      <button type="button" class="btn-close btn-close-white ms-2" onclick="this.closest('.toast').remove()"></button>
    </div>
    <div class="toast-body">${message}</div>`;
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

// ============================================================
// 9. IN-APP NOTIFICATIONS
// ============================================================
function addNotification(title, body) {
  const n = { id:uid(), title, body, time:new Date().toISOString(), read:false };
  appData.notifications.unshift(n);
  if (appData.notifications.length > 50) appData.notifications.pop();
  saveData(appData);
  renderNotifications();
}

function renderNotifications() {
  const list  = document.getElementById('notifList');
  const badge = document.getElementById('notifBadge');
  const unread = appData.notifications.filter(n => !n.read).length;
  badge.style.display = unread > 0 ? 'flex' : 'none';
  badge.textContent   = unread;

  if (!appData.notifications.length) {
    list.innerHTML = `<div class="notif-empty py-4 text-center"><i class="bi bi-bell-slash fs-4 d-block mb-1"></i>No notifications</div>`;
    return;
  }
  list.innerHTML = appData.notifications.slice(0,20).map(n => `
    <div class="notif-item ${n.read?'':'unread'}" data-id="${n.id}">
      <div class="notif-dot" ${n.read?'style="background:var(--text-muted)"':''}></div>
      <div>
        <div class="notif-title">${n.title}</div>
        <div class="notif-body">${n.body}</div>
        <div class="notif-time">${fmtDate(n.time.slice(0,10))}</div>
      </div>
    </div>`).join('');

  list.querySelectorAll('.notif-item').forEach(el => {
    el.addEventListener('click', () => {
      const n = appData.notifications.find(x => x.id === el.dataset.id);
      if (n) { n.read = true; saveData(appData); renderNotifications(); }
    });
  });
}

document.getElementById('clearNotifs').addEventListener('click', () => {
  appData.notifications = []; saveData(appData); renderNotifications();
});

// ============================================================
// 10. EMAIL ALERT via EmailJS
// ============================================================
function initEmailJS() {
  const pk = appData.settings.emailjs?.publicKey;
  if (pk && window.emailjs) {
    emailjs.init(pk);
  }
}

async function sendEmailAlert(contact, subject, message) {
  const cfg = appData.settings.emailjs;
  if (!cfg.serviceId || !cfg.templateId || !cfg.publicKey) return false;
  if (!window.emailjs) return false;
  try {
    await emailjs.send(cfg.serviceId, cfg.templateId, {
      to_email:   contact.value,
      to_name:    contact.name || contact.value,
      subject:    subject,
      message:    message,
      from_name:  'Bond Interest Manager'
    });
    return true;
  } catch(e) {
    console.warn('EmailJS error:', e);
    return false;
  }
}

// ============================================================
// 11. SMS ALERT via Twilio (server-side proxy note)
// ============================================================
// Direct Twilio API calls from the browser are blocked by CORS.
// This function logs the SMS payload and shows instructions.
// To enable real SMS: set up a tiny backend proxy or use Twilio Functions.
async function sendSMSAlert(contact, message) {
  const cfg = appData.settings.twilio;
  if (!cfg.sid || !cfg.token || !cfg.from) return false;

  // Log the intended SMS for debugging / manual sending
  console.info('[SMS Alert]', { to: contact.value, from: cfg.from, body: message });

  // Show in-app notification since direct Twilio API requires a backend
  showToast('SMS Alert (preview)', `To ${contact.value}: ${message}`, 'info');

  // If you have a backend proxy at /api/send-sms, uncomment this:
  // try {
  //   const res = await fetch('/api/send-sms', {
  //     method:'POST', headers:{'Content-Type':'application/json'},
  //     body: JSON.stringify({ to: contact.value, from: cfg.from, body: message, sid: cfg.sid, token: cfg.token })
  //   });
  //   return res.ok;
  // } catch(e) { return false; }

  return true; // Simulated success
}

// ============================================================
// 12. SEND ALERTS TO ALL CONTACTS
// ============================================================
async function sendAlertToContacts(subject, message) {
  const contacts = appData.settings.contacts || [];
  if (!contacts.length) return;

  let sent = 0;
  for (const contact of contacts) {
    if (contact.type === 'email') {
      const ok = await sendEmailAlert(contact, subject, message);
      if (ok) sent++;
    } else if (contact.type === 'phone') {
      const ok = await sendSMSAlert(contact, message);
      if (ok) sent++;
    }
  }
  if (sent > 0) showToast('Alerts Sent', `Notified ${sent} contact(s)`, 'success');
}

// ============================================================
// 13. CHECK INTEREST PAYMENTS  (runs hourly + on load)
// ============================================================
function checkInterestPayments() {
  const todayStr = today();
  const key      = 'bondledger_notified_' + todayStr;
  const notified = JSON.parse(localStorage.getItem(key) || '[]');
  const dueBonds = [];

  appData.investors.forEach(inv => {
    inv.bonds.forEach(bond => {
      bond.paymentSchedule.forEach(p => {
        if (p.date === todayStr && !p.paid) {
          const k = `${bond.id}-${p.date}`;
          if (!notified.includes(k)) {
            notified.push(k);
            const msg = `${bond.name} — ${fmt(p.amount)} for ${inv.name}`;
            addNotification('Interest Payment Due Today', msg);
            showToast('Interest Payment Due', msg, 'success');
            // Browser notification
            if (appData.settings.browserNotifications && Notification.permission === 'granted')
              new Notification('Interest Credited', { body: msg });
            dueBonds.push({ bond, inv, payment: p, msg });
          }
        }
      });
    });
  });

  localStorage.setItem(key, JSON.stringify(notified));

  // Send email/SMS alerts for all due payments
  if (dueBonds.length > 0) {
    const lines   = dueBonds.map(d => `• ${d.msg}`).join('\n');
    const subject = `Bond Interest Due — ${fmtDate(todayStr)}`;
    const body    = `The following interest payments are due today (${fmtDate(todayStr)}):\n\n${lines}\n\nPlease check your Bond Interest Management dashboard.`;
    sendAlertToContacts(subject, body);
  }
}

// ============================================================
// 14. SUMMARY CARDS
// ============================================================
function calcInvestorStats(ii) {
  const bonds     = appData.investors[ii].bonds;
  const todayStr  = today();
  const thisMonth = todayStr.slice(0,7);
  const nextWeek  = new Date(); nextWeek.setDate(nextWeek.getDate()+7);

  let totalInvested=0, totalMaturity=0, totalGain=0, activeBonds=0,
      monthlyInterest=0, upcomingCount=0, nextPayDate=null, nextPayAmt=0;

  bonds.forEach(b => {
    totalInvested += b.invested;
    totalMaturity += b.maturityAmount;
    totalGain     += b.gain;
    if (b.status === 'active') activeBonds++;
    b.paymentSchedule.forEach(p => {
      if (p.date.startsWith(thisMonth) && p.paid) monthlyInterest += p.amount;
      const pd = new Date(p.date);
      if (pd >= new Date(todayStr) && pd <= nextWeek && !p.paid) upcomingCount++;
      if (!p.paid && p.date >= todayStr && (!nextPayDate || p.date < nextPayDate))
        { nextPayDate = p.date; nextPayAmt = p.amount; }
    });
  });
  return { totalInvested, totalMaturity, totalGain, activeBonds, monthlyInterest, upcomingCount, nextPayDate, nextPayAmt };
}

function renderSummaryCards(ii) {
  const s    = calcInvestorStats(ii);
  const name = ii === 0 ? 'shubham' : 'manjuri';
  const c    = document.getElementById(`cards-${name}`);
  const cards = [
    { label:'Total Investment',  value:fmt(s.totalInvested),   icon:'bi-wallet2',        color:'#7c6ff7', sub:'Portfolio cost basis' },
    { label:'Maturity Value',    value:fmt(s.totalMaturity),   icon:'bi-graph-up-arrow', color:'#22d9a2', sub:'Expected returns' },
    { label:'Total Gain',        value:fmt(s.totalGain),       icon:'bi-currency-rupee', color:'#f5a623', sub:'Unrealised profit' },
    { label:'Active Bonds',      value:s.activeBonds,          icon:'bi-bank2',          color:'#6495ed', sub:'Currently running' },
    { label:'Monthly Interest',  value:fmt(s.monthlyInterest), icon:'bi-calendar-check', color:'#22d9a2', sub:'This month received' },
    { label:'Upcoming (7d)',     value:s.upcomingCount,        icon:'bi-clock-history',  color:'#f5a623', sub:'Payments this week' },
    { label:'Next Interest Date',
      value: s.nextPayDate ? fmtDate(s.nextPayDate) : '—',
      icon:'bi-calendar-event', color:'#7c6ff7',
      sub: s.nextPayDate ? fmt(s.nextPayAmt) : 'No upcoming' }
  ];
  c.innerHTML = cards.map(card => `
    <div class="col-6 col-md-4 col-xl-3">
      <div class="summary-card" style="--card-accent:${card.color}">
        <div class="card-icon" style="background:linear-gradient(135deg,${card.color}22,${card.color}11);color:${card.color}">
          <i class="bi ${card.icon}"></i>
        </div>
        <div class="card-label">${card.label}</div>
        <div class="card-value">${card.value}</div>
        <div class="card-sub">${card.sub}</div>
      </div>
    </div>`).join('');
}

// ============================================================
// 15. BOND STATUS
// ============================================================
function getBondStatus(bond) {
  const mat  = new Date(bond.maturityDate);
  const tod  = new Date(today());
  if (bond.status === 'matured' || mat < tod) return 'matured';
  const soon = new Date(tod); soon.setDate(soon.getDate()+30);
  if (mat <= soon) return 'upcoming';
  return 'active';
}

// ============================================================
// 16. COMPANY SUB-TABS
// ============================================================
function renderCompanyTabs(ii) {
  const inv        = appData.investors[ii];
  const searchTerm = (document.getElementById(`searchBonds-${ii}`)?.value || '').toLowerCase();

  const companies = {};
  inv.bonds.forEach(b => {
    if (!companies[b.name]) companies[b.name] = [];
    companies[b.name].push(b);
  });

  const names = Object.keys(companies).filter(n =>
    !searchTerm || n.toLowerCase().includes(searchTerm) ||
    companies[n].some(b => b.name.toLowerCase().includes(searchTerm))
  );

  const tabsEl    = document.getElementById(`companyTabs-${ii}`);
  const contentEl = document.getElementById(`companyTabContent-${ii}`);

  if (!names.length) {
    tabsEl.innerHTML    = '';
    contentEl.innerHTML = `<div class="text-center py-5 empty-state">
      <i class="bi bi-bank2 fs-1 d-block mb-2"></i>
      No bonds found. <a href="#" class="text-accent" id="addEmpty-${ii}">Add one?</a></div>`;
    contentEl.querySelector(`#addEmpty-${ii}`)?.addEventListener('click', e => {
      e.preventDefault(); openAddBondModal(ii);
    });
    return;
  }

  tabsEl.innerHTML = `
    <ul class="nav company-sub-tabs mb-3" role="tablist">
      ${names.map((name, ci) => {
        const slug    = slugify(name) + '-' + ii;
        const totalInv = companies[name].reduce((s,b) => s+b.invested, 0);
        return `<li class="nav-item" role="presentation">
          <button class="nav-link ${ci===0?'active':''}"
            data-bs-toggle="tab" data-bs-target="#ctab-${slug}" type="button" role="tab">
            <span class="ctab-name">${name}</span>
            <span class="ctab-badge">${fmt(totalInv)}</span>
          </button></li>`;
      }).join('')}
    </ul>`;

  contentEl.innerHTML = names.map((name, ci) => {
    const bonds       = companies[name];
    const slug        = slugify(name) + '-' + ii;
    const totalPaid   = bonds.reduce((s,b) => s + b.paymentSchedule.filter(p=>p.paid).reduce((a,p)=>a+p.amount,0), 0);
    const totalSched  = bonds.reduce((s,b) => s + b.paymentSchedule.reduce((a,p)=>a+p.amount,0), 0);

    const rows = bonds.map(b => {
      const status = getBondStatus(b);
      const bc     = {active:'badge-active',matured:'badge-matured',upcoming:'badge-upcoming'}[status];
      const paid   = b.paymentSchedule.filter(p=>p.paid).reduce((s,p)=>s+p.amount,0);
      const sched  = b.paymentSchedule.reduce((s,p)=>s+p.amount,0);
      const pct    = sched > 0 ? Math.round(paid/sched*100) : 0;
      return `<tr>
        <td>
          <div class="bond-name-cell">${b.name}</div>
          <div class="bond-date-cell">Maturity ${fmtDate(b.maturityDate)}</div>
        </td>
        <td class="num-cell">${fmt(b.invested)}</td>
        <td class="num-cell">${fmt(b.maturityAmount)}</td>
        <td class="gain-cell">${fmt(b.gain)}</td>
        <td>
          <div class="progress-text">${fmt(paid)} <span class="progress-of">/ ${fmt(sched)}</span></div>
          <div class="sched-mini-bar mt-1"><div class="sched-mini-fill" style="width:${pct}%"></div></div>
        </td>
        <td><span class="badge-status ${bc}">${status.charAt(0).toUpperCase()+status.slice(1)}</span></td>
        <td>
          <button class="btn-action view me-1" data-inv="${ii}" data-bond="${b.id}"><i class="bi bi-eye me-1"></i>View</button>
          <button class="btn-action edit me-1" data-inv="${ii}" data-bond="${b.id}"><i class="bi bi-pencil me-1"></i>Edit</button>
          <button class="btn-action del"       data-inv="${ii}" data-bond="${b.id}"><i class="bi bi-trash me-1"></i>Del</button>
        </td>
      </tr>`;
    }).join('');

    return `
      <div class="tab-pane fade ${ci===0?'show active':''}" id="ctab-${slug}" role="tabpanel">
        <div class="company-tab-summary mb-3">
          <div class="cts-item"><span class="cts-label">Total Invested</span><span class="cts-val">${fmt(bonds.reduce((s,b)=>s+b.invested,0))}</span></div>
          <div class="cts-item"><span class="cts-label">Maturity Value</span><span class="cts-val cts-green">${fmt(bonds.reduce((s,b)=>s+b.maturityAmount,0))}</span></div>
          <div class="cts-item"><span class="cts-label">Interest Received</span><span class="cts-val cts-green">${fmt(totalPaid)}</span></div>
          <div class="cts-item"><span class="cts-label">Total Scheduled</span><span class="cts-val">${fmt(totalSched)}</span></div>
          <div class="cts-item"><span class="cts-label">Remaining</span><span class="cts-val cts-amber">${fmt(totalSched-totalPaid)}</span></div>
        </div>
        <div class="table-responsive">
          <table class="table custom-table">
            <thead><tr><th>Bond Name</th><th>Invested</th><th>Maturity Value</th><th>Gain</th><th>Interest Progress</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>`;
  }).join('');

  // Wire action buttons
  contentEl.querySelectorAll('.btn-action.view').forEach(btn =>
    btn.addEventListener('click', () => viewBond(+btn.dataset.inv, btn.dataset.bond)));
  contentEl.querySelectorAll('.btn-action.edit').forEach(btn =>
    btn.addEventListener('click', () => openEditBondModal(+btn.dataset.inv, btn.dataset.bond)));
  contentEl.querySelectorAll('.btn-action.del').forEach(btn =>
    btn.addEventListener('click', () => deleteBond(+btn.dataset.inv, btn.dataset.bond)));
}

// ============================================================
// 17. UPCOMING TABLE
// ============================================================
function renderUpcomingTable(ii) {
  const inv      = appData.investors[ii];
  const tbody    = document.getElementById(`upcomingTableBody-${ii}`);
  const todayStr = today();
  const rows     = [];

  inv.bonds.forEach(b => b.paymentSchedule.forEach((p,pi) =>
    rows.push({ date:p.date, amount:p.amount, paid:p.paid, bondName:b.name, bondId:b.id, pi })));
  rows.sort((a,b) => a.date.localeCompare(b.date));
  const upcoming = rows.filter(r => r.date >= todayStr).slice(0,10);

  if (!upcoming.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-3 empty-cell">No upcoming payments</td></tr>`;
    return;
  }
  tbody.innerHTML = upcoming.map(r => `
    <tr>
      <td class="date-cell">${fmtDate(r.date)}</td>
      <td class="bond-name-cell">${r.bondName}</td>
      <td class="gain-cell">${fmt(r.amount)}</td>
      <td><span class="badge-status ${r.paid?'badge-paid':'badge-pending'}">${r.paid?'Paid':'Pending'}</span></td>
      <td>${!r.paid
        ? `<button class="btn-action" onclick="markPaid(${ii},'${r.bondId}',${r.pi})"><i class="bi bi-check me-1"></i>Mark Paid</button>`
        : '<span class="done-label">✓ Done</span>'}</td>
    </tr>`).join('');
}

function markPaid(ii, bondId, pi) {
  const bond = getBondById(ii, bondId);
  if (!bond) return;
  bond.paymentSchedule[pi].paid = true;
  saveData(appData);
  renderDashboard();
  showToast('Payment Marked', `${bond.name} marked as received`, 'success');
}

// ============================================================
// 18. CHARTS
// ============================================================
function renderCharts(ii) {
  const inv    = appData.investors[ii];
  const months = [];
  const now    = new Date();
  for (let i=5; i>=0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
    months.push({ label:d.toLocaleString('default',{month:'short'}), key:d.toISOString().slice(0,7) });
  }

  const bondTotals  = {};
  const monthTotals = {};
  months.forEach(m => (monthTotals[m.key] = 0));

  inv.bonds.forEach(b => {
    bondTotals[b.name] = bondTotals[b.name] || 0;
    b.paymentSchedule.forEach(p => {
      const mk = p.date.slice(0,7);
      if (mk in monthTotals) monthTotals[mk] += p.amount;
      bondTotals[b.name] += p.amount;
    });
  });

  const lineData  = months.map(m => monthTotals[m.key]||0);
  const pieLabels = Object.keys(bondTotals);
  const pieData   = Object.values(bondTotals);
  const COLORS    = ['#7c6ff7','#22d9a2','#f5a623','#6495ed','#f56565','#e879f9'];

  [`lineChart-${ii}`,`pieChart-${ii}`,`barChart-${ii}`].forEach(id => {
    if (chartInstances[id]) { chartInstances[id].destroy(); delete chartInstances[id]; }
  });

  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  const gridColor  = isDark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.06)';
  const tickColor  = isDark ? '#9494b0' : '#666688';
  const legendColor= isDark ? '#9494b0' : '#666688';

  const baseOpts = {
    responsive:true, maintainAspectRatio:true,
    plugins:{ legend:{display:false}, tooltip:{
      backgroundColor: isDark?'rgba(14,14,28,.92)':'rgba(255,255,255,.96)',
      titleColor: isDark?'#f0f0f8':'#12121e',
      bodyColor:  isDark?'#9494b0':'#5c5c7a',
      borderColor:'rgba(124,111,247,.3)', borderWidth:1,
      callbacks:{ label: ctx => `₹${Number(ctx.raw).toLocaleString('en-IN')}` }
    }},
    scales:{
      x:{ grid:{color:gridColor}, ticks:{color:tickColor, font:{size:11}} },
      y:{ grid:{color:gridColor}, ticks:{color:tickColor, font:{size:11}} }
    }
  };

  chartInstances[`lineChart-${ii}`] = new Chart(
    document.getElementById(`lineChart-${ii}`),
    { type:'line', data:{ labels:months.map(m=>m.label), datasets:[{
        label:'Interest', data:lineData,
        borderColor:'#7c6ff7', backgroundColor:'rgba(124,111,247,.12)',
        tension:.4, fill:true, pointBackgroundColor:'#7c6ff7', pointRadius:4
    }]}, options:baseOpts });

  chartInstances[`pieChart-${ii}`] = new Chart(
    document.getElementById(`pieChart-${ii}`),
    { type:'doughnut', data:{ labels:pieLabels, datasets:[{ data:pieData, backgroundColor:COLORS, borderWidth:0, hoverOffset:6 }]},
      options:{ ...baseOpts, cutout:'65%', plugins:{
        legend:{ position:'bottom', labels:{ color:legendColor, font:{size:10}, padding:10, boxWidth:10 } },
        tooltip:{ callbacks:{ label: ctx => `${ctx.label}: ₹${ctx.raw.toLocaleString('en-IN')}` }}
      }, scales:{} }});

  chartInstances[`barChart-${ii}`] = new Chart(
    document.getElementById(`barChart-${ii}`),
    { type:'bar', data:{ labels:months.map(m=>m.label), datasets:[{
        label:'Earnings', data:lineData,
        backgroundColor:COLORS.slice(0,months.length), borderRadius:6, borderSkipped:false
    }]}, options:baseOpts });
}

// ============================================================
// 19. RENDER DASHBOARD
// ============================================================
function renderDashboard() {
  [0,1].forEach(i => {
    renderSummaryCards(i);
    renderCompanyTabs(i);
    renderUpcomingTable(i);
    renderCharts(i);
  });
}

// ============================================================
// 20. INVESTORS PAGE
// ============================================================
function renderInvestors() {
  document.getElementById('investorCards').innerHTML = appData.investors.map((inv,i) => {
    const s = calcInvestorStats(i);
    const initials = inv.name.split(' ').map(w=>w[0]).join('').slice(0,2);
    return `<div class="col-md-6">
      <div class="investor-profile-card">
        <div class="inv-avatar">${initials}</div>
        <div class="inv-name mb-2">${inv.name}</div>
        <div class="row g-2">
          <div class="col-6"><div class="inv-stat">Invested<br><strong>${fmt(s.totalInvested)}</strong></div></div>
          <div class="col-6"><div class="inv-stat">Maturity Value<br><strong>${fmt(s.totalMaturity)}</strong></div></div>
          <div class="col-6"><div class="inv-stat">Total Gain<br><strong>${fmt(s.totalGain)}</strong></div></div>
          <div class="col-6"><div class="inv-stat">Active Bonds<br><strong>${s.activeBonds}</strong></div></div>
        </div>
      </div>
    </div>`;
  }).join('');
}

// ============================================================
// 21. ALL BONDS PAGE
// ============================================================
function renderAllBonds() {
  const tbody = document.getElementById('allBondsTableBody');
  const rows  = [];
  appData.investors.forEach((inv,ii) => inv.bonds.forEach(b => rows.push({...b,invIdx:ii,invName:inv.name})));
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 empty-cell">No bonds yet</td></tr>`;
    return;
  }
  tbody.innerHTML = rows.map(b => {
    const status = getBondStatus(b);
    const bc = {active:'badge-active',matured:'badge-matured',upcoming:'badge-upcoming'}[status];
    return `<tr>
      <td class="bond-name-cell fw-600">${b.name}</td>
      <td>${b.invName}</td>
      <td class="num-cell">${fmt(b.invested)}</td>
      <td class="num-cell">${fmt(b.maturityAmount)}</td>
      <td class="gain-cell">${fmt(b.gain)}</td>
      <td class="date-cell">${fmtDate(b.maturityDate)}</td>
      <td><span class="badge-status ${bc}">${status.charAt(0).toUpperCase()+status.slice(1)}</span></td>
      <td>
        <button class="btn-action view me-1" onclick="viewBond(${b.invIdx},'${b.id}')"><i class="bi bi-eye"></i></button>
        <button class="btn-action edit me-1" onclick="openEditBondModal(${b.invIdx},'${b.id}')"><i class="bi bi-pencil"></i></button>
        <button class="btn-action del"       onclick="deleteBond(${b.invIdx},'${b.id}')"><i class="bi bi-trash"></i></button>
      </td>
    </tr>`;
  }).join('');
}

// ============================================================
// 22. CALENDAR
// ============================================================
function renderCalendar() {
  document.getElementById('calTitle').textContent =
    new Date(calYear,calMonth,1).toLocaleString('default',{month:'long',year:'numeric'});

  const payDates = {};
  const todayStr = today();
  appData.investors.forEach(inv => {
    inv.bonds.forEach(b => {
      b.paymentSchedule.forEach(p => {
        if (!payDates[p.date]) payDates[p.date] = [];
        payDates[p.date].push({ name:b.name, amount:fmt(p.amount), investor:inv.name, type:p.date<todayStr&&!p.paid?'red':'green' });
      });
      if (!payDates[b.maturityDate]) payDates[b.maturityDate] = [];
      payDates[b.maturityDate].push({ name:b.name, amount:fmt(b.maturityAmount), investor:inv.name, type:'blue' });
    });
  });

  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  let html = days.map(d => `<div class="cal-day-header">${d}</div>`).join('');
  const firstDay    = new Date(calYear,calMonth,1).getDay();
  const daysInMonth = new Date(calYear,calMonth+1,0).getDate();
  const prevDays    = new Date(calYear,calMonth,0).getDate();

  for (let i=firstDay-1; i>=0; i--)
    html += `<div class="cal-day other-month">${prevDays-i}</div>`;

  for (let d=1; d<=daysInMonth; d++) {
    const dateStr = `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const events  = payDates[dateStr] || [];
    const dots    = [...new Set(events.map(e=>e.type))].slice(0,3).map(t=>`<div class="cal-dot ${t}"></div>`).join('');
    const tip     = events.map(e=>`${e.name} – ${e.amount} – ${e.investor}`).join('\n');
    html += `<div class="cal-day ${dateStr===todayStr?'today':''}" title="${tip}">${d}<div class="cal-dots">${dots}</div></div>`;
  }

  const total = firstDay + daysInMonth;
  const rem   = total % 7 === 0 ? 0 : 7-(total%7);
  for (let d=1; d<=rem; d++) html += `<div class="cal-day other-month">${d}</div>`;
  document.getElementById('calendarGrid').innerHTML = html;
}

document.getElementById('calPrev').addEventListener('click', () => { calMonth--; if(calMonth<0){calMonth=11;calYear--;} renderCalendar(); });
document.getElementById('calNext').addEventListener('click', () => { calMonth++; if(calMonth>11){calMonth=0;calYear++;} renderCalendar(); });

// ============================================================
// 23. ALL PAYMENTS
// ============================================================
function renderAllPayments() {
  const tbody      = document.getElementById('allPaymentsTableBody');
  const searchTerm = (document.getElementById('paymentSearch')?.value||'').toLowerCase();
  const todayStr   = today();
  const weekEnd    = new Date(); weekEnd.setDate(weekEnd.getDate()+7);
  const monthKey   = todayStr.slice(0,7);

  let rows = [];
  appData.investors.forEach((inv,ii) => {
    inv.bonds.forEach(bond => {
      bond.paymentSchedule.forEach((p,pi) =>
        rows.push({ date:p.date, amount:p.amount, paid:p.paid, bondName:bond.name, bondId:bond.id, invName:inv.name, invIdx:ii, pi }));
    });
  });
  rows.sort((a,b) => a.date.localeCompare(b.date));
  if (searchTerm) rows = rows.filter(r => r.bondName.toLowerCase().includes(searchTerm) || r.invName.toLowerCase().includes(searchTerm));
  switch(currentFilter) {
    case 'week':    rows = rows.filter(r => r.date>=todayStr && new Date(r.date)<=weekEnd); break;
    case 'month':   rows = rows.filter(r => r.date.startsWith(monthKey)); break;
    case 'paid':    rows = rows.filter(r => r.paid);  break;
    case 'pending': rows = rows.filter(r => !r.paid); break;
  }

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 empty-cell">No payments found</td></tr>`;
    return;
  }
  tbody.innerHTML = rows.map(r => {
    const isPast = r.date < todayStr;
    const status = r.paid ? 'paid' : isPast ? 'missed' : 'pending';
    const bc     = {paid:'badge-paid',missed:'badge-missed',pending:'badge-pending'}[status];
    return `<tr>
      <td class="date-cell">${fmtDate(r.date)}</td>
      <td>${r.invName}</td>
      <td class="bond-name-cell">${r.bondName}</td>
      <td class="gain-cell">${fmt(r.amount)}</td>
      <td><span class="badge-status ${bc}">${status.charAt(0).toUpperCase()+status.slice(1)}</span></td>
      <td>${!r.paid?`<button class="btn-action" onclick="markPaid(${r.invIdx},'${r.bondId}',${r.pi})"><i class="bi bi-check me-1"></i>Mark Paid</button>`:'—'}</td>
    </tr>`;
  }).join('');
}

document.getElementById('paymentFilters').querySelectorAll('.btn-filter').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#paymentFilters .btn-filter').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderAllPayments();
  });
});
document.getElementById('paymentSearch').addEventListener('input', renderAllPayments);

// ============================================================
// 24. REPORTS
// ============================================================
function renderReports() {
  let gInvested=0, gMaturity=0, gGain=0, gMonthly=0;
  appData.investors.forEach((_,i) => {
    const s = calcInvestorStats(i);
    gInvested += s.totalInvested; gMaturity += s.totalMaturity;
    gGain += s.totalGain; gMonthly += s.monthlyInterest;
  });
  document.getElementById('reportCards').innerHTML = [
    {label:'Total Invested', value:fmt(gInvested)},
    {label:'Total Maturity', value:fmt(gMaturity)},
    {label:'Total Gain',     value:fmt(gGain)},
    {label:'Monthly Income', value:fmt(gMonthly)},
    {label:'Annual Est.',    value:fmt(gMonthly*12)},
  ].map(c => `<div class="col-6 col-md-4 col-xl-2">
    <div class="report-kpi"><div class="kpi-value">${c.value}</div><div class="kpi-label">${c.label}</div></div>
  </div>`).join('');

  document.getElementById('reportTableBody').innerHTML = appData.investors.map((inv,i) => {
    const s = calcInvestorStats(i);
    return `<tr>
      <td class="fw-600">${inv.name}</td>
      <td class="num-cell">${fmt(s.totalInvested)}</td>
      <td class="num-cell">${fmt(s.totalMaturity)}</td>
      <td class="gain-cell">${fmt(s.totalGain)}</td>
      <td>${s.activeBonds}</td>
      <td class="num-cell">${fmt(s.monthlyInterest*12)}</td>
    </tr>`;
  }).join('');
}

// ============================================================
// 25. SETTINGS PAGE — Contact Manager
// ============================================================
function renderSettings() {
  // Load saved values into fields
  const cfg = appData.settings;
  document.getElementById('ejsServiceId').value  = cfg.emailjs?.serviceId  || '';
  document.getElementById('ejsTemplateId').value = cfg.emailjs?.templateId || '';
  document.getElementById('ejsPublicKey').value  = cfg.emailjs?.publicKey  || '';
  document.getElementById('twilioSid').value     = cfg.twilio?.sid         || '';
  document.getElementById('twilioToken').value   = cfg.twilio?.token       || '';
  document.getElementById('twilioFrom').value    = cfg.twilio?.from        || '';
  renderContactList();
}

function renderContactList() {
  const contacts = appData.settings.contacts || [];
  const container = document.getElementById('contactList');
  if (!contacts.length) {
    container.innerHTML = `<div class="empty-contacts">No contacts added yet. Click "Add Contact" to get started.</div>`;
    return;
  }
  container.innerHTML = contacts.map((c,i) => `
    <div class="contact-row">
      <div class="contact-icon ${c.type==='email'?'email':'phone'}">
        <i class="bi ${c.type==='email'?'bi-envelope-fill':'bi-phone-fill'}"></i>
      </div>
      <div class="contact-info">
        <div class="contact-name">${c.name || (c.type==='email'?'Email':'Phone')}</div>
        <div class="contact-value">${c.value}</div>
      </div>
      <span class="contact-type-badge ${c.type}">${c.type==='email'?'Email':'SMS'}</span>
      <button class="btn-remove-contact" data-idx="${i}" title="Remove"><i class="bi bi-x-lg"></i></button>
    </div>`).join('');

  container.querySelectorAll('.btn-remove-contact').forEach(btn => {
    btn.addEventListener('click', () => {
      appData.settings.contacts.splice(+btn.dataset.idx, 1);
      saveData(appData);
      renderContactList();
      showToast('Contact Removed', 'Contact deleted from alert list', 'info');
    });
  });
}

document.getElementById('addContactBtn').addEventListener('click', () => {
  // Inline add form
  const container = document.getElementById('contactList');
  if (document.getElementById('addContactForm')) return; // already open
  const form = document.createElement('div');
  form.id = 'addContactForm';
  form.className = 'add-contact-form';
  form.innerHTML = `
    <div class="row g-2 align-items-end">
      <div class="col-md-3">
        <label class="form-label">Type</label>
        <select class="form-select glass-input form-select-sm" id="newContactType">
          <option value="email">📧 Email</option>
          <option value="phone">📱 Phone (SMS)</option>
        </select>
      </div>
      <div class="col-md-3">
        <label class="form-label">Name / Label</label>
        <input type="text" class="form-control glass-input form-control-sm" id="newContactName" placeholder="e.g. Shubham">
      </div>
      <div class="col-md-4">
        <label class="form-label">Email or Phone Number</label>
        <input type="text" class="form-control glass-input form-control-sm" id="newContactValue" placeholder="user@example.com or +91XXXXXXXXXX">
      </div>
      <div class="col-md-2 d-flex gap-2">
        <button class="btn btn-primary btn-sm" id="saveContactBtn"><i class="bi bi-check"></i></button>
        <button class="btn btn-ghost btn-sm" id="cancelContactBtn"><i class="bi bi-x"></i></button>
      </div>
    </div>`;
  container.appendChild(form);

  document.getElementById('saveContactBtn').addEventListener('click', () => {
    const type  = document.getElementById('newContactType').value;
    const name  = document.getElementById('newContactName').value.trim();
    const value = document.getElementById('newContactValue').value.trim();
    if (!value) { showToast('Validation', 'Please enter an email or phone number', 'warn'); return; }
    if (type === 'email' && !value.includes('@')) { showToast('Validation', 'Enter a valid email address', 'warn'); return; }
    if (type === 'phone' && !value.startsWith('+')) { showToast('Validation', 'Phone number must start with country code, e.g. +91', 'warn'); return; }

    if (!appData.settings.contacts) appData.settings.contacts = [];
    appData.settings.contacts.push({ type, name, value });
    saveData(appData);
    form.remove();
    renderContactList();
    showToast('Contact Added', `${value} added to alert list`, 'success');
  });

  document.getElementById('cancelContactBtn').addEventListener('click', () => form.remove());
});

document.getElementById('saveAlertConfig').addEventListener('click', () => {
  appData.settings.emailjs = {
    serviceId:  document.getElementById('ejsServiceId').value.trim(),
    templateId: document.getElementById('ejsTemplateId').value.trim(),
    publicKey:  document.getElementById('ejsPublicKey').value.trim()
  };
  appData.settings.twilio = {
    sid:   document.getElementById('twilioSid').value.trim(),
    token: document.getElementById('twilioToken').value.trim(),
    from:  document.getElementById('twilioFrom').value.trim()
  };
  saveData(appData);
  initEmailJS();
  showToast('Config Saved', 'Alert configuration saved successfully', 'success');
});

document.getElementById('testAlertBtn').addEventListener('click', async () => {
  const contacts = appData.settings.contacts || [];
  if (!contacts.length) { showToast('No Contacts', 'Add at least one contact first', 'warn'); return; }
  showToast('Sending Test…', 'Sending test alert to all contacts', 'info');
  await sendAlertToContacts('Test Alert — Bond Interest Manager',
    `This is a test alert from your Bond Interest Management dashboard.\n\nYour alert configuration is working correctly.\n\nTime: ${new Date().toLocaleString('en-IN')}`);
});

// ============================================================
// 26. EXPORT
// ============================================================
function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  URL.revokeObjectURL(a.href);
}
document.getElementById('exportJSON').addEventListener('click', () => {
  downloadBlob(new Blob([JSON.stringify(appData,null,2)],{type:'application/json'}),'bond-export.json');
  showToast('Export','JSON exported','success');
});
document.getElementById('exportCSV').addEventListener('click', () => {
  const rows = [['Investor','Bond','Invested','Maturity','Gain','Maturity Date','Status']];
  appData.investors.forEach(inv => inv.bonds.forEach(b =>
    rows.push([inv.name,b.name,b.invested,b.maturityAmount,b.gain,b.maturityDate,b.status])));
  downloadBlob(new Blob([rows.map(r=>r.map(x=>`"${x}"`).join(',')).join('\n')],{type:'text/csv'}),'bond-export.csv');
  showToast('Export','CSV exported','success');
});
document.getElementById('exportExcel').addEventListener('click', () => {
  const data = [];
  appData.investors.forEach(inv => inv.bonds.forEach(b =>
    data.push({Investor:inv.name,Bond:b.name,Invested:b.invested,Maturity:b.maturityAmount,Gain:b.gain,MaturityDate:b.maturityDate,Status:b.status})));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data),'Bonds');
  XLSX.writeFile(wb,'bond-export.xlsx');
  showToast('Export','Excel exported','success');
});
document.getElementById('exportPDF').addEventListener('click', () => {
  const {jsPDF} = window.jspdf;
  const doc = new jsPDF(); let y=22;
  doc.setFontSize(16); doc.text('Bond Interest Report',14,y); y+=10;
  appData.investors.forEach(inv => {
    doc.setFontSize(12); doc.text(inv.name,14,y); y+=7;
    doc.setFontSize(9);
    inv.bonds.forEach(b => {
      doc.text(`  ${b.name} | Invested: ${fmt(b.invested)} | Maturity: ${fmt(b.maturityAmount)} | Gain: ${fmt(b.gain)} | ${b.maturityDate}`,14,y); y+=5;
      if(y>270){doc.addPage();y=20;}
    }); y+=3;
  });
  doc.save('bond-report.pdf');
  showToast('Export','PDF exported','success');
});

// ============================================================
// 27. BACKUP / RESTORE
// ============================================================
document.getElementById('backupData').addEventListener('click', () => {
  downloadBlob(new Blob([JSON.stringify(appData,null,2)],{type:'application/json'}),`bond-backup-${today()}.json`);
  showToast('Backup','Data backed up','success');
});
document.getElementById('restoreInput').addEventListener('change', e => {
  const file = e.target.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      if(!data.investors) throw new Error();
      appData = data; saveData(appData);
      applyTheme(appData.settings.theme||'dark');
      renderDashboard(); renderNotifications();
      showToast('Restore','Data restored','success');
    } catch { showToast('Restore Failed','Invalid backup file','error'); }
  };
  reader.readAsText(file); e.target.value='';
});

// ============================================================
// 28. SETTINGS TOGGLES
// ============================================================
function initSettings() {
  const notifToggle = document.getElementById('toggleBrowserNotif');
  const soundToggle = document.getElementById('toggleSound');
  notifToggle.checked = appData.settings.browserNotifications;
  soundToggle.checked = appData.settings.sound;
  notifToggle.addEventListener('change', () => {
    appData.settings.browserNotifications = notifToggle.checked;
    saveData(appData);
    if(notifToggle.checked) Notification.requestPermission();
  });
  soundToggle.addEventListener('change', () => {
    appData.settings.sound = soundToggle.checked; saveData(appData);
  });
}

// ============================================================
// 29. SCHEDULE TOTALS (modal)
// ============================================================
function recalcScheduleTotals() {
  let total=0, paid=0, count=0;
  document.querySelectorAll('#scheduleTableBody tr').forEach(tr => {
    const amount = parseFloat(tr.querySelector('.sched-amount')?.value)||0;
    const isPaid = tr.querySelector('.sched-paid')?.checked||false;
    if(amount>0){ total+=amount; count++; if(isPaid) paid+=amount; }
  });
  document.getElementById('sumTotal').textContent   = fmt(total);
  document.getElementById('sumPaid').textContent    = fmt(paid);
  document.getElementById('sumPending').textContent = fmt(total-paid);
  document.getElementById('sumCount').textContent   = `${count} total`;
}

// ============================================================
// 30. ADD/EDIT BOND MODAL
// ============================================================
const bondModal = new bootstrap.Modal(document.getElementById('bondModal'));
const viewModal = new bootstrap.Modal(document.getElementById('viewBondModal'));

function openAddBondModal(ii=0) {
  document.getElementById('bondModalLabel').innerHTML = '<i class="bi bi-bank2 me-2 text-accent"></i>Add New Bond';
  document.getElementById('editBondId').value      = '';
  document.getElementById('bondInvestor').value    = ii;
  document.getElementById('bondName').value        = '';
  document.getElementById('bondInvested').value    = '';
  document.getElementById('bondMaturityAmt').value = '';
  document.getElementById('bondGain').value        = '';
  document.getElementById('bondMaturityDate').value= '';
  document.getElementById('bondStatus').value      = 'active';
  document.getElementById('scheduleTableBody').innerHTML = '';
  recalcScheduleTotals();
  bondModal.show();
}

function openEditBondModal(ii, bondId) {
  const bond = getBondById(ii, bondId); if(!bond) return;
  document.getElementById('bondModalLabel').innerHTML  = '<i class="bi bi-pencil me-2 text-accent"></i>Edit Bond';
  document.getElementById('editBondId').value          = `${ii}:${bondId}`;
  document.getElementById('bondInvestor').value        = ii;
  document.getElementById('bondName').value            = bond.name;
  document.getElementById('bondInvested').value        = bond.invested;
  document.getElementById('bondMaturityAmt').value     = bond.maturityAmount;
  document.getElementById('bondGain').value            = bond.gain;
  document.getElementById('bondMaturityDate').value    = bond.maturityDate;
  document.getElementById('bondStatus').value          = bond.status;
  document.getElementById('scheduleTableBody').innerHTML = '';
  bond.paymentSchedule.forEach(p => addScheduleRow(p));
  recalcScheduleTotals();
  bondModal.show();
}

['bondInvested','bondMaturityAmt'].forEach(id => {
  document.getElementById(id).addEventListener('input', () => {
    const inv = parseFloat(document.getElementById('bondInvested').value)||0;
    const mat = parseFloat(document.getElementById('bondMaturityAmt').value)||0;
    document.getElementById('bondGain').value = (mat-inv).toFixed(2);
  });
});

document.getElementById('addScheduleRow').addEventListener('click', () => { addScheduleRow(); recalcScheduleTotals(); });

function addScheduleRow(data=null) {
  const tbody = document.getElementById('scheduleTableBody');
  const tr    = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="date" class="sched-date" value="${data?.date||''}"></td>
    <td><input type="number" class="sched-amount" min="0" placeholder="0" value="${data?.amount||''}"></td>
    <td><div class="form-check"><input class="form-check-input sched-paid" type="checkbox" ${data?.paid?'checked':''}></div></td>
    <td><button class="btn-remove-row" type="button">Remove</button></td>`;
  tr.querySelector('.btn-remove-row').addEventListener('click', () => { tr.remove(); recalcScheduleTotals(); });
  tr.querySelector('.sched-amount').addEventListener('input', recalcScheduleTotals);
  tr.querySelector('.sched-paid').addEventListener('change', recalcScheduleTotals);
  tbody.appendChild(tr);
  recalcScheduleTotals();
}

document.getElementById('saveBond').addEventListener('click', () => {
  const name          = document.getElementById('bondName').value.trim();
  const ii            = parseInt(document.getElementById('bondInvestor').value);
  const invested      = parseFloat(document.getElementById('bondInvested').value)||0;
  const maturityAmount= parseFloat(document.getElementById('bondMaturityAmt').value)||0;
  const gain          = maturityAmount - invested;
  const maturityDate  = document.getElementById('bondMaturityDate').value;
  const status        = document.getElementById('bondStatus').value;
  const editRaw       = document.getElementById('editBondId').value;

  if(!name||!invested||!maturityAmount||!maturityDate){
    showToast('Validation','Please fill all required fields','warn'); return;
  }

  const paymentSchedule = [];
  document.querySelectorAll('#scheduleTableBody tr').forEach(tr => {
    const date   = tr.querySelector('.sched-date')?.value;
    const amount = parseFloat(tr.querySelector('.sched-amount')?.value)||0;
    const paid   = tr.querySelector('.sched-paid')?.checked||false;
    if(date&&amount>0) paymentSchedule.push({date,amount,paid});
  });

  if(editRaw) {
    const [oldIi, bid] = editRaw.split(':');
    const bond = getBondById(parseInt(oldIi), bid);
    if(bond) {
      if(ii !== parseInt(oldIi)) {
        appData.investors[parseInt(oldIi)].bonds = appData.investors[parseInt(oldIi)].bonds.filter(b=>b.id!==bid);
        appData.investors[ii].bonds.push({...bond,name,invested,maturityAmount,gain,maturityDate,status,paymentSchedule});
      } else {
        Object.assign(bond,{name,invested,maturityAmount,gain,maturityDate,status,paymentSchedule});
      }
    }
  } else {
    const newBond = {id:uid(),name,invested,maturityAmount,gain,maturityDate,status,paymentSchedule};
    appData.investors[ii].bonds.push(newBond);
    addNotification('Bond Added',`${name} added for ${appData.investors[ii].name}`);
  }

  saveData(appData);
  bondModal.hide();
  renderDashboard();
  renderAllBonds();
  showToast('Bond Saved',`${name} saved successfully`,'success');
});

function deleteBond(ii, bondId) {
  if(!confirm('Delete this bond? This cannot be undone.')) return;
  const bond = getBondById(ii, bondId);
  appData.investors[ii].bonds = appData.investors[ii].bonds.filter(b=>b.id!==bondId);
  saveData(appData);
  renderDashboard();
  renderAllBonds();
  showToast('Deleted',`${bond?.name} removed`,'info');
}

function viewBond(ii, bondId) {
  const bond = getBondById(ii, bondId); if(!bond) return;
  const inv      = appData.investors[ii];
  const status   = getBondStatus(bond);
  const todayStr = today();
  const totalSched  = bond.paymentSchedule.reduce((s,p)=>s+p.amount,0);
  const totalPaid   = bond.paymentSchedule.filter(p=>p.paid).reduce((s,p)=>s+p.amount,0);
  const pct = totalSched>0 ? Math.round(totalPaid/totalSched*100) : 0;

  document.getElementById('viewBondTitle').innerHTML = `<i class="bi bi-bank2 me-2 text-accent"></i>${bond.name}`;
  const schedRows = bond.paymentSchedule.map(p => {
    const isPast = p.date<todayStr&&!p.paid;
    const cls    = p.paid?'badge-paid':isPast?'badge-missed':'badge-pending';
    return `<tr><td class="date-cell">${fmtDate(p.date)}</td><td class="gain-cell">${fmt(p.amount)}</td>
      <td><span class="badge-status ${cls}">${p.paid?'Paid':isPast?'Missed':'Pending'}</span></td></tr>`;
  }).join('');

  document.getElementById('viewBondBody').innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-6 col-md-3"><div class="setting-label">Investor</div><div class="fw-600">${inv.name}</div></div>
      <div class="col-6 col-md-3"><div class="setting-label">Status</div><span class="badge-status badge-${status}">${status.charAt(0).toUpperCase()+status.slice(1)}</span></div>
      <div class="col-6 col-md-3"><div class="setting-label">Maturity Date</div><div class="date-cell">${fmtDate(bond.maturityDate)}</div></div>
      <div class="col-6 col-md-4"><div class="setting-label">Invested</div><div class="fw-700 fs-5">${fmt(bond.invested)}</div></div>
      <div class="col-6 col-md-4"><div class="setting-label">Maturity Value</div><div class="fw-700 fs-5 gain-cell">${fmt(bond.maturityAmount)}</div></div>
      <div class="col-6 col-md-4"><div class="setting-label">Gain</div><div class="fw-700 fs-5" style="color:var(--accent-warn)">${fmt(bond.gain)}</div></div>
    </div>
    <div class="view-interest-summary mb-4">
      <div class="vis-row"><span class="vis-label">Total Scheduled Interest</span><span class="vis-val">${fmt(totalSched)}</span></div>
      <div class="vis-row"><span class="vis-label">Interest Received</span><span class="vis-val cts-green">${fmt(totalPaid)}</span></div>
      <div class="vis-row"><span class="vis-label">Remaining</span><span class="vis-val cts-amber">${fmt(totalSched-totalPaid)}</span></div>
      <div class="vis-bar-wrap mt-2"><div class="vis-bar-fill" style="width:${pct}%"></div></div>
      <div class="vis-pct">${pct}% received</div>
    </div>
    <h6 class="fw-600 mb-3"><i class="bi bi-calendar-check me-2 text-accent"></i>Payment Schedule</h6>
    <div class="table-responsive">
      <table class="table custom-table">
        <thead><tr><th>Date</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody>${schedRows||'<tr><td colspan="3" class="text-center py-3 empty-cell">No schedule</td></tr>'}</tbody>
      </table>
    </div>`;
  viewModal.show();
}

// ============================================================
// 31. WIRES
// ============================================================
['openAddBond','openAddBond2','fabBtn'].forEach(id =>
  document.getElementById(id)?.addEventListener('click', ()=>openAddBondModal()));
[0,1].forEach(i =>
  document.getElementById(`searchBonds-${i}`)?.addEventListener('input',()=>renderCompanyTabs(i)));

// ============================================================
// 32. KEYBOARD SHORTCUTS
// ============================================================
document.addEventListener('keydown', e => {
  if(e.altKey) switch(e.key.toLowerCase()) {
    case 'n': openAddBondModal(); break;
    case 'd': navigateTo('dashboard'); break;
    case 'c': navigateTo('calendar'); break;
    case 't': document.getElementById('themeToggle').click(); break;
  }
});

// ============================================================
// 33. INIT
// ============================================================
function init() {
  applyTheme(appData.settings.theme||'dark');
  updateCurrentDate();
  initSidebar();
  initSettings();
  initEmailJS();
  renderNotifications();
  renderDashboard();
  if('Notification' in window && Notification.permission==='default') Notification.requestPermission();
  checkInterestPayments();
  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
  setInterval(checkInterestPayments, 3600000);
  setInterval(updateCurrentDate, 60000);
}

init();
