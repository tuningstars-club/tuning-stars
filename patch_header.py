p = 'server.js'
s = open(p, encoding='utf-8').read()


def rep(old, new, n=1):
    global s
    c = s.count(old)
    assert c == n, (c, old[:90])
    s = s.replace(old, new)


# ---- short nav labels ----
rep("  'Renewal': { ar: 'التجديد', fr: 'Renouvellement' },",
    "  'Renewal': { ar: 'التجديد', fr: 'Renouvellement' },\n  'Numbers': { ar: 'الأرقام', fr: 'Numéros' },\n  'About': { ar: 'عن الموقع', fr: 'À propos' },\n  'Verify': { ar: 'تحقق', fr: 'Vérifier' },\n  'Account': { ar: 'الحساب', fr: 'Compte' },")

# ---- nav markup: short primary row + account menu ----
old_nav_start = '<nav id="mn"><a class="nv" href="/">'
i = s.find(old_nav_start)
assert i > 0
j = s.find('</nav></header>', i)
assert j > i
new_nav = (
    '<nav id="mn">'
    '<a class="nv" href="/">${ic(\'home\')}<span>${tr(\'Home\')}</span></a>'
    '<a class="nv" href="/numbers">${ic(\'hash\')}<span>${tr(\'Numbers\')}</span></a>'
    '<a class="nv" href="/leaderboard">${ic(\'trophy\')}<span>${tr(\'Leaderboard\')}</span></a>'
    '<a class="nv" href="/about">${tr(\'About\')}</a>'
    '<a class="nv" href="/verify">${ic(\'scan\')}<span>${tr(\'Verify\')}</span></a>'
    '${user ? `<a class="nv" href="/me">${ic(\'car\')}<span>${tr(\'My car\')}</span></a>'
    '<details class="acct"><summary><span class="av">${h((user.name || \'?\').trim().charAt(0).toUpperCase())}</span>'
    '<span>${h((user.name || \'\').trim().split(\' \')[0] || tr(\'Account\'))}</span>'
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>'
    '<div class="amen"><a href="/me">${tr(\'My car\')}</a>'
    '${q1(`SELECT 1 x FROM members WHERE user_id=? AND status=\'active\'`, user.id) ? `<a href="/sell">${tr(\'Transfer\')}</a><a href="/me#invite">${tr(\'Invite friends\')}</a>` : \'\'}'
    '${isAdmin(user) ? `<a href="/admin">${tr(\'Admin\')}</a>` : \'\'}'
    '<a href="/password">${tr(\'Password\')}</a><a href="/logout">${tr(\'Log out\')}</a></div></details>` '
    ': `<a class="nv" href="/login">${ic(\'user\')}<span>${tr(\'Log in\')}</span></a><a class="btn nv-join" href="/signup">${tr(\'Join\')}</a>`}'
)
s = s[:i] + new_nav + s[j:]

# ---- CSS: single-line labels, hidden icons below 1600, account menu ----
rep("@media(max-width:1360px){header .lang{margin-inline-start:auto;order:0}header .burger{display:inline-flex}header nav{display:none;width:100%;margin:0}",
    "@media(max-width:1279px){header .lang{margin-inline-start:auto;order:0}header .burger{display:inline-flex}header nav{display:none;width:100%;margin:0}")
rep("@media(min-width:1361px){header{flex-wrap:nowrap}", "@media(min-width:1280px){header{flex-wrap:nowrap}")
rep("@media(max-width:1360px){html[dir=ltr] header .burger{order:-1}", "@media(max-width:1279px){html[dir=ltr] header .burger{order:-1}")

acct_css = (
    "header nav a.nv{white-space:nowrap}header nav a.nv .ic{display:none}"
    "@media(min-width:1600px){header nav a.nv .ic{display:inline-flex}}"
    "header .acct{position:relative}"
    "header .acct summary{list-style:none;cursor:pointer;display:inline-flex;align-items:center;gap:8px;color:#fff;font-weight:800;font-size:15px;padding:9px 12px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.3);border-radius:10px;min-height:44px;white-space:nowrap}"
    "header .acct summary::-webkit-details-marker{display:none}"
    "header .acct summary .av{width:26px;height:26px;border-radius:50%;background:var(--gold);color:#0a2a66;display:inline-flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;flex:none}"
    "header .acct[open] summary,header .acct summary:hover{background:rgba(255,255,255,.2);border-color:var(--gold)}"
    "header .acct .amen{position:absolute;inset-inline-end:0;top:calc(100% + 10px);min-width:210px;background:#0b1b33;border:1px solid var(--border);border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:2px;box-shadow:0 16px 40px rgba(0,0,0,.55);z-index:60}"
    "header .acct .amen a{color:#fff;text-decoration:none;font-weight:700;font-size:15px;padding:10px 12px;border-radius:8px;white-space:nowrap}"
    "header .acct .amen a:hover{background:rgba(255,255,255,.12)}"
    "@media(max-width:1279px){header .acct{grid-column:1/-1}header .acct summary{width:100%;justify-content:center}header .acct .amen{position:static;margin-top:6px;box-shadow:none}}"
)
rep("@media(min-width:1600px){header nav a.nv{font-size:16px;padding:10px 14px}}",
    "@media(min-width:1600px){header nav a.nv{font-size:16px;padding:10px 14px}}" + acct_css)

open(p, 'w', encoding='utf-8').write(s)
print('header patched')
