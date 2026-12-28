export const groups={"4-12":"Enfants · 4–12 ans","13-17":"Adolescents · 13–17 ans","18+":"Adultes · 18+","mixed":"Adolescents + adultes"};
export const statuses={planned:"Planifiée",completed:"Terminée",cancelled:"Annulée"};
export const marks={unmarked:"Non renseigné",present:"Présent",absent:"Absent",excused:"Excusé"};
export function localDate(now=new Date()){const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Luxembourg",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
export function filterSessions(s,f,t=localDate()){return s.filter(x=>f==="all"||f==="today"&&x.session_date===t||f==="upcoming"&&x.session_date>=t&&x.status==="planned"||f==="past"&&(x.session_date<t||x.status!=="planned"));}
export function countMarks(r){const result={unmarked:0,present:0,absent:0,excused:0};for(const m of r)result[m.attendance_status||"unmarked"]++;return result;}
export function minutesValid(s,e){return /^([01]\d|2[0-3]):[0-5]\d$/.test(s)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(e)&&e>s;}
