import {NextResponse,type NextRequest} from 'next/server'
import {requestHost,canonicalRedirect,indexableHost} from './lib/hosts'
export function proxy(request:NextRequest){
 const info=requestHost(request.headers.get('host')||'')
 if(!info)return new NextResponse('Unrecognised host',{status:421,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}})
 const redirect=canonicalRedirect(info,request.nextUrl.protocol,request.nextUrl.pathname,request.nextUrl.search)
 if(redirect)return NextResponse.redirect(redirect,308)
 const headers=new Headers(request.headers)
 // Overwrite client/forwarded language hints. Public locale comes only from exact Host.
 const requested=request.nextUrl.searchParams.get('lang')||request.cookies.get('legibly_preview_locale')?.value
 const locale=info.kind==='public'?info.locale:requested==='en'?'en':'sv'
 headers.set('x-legibly-locale',locale)
 headers.delete('x-forwarded-host')
 const response=NextResponse.next({request:{headers}})
 if(info.kind!=='public'&&request.nextUrl.searchParams.has('lang'))response.cookies.set('legibly_preview_locale',locale,{sameSite:'lax',path:'/',httpOnly:true})
 response.headers.set('Vary','Host, Cookie')
 if(!indexableHost(request.headers.get('host')||'')||/^\/(api|dashboard|results|report|share|verify-email)(\/|$)/.test(request.nextUrl.pathname))response.headers.set('X-Robots-Tag','noindex, nofollow')
 if(/^\/(api|dashboard|results|report|share|verify-email)(\/|$)/.test(request.nextUrl.pathname))response.headers.set('Cache-Control','private, no-store')
 if(/^\/report(\/|$)/.test(request.nextUrl.pathname))response.headers.set('Referrer-Policy','no-referrer')
 return response
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico).*)']}
