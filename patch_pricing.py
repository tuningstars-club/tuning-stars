import json

p = 'server.js'
s = open(p, encoding='utf-8').read()


def rep(old, new, n=1):
    global s
    c = s.count(old)
    assert c == n, (c, old[:80])
    s = s.replace(old, new)


# 1) EN price_card template on the home page
rep("  price_card: 'Standard membership US$%S for the first year. Numbers 12-100: US$%A (#100 is a very special number at US$%V). Lucky US$%L, Pattern US$%P. Numbers 1-10 and 11, 111, 1111, 11111, 111111 are premium: US$%PF to US$%PT. Very special numbers (22, 222, 100, 777, 786, 1000, 1234 and the like): US$%V. Renewal US$%R per year.',",
    "  price_card: 'Standard membership US$%S for the first year. Numbers 12-100: US$%A for the first year (#100 is a very special number at US$%V). Lucky US$%L, Pattern US$%P, also for the first year. Numbers 1-10 and 11, 111, 1111, 11111, 111111 are premium: US$%PF to US$%PT for the first year. Very special numbers (22, 222, 100, 777, 786, 1000, 1234 and the like): US$%V for the first year. Renewal after the first year is US$%R a year for every number.',")

# 2) T dictionary: two short phrases used by the numbers page
rep("  'Delivery: 1 to 2 weeks.': { ar: 'مدة التوصيل: من أسبوع إلى أسبوعين.', fr: 'Livraison : 1 à 2 semaines.' },",
    "  'Delivery: 1 to 2 weeks.': { ar: 'مدة التوصيل: من أسبوع إلى أسبوعين.', fr: 'Livraison : 1 à 2 semaines.' },\n  'first year': { ar: 'السنة الأولى', fr: 'la première année' },\n  'Renewal': { ar: 'التجديد', fr: 'Renouvellement' },")

# 3) /numbers single-number card: tier prices are first-year prices, standard keeps /year
rep("<b>US$${locNum(t.price)}${PREMIUM.has(n) ? '' : '/year'}</b>",
    "<b>US$${locNum(t.price)}</b> <span class=\"mut\">${t.price === stdPrice() ? '/year' : tr('first year')}</span>${t.price === stdPrice() ? '' : `<br><span class=\"mut\">${tr('Renewal')} US$${renewalPrice()}/year</span>`}")

# 4) /numbers list headings
rep("const list = (set, name, price) => `<div class=\"card\"><h2>${name} <span class=\"mut\">US$${price}</span></h2>",
    "const list = (set, name, price) => `<div class=\"card\"><h2>${name} <span class=\"mut\">US$${price}${price === stdPrice() ? '/year' : ' ' + tr('first year')}</span></h2>")

# 5) terms, section 8
rep("Numbers 12 to 100 are a higher price tier (US$${tier2Price()} now), except #11 and the very special numbers.",
    "Numbers 12 to 100 are a higher price tier (US$${tier2Price()} for the first year), except #11 and the very special numbers.")
rep("plus 100, 1000, 777, 1234 and 786) cost US$${vsPrice().toLocaleString()}.",
    "plus 100, 1000, 777, 1234 and 786) cost US$${vsPrice().toLocaleString()} for the first year.")
rep("may be reported.</li></ul></div>",
    "may be reported.</li><li>Every tier price is the price for the first year. Renewing after that costs US$${renewalPrice()} a year for every number, whatever its tier.</li></ul></div>")

# 6) Prices list on the /about page, English
rep("<li>Numbers 12 to 100: US$${P.t2} (except the very special ones).</li><li>Lucky numbers: US$${P.lucky}. Pattern numbers: US$${P.pattern}.</li><li>Very special numbers (repeated digits, 100, 1000, 777, 1234, 786): US$${P.vs}.</li><li>Numbers 1 to 10 and 11, 111, 1111...: premium, fixed price shown on the numbers page.</li><li>Yearly renewal: US$${P.ren} per number.</li>",
    "<li>Numbers 12 to 100: US$${P.t2} for the first year (except the very special ones).</li><li>Lucky numbers: US$${P.lucky} for the first year. Pattern numbers: US$${P.pattern} for the first year.</li><li>Very special numbers (repeated digits, 100, 1000, 777, 1234, 786): US$${P.vs} for the first year.</li><li>Numbers 1 to 10 and 11, 111, 1111...: premium, fixed price shown on the numbers page, for the first year.</li><li>Every tier price is the price for the first year. Renewal after that is US$${P.ren} a year per number, whatever the tier.</li>")

# 7) Prices list on the /about page, Arabic
rep("<li>الأرقام من 12 إلى 100: US$${P.t2} (ما عدا المميزة جدًا).</li><li>الأرقام المحظوظة: US$${P.lucky}. الأرقام ذات النمط: US$${P.pattern}.</li><li>الأرقام المميزة جدًا (أرقام مكررة، 100، 1000، 777، 1234، 786): US$${P.vs}.</li><li>الأرقام من 1 إلى 10 و11 و111 و1111...: بريميوم بسعر ثابت يظهر في صفحة الأرقام.</li><li>التجديد السنوي: US$${P.ren} لكل رقم.</li>",
    "<li>الأرقام من 12 إلى 100: US$${P.t2} للسنة الأولى (ما عدا المميزة جدًا).</li><li>الأرقام المحظوظة: US$${P.lucky} للسنة الأولى. الأرقام ذات النمط: US$${P.pattern} للسنة الأولى.</li><li>الأرقام المميزة جدًا (أرقام مكررة، 100، 1000، 777، 1234، 786): US$${P.vs} للسنة الأولى.</li><li>الأرقام من 1 إلى 10 و11 و111 و1111...: بريميوم بسعر ثابت يظهر في صفحة الأرقام، للسنة الأولى.</li><li>سعر كل فئة يُدفع مرة واحدة عن السنة الأولى، والتجديد بعدها US$${P.ren} في السنة لكل رقم أيًا كانت فئته.</li>")

