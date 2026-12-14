// Matya Tech admin: "Questions" tab. Loaded by admin.html after its main script.
(function () {
  var navEl = document.getElementById("nav");
  var signoutBtn = document.getElementById("signout");
  var btn = document.createElement("button");
  btn.textContent = "Questions";
  btn.setAttribute("data-q", "1");
  navEl.insertBefore(btn, signoutBtn);
  btn.addEventListener("click", function () {
    navEl.querySelectorAll("button[data-v]").forEach(function (b) { b.classList.remove("on"); });
    btn.classList.add("on");
    viewQuestions();
  });
  navEl.addEventListener("click", function (e) {
    if (e.target.closest("button[data-v]")) btn.classList.remove("on");
  });

  var STATUS = [["new", "New"], ["planned", "Planned for next meeting"], ["asked", "Asked"], ["dismissed", "Dismissed"]];

  async function viewQuestions(filter) {
    filter = filter || "open";
    app.innerHTML = '<h1>Questions for management</h1><p class="sub">Questions members sent through their AI, with their permission, and the companies members look up most.</p>' +
      '<div class="panel"><h2>What members look up (last 90 days)</h2><div id="demand">Loading...</div></div>' +
      '<div class="panel"><h2>Questions</h2><div class="actions" style="margin-top:0"><label style="margin:0">Show</label><select id="qfilter" style="width:auto">' +
      '<option value="open"' + (filter === "open" ? " selected" : "") + '>Open (new and planned)</option>' +
      '<option value="all"' + (filter === "all" ? " selected" : "") + '>All</option></select></div><div id="qlist" style="margin-top:12px">Loading...</div><div id="m" class="msg"></div></div>';
    document.getElementById("qfilter").onchange = function () { viewQuestions(this.value); };

    if (!companiesCache.length) await loadCompanies();
    var covered = {};
    companiesCache.forEach(function (c) {
      covered[String(c.ticker).toLowerCase()] = c;
      covered[String(c.name).toLowerCase()] = c;
      if (c.name_he) covered[String(c.name_he).toLowerCase()] = c;
    });

    var d = await sb.rpc("mt_demand", { days: 90 });
    var rows = d.data || [];
    document.getElementById("demand").innerHTML = !rows.length ? '<p class="muted">No lookups yet.</p>' :
      "<table><tr><th>Company asked about</th><th>Members</th><th>Lookups</th><th>Last</th><th>In your coverage</th></tr>" +
      rows.map(function (r) {
        var c = covered[r.subject];
        return "<tr><td>" + esc(r.subject) + "</td><td>" + r.members + "</td><td>" + r.lookups + "</td><td>" + esc(String(r.last_at).slice(0, 10)) + "</td><td>" +
          (c ? '<span class="tag active">' + esc(c.ticker) + "</span>" : '<span class="tag private">Not yet</span>') + "</td></tr>";
      }).join("") + "</table>";

    var q = sb.from("mt_questions").select("*").order("created_at", { ascending: false }).limit(500);
    if (filter === "open") q = q.in("status", ["new", "planned"]);
    var res = await q;
    var list = res.data || [];
    var el = document.getElementById("qlist");
    if (!list.length) { el.innerHTML = '<p class="muted">No questions yet. When a member agrees, their AI sends a question here.</p>'; return; }

    var groups = {};
    var order = [];
    list.forEach(function (x) {
      var k = x.company_text;
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(x);
    });
    order.sort(function (a, b) { return groups[b].length - groups[a].length; });

    el.innerHTML = order.map(function (k, gi) {
      return '<div style="margin:18px 0 8px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h2 style="margin:0">' + esc(k) +
        ' <span class="muted" style="font-size:14px">(' + groups[k].length + ")</span></h2>" +
        '<button class="btn ghost small" data-agenda="' + gi + '">Copy as meeting agenda</button></div>' +
        "<table><tr><th>Question</th><th>Date</th><th>Status</th></tr>" +
        groups[k].map(function (x) {
          return "<tr><td>" + esc(x.question) + (x.why ? '<div class="hint">Why: ' + esc(x.why) + "</div>" : "") + "</td><td>" + esc(String(x.created_at).slice(0, 10)) +
            '</td><td><select data-q="' + x.id + '" style="width:auto">' +
            STATUS.map(function (s) { return '<option value="' + s[0] + '"' + (x.status === s[0] ? " selected" : "") + ">" + s[1] + "</option>"; }).join("") +
            "</select></td></tr>";
        }).join("") + "</table>";
    }).join("");

    el.querySelectorAll("select[data-q]").forEach(function (s) {
      s.onchange = async function () {
        var r = await sb.from("mt_questions").update({ status: s.value }).eq("id", s.getAttribute("data-q"));
        setMsg("m", r.error ? r.error.message : "Saved.", !!r.error);
      };
    });
    el.querySelectorAll("button[data-agenda]").forEach(function (b) {
      b.onclick = async function () {
        var k = order[Number(b.getAttribute("data-agenda"))];
        var items = groups[k].filter(function (x) { return x.status === "new" || x.status === "planned"; });
        var textOut = "Questions for " + k + " management\n\n" + items.map(function (x, i) { return (i + 1) + ". " + x.question; }).join("\n");
        try { await navigator.clipboard.writeText(textOut); b.textContent = "Copied"; }
        catch (e) { window.prompt("Copy the agenda", textOut); }
      };
    });
  }
})();

