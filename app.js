// ---------- storage helpers ----------
const get = (k, d) => JSON.parse(localStorage.getItem(k)) ?? d;
const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const fmt = n => "\u20B9" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 });

const PLANS = [
  { id: "safe",     name: "Safe Saver",      rate: 6,  risk: "Low",    about: "Stable, FD-like growth for beginners." },
  { id: "balanced", name: "Balanced Growth", rate: 10, risk: "Medium", about: "Mix of debt and equity for steady growth." },
  { id: "equity",   name: "Equity Booster",  rate: 13, risk: "High",   about: "Share-market based, higher risk and reward." }
];

// ---------- common header and footer ----------
function renderLayout() {
  const user = get("pv_session", null);
  document.getElementById("site-header").innerHTML = `
    <header>
      <a href="index.html" class="brand">Pocket<span>Vest</span></a>
      <nav>
        <a href="index.html">Home</a><a href="about.html">About</a>
        <a href="plans.html">Plans</a><a href="calculator.html">Calculator</a>
        <a href="learn.html">Learn</a><a href="dashboard.html">Dashboard</a>
        <a href="${user ? '#' : 'login.html'}" id="auth-link">${user ? 'Logout' : 'Login'}</a>
      </nav>
    </header>`;
  document.getElementById("site-footer").innerHTML = `
    <footer><p>&copy; 2026 PocketVest. Educational demo project.</p></footer>`;
  const link = document.getElementById("auth-link");
  if (user) link.onclick = e => { e.preventDefault(); localStorage.removeItem("pv_session"); location.href = "index.html"; };
}

// ---------- password hashing ----------
async function hashText(t) {
  if (!window.crypto || !crypto.subtle) return btoa(t);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// ---------- register and login ----------
async function registerUser(e) {
  e.preventDefault();
  const f = e.target, msg = document.getElementById("msg");
  const name = f.name.value.trim(), email = f.email.value.trim().toLowerCase();
  if (f.password.value.length < 6) return msg.textContent = "Password must be at least 6 characters.";
  if (f.password.value !== f.confirm.value) return msg.textContent = "Passwords do not match.";
  const users = get("pv_users", []);
  if (users.some(u => u.email === email)) return msg.textContent = "This email is already registered.";
  users.push({ name, email, pass: await hashText(f.password.value), wallet: 10000, holdings: [] });
  set("pv_users", users);
  alert("Account created! You received a virtual wallet of \u20B910,000.");
  location.href = "login.html";
}

async function loginUser(e) {
  e.preventDefault();
  const f = e.target, msg = document.getElementById("msg");
  const email = f.email.value.trim().toLowerCase(), pass = await hashText(f.password.value);
  const user = get("pv_users", []).find(u => u.email === email && u.pass === pass);
  if (!user) return msg.textContent = "Invalid email or password.";
  set("pv_session", email);
  location.href = "dashboard.html";
}

// ---------- calculator ----------
function calculate() {
  const type = document.getElementById("type").value;
  const amt = +document.getElementById("amount").value;
  const rate = +document.getElementById("rate").value;
  const years = +document.getElementById("years").value;
  const out = document.getElementById("result");
  if (!(amt > 0 && rate > 0 && years > 0)) return out.textContent = "Please enter valid positive numbers.";
  let invested, total;
  if (type === "sip") {
    const i = rate / 12 / 100, n = years * 12;
    invested = amt * n;
    total = amt * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
  } else {
    invested = amt;
    total = amt * Math.pow(1 + rate / 100, years);
  }
  out.innerHTML = `Invested: ${fmt(invested)}<br>Estimated Returns: ${fmt(total - invested)}<br>Total Value: ${fmt(total)}`;
}

// ---------- dashboard ----------
function currentValue(h) {
  const plan = PLANS.find(p => p.id === h.plan);
  const days = (Date.now() - h.time) / 86400000;
  return h.amount * Math.pow(1 + plan.rate / 100, days / 365);
}

function loadDashboard() {
  const email = get("pv_session", null);
  if (!email) { location.href = "login.html"; return; }
  const users = get("pv_users", []), user = users.find(u => u.email === email);
  document.getElementById("welcome").textContent = "Welcome, " + user.name;
  document.getElementById("wallet").textContent = fmt(user.wallet);
  const sel = document.getElementById("plan");
  sel.innerHTML = PLANS.map(p => `<option value="${p.id}">${p.name} (${p.rate}% p.a.)</option>`).join("");
  const body = document.getElementById("holdings");
  body.innerHTML = user.holdings.length ? "" : "<tr><td colspan='5'>No investments yet.</td></tr>";
  user.holdings.forEach((h, i) => {
    const plan = PLANS.find(p => p.id === h.plan);
    body.innerHTML += `<tr><td>${plan.name}</td><td>${fmt(h.amount)}</td>
      <td>${fmt(currentValue(h))}</td><td>${plan.risk}</td>
      <td><button class="btn" onclick="withdraw(${i})">Withdraw</button></td></tr>`;
  });
}

function saveUser(user) {
  const users = get("pv_users", []);
  users[users.findIndex(u => u.email === user.email)] = user;
  set("pv_users", users);
  loadDashboard();
}
function activeUser() { return get("pv_users", []).find(u => u.email === get("pv_session", null)); }

function invest(e) {
  e.preventDefault();
  const user = activeUser(), amount = +document.getElementById("invAmount").value;
  const msg = document.getElementById("msg");
  if (!(amount >= 100)) return msg.textContent = "Minimum investment is \u20B9100.";
  if (amount > user.wallet) return msg.textContent = "Insufficient wallet balance.";
  msg.textContent = "";
  user.wallet -= amount;
  user.holdings.push({ plan: document.getElementById("plan").value, amount, time: Date.now() });
  saveUser(user);
}

function withdraw(i) {
  const user = activeUser();
  user.wallet += currentValue(user.holdings[i]);
  user.holdings.splice(i, 1);
  saveUser(user);
}
