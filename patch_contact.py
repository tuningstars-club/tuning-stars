p = 'server.js'
s = open(p, encoding='utf-8').read()


def rep(old, new, n=1):
    global s
    c = s.count(old)
    assert c == n, (c, old[:90])
    s = s.replace(old, new)


# ---------- translations ----------
rep("  'Numbers': { ar: 'الأرقام', fr: 'Numéros' },",
    "  'Numbers': { ar: 'الأرقام', fr: 'Numéros' },\n"
    "  'Your name': { ar: 'اسمك', fr: 'Votre nom' },\n"
    "  'Your email': { ar: 'إيميلك', fr: 'Votre email' },\n"
    "  'Your sticker number (optional)': { ar: 'رقم استيكرك (اختياري)', fr: 'Votre numéro de sticker (facultatif)' },\n"
    "  'Your message': { ar: 'رسالتك', fr: 'Votre message' },\n"
    "  'Send message': { ar: 'أرسل الرسالة', fr: 'Envoyer le message' },\n"
    "  'Thank you. Your message reached the club and we reply to the email you gave us.': { ar: 'شكرًا. وصلت رسالتك إلى النادي وسنرد على الإيميل الذي كتبته.', fr: 'Merci. Votre message est arrivé au club et nous répondons à l\\'email que vous avez indiqué.' },\n"
    "  'The message could not be sent. Please try again later.': { ar: 'لم تُرسل الرسالة. حاول مرة أخرى لاحقًا.', fr: \"Le message n'a pas pu être envoyé. Réessayez plus tard.\" },\n"
    "  'Check your email address and write a message of at least 10 characters.': { ar: 'تحقق من إيميلك واكتب رسالة من 10 أحرف على الأقل.', fr: 'Vérifiez votre email et écrivez un message d\\'au moins 10 caractères.' },\n"
    "  'Too many messages from this connection. Try later.': { ar: 'رسائل كثيرة من هذا الاتصال. حاول لاحقًا.', fr: 'Trop de messages depuis cette connexion. Réessayez plus tard.' },\n"
    "  'Questions about your number, payment, sticker, rating or account? Write to the club.': { ar: 'أسئلة عن رقمك أو الدفع أو الاستيكر أو التقييم أو حسابك؟ اكتب للنادي.', fr: 'Des questions sur votre numéro, le paiement, le sticker, la note ou votre compte ? Écrivez au club.' },\n"
    "  'Use this form and the club answers your email. We never show the club address on the site.': { ar: 'استخدم هذا النموذج وسيرد النادي على إيميلك. لا نعرض عنوان النادي على الموقع.', fr: \"Utilisez ce formulaire : le club répond à votre email. L'adresse du club n'est jamais affichée sur le site.\" },")

# ---------- the form helper ----------
rep("const loginForm = (e = '', info = '', nx = '') =>",
    "const contactForm = (e = '', v = {}, sent = false, fail = false) => `<h1>${tr('Contact us')}</h1>${sent ? `<p class=\"notice\"><b>${tr('Thank you. Your message reached the club and we reply to the email you gave us.')}</b></p>` : ''}${fail ? `<p class=\"notice err\">${tr('The message could not be sent. Please try again later.')}</p>` : ''}${e ? `<p class=\"notice err\">${e}</p>` : ''}<div class=\"card\"><p>${tr('Questions about your number, payment, sticker, rating or account? Write to the club.')}</p><p class=\"mut\">${tr('Use this form and the club answers your email. We never show the club address on the site.')}</p><form method=\"post\" action=\"/contact\" class=\"grid\"><div><label>${tr('Your name')}</label><input name=\"cname\" maxlength=\"80\" value=\"${h(v.cname || '')}\" required></div><div><label>${tr('Your email')}</label><input name=\"cemail\" type=\"email\" maxlength=\"120\" value=\"${h(v.cemail || '')}\" required></div><div><label>${tr('Your sticker number (optional)')}</label><input name=\"cnum\" maxlength=\"12\" inputmode=\"numeric\" value=\"${h(v.cnum || '')}\"></div><div style=\"grid-column:1/-1\"><label>${tr('Your message')}</label><textarea name=\"cmsg\" rows=\"6\" maxlength=\"4000\" required style=\"width:100%\">${h(v.cmsg || '')}</textarea></div><input type=\"text\" name=\"hp\" value=\"\" tabindex=\"-1\" autocomplete=\"off\" style=\"position:absolute;left:-9999px;width:1px;height:1px\" aria-hidden=\"true\"><div style=\"grid-column:1/-1\"><button>${tr('Send message')}</button></div></form><p class=\"mut\" style=\"margin-top:12px\">${tr('Forgot your password?')} <a href=\"/forgot\">${tr('password help')}</a>. ${tr('To report a fake sticker, use the report link on its public page.')}</p></div>`;\nconst loginForm = (e = '', info = '', nx = '') =>")

# ---------- routes ----------
old_contact = s[s.find("route('GET', '/contact'"):]
old_contact = old_contact[:old_contact.find('\n') + 1]
new_contact = (
    "route('GET', '/contact', async (c) => { const qp = c.url.searchParams; html(c.res, page('Contact us', contactForm('', {}, qp.get('sent') === '1', qp.get('fail') === '1'), c.user)); });\n"
    "route('POST', '/contact', async (c) => {\n"
    "  if (!throttle('ct' + c.req.socket.remoteAddress, 5, 3600e3)) return html(c.res, page('Contact us', contactForm(tr('Too many messages from this connection. Try later.')), c.user), 429);\n"
    "  const f = await form(c.req);\n"
    "  if ((f.hp || '').trim()) return redirect(c.res, '/contact?sent=1');\n"
    "  const em = (f.cemail || '').trim(), msg = (f.cmsg || '').trim();\n"
    "  if (!/^\\S+@\\S+\\.\\S+$/.test(em) || msg.length < 10 || msg.length > 4000) return html(c.res, page('Contact us', contactForm(tr('Check your email address and write a message of at least 10 characters.'), f), c.user), 400);\n"
    "  const body = `Contact form message from the Backfire Stars site.\\n\\nFrom: ${(f.cname || '').trim() || '-'} <${em}>\\nSticker number: ${(f.cnum || '').trim() || '-'}\\n\\n${msg}\\n`;\n"
    "  const ok = await sendMail(ADMIN_EMAIL, 'Backfire Stars contact form: ' + ((f.cname || '').trim() || em), body);\n"
    "  redirect(c.res, ok ? '/contact?sent=1' : '/contact?fail=1');\n"
    "});\n"
)
s = s.replace(old_contact, new_contact)

# ---------- stop exposing the club address ----------
rep(" | <a href=\"${mailLink()}\">${tr('Contact:')} ${CONTACT_EMAIL}</a>", "")
rep("<div class=\"card\"><h2>10. Contact</h2><p>Email: <a href=\"${mailLink()}\">${CONTACT_EMAIL}</a> (this address is shown publicly on the site).</p></div>",
    "<div class=\"card\"><h2>10. Contact</h2><p>Use the Contact us page: the form sends your message to the club and the club answers the email you give there. The club's own address is not published on the site.</p></div>")
rep("const contactLine = () => `<a class=\"btn\" href=\"${mailLink('Password reset request')}\">Email the club: ${CONTACT_EMAIL}</a>",
    "const contactLine = () => `<a class=\"btn\" href=\"/contact\">${tr('Contact us')}</a>")

open(p, 'w', encoding='utf-8').write(s)
print('contact form patched')
