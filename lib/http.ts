import { cookies } from 'next/headers'
import { authenticate, assertSameOrigin, SESSION_COOKIE } from './auth.ts'
import { getStore } from './store.ts'
import {readLimitedJson,RequestBodyError} from './request-body.ts'
export const privateHeaders = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' }
export class HttpError extends Error {
 status:number
 constructor(status:number,message:string){super(message);this.status=status}
}
export function json(value: unknown, status = 200) { return Response.json(value, { status, headers: privateHeaders }) }
export const body = readLimitedJson
export async function user(request?: Request) {
 if(request && !['GET','HEAD'].includes(request.method)) {try {assertSameOrigin(request)} catch {throw new HttpError(403,'A same-origin request is required.')}}
 const account=await authenticate(getStore(),(await cookies()).get(SESSION_COOKIE)?.value)
 if(!account) throw new HttpError(401,'Sign in to continue.')
 return account
}
export async function api(action:()=>Promise<Response>):Promise<Response> {
 try{return await action()}catch(error){
  if(error instanceof HttpError || error instanceof RequestBodyError) return json({error:error.message},error.status)
  const message=error instanceof Error?error.message:'The request failed.'
  if(/Monitoring requires persistent storage/.test(message))return json({error:'Website scans and monitoring need the isolated persistent backend. This deployment serves local tools; no scan was run.'},503)
  if(/SQLITE|constraint|UNIQUE|database|ENOENT/i.test(message)) { console.error('Storage request failed');return json({error:'The request could not be completed.'},503) }
  return json({error:message},/allowance|limit|queue is full|Too many/.test(message)?429:400)
 }
}
export type IdContext = { params: Promise<{id:string}> }
