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
const admin=(path,method='GET',data,headers={})=>{let body=data===undefined?undefined:JSON.stringify(data);return route(new Request('https://mennu.com/blog/admin'+path,{method,body,headers:{origin:'https://mennu.com','content-type':'application/json',...headers}}),env,()=>true)};
const pub=(path,opts)=>route(new Request('https://mennu.com/blog'+path,opts),env,()=>false);
assert.equal((await pub('')).status,200);
assert.equal((await pub('/admin')).status,403);
assert.equal(await authorized(new Request('https://mennu.com'),env),false);
assert.equal((await admin('')).status,200);
const id=crypto.randomUUID(),mid=crypto.randomUUID();
let draft={tags:['Art','art','Museum'],date:'2026-12-29',title:'First stop',text:'A private story <script>alert(1)</script>',media:[]};
let r=await (await admin('/api/entries/'+id,'PUT',{draft,mode:'draft',version:null})).json();assert.ok(r.version);assert.deepEqual(r.draft.tags,['Art','Museum']);
assert.equal((await pub('/entry/'+id)).status,404);
const bytes=new Uint8Array([255,216,255,217]);
const upl=await route(new Request('https://mennu.com/blog/admin/api/upload/'+id+'/'+mid,{method:'PUT',headers:{origin:'https://mennu.com','content-type':'image/jpeg','content-length':String(bytes.length)},body:bytes}),env,()=>true);assert.equal(upl.status,200,await upl.text());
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
assert.equal((await admin('/api/entries/'+id,'PUT',{draft,version:null,mode:'draft'},{origin:'https://evil.test'})).status,403);
// No required tag, title, or trip; a single sentence is a complete post.
const id2=crypto.randomUUID();
const plain={date:'2026-12-30',title:'',text:'A witty observation',media:[]};
const r2=await (await admin('/api/entries/'+id2,'PUT',{draft:plain,mode:'publish',version:null})).json();
assert.deepEqual(r2.published.tags,[]);
const direct=await(await pub('/entry/'+id2)).text();assert.ok(direct.includes('A witty observation'));assert.ok(!direct.includes('<h2>'));
// Legacy records are preserved in place and old trip names appear as tags.
const old=crypto.randomUUID(),oldTrip=crypto.randomUUID(),legacy={...plain,date:'2026-12-29',title:'Museum',tripId:oldTrip,tripName:'Winter trip',text:'Legacy post',publishedAt:'2026-12-29T10:00:00Z'};
await env.BUCKET.put('entries/'+old+'.json',JSON.stringify({id:old,draft:legacy,published:legacy,updatedAt:legacy.publishedAt}));
const home=await(await pub('')).text();assert.ok(home.indexOf('A witty observation')<home.indexOf('Legacy post'));assert.ok(home.includes('Winter trip'));
const tagPage=await(await pub('?tag=Winter%20trip')).text();assert.ok(tagPage.includes('Legacy post'));assert.ok(!tagPage.includes('A witty observation'));
assert.ok((await(await pub('?trip='+oldTrip)).text()).includes('Legacy post'));
const oldUrl=await route(new Request('https://mennu.com/travel/entry/'+old+'?x=1'),env,()=>false);
assert.equal(oldUrl.status,308);assert.equal(oldUrl.headers.get('Location'),'https://mennu.com/blog/entry/'+old+'?x=1');
const oldAdmin=await route(new Request('https://mennu.com/travel/admin'),env,()=>false);assert.equal(oldAdmin.status,308);assert.equal(oldAdmin.headers.get('Location'),'https://mennu.com/blog/admin');
console.log('PASS: draft privacy, media upload, authenticated access, publishing, range playback, draft edits, stale writes, unpublishing, deletion, XSS escaping, cross-origin protection.');


