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
