import { Resend } from 'resend'
import type {Repository} from './repository.ts'
export type Email = {to:string;subject:string;text:string;idempotencyKey:string}
export type EmailSender = (message:Email)=>Promise<void>
export function emailConfigured(env:Record<string,string|undefined>=process.env){return env.LEGIBLY_EMAIL_DELIVERY_ENABLED==='true'&&!!env.RESEND_API_KEY&&!!env.LEGIBLY_EMAIL_FROM&&!!env.LEGIBLY_ORIGIN}
export function configuredSender():EmailSender{
 if(!emailConfigured())throw new Error('Email delivery is not configured. No email has been sent.')
 const client=new Resend(process.env.RESEND_API_KEY)
 return async message=>{
  const result=await client.emails.send({from:process.env.LEGIBLY_EMAIL_FROM!,to:message.to,subject:message.subject,text:message.text},{idempotencyKey:message.idempotencyKey})
  if(result.error)throw new Error('The email provider could not accept this message.')
 }
}
export async function requestEmailVerification(store:Repository,accountId:string,origin:string,send:EmailSender){
 const account=await store.getAccount(accountId);if(!account)throw new Error('Account not found.')
 const challenge=await store.createEmailVerification(accountId)
 const link=new URL('/verify-email',origin);link.searchParams.set('token',challenge.token)
 await send({to:account.email,subject:'Verifiera din e-post för Legibly / Verify your email',text:`Du bad om att verifiera din e-post för Legibly. Bekräfta inom en timme:\n${link.href}\n\nYou requested email verification. Confirm within one hour. If you did not request this, ignore this email.`,idempotencyKey:`verify:${accountId}:${challenge.token}`})
}
export async function deliverNextSummary(store:Repository,send:EmailSender):Promise<boolean>{
 const message=await store.claimOutbox();if(!message)return false
 try{
  const payload=JSON.parse(message.payload) as {reportId:string;changes:{ruleId:string;status:string;affectedElementDelta?:number}[];unavailable:number}
  const account=await store.getAccount(message.accountId)
  if(!account?.emailVerified||!account.emailAlerts||!await store.getReport(message.accountId,payload.reportId)){await store.finishOutbox(message.id,true,Date.now(),message.attempts);return true}
  const meaningful=payload.changes.filter(change=>change.status!=='baseline'&&(change.status!=='recurring'||!!change.affectedElementDelta))
  const lines=meaningful.map(change=>`${change.ruleId}: ${change.status}${change.affectedElementDelta===undefined?'':` (${change.affectedElementDelta>0?'+':''}${change.affectedElementDelta} berörda element / affected elements)`}`)
  await send({to:message.recipient,subject:'Legibly: förändringar i tillgänglighetskontrollen / accessibility changes',text:`En ny rapport är klar. / A new report is ready.\n\n${lines.join('\n')}\n\n${payload.unavailable} sidtillstånd kunde inte jämföras. Pages/states without comparable evidence are not marked fixed.\n\nÖppna din privata arbetsyta: ${process.env.LEGIBLY_ORIGIN||'http://localhost:3002'}/dashboard\nStäng av sammanfattningar i arbetsytan. Disable summaries in the workspace.`,idempotencyKey:message.idempotencyKey})
  await store.finishOutbox(message.id,true,Date.now(),message.attempts)
 }catch{await store.finishOutbox(message.id,false,Date.now(),message.attempts)}
 return true
}
