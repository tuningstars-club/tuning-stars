import json

p = 'server.js'
s = open(p, encoding='utf-8').read()


def rep(old, new, n=1):
    global s
    c = s.count(old)
    assert c == n, (c, old[:80])
    s = s.replace(old, new)


old_card = "  'price_card': { ar: 'العضوية القياسية US$%S في السنة الأولى . الأرقام 12 إلى 100: US$%A (الرقم 100 مميز جداً بسعر US$%V). أرقام الحظ US$%L، الأنماط US$%P. الأرقام 1 إلى 10 و 11 و 111 و 1111 و 11111 و 111111 مميزة: من US$%PF إلى US$%PT. الأرقام الخاصة جداً (22 و 222 و 100 و 777 و 786 و 1000 و 1234 وما شابه): US$%V. التجديد US$%R سنوياً.', fr: \"Adhésion standard US$%S la première année. Numéros 12 à 100 : US$%A (#100 est un numéro très spécial à US$%V). Numéros porte-bonheur US$%L, numéros à séquence US$%P. Numéros 1 à 10 et 11, 111, 1111, 11111, 111111 premium : de US$%PF à US$%PT. Numéros très spéciaux (22, 222, 100, 777, 786, 1000, 1234 et similaires) : US$%V. Renouvellement US$%R par an.\" },"

new_card = "  'price_card': { ar: 'العضوية القياسية US$%S للسنة الأولى. الأرقام 12 إلى 100: US$%A للسنة الأولى (الرقم 100 مميز جدًا بسعر US$%V). أرقام الحظ US$%L والأنماط US$%P، أيضًا للسنة الأولى. الأرقام 1 إلى 10 و 11 و 111 و 1111 و 11111 و 111111 مميزة: من US$%PF إلى US$%PT للسنة الأولى. الأرقام الخاصة جدًا (22 و 222 و 100 و 777 و 786 و 1000 و 1234 وما شابه): US$%V للسنة الأولى. التجديد بعد السنة الأولى US$%R في السنة لكل رقم.', fr: \"Adhésion standard US$%S la première année. Numéros 12 à 100 : US$%A la première année (#100 est un numéro très spécial à US$%V). Numéros porte-bonheur US$%L, numéros à séquence US$%P, également la première année. Numéros 1 à 10 et 11, 111, 1111, 11111, 111111 premium : de US$%PF à US$%PT la première année. Numéros très spéciaux (22, 222, 100, 777, 786, 1000, 1234 et similaires) : US$%V la première année. Le renouvellement après la première année est de US$%R par an pour chaque numéro.\" },"

rep(old_card, new_card)

# a translated renewal line for the numbers card
rep("  'Renewal': { ar: 'التجديد', fr: 'Renouvellement' },",
    "  'Renewal': { ar: 'التجديد', fr: 'Renouvellement' },\n  'renew_line': { ar: 'التجديد US$%R في السنة', fr: 'Renouvellement US$%R par an' },")

rep("<br><span class=\"mut\">${tr('Renewal')} US$${renewalPrice()}/year</span>",
    "<br><span class=\"mut\">${t2('renew_line', { R: renewalPrice() })}</span>")

# English template for the renewal line
rep("  first_year_price: ", "  first_year_price: ") if "  first_year_price: " in s else None
if "  renew_line: " not in s:
    rep("  price_card: 'Standard membership",
        "  renew_line: 'Renewal US$%R/year',\n  price_card: 'Standard membership")

open(p, 'w', encoding='utf-8').write(s)
print('ok')