// Matya Tech admin: "Settings" tab.
(function () {
  var navEl = document.getElementById("nav");
  var signoutBtn = document.getElementById("signout");
  var sbtn = document.createElement("button");
  sbtn.textContent = "Settings";
  navEl.insertBefore(sbtn, signoutBtn);
  navEl.addEventListener("click", function (e) {
    if (e.target !== sbtn && e.target.closest("button")) sbtn.classList.remove("on");
  });
  sbtn.addEventListener("click", async function () {
    navEl.querySelectorAll("button").forEach(function (b) { b.classList.remove("on"); });
    sbtn.classList.add("on");
    var r = await sb.from("mt_settings").select("value").eq("key", "sec_user_agent").maybeSingle();
    app.innerHTML = '<h1>Settings</h1><div class="panel"><h2>SEC contact</h2>' +
      '<p class="sub">The SEC requires a name and a contact email on every automated request to its EDGAR data. Write your company name, a space, then your email.</p>' +
      '<label>SEC user agent</label><input id="s_sec" placeholder="Company name and contact email" value="' + esc(r.data ? r.data.value : "") + '">' +
      '<div class="actions"><button class="btn" id="s_save">Save</button></div><div id="m" class="msg"></div></div>';
    document.getElementById("s_save").onclick = async function () {
      var v = val("s_sec");
      if (v.indexOf("@") < 0) return setMsg("m", "Include a contact email.", true);
      var u = await sb.from("mt_settings").upsert({ key: "sec_user_agent", value: v, updated_at: new Date().toISOString() });
      setMsg("m", u.error ? u.error.message : "Saved.", !!u.error);
    };
  });
})();