# 8) Prices list on the /about page, French
rep("<li>Numéros 12 à 100 : US$${P.t2} (sauf les numéros très spéciaux).</li><li>Numéros porte-bonheur : US$${P.lucky}. Numéros à séquence : US$${P.pattern}.</li><li>Numéros très spéciaux (chiffres répétés, 100, 1000, 777, 1234, 786) : US$${P.vs}.</li><li>Numéros 1 à 10 et 11, 111, 1111... : premium, prix fixe affiché sur la page des numéros.</li><li>Renouvellement annuel : US$${P.ren} par numéro.</li>",
    "<li>Numéros 12 à 100 : US$${P.t2} la première année (sauf les numéros très spéciaux).</li><li>Numéros porte-bonheur : US$${P.lucky} la première année. Numéros à séquence : US$${P.pattern} la première année.</li><li>Numéros très spéciaux (chiffres répétés, 100, 1000, 777, 1234, 786) : US$${P.vs} la première année.</li><li>Numéros 1 à 10 et 11, 111, 1111... : premium, prix fixe affiché sur la page des numéros, la première année.</li><li>Chaque prix de tranche est celui de la première année. Le renouvellement ensuite coûte US$${P.ren} par an et par numéro, quelle que soit la tranche.</li>")

# 9) /faq page (English only by design)
rep("Some numbers cost more: numbers 12-100 are US$${tier2Price()}, Lucky US$${luckyPrice()}, Pattern US$${patternPrice()}, very special numbers US$${vsPrice().toLocaleString('en-US')}, and premium numbers US$${premRange().min.toLocaleString('en-US')} to US$${premRange().max.toLocaleString('en-US')}.</p>",
    "Some numbers cost more for the first year: numbers 12-100 are US$${tier2Price()}, Lucky US$${luckyPrice()}, Pattern US$${patternPrice()}, very special numbers US$${vsPrice().toLocaleString('en-US')}, and premium numbers US$${premRange().min.toLocaleString('en-US')} to US$${premRange().max.toLocaleString('en-US')}. Renewing any number after the first year costs US$${renewalPrice()} a year.</p>")

open(p, 'w', encoding='utf-8').write(s)
print('server.js patched')

# ---------- i18n.json ----------
pi = 'i18n.json'
raw = open(pi, encoding='utf-8').read()
d = json.loads(raw)
fr, ar = d['fr'], d['ar']

# terms section 8: tier-2 bullet, very-special bullet, and the new renewal bullet
old_t2 = 'Numbers 12 to 100 are a higher price tier (US$25 now), except #11 and the very special numbers. Prices shown on the site are in US dollars and may change for new members.'
new_t2 = 'Numbers 12 to 100 are a higher price tier (US$25 for the first year), except #11 and the very special numbers. Prices shown on the site are in US dollars and may change for new members.'
old_vs = 'Very special numbers (repeated digits like 22, 33 ... 99, 222, 5555 and so on, plus 100, 1000, 777, 1234 and 786) cost US$1,000.'
new_vs = 'Very special numbers (repeated digits like 22, 33 ... 99, 222, 5555 and so on, plus 100, 1000, 777, 1234 and 786) cost US$1,000 for the first year.'
new_ren = 'Every tier price is the price for the first year. Renewing after that costs US$12 a year for every number, whatever its tier.'

assert old_t2 in fr and old_t2 in ar, 'tier2 key missing'
assert old_vs in fr and old_vs in ar, 'vs key missing'
fr[new_t2] = "Les numéros 12 à 100 forment une tranche de prix plus élevée (US$25 la première année), sauf le n° 11 et les numéros très spéciaux. Les prix affichés sur le site sont en dollars US et peuvent changer pour les nouveaux membres."
ar[new_t2] = 'الأرقام من 12 إلى 100 في فئة سعر أعلى (US$25 للسنة الأولى)، ما عدا #11 والأرقام المميزة جدًا. الأسعار المعروضة في الموقع بالدولار الأمريكي وقد تتغير للأعضاء الجدد.'
fr[new_vs] = 'Les numéros très spéciaux (chiffres répétés comme 22, 33 ... 99, 222, 5555, etc., plus 100, 1000, 777, 1234 et 786) coûtent US$1 000 la première année.'
ar[new_vs] = 'الأرقام المميزة جدًا (أرقام مكررة مثل 22، 33 ... 99، 222، 5555 وما شابه، بالإضافة إلى 100 و1000 و777 و1234 و786) تكلف US$1,000 للسنة الأولى.'
fr[new_ren] = "Chaque prix de tranche est celui de la première année. Le renouvellement ensuite coûte US$12 par an et par numéro, quelle que soit la tranche."
ar[new_ren] = 'سعر كل فئة يُدفع مرة واحدة عن السنة الأولى، والتجديد بعدها US$12 في السنة لكل رقم أيًا كانت فئته.'
fr.pop(old_t2, None)
ar.pop(old_t2, None)
fr.pop(old_vs, None)
ar.pop(old_vs, None)

open(pi, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''))
print('i18n patched', len(fr), len(ar))
