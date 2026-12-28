const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const p=value=>'<p style="font-size:16px;line-height:1.65;margin:0 0 15px;">'+esc(value)+'</p>';
export function brandedEmail({language="en",title,paragraphs,action,after=[],notice,code}){
 const button=action?'<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 24px;"><tr><td bgcolor="#171717" style="border-radius:4px;"><a href="'+esc(action.url)+'" style="display:inline-block;background:#171717;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;padding:15px 25px;border:1px solid #171717;border-radius:4px;">'+esc(action.label)+'</a></td></tr></table>':"";
 const otp=code?'<p style="font-size:29px;font-weight:bold;letter-spacing:4px;color:#171717;padding:14px;background:#faf9f6;">'+esc(code)+'</p>':"";
 return `<!doctype html>
<html lang="${esc(language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f5f4f1;color:#171717;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f5f4f1;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background:#ffffff;border:1px solid #e8e4dc;">
<tr><td align="center" style="padding:30px 24px 24px;border-top:4px solid #b18725;">
<img src="https://www.sando.lu/assets/sando-logo.webp" alt="Karate Club Sandō" width="106" height="106" style="display:block;margin:0 auto 15px;border:0;border-radius:50%;">
<p style="font-size:18px;font-weight:bold;letter-spacing:1px;margin:0;">KARATE CLUB SANDŌ</p>
<p style="font-size:11px;letter-spacing:2px;color:#8b681b;margin:8px 0 0;">KAIZEN &middot; KIZUNA &middot; TAKUMI</p>
</td></tr>
<tr><td style="padding:8px 28px 30px;"><h1 style="font-size:28px;line-height:1.2;margin:0 0 18px;font-weight:700;">${esc(title)}</h1>
${paragraphs.map(p).join("\n")}
${button}${otp}
${after.map(p).join("\n")}
<p style="font-size:16px;line-height:1.6;margin:0;"><strong>Karate Club Sandō</strong></p>
</td></tr><tr><td style="padding:20px 28px;background:#faf9f6;border-top:1px solid #e8e4dc;color:#565656;font-size:12px;line-height:1.6;">
<p style="margin:0 0 8px;">${esc(notice)}</p>
<p style="margin:0;"><a href="https://www.sando.lu" style="color:#171717;text-decoration:underline;">www.sando.lu</a> &nbsp;&middot;&nbsp; <a href="mailto:info@sando.lu" style="color:#171717;text-decoration:underline;">info@sando.lu</a><br>+352 691 550 333</p>
</td></tr></table></td></tr></table></body></html>`;
}
const trialCopy={
 fr:{title:"Poursuivez l’aventure avec Sandō",paragraphs:["Bonjour,","Merci pour votre intérêt pour notre club ! Nous serions ravis de vous accueillir au sein de la communauté Karate Club Sandō. Si votre entraînement d’essai vous a plu, vous pouvez dès maintenant compléter votre demande d’adhésion."],cta:"Demander mon adhésion",after:"Au plaisir de vous revoir au dojo !",notice:"Votre demande sera examinée par le club avant confirmation de votre adhésion."},
 lb:{title:"Maacht mat beim Karate Club Sandō",paragraphs:["Moien,","Merci fir Ären Interessi un eisem Club! Mir géifen eis freeën, Iech an der Sandō-Karate-Communautéit ze begréissen. Wann Iech de Probetraining gefall huet, kënnt Dir elo Är Membersufro ausfëllen."],cta:"Meng Membersufro ausfëllen",after:"Mir freeën eis, Iech am Dojo erëmzegesinn!",notice:"De Club préift Är Ufro, ier Är Memberschaft bestätegt gëtt."},
 de:{title:"Setzen Sie Ihren Weg mit Sandō fort",paragraphs:["Guten Tag,","Vielen Dank für Ihr Interesse an unserem Verein! Wir würden uns freuen, Sie in der Sandō-Karate-Gemeinschaft willkommen zu heißen. Wenn Ihnen das Probetraining gefallen hat, können Sie jetzt Ihren Mitgliedsantrag ausfüllen."],cta:"Mitgliedschaft beantragen",after:"Wir freuen uns auf ein Wiedersehen im Dojo!",notice:"Der Verein prüft Ihren Antrag, bevor Ihre Mitgliedschaft bestätigt wird."},
 en:{title:"Continue your karate journey with Sandō",paragraphs:["Hello,","Thank you for your interest in our club! We would be delighted to welcome you to the Sandō Karate Community. If you enjoyed your trial session, you can now complete your membership application."],cta:"Apply for membership",after:"We look forward to seeing you at the dojo!",notice:"The club will review your application before confirming your membership."}
};
export function trialEmailHtml(language,link){
 const lang=Object.hasOwn(trialCopy,language)?language:"fr",t=trialCopy[lang];
 return brandedEmail({language:lang,title:t.title,paragraphs:t.paragraphs,action:{url:link,label:t.cta},after:[t.after],notice:t.notice});
}