// Matya Tech admin: "Library" tab (Buffett letters, case write-ups, Berkshire 13F portfolio).
(function () {
  var navEl = document.getElementById("nav");
  var signoutBtn = document.getElementById("signout");
  var lbtn = document.createElement("button");
  lbtn.textContent = "Library";
  navEl.insertBefore(lbtn, navEl.querySelector('button[data-v="members"]') || signoutBtn);
  navEl.addEventListener("click", function (e) {
    if (e.target !== lbtn && e.target.closest("button")) lbtn.classList.remove("on");
  });
  lbtn.addEventListener("click", function () {
    navEl.querySelectorAll("button").forEach(function (b) { b.classList.remove("on"); });
    lbtn.classList.add("on");
    viewLibrary();
  });

  function money(v) {
    v = Number(v) || 0;
    if (v >= 1e9) return "$" + (v / 1e9).toFixed(2) + "B";
    if (v >= 1e6) return "$" + (v / 1e6).toFixed(1) + "M";
    return "$" + Math.round(v).toLocaleString("en-US");
  }
  function n(v) { return Math.round(Number(v) || 0).toLocaleString("en-US"); }
  var CORPUS_NAMES = { buffett: "Buffett and Munger letters", buffett_cases: "Buffett case write-ups" };

  async function viewLibrary() {
    app.innerHTML = '<h1>Library</h1><p class="sub">What the connector knows about Buffett: his letters, our case write-ups, and Berkshire’s stock portfolio from SEC filings.</p>' +
      '<div class="panel"><h2>Buffett library</h2><div id="lib_stats">Loading...</div>' +
      '<div class="row" style="margin-top:12px"><div><label>Show</label><select id="lib_corpus"><option value="buffett_cases">Case write-ups</option><option value="buffett">Letters</option></select></div><div></div></div>' +
      '<div id="lib_docs" style="margin-top:12px"></div><div id="lib_view"></div></div>' +
      '<div class="panel"><h2>Berkshire portfolio (SEC 13F filings)</h2>' +
      '<div class="row"><div><label>Quarter</label><select id="pf_period"></select></div>' +
      '<div><label>View</label><select id="pf_mode"><option value="holdings">Holdings</option><option value="changes">Changes vs previous quarter</option></select></div>' +
      '<div><label>Stock history (name or CUSIP)</label><input id="pf_stock" placeholder="e.g. apple, coca cola, bank of amer"></div></div>' +
      '<div class="actions"><button class="btn" id="pf_go">Show</button><button class="btn ghost" id="pf_hist">Show stock history</button></div>' +
      '<div id="pf_out" style="margin-top:14px">Loading...</div>' +
      '<p class="hint">13F covers US-listed stocks managed by Berkshire and its investment managers, not its wholly owned businesses. Filings before 2013 were plain text and may have small gaps.</p></div>';

    var st = await sb.rpc("mt_admin_library_stats");
    document.getElementById("lib_stats").innerHTML = (st.data || []).map(function (s) {
      return '<div><b>' + esc(CORPUS_NAMES[s.corpus] || s.corpus) + ':</b> ' + s.documents + ' documents, ' + s.chunks + ' searchable passages' + (s.first_year ? ' (' + s.first_year + '–' + s.last_year + ')' : '') + '</div>';
    }).join("") || '<p class="muted">Nothing loaded.</p>';
    document.getElementById("lib_corpus").onchange = loadDocs;
    loadDocs();

    var pr = await sb.rpc("mt_admin_portfolio_periods");
    var periods = (pr.data || []).slice().reverse();
    document.getElementById("pf_period").innerHTML = periods.map(function (p) {
      return '<option value="' + p.period + '">' + p.period + ' (' + p.positions + ' positions, ' + money(p.total_value) + ')</option>';
    }).join("");
    document.getElementById("pf_go").onclick = showPortfolio;
    document.getElementById("pf_hist").onclick = showHistory;
    document.getElementById("pf_stock").onkeydown = function (e) { if (e.key === "Enter") showHistory(); };
    showPortfolio();
  }

  async function loadDocs() {
    var corpus = val("lib_corpus");
    var r = await sb.from("mt_documents").select("id,title,doc_year,visibility").eq("corpus", corpus).order("doc_year", { ascending: true });
    var docs = r.data || [];
    document.getElementById("lib_view").innerHTML = "";
    document.getElementById("lib_docs").innerHTML = !docs.length ? '<p class="muted">None.</p>' :
      '<div style="max-height:320px;overflow:auto"><table><tr><th>Year</th><th>Title</th><th>Visible to</th></tr>' +
      docs.map(function (d) { return '<tr class="click" data-doc="' + d.id + '"><td>' + esc(d.doc_year || "") + "</td><td>" + esc(d.title) + "</td><td>" + visTag(d.visibility) + "</td></tr>"; }).join("") +
      "</table></div>";
    document.querySelectorAll("#lib_docs tr[data-doc]").forEach(function (tr) {
      tr.onclick = async function () {
        var d = (await sb.from("mt_documents").select("title,text_content,source").eq("id", tr.getAttribute("data-doc")).single()).data;
        document.getElementById("lib_view").innerHTML = '<div style="margin-top:14px;border-top:1px solid var(--line);padding-top:14px"><h2>' + esc(d.title) + '</h2><p class="hint">' + esc(d.source || "") + '</p>' +
          '<div style="white-space:pre-wrap;max-height:480px;overflow:auto;background:var(--soft);padding:14px;border-radius:8px;font-size:14px">' + esc(d.text_content || "") + "</div>" +
          '<div class="actions"><button class="btn ghost small" id="lib_edit">Edit in Documents</button></div></div>';
        document.getElementById("lib_edit").onclick = function () { editDocument(tr.getAttribute("data-doc"), null); };
        document.getElementById("lib_view").scrollIntoView({ behavior: "smooth" });
      };
    });
  }

  async function showPortfolio() {
    var out = document.getElementById("pf_out");
    out.innerHTML = "Loading...";
    var p = val("pf_period") || null;
    if (val("pf_mode") === "changes") {
      var c = await sb.rpc("mt_admin_portfolio_changes", { p: p });
      var rows = c.data || [];
      if (!rows.length) { out.innerHTML = '<p class="muted">No changes.</p>'; return; }
      out.innerHTML = '<p><b>' + rows[0].prev_period + ' → ' + rows[0].period + '</b></p><table><tr><th>Company</th><th>Change</th><th>Shares before</th><th>Shares after</th><th>Value now</th></tr>' +
        rows.map(function (r) {
          var color = r.change === "new position" || r.change === "added" ? "var(--ok)" : "var(--bad)";
          return "<tr><td>" + esc(r.issuer) + '</td><td style="color:' + color + '">' + esc(r.change) + "</td><td>" + n(r.shares_before) + "</td><td>" + n(r.shares_after) + "</td><td>" + money(r.value_after) + "</td></tr>";
        }).join("") + "</table>";
      return;
    }
    var h = await sb.rpc("mt_admin_portfolio_holdings", { p: p, max_results: 100 });
    var hs = h.data || [];
    if (!hs.length) { out.innerHTML = '<p class="muted">No data.</p>'; return; }
    out.innerHTML = '<p><b>' + hs[0].period + '</b> – click a company for its full history</p><table><tr><th>#</th><th>Company</th><th>Shares</th><th>Value</th><th>% of portfolio</th></tr>' +
      hs.map(function (r) { return '<tr class="click" data-cusip="' + esc(r.cusip) + '"><td>' + r.rank + "</td><td>" + esc(r.issuer) + "</td><td>" + n(r.shares) + "</td><td>" + money(r.value_usd) + "</td><td>" + r.pct + "%</td></tr>"; }).join("") + "</table>";
    out.querySelectorAll("tr[data-cusip]").forEach(function (tr) {
      tr.onclick = function () { document.getElementById("pf_stock").value = tr.getAttribute("data-cusip"); showHistory(); };
    });
  }

  async function showHistory() {
    var q = val("pf_stock");
    var out = document.getElementById("pf_out");
    if (q.length < 2) { out.innerHTML = '<p class="msg err">Type a company name or CUSIP.</p>'; return; }
    out.innerHTML = "Loading...";
    var r = await sb.rpc("mt_admin_portfolio_history", { q: q });
    var rows = r.data || [];
    if (!rows.length) { out.innerHTML = '<p class="muted">No Berkshire position matches “' + esc(q) + '”. 13F names are abbreviated (e.g. “bank of amer”, “international business”).</p>'; return; }
    var groups = {}, order = [];
    rows.forEach(function (x) { if (!groups[x.cusip]) { groups[x.cusip] = []; order.push(x.cusip); } groups[x.cusip].push(x); });
    out.innerHTML = order.map(function (k) {
      var g = groups[k];
      return '<h2 style="margin-top:10px">' + esc(g[g.length - 1].issuer || g[0].issuer) + ' <span class="muted" style="font-size:13px">CUSIP ' + esc(k) + "</span></h2>" +
        '<div style="max-height:420px;overflow:auto"><table><tr><th>Quarter</th><th>Shares</th><th>Change</th><th>Value</th><th>% of portfolio</th></tr>' +
        g.map(function (x) {
          var ch = x.share_change == null ? "-" : (Number(x.share_change) > 0 ? "+" : "") + n(x.share_change);
          var color = x.share_change > 0 ? "var(--ok)" : x.share_change < 0 ? "var(--bad)" : "inherit";
          return "<tr><td>" + x.period + "</td><td>" + n(x.shares) + '</td><td style="color:' + color + '">' + ch + "</td><td>" + money(x.value_usd) + "</td><td>" + (x.pct || 0) + "%</td></tr>";
        }).join("") + "</table></div>";
    }).join("");
  }
})();

