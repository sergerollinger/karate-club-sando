import nodemailer from "nodemailer";
import {createTrialInviteHandler} from "../server/trial-invite.js";
const sender="info@sando.lu";
const port=Number(process.env.SANDO_SMTP_PORT||587);
const configured=()=>Boolean(process.env.SANDO_SMTP_PASSWORD)&&[465,587].includes(port);
const sendMail=async ({to,subject,text,html})=>{
 const transport=nodemailer.createTransport({
  host:process.env.SANDO_SMTP_HOST||"smtp.root.lu",port,
  secure:port===465,requireTLS:port===587,
  auth:{user:process.env.SANDO_SMTP_USER||sender,pass:process.env.SANDO_SMTP_PASSWORD},
  connectionTimeout:7000,greetingTimeout:7000,socketTimeout:10000,
  tls:{minVersion:"TLSv1.2",rejectUnauthorized:true},
  disableFileAccess:true,disableUrlAccess:true
 });
 try{
  const result=await transport.sendMail({from:{name:"Karate Club Sandō",address:sender},replyTo:sender,to,subject,text,html});
  if(!result.accepted?.length)throw Object.assign(Error("recipient_rejected"),{code:"EENVELOPE"});
 }finally{transport.close();}
};
const handler=createTrialInviteHandler({sendMail,configured});
export default {fetch:handler};
