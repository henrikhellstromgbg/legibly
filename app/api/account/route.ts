import { cookies } from 'next/headers'
import { api,body,HttpError,json,user } from '@/lib/http'
import { getStore } from '@/lib/store'
import { assertSameOrigin, loginAccount, registerAccount,SESSION_COOKIE,verifyPassword } from '@/lib/auth'
export const runtime='nodejs'
export async function POST(request:Request) {return api(async()=>{
 try{assertSameOrigin(request)}catch{throw new HttpError(403,'A same-origin request is required.')}
 const input=await body(request),store=getStore(),jar=await cookies()
 if(input.action==='logout') {const raw=jar.get(SESSION_COOKIE)?.value;if(raw)await store.revokeSession(raw);jar.delete(SESSION_COOKIE);return json({ok:true})}
 if(input.action==='delete') {const account=await user(request);const record=await store.findAccountByEmail(account.email);if(typeof input.password!=='string'||!record||!await verifyPassword(input.password,record.passwordHash))throw new HttpError(403,'Confirm your password.');await store.deleteAccount(account.id);jar.delete(SESSION_COOKIE);return json({ok:true})}
 if(!['register','login'].includes(String(input.action))||typeof input.email!=='string'||typeof input.password!=='string')throw new HttpError(400,'Enter an email and password.')
 await store.consumeBudget('auth:deployment',60,3600000)
 const result=await (input.action==='register'?registerAccount:loginAccount)(store,input.email,input.password)
 const previous=jar.get(SESSION_COOKIE)?.value;if(previous)await store.revokeSession(previous)
 jar.set(SESSION_COOKIE,result.token,{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:30*86400})
 return json({account:{...result.account,trialEndsAt:result.account.trialUntil}})
})}
