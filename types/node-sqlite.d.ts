// Narrow declarations for the Node 24+ built-in used by this app. The existing
// @types/node20 package predates node:sqlite; no external database driver needed.
declare module 'node:sqlite' {
 export class DatabaseSync {
  constructor(filename:string)
  exec(sql:string):void
  prepare(sql:string):{run(...values:(string|number|null)[]):{changes:number|bigint};get(...values:(string|number|null)[]):Record<string,string|number|null>|undefined;all(...values:(string|number|null)[]):Record<string,string|number|null>[]}
  close():void
 }
}
