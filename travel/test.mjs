import assert from 'node:assert/strict';
import {route, authorized} from './worker.mjs';
class Bucket{
  data=new Map();
  async put(k,body,opts={}){const old=this.data.get(k);if(opts.onlyIf?.etagMatches&&old?.etag!==opts.onlyIf.etagMatches)return null;if(opts.onlyIf?.etagDoesNotMatch==='*'&&old)return null;const bytes=new Uint8Array(await new Response(body).arrayBuffer());const etag=crypto.randomUUID();const val={bytes,etag,httpEtag:'"'+etag+'"',size:bytes.byteLength,httpMetadata:opts.httpMetadata};this.data.set(k,val);return val}
  async get(k,opts){const o=this.data.get(k);if(!o)return null;const range=opts?.range;return {...o,body:range?o.bytes.slice(range.offset,range.offset+range.length):o.bytes,json:()=>JSON.parse(new TextDecoder().decode(o.bytes))}}
  async head(k){return this.data.get(k)}
  async list({prefix}){return {objects:[...this.data.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key})),truncated:false}}
  async delete(k){for(const a of Array.isArray(k)?k:[k])this.data.delete(a)}
}
const env={BUCKET:new Bucket(),ACCESS_AUD:'test'};
const admin=(path,method='GET',data,headers={})=>{let body=data===undefined?undefined:JSON.stringify(data);return route(new Request('https://mennu.com/travel/admin'+path,{method,body,headers:{origin:'https://mennu.com','content-type':'application/json',...headers}}),env,()=>true)};
const pub=(path,opts)=>route(new Request('https://mennu.com/travel'+path,opts),env,()=>false);
assert.equal((await pub('')).status,200);
assert.equal((await pub('/admin')).status,403);
assert.equal(await authorized(new Request('https://mennu.com'),env),false);
assert.equal((await admin('')).status,200);
const trip=await (await admin('/api/trips','POST',{name:'Winter trip'})).json();
const id=crypto.randomUUID(),mid=crypto.randomUUID();
let draft={tripId:trip.id,date:'2026-12-29',title:'First stop',text:'A private story <script>alert(1)</script>',media:[]};
let r=await (await admin('/api/entries/'+id,'PUT',{draft,mode:'draft',version:null})).json();assert.ok(r.version);
assert.equal((await pub('/entry/'+id)).status,404);
const bytes=new Uint8Array([255,216,255,217]);
const upl=await route(new Request('https://mennu.com/travel/admin/api/upload/'+id+'/'+mid,{method:'PUT',headers:{origin:'https://mennu.com','content-type':'image/jpeg','content-length':String(bytes.length)},body:bytes}),env,()=>true);assert.equal(upl.status,200,await upl.text());
draft.media=[{id:mid,type:'image/jpeg',caption:'Test'}];
r=await (await admin('/api/entries/'+id,'PUT',{draft,mode:'draft',version:r.version})).json();assert.ok(r.version);
assert.equal((await pub('/media/'+id+'/'+mid)).status,404);
assert.equal((await admin('/media/'+id+'/'+mid)).status,200);
r=await (await admin('/api/entries/'+id,'PUT',{draft,mode:'publish',version:r.version})).json();assert.ok(r.published);
const html=await (await pub('/entry/'+id)).text();assert.ok(html.includes('First stop'));assert.ok(!html.includes('<script>alert(1)</script>'));
assert.equal((await pub('/media/'+id+'/'+mid)).status,200);
const range=await pub('/media/'+id+'/'+mid,{headers:{Range:'bytes=1-2'}});assert.equal(range.status,206);assert.equal(range.headers.get('content-range'),'bytes 1-2/4');
draft.title='Secret new title';
r=await (await admin('/api/entries/'+id,'PUT',{draft,mode:'draft',version:r.version})).json();assert.equal(r.published.title,'First stop');assert.ok(!(await (await pub('')).text()).includes('Secret new title'));
assert.equal((await admin('/api/entries/'+id,'PUT',{draft,mode:'draft',version:'stale'})).status,409);
r=await (await admin('/api/entries/'+id,'PUT',{draft,mode:'unpublish',version:r.version})).json();assert.equal(r.published,null);assert.equal((await pub('/media/'+id+'/'+mid)).status,404);
assert.equal((await admin('/api/entries/'+id,'DELETE',{version:r.version})).status,200);
assert.equal((await admin('/media/'+id+'/'+mid)).status,404);
assert.equal((await admin('/api/trips','POST',{name:'external'},{origin:'https://evil.test'})).status,403);
console.log('PASS: draft privacy, media upload, authenticated access, publishing, range playback, draft edits, stale writes, unpublishing, deletion, XSS escaping, cross-origin protection.');
