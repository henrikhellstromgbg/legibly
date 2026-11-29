export class RequestBodyError extends Error {
 status:number
 constructor(status:number,message:string){super(message);this.status=status}
}
export async function readLimitedJson(request:Request,maxBytes=16384):Promise<Record<string,unknown>>{
 if(Number(request.headers.get('content-length'))>maxBytes)throw new RequestBodyError(413,'Request is too large.')
 const reader=request.body?.getReader()
 if(!reader)throw new RequestBodyError(400,'Enter valid request data.')
 const chunks:Uint8Array[]=[];let total=0
 try{
  while(true){const{done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maxBytes){await reader.cancel();throw new RequestBodyError(413,'Request is too large.')}chunks.push(value)}
 }finally{reader.releaseLock()}
 try{const value=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!value||typeof value!=='object'||Array.isArray(value))throw new Error();return value}catch{throw new RequestBodyError(400,'Enter valid request data.')}
}
