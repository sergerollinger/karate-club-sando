const paths={fr:"/",lb:"/lu/",de:"/de/",en:"/en/"};
export const trialStates={pending:"Nouvelle demande",contacted:"Contacté",approved:"Essai accepté",declined:"Clôturé"};
export function membershipLink(language){return "https://www.sando.lu"+(paths[language]||paths.fr)+"?join=membership#request";}
const templates={
 fr:{subject:"Rejoignez le Karate Club Sandō !",message:"Bonjour,\n\nMerci pour votre intérêt pour notre club ! Nous serions ravis de vous accueillir parmi les membres du Karate Club Sandō. Si vous souhaitez poursuivre l’aventure après votre entraînement d’essai, vous pouvez compléter votre demande d’adhésion ici :"},
 lb:{subject:"Gitt Member beim Karate Club Sandō!",message:"Moien,\n\nMerci fir Ären Interessi un eisem Club! Mir géifen eis freeën, Iech als Member beim Karate Club Sandō ze begréissen. Wann Dir nom Probetraining weidermaache wëllt, kënnt Dir Är Membersufro hei ausfëllen:"},
 de:{subject:"Werden Sie Mitglied im Karate Club Sandō!",message:"Guten Tag,\n\nVielen Dank für Ihr Interesse an unserem Verein! Wir würden uns freuen, Sie als Mitglied im Karate Club Sandō zu begrüßen. Wenn Sie nach dem Probetraining weitermachen möchten, können Sie hier den Mitgliedsantrag ausfüllen:"},
 en:{subject:"Join Karate Club Sandō!",message:"Hello,\n\nThank you for your interest in our club! We would be delighted to welcome you as a member of Karate Club Sandō. If you would like to continue after your trial session, please complete your membership application here:"}
};
const endings={fr:"Au plaisir de vous revoir au dojo !",lb:"Mir freeën eis, Iech am Dojo erëmzegesinn!",de:"Wir freuen uns auf ein Wiedersehen im Dojo!",en:"We look forward to seeing you again at the dojo!"};
export function invitationFor(language){const lang=templates[language]?language:"fr",t=templates[lang],link=membershipLink(lang);return {subject:t.subject,body:t.message+"\n\n"+link+"\n\n"+endings[lang]+"\nKarate Club Sandō\n+352 691 550 333",link};}
export function invitationMailto(email,language){const address=String(email||"").trim();if(!/^[^\s@,;<>?&#]+@[^\s@,;<>?&#]+\.[^\s@,;<>?&#]+$/.test(address))return null;const t=invitationFor(language);return "mailto:"+encodeURIComponent(address).replace(/%40/g,"@")+"?subject="+encodeURIComponent(t.subject)+"&body="+encodeURIComponent(t.body);}
export function trialMatchesStatus(row,status){return status==="all"||status==="action"&&["pending","contacted"].includes(row.status)||status==="invited"&&!!row.trial_invited_at||status==="not_invited"&&!row.trial_invited_at&&row.status!=="declined"||row.status===status;}
