import {writeFile} from "node:fs/promises";
import {brandedEmail} from "../server/email-design.js";
const secure="For your security, this link is personal. Please do not share it. If you did not request this action, you can ignore this email or contact us.";
const actions={
 recovery:{subject:"Reset your Sandō member portal password",title:"Choose a new password",paragraphs:["We received a request to reset the password for your Karate Club Sandō account.","Use the secure link below to choose a new password and regain access to your member portal."],cta:"Reset my password"},
 confirmation:{subject:"Confirm your email address | Karate Club Sandō",title:"Confirm your email address",paragraphs:["Thank you for connecting with Karate Club Sandō.","Please confirm your email address so we can securely set up your account. Email verification does not by itself confirm membership."],cta:"Confirm my email address"},
 magic_link:{subject:"Your secure Sandō sign-in link",title:"Sign in to your member portal",paragraphs:["Here is your secure, personal sign-in link for the Sandō member portal.","Use the button below to access your account."],cta:"Sign in to my account"},
 email_change:{subject:"Confirm your Sandō email address change",title:"Confirm your new email address",paragraphs:["A request was received to change the email address associated with your Sandō account.","Use the secure link below to confirm this change. If you did not request it, contact us."],cta:"Confirm email change"},
 reauthentication:{subject:"Your Sandō verification code",title:"Verify your identity",paragraphs:["To protect your account, we need to verify your identity before continuing.","Enter this one-time code in the member portal where it was requested."],code:"{{ .Token }}",notice:"Keep this code private. Never share it. If you did not request this action, contact us."}
};
for(const [name,t] of Object.entries(actions)){
 const html=brandedEmail({title:t.title,paragraphs:t.paragraphs,action:t.cta?{url:"{{ .ConfirmationURL }}",label:t.cta}:undefined,code:t.code,notice:t.notice||secure});
 await writeFile(new URL("../supabase/templates/"+name+".html",import.meta.url),html+"\n");
 await writeFile(new URL("../supabase/templates/"+name+"-subject.txt",import.meta.url),t.subject+"\n");
}