// Matya Tech admin: Library tab additions - Berkshire trades (Form 4) panel and the 10-K corpus option.
(function () {
  function money(v) {
    v = Number(v) || 0;
    if (v >= 1e9) return "$" + (v / 1e9).toFixed(2) + "B";
    if (v >= 1e6) return "$" + (v / 1e6).toFixed(1) + "M";
    return "$" + Math.round(v).toLocaleString("en-US");
  }
  function n(v) { return Math.round(Number(v) || 0).toLocaleString("en-US"); }
  function price(v) { return v == null ? "-" : "$" + Number(v).toFixed(2); }
  var CODES = { P: "Buy", S: "Sale", J: "Other", C: "Conversion", G: "Gift", M: "Option exercise", X: "Option exercise", D: "Disposition to issuer", F: "Tax withholding", A: "Grant" };

  function enhance() {
    var pf = document.getElementById("pf_out");
    if (!pf || document.getElementById("tr_panel")) return;
    var sel = document.getElementById("lib_corpus");
    if (sel && !sel.querySelector('option[value="berkshire_10k"]')) {
      var o = document.createElement("option");
      o.value = "berkshire_10k"; o.textContent = "Form 10-K annual reports";
      sel.appendChild(o);
    }
    var panel = document.createElement("div");
    panel.className = "panel"; panel.id = "tr_panel";
    panel.innerHTML = '<h2>Berkshire trades (SEC Form 4)</h2>' +
      '<p class="hint">Exact dates and prices of Berkshire’s purchases and sales, reported when it owns more than 10% of a company.</p>' +
      '<div class="row"><div><label>Company or ticker</label><input id="tr_q" placeholder="e.g. occidental, BAC, davita"></div><div></div></div>' +
      '<div class="actions"><button class="btn" id="tr_go">Show trades</button><button class="btn ghost" id="tr_recent">Most recent trades</button></div>' +
      '<div id="tr_out" style="margin-top:14px"></div>';
    var portfolioPanel = pf.closest(".panel");
    portfolioPanel.parentNode.insertBefore(panel, portfolioPanel.nextSibling);
    document.getElementById("tr_go").onclick = showTrades;
    document.getElementById("tr_recent").onclick = showRecent;
    document.getElementById("tr_q").onkeydown = function (e) { if (e.key === "Enter") showTrades(); };
    showRecent();
  }

  function codeName(c) { return CODES[c] ? CODES[c] + " (" + c + ")" : esc(c); }

  async function showRecent() {
    var out = document.getElementById("tr_out");
    out.textContent = "Loading...";
    var r = await sb.rpc("mt_admin_trades_recent", { max_rows: 30 });
    if (r.error) { out.textContent = "Could not load: " + r.error.message; return; }
    var rows = r.data || [];
    if (!rows.length) { out.textContent = "No trades loaded yet."; return; }
    out.innerHTML = "<h3>Most recent trades</h3><table><tr><th>Date</th><th>Company</th><th>Type</th><th>Shares</th><th>Price</th><th>Held after</th></tr>" +
      rows.map(function (x) {
        return '<tr class="click" data-q="' + esc(x.ticker || x.issuer) + '"><td>' + esc(x.trans_date) + "</td><td>" + esc(x.issuer) + (x.ticker ? " (" + esc(x.ticker) + ")" : "") + "</td><td>" + codeName(x.code) + "</td><td>" + n(x.shares) + "</td><td>" + price(x.price) + "</td><td>" + n(x.owned_after) + "</td></tr>";
      }).join("") + "</table>";
    out.querySelectorAll("tr[data-q]").forEach(function (tr) {
      tr.onclick = function () { document.getElementById("tr_q").value = tr.getAttribute("data-q"); showTrades(); };
    });
  }

  async function showTrades() {
    var q = document.getElementById("tr_q").value.trim();
    var out = document.getElementById("tr_out");
    if (q.length < 2) { out.textContent = "Type a company name or ticker."; return; }
    out.textContent = "Loading...";
    var s = await sb.rpc("mt_admin_trades_summary", { q: q });
    if (s.error) { out.textContent = "Could not load: " + s.error.message; return; }
    var sums = s.data || [];
    if (!sums.length) { out.innerHTML = "No Form 4 trades found for “" + esc(q) + "”. Berkshire files Form 4 only where it owns more than 10%; check the 13F history above instead."; return; }
    var l = await sb.rpc("mt_admin_trades_list", { q: q, max_rows: 500 });
    var list = (l.data || []);
    var html = sums.map(function (x) {
      return '<div class="panel" style="margin:0 0 12px 0"><h3 style="margin-top:0">' + esc(x.issuer) + (x.ticker ? " (" + esc(x.ticker) + ")" : "") + "</h3>" +
        "<p>Trades from " + esc(x.first_trade) + " to " + esc(x.last_trade) + ".</p>" +
        "<table><tr><th></th><th>Trades</th><th>Shares</th><th>Average price</th><th>Total</th></tr>" +
        "<tr><td>Bought</td><td>" + n(x.buys) + "</td><td>" + n(x.shares_bought) + "</td><td>" + price(x.avg_buy_price) + "</td><td>" + money(x.cost) + "</td></tr>" +
        "<tr><td>Sold</td><td>" + n(x.sells) + "</td><td>" + n(x.shares_sold) + "</td><td>" + price(x.avg_sell_price) + "</td><td>" + money(x.proceeds) + "</td></tr></table>" +
        "<p>Shares held after the latest reported trade: <b>" + n(x.latest_owned) + "</b></p></div>";
    }).join("");
    html += "<h3>All trades (" + list.length + (list.length >= 500 ? ", first 500" : "") + ")</h3><table><tr><th>Date</th><th>Ticker</th><th>Type</th><th>Shares</th><th>Price</th><th>Held after</th></tr>" +
      list.map(function (x) {
        return "<tr><td>" + esc(x.trans_date) + "</td><td>" + esc(x.ticker || "") + "</td><td>" + codeName(x.code) + (x.derivative ? " (derivative)" : "") + "</td><td>" + n(x.shares) + "</td><td>" + price(x.price) + "</td><td>" + n(x.owned_after) + "</td></tr>";
      }).join("") + "</table>";
    out.innerHTML = html;
  }

  new MutationObserver(function () {
    enhance();
    var st = document.getElementById("lib_stats");
    if (st && st.innerHTML.indexOf("berkshire_10k") >= 0) st.innerHTML = st.innerHTML.split("berkshire_10k").join("Form 10-K annual reports");
  }).observe(app, { childList: true, subtree: true });
})();