// Video posters inherit the original video's access rules.
const pid=crypto.randomUUID(),vid=crypto.randomUUID();
const videoDraft={date:'2026-12-29',title:'Video test',text:'',media:[]};
let pv=await (await admin('/api/entries/'+pid,'PUT',{draft:videoDraft,mode:'draft',version:null})).json();
const putBytes=(path,bytes,type)=>route(new Request('https://mennu.com/blog/admin/api'+path,{method:'PUT',headers:{origin:'https://mennu.com','content-type':type,'content-length':String(bytes.length)},body:bytes}),env,()=>true);
assert.equal((await putBytes('/upload/'+pid+'/'+vid,new Uint8Array([1,2,3]),'video/mp4')).status,200);
const jpeg=new Uint8Array([255,216,255,217]);
assert.equal((await putBytes('/poster/'+pid+'/'+vid,jpeg,'image/jpeg')).status,200);
videoDraft.media=[{id:vid,type:'video/mp4',caption:'Video'}];
pv=await (await admin('/api/entries/'+pid,'PUT',{draft:videoDraft,mode:'draft',version:pv.version})).json();
assert.equal((await pub('/poster/'+pid+'/'+vid)).status,404);
assert.equal((await admin('/poster/'+pid+'/'+vid)).status,200);
pv=await (await admin('/api/entries/'+pid,'PUT',{draft:videoDraft,mode:'publish',version:pv.version})).json();
const posterResp=await pub('/poster/'+pid+'/'+vid);assert.equal(posterResp.status,200);assert.equal(posterResp.headers.get('content-type'),'image/jpeg');
assert.ok((await (await pub('/entry/'+pid)).text()).includes('poster="/blog/poster/'+pid+'/'+vid+'"'));
pv=await (await admin('/api/entries/'+pid,'PUT',{draft:videoDraft,mode:'unpublish',version:pv.version})).json();
assert.equal((await pub('/poster/'+pid+'/'+vid)).status,404);
assert.equal((await admin('/api/entries/'+pid,'DELETE',{version:pv.version})).status,200);
assert.equal(await env.BUCKET.head('media/'+pid+'/'+vid+'.poster.jpg'),undefined);
console.log('PASS: video poster upload, publication, privacy, unpublish, deletion.');

// Share metadata and optional attachment album links.
const shareid=crypto.randomUUID(),first=crypto.randomUUID(),second=crypto.randomUUID();
let sd={date:'2026-12-29',title:'Record finds',text:'A collection',media:[]};
let sr=await(await admin('/api/entries/'+shareid,'PUT',{draft:sd,mode:'draft',version:null})).json();
for(const mid of [first,second])assert.equal((await putBytes('/upload/'+shareid+'/'+mid,jpeg,'image/jpeg')).status,200);
sd.media=[{id:first,type:'image/jpeg',caption:'First record',link:'https://open.spotify.com/album/test'},{id:second,type:'image/jpeg',caption:'Second record',link:'https://music.apple.com/us/album/example/123'}];
sr=await(await admin('/api/entries/'+shareid,'PUT',{draft:sd,mode:'publish',version:sr.version})).json();
const shareUrl=mid=>'https://mennu.com/blog/media/'+shareid+'/'+mid;
let shareHtml=await(await pub('/entry/'+shareid)).text();
assert.ok(shareHtml.includes('property="og:image" content="'+shareUrl(first)+'"'));
assert.ok(shareHtml.includes('Listen on Spotify')&&shareHtml.includes('Listen on Apple Music'));
sd.featureId=second;sr=await(await admin('/api/entries/'+shareid,'PUT',{draft:sd,mode:'draft',version:sr.version})).json();
shareHtml=await(await pub('/entry/'+shareid)).text();assert.ok(shareHtml.includes('property="og:image" content="'+shareUrl(first)+'"'));
sr=await(await admin('/api/entries/'+shareid,'PUT',{draft:sd,mode:'publish',version:sr.version})).json();
shareHtml=await(await pub('/entry/'+shareid)).text();assert.ok(shareHtml.includes('property="og:image" content="'+shareUrl(second)+'"'));
sd.media[0].link='javascript:alert(1)';
assert.equal((await admin('/api/entries/'+shareid,'PUT',{draft:sd,mode:'draft',version:sr.version})).status,400);
assert.ok(!(await(await admin('')).text()).includes('property="og:image"'));
console.log('PASS: default and selected share images, private draft changes, Spotify and Apple links, unsafe links rejected.');

