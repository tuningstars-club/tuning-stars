import json

pi = 'i18n.json'
raw = open(pi, encoding='utf-8').read()
d = json.loads(raw)
fr, ar = d['fr'], d['ar']

old = 'Standard membership US$12 for the first year. Numbers 12-100: US$25 (#100 is a very special number at US$1,000). Lucky US$50, Pattern US$100. Numbers 1-10 and 11, 111, 1111, 11111, 111111 are premium: US$5,000 to US$100,000. Very special numbers (22, 222, 100, 777, 786, 1000, 1234 and the like): US$1,000. Renewal US$12 per year.'
print('old key in fr:', old in fr, '| in ar:', old in ar)

new = 'Standard membership US$12 for the first year. Numbers 12-100: US$25 for the first year (#100 is a very special number at US$1,000). Lucky US$50, Pattern US$100, also for the first year. Numbers 1-10 and 11, 111, 1111, 11111, 111111 are premium: US$5,000 to US$100,000 for the first year. Very special numbers (22, 222, 100, 777, 786, 1000, 1234 and the like): US$1,000 for the first year. Renewal after the first year is US$12 a year for every number.'

fr[new] = "Adhésion standard US$12 la première année. Numéros 12 à 100 : US$25 la première année (#100 est un numéro très spécial à US$1 000). Porte-bonheur US$50, à séquence US$100, également la première année. Numéros 1 à 10 et 11, 111, 1111, 11111, 111111 : premium, de US$5 000 à US$100 000 la première année. Numéros très spéciaux (22, 222, 100, 777, 786, 1000, 1234 et similaires) : US$1 000 la première année. Le renouvellement après la première année est de US$12 par an pour chaque numéro."
ar[new] = 'العضوية العادية US$12 للسنة الأولى. الأرقام من 12 إلى 100: US$25 للسنة الأولى (#100 رقم مميز جدًا بـ US$1,000). المحظوظة US$50، وذات النمط US$100، أيضًا للسنة الأولى. الأرقام من 1 إلى 10 و11 و111 و1111 و11111 و111111 بريميوم: من US$5,000 إلى US$100,000 للسنة الأولى. الأرقام المميزة جدًا (22، 222، 100، 777، 786، 1000، 1234 وما شابه): US$1,000 للسنة الأولى. التجديد بعد السنة الأولى US$12 في السنة لكل رقم.'

if old in fr:
    fr.pop(old, None)
if old in ar:
    ar.pop(old, None)

open(pi, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=1) + ('\n' if raw.endswith('\n') else ''))
print('keys', len(fr), len(ar))