// Matya Tech admin: "Payments" tab - Stripe key (stored in the database vault, never shown again) and the payment links.
(function () {
  var navEl = document.getElementById("nav");
  var signoutBtn = document.getElementById("signout");
  var pbtn = document.createElement("button");
  pbtn.textContent = "Payments";
  navEl.insertBefore(pbtn, navEl.querySelector('button[data-v="members"]') || signoutBtn);
  navEl.addEventListener("click", function (e) {
    if (e.target !== pbtn && e.target.closest("button")) pbtn.classList.remove("on");
  });
  pbtn.addEventListener("click", function () {
    navEl.querySelectorAll("button").forEach(function (b) { b.classList.remove("on"); });
    pbtn.classList.add("on");
    viewPayments();
  });
  var LINKS = [
    { name: "Explorer, $39 / month", url: "https://buy.stripe.com/fZu6oBb98eJoaDb79Cfbq09" },
    { name: "Deep coverage, $749 / month", url: "https://buy.stripe.com/cNicMZ2CC6cSaDb0Lefbq0a" }
  ];
  async function viewPayments() {
    app.innerHTML = '<h1>Payments</h1><p class="sub">Stripe account: Matya, Inc. New members pay through these links and are sent to the welcome page to set their password.</p>' +
      '<div class="panel"><h2>Payment links</h2><table><tr><th>Plan</th><th>Link</th><th></th></tr>' +
      LINKS.map(function (l, i) { return "<tr><td>" + esc(l.name) + '</td><td><a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.url) + '</a></td><td><button class="btn ghost small" data-copylink="' + i + '">Copy</button></td></tr>'; }).join("") +
      "</table></div>" +
      '<div class="panel"><h2>Stripe key</h2><div id="pk_status">Checking...</div>' +
      '<p class="hint">Create a <b>restricted key</b> in Stripe: Developers, then API keys, then "Create restricted key". Give it <b>Read</b> access to <b>Checkout Sessions</b> and <b>Subscriptions</b>, and nothing else. Paste it here. It is stored encrypted and is never shown again.</p>' +
      '<div class="row"><div><label>Restricted key (starts with rk_live_)</label><input id="pk_val" type="password" autocomplete="off" placeholder="rk_live_..."></div><div></div></div>' +
      '<div class="actions"><button class="btn" id="pk_save">Save key</button></div><div id="pk_msg" class="hint"></div></div>';
    app.querySelectorAll("button[data-copylink]").forEach(function (b) {
      b.onclick = function () { navigator.clipboard.writeText(LINKS[Number(b.getAttribute("data-copylink"))].url).then(function () { b.textContent = "Copied"; }); };
    });
    document.getElementById("pk_save").onclick = async function () {
      var v = document.getElementById("pk_val").value.trim();
      var msg = document.getElementById("pk_msg");
      if (!v) { msg.textContent = "Paste the key first."; return; }
      var r = await sb.rpc("mt_admin_set_secret", { p_name: "stripe_secret_key", p_value: v });
      document.getElementById("pk_val").value = "";
      msg.textContent = r.error ? "Not saved: " + r.error.message : "Saved.";
      loadStatus();
    };
    loadStatus();
  }
  async function loadStatus() {
    var r = await sb.rpc("mt_admin_secret_status");
    var el = document.getElementById("pk_status");
    if (!el) return;
    if (r.error) { el.textContent = "Could not check: " + r.error.message; return; }
    var s = (r.data || [])[0];
    el.innerHTML = s && s.is_set ? "<p>Key saved (" + esc(s.kind || "unknown type") + "), last updated " + esc(String(s.updated_at).slice(0, 10)) + ".</p>" : "<p><b>No key saved yet.</b> Checkout will not work until you add one.</p>";
  }
})();