// The Crate uses only published tagged image attachments from the existing blog.
const crateId=crypto.randomUUID(),streamId=crypto.randomUUID(),elusiveId=crypto.randomUUID();
let cd={date:'2026-12-29',title:'Records I Almost Bought',text:'Crate outing',tags:['The Crate'],media:[]};
let cr=await(await admin('/api/entries/'+crateId,'PUT',{draft:cd,mode:'draft',version:null})).json();
for(const mid of [streamId,elusiveId])assert.equal((await putBytes('/upload/'+crateId+'/'+mid,jpeg,'image/jpeg')).status,200);
cd.media=[{id:streamId,type:'image/jpeg',caption:'Streamable record',link:'https://waltwilkins.bandcamp.com/album/test'},{id:elusiveId,type:'image/jpeg',caption:'Elusive record'}];
cr=await(await admin('/api/entries/'+crateId,'PUT',{draft:cd,mode:'draft',version:cr.version})).json();
const cratePath=mid=>'/crate/'+crateId+'/'+mid;
assert.equal((await pub(cratePath(streamId))).status,404);
assert.ok(!(await(await pub('/crate')).text()).includes('Streamable record'));
cr=await(await admin('/api/entries/'+crateId,'PUT',{draft:cd,mode:'publish',version:cr.version})).json();
let ch=await(await pub('/crate')).text();
assert.ok(ch.includes('Streamable 1')&&ch.includes('Elusive 1')&&ch.includes('Streamable record')&&ch.includes('Elusive record'));
assert.ok(!ch.includes('First record'));
assert.ok((await(await pub('/crate?filter=streamable')).text()).includes('Streamable record'));
assert.ok(!(await(await pub('/crate?filter=streamable')).text()).includes('Elusive record'));
assert.ok((await(await pub('/crate?filter=elusive')).text()).includes('Elusive record'));
assert.ok((await(await pub(cratePath(streamId))).text()).includes('>Bandcamp</a>'));
assert.ok((await(await pub(cratePath(elusiveId))).text()).includes('Next time you see it in the wild, buy it!'));
assert.ok((await(await pub('/entry/'+crateId)).text()).includes('/blog'+cratePath(streamId)));
cd.media[0].caption='Private changed caption';
cr=await(await admin('/api/entries/'+crateId,'PUT',{draft:cd,mode:'draft',version:cr.version})).json();
assert.ok(!(await(await pub('/crate')).text()).includes('Private changed caption'));
cr=await(await admin('/api/entries/'+crateId,'PUT',{draft:cd,mode:'unpublish',version:cr.version})).json();
assert.equal((await pub(cratePath(streamId))).status,404);
assert.ok(!(await(await pub('/crate')).text()).includes('Streamable record'));
console.log('PASS: Crate gallery, detail links, filters, unrelated posts excluded, draft and unpublish privacy.');

// Official player URLs and additional Apple album links remain editable and draft-private.
cd.media[0].link='https://open.spotify.com/album/0YLSrpDNCRZueScNtiBKR1';
cd.media[0].appleLink='https://music.apple.com/us/album/welcome-to-goose-creek/715560740';
cr=await(await admin('/api/entries/'+crateId,'PUT',{draft:cd,mode:'publish',version:cr.version})).json();
assert.equal(cr.published.media[0].appleLink,cd.media[0].appleLink);
const detailPlayers=await pub(cratePath(streamId)), playerHtml=await detailPlayers.text();
assert.ok(playerHtml.includes('https://open.spotify.com/embed/album/0YLSrpDNCRZueScNtiBKR1'));
assert.ok(playerHtml.includes('https://embed.music.apple.com/us/album/welcome-to-goose-creek/715560740'));
assert.ok(detailPlayers.headers.get('content-security-policy').includes('frame-src https://open.spotify.com https://embed.music.apple.com'));
const galleryResponse=await pub('/crate'), galleryHtml=await galleryResponse.text();
assert.ok(galleryHtml.includes('>Spotify</a>')&&galleryHtml.includes('>Apple Music</a>'));
assert.ok(!galleryHtml.includes('<iframe'));
assert.ok(!galleryResponse.headers.get('content-security-policy').includes('frame-src'));
cd.media[0].appleLink='https://evil.example/album/123';
assert.equal((await admin('/api/entries/'+crateId,'PUT',{draft:cd,mode:'draft',version:cr.version})).status,400);
cd.media[0].appleLink='https://music.apple.com/us/album/welcome-to-goose-creek/715560740?i=123';
assert.equal((await admin('/api/entries/'+crateId,'PUT',{draft:cd,mode:'draft',version:cr.version})).status,400);
cd.media[0].appleLink='';
cd.media[0].link='https://open.spotify.com.evil.example/album/0YLSrpDNCRZueScNtiBKR1';
cr=await(await admin('/api/entries/'+crateId,'PUT',{draft:cd,mode:'publish',version:cr.version})).json();
assert.ok(!(await(await pub(cratePath(streamId))).text()).includes('<iframe'));
console.log('PASS: dual Spotify and Apple official embeds, gallery text links, CSP, invalid secondary link rejection and untrusted embed prevention.');
