// ROTA: lê nome, valor, descrição e foto de um link de produto (Mercado Livre, Amazon, etc.).
// Só aceita usuários logados no ROTA (token do Supabase) e só links https públicos.
const dns=require('dns').promises,net=require('net');
const SB=process.env.SUPABASE_URL||'https://juklxddeivpvirmleeni.supabase.co';
const KEY=process.env.SUPABASE_KEY||'sb_publishable_WgKafzamZvQMZENHlruxgg_Ptnox7JD';
const UA='Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const D={fetch:(...a)=>fetch(...a),lookup:(h)=>dns.lookup(h,{all:true})};
const erro=(m,s=400)=>Object.assign(new Error(m),{status:s});

function privado(ip){
  if(net.isIPv4(ip)){const[a,b]=ip.split('.').map(Number);
    return a===0||a===10||a===127||a>=224||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127)}
  const x=ip.toLowerCase();
  if(x==='::'||x==='::1'||x.startsWith('fc')||x.startsWith('fd')||/^fe[89ab]/.test(x))return true;
  const m=x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);return m?privado(m[1]):false}

async function seguro(u){
  let url;try{url=new URL(u)}catch(_){throw erro('Link inválido.')}
  const h=url.hostname;
  if(url.protocol!=='https:')throw erro('Use um link que comece com https://');
  if(url.username||url.password||net.isIP(h)||h==='localhost'||!h.includes('.'))throw erro('Link não permitido.');
  const a=await D.lookup(h).catch(()=>[]);
  if(!a.length)throw erro('Não encontrei esse site.');
  if(a.some(x=>privado(x.address)))throw erro('Link não permitido.');
  return url}

async function ler(r,max,truncar){
  const rd=r.body.getReader(),p=[];let n=0;
  for(;;){const{done,value}=await rd.read();if(done)break;n+=value.length;
    if(n>max){await rd.cancel();if(truncar){p.push(value.slice(0,value.length-(n-max)));break}throw erro('Arquivo grande demais.')}
    p.push(value)}
  return Buffer.concat(p)}

async function baixa(u,{max,accept,truncar}){
  let url=await seguro(u);const cadeia=[u];
  for(let i=0;i<5;i++){
    const r=await D.fetch(url,{redirect:'manual',signal:AbortSignal.timeout(8000),headers:{'user-agent':UA,accept,'accept-language':'pt-BR,pt;q=0.9'}});
    const loc=r.headers.get('location');
    if(r.status>=300&&r.status<400&&loc){const nx=new URL(loc,url).href;cadeia.push(nx);url=await seguro(nx);continue}
    if(!r.ok)throw Object.assign(erro('O site não permitiu ler esse link ('+r.status+'). Preencha manualmente.',422),{cadeia,http:r.status});
    return{buf:await ler(r,max,truncar),ct:r.headers.get('content-type')||'',url,cadeia}}
  throw erro('Muitos redirecionamentos.')}

const ent=s=>String(s||'').replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp);/gi,(m,e)=>{
  const t={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}[e.toLowerCase()];if(t)return t;
  const c=e[1]==='x'||e[1]==='X'?parseInt(e.slice(2),16):parseInt(e.slice(1),10);try{return String.fromCodePoint(c)}catch(_){return m}}).replace(/\s+/g,' ').trim();

function numero(x){
  if(typeof x==='number')return isFinite(x)&&x>0?x:0;
  let s=String(x==null?'':x).replace(/[^\d.,]/g,'');if(!s)return 0;
  const v=s.lastIndexOf(','),p=s.lastIndexOf('.');
  if(v>=0&&p>=0)s=v>p?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');
  else if(v>=0)s=s.replace(',','.');
  else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
  const n=Number(s);return isFinite(n)&&n>0?n:0}

function metas(html){
  const m={};
  for(const t of html.matchAll(/<meta\s+([^>]*?)\/?>/gi)){
    const a={};for(const k of t[1].matchAll(/([a-zA-Z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))a[k[1].toLowerCase()]=k[2]??k[3];
    const n=(a.property||a.name||a.itemprop||'').toLowerCase();if(n&&a.content!=null&&!(n in m))m[n]=ent(a.content)}
  return m}

function produtoLd(html){
  const achados=[];
  const vis=o=>{if(!o||typeof o!=='object')return;if(Array.isArray(o))return o.forEach(vis);
    const t=[].concat(o['@type']||[]);if(t.includes('Product'))achados.push(o);if(o['@graph'])vis(o['@graph'])};
  for(const s of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{vis(JSON.parse(s[1]))}catch(_){}}
  return achados[0]||null}

function extrair(html,base){
  const m=metas(html),ld=produtoLd(html)||{};
  const ofs=[].concat(ld.offers||[]).flatMap(o=>o&&o.offers?[].concat(o.offers):[o]);
  let preco=0,moeda='';
  for(const o of ofs){if(!o)continue;const n=numero(o.price??o.lowPrice??o.priceSpecification?.price);if(n){preco=n;moeda=o.priceCurrency||'';break}}
  if(!preco)preco=numero(m['product:price:amount']||m['og:price:amount']||m['price']);
  if(!moeda)moeda=m['product:price:currency']||m['og:price:currency']||m['pricecurrency']||'';
  const tit=(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1];
  let img=ld.image;if(Array.isArray(img))img=img[0];if(img&&typeof img==='object')img=img.url;
  img=img||m['og:image']||m['twitter:image'];
  try{if(img)img=new URL(img,base).href}catch(_){img=''}
  const nome=ent(ld.name||m['og:title']||m['twitter:title']||tit||'').slice(0,160);
  const descricao=ent(ld.description||m['og:description']||m['description']||'').slice(0,300);
  return{nome,descricao,preco,moeda,imagem:img||''}}

const GENERICO=/^(mercado\s*(libre|livre)|amazon(\.com\.br)?|shopee|magalu|magazine luiza|americanas|aliexpress|just a moment\.{0,3}|access denied|acesso negado|verifica[çc][aã]o.*|robot check|attention required.*|403 forbidden|login)$/i;
const util=d=>d.preco>0||(d.nome&&!GENERICO.test(d.nome));
function proximo(html,base,vistos){
  const c=[];
  const mr=html.match(/<meta[^>]+http-equiv=["']refresh["'][^>]+content=["'][^"']*url=([^"'>\s]+)/i);if(mr)c.push(mr[1]);
  const js=html.match(/(?:window\.|document\.|top\.)?location(?:\.href)?\s*(?:=|\.replace\(|\.assign\()\s*["']([^"']+)["']/i);if(js)c.push(js[1].replace(/\\u002F/gi,'/').replace(/\\\//g,'/'));
  const m=metas(html);if(m['og:url'])c.push(m['og:url']);
  const can=html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i);if(can)c.push(can[1]);
  for(const x of html.matchAll(/https?:\\?\/\\?\/[^"'\s<>\\]*mercadoliv?re\.com(?:\.br)?[^"'\s<>]*?(?:\/p\/MLB\d+|MLB-?\d{6,})[^"'\s<>]*/gi))c.push(x[0].replace(/\\\//g,'/'));
  for(const u of c){try{const h=new URL(ent(u).replace(/\\u002F/gi,'/'),base).href;if(!vistos.has(h)&&/^https:/.test(h))return h}catch(_){}}
  return ''}
function idMl(...t){for(const x of t){const m=String(x||'').match(/(?:wid|item_id|itemId)=MLB-?(\d{6,})/i);if(m)return'MLB'+m[1]}
  for(const x of t){const m=String(x||'').match(/MLB-?(\d{6,})/i);if(m)return'MLB'+m[1]}return''}
const corpo=async r=>{try{return ' '+(await r.text()).replace(/\s+/g,' ').slice(0,140)}catch(_){return''}};
let TK=null;
async function tokenMl(dg){
  const id=process.env.ML_APP_ID,sec=process.env.ML_SECRET;if(!id||!sec){dg&&dg.push('chaves_ml:ausentes_no_netlify');return''}
  if(TK&&TK.exp>Date.now()+60000)return TK.t;
  const r=await D.fetch('https://api.mercadolibre.com/oauth/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',accept:'application/json'},body:new URLSearchParams({grant_type:'client_credentials',client_id:id,client_secret:sec}).toString(),signal:AbortSignal.timeout(6000)}).catch(()=>null);
  if(!r||!r.ok){dg&&dg.push('token_ml:'+(r?r.status+await corpo(r):'sem_resposta'));return''}const j=await r.json().catch(()=>({}));if(!j.access_token){dg&&dg.push('token_ml:vazio');return''}
  TK={t:j.access_token,exp:Date.now()+(j.expires_in||3600)*1000};return TK.t}
async function cabMl(dg){const t=await tokenMl(dg);return t?{accept:'application/json',authorization:'Bearer '+t}:{accept:'application/json'}}
function idUp(...t){for(const x of t){const m=String(x||'').match(/MLBU\d{6,}/i);if(m)return m[0].toUpperCase()}return''}
async function apiUp(id,dg){
  try{const h=await cabMl(dg);if(!h.authorization)return null;
    const r=await D.fetch('https://api.mercadolibre.com/user-products/'+id,{signal:AbortSignal.timeout(6000),headers:h});if(!r.ok){dg&&dg.push('user_products:'+r.status+await corpo(r));return null}
    const j=await r.json();if(!j.name)return null;const p=j.pictures&&j.pictures[0];
    return{nome:ent(j.name).slice(0,160),descricao:'',preco:0,moeda:'BRL',imagem:(p&&(p.secure_url||p.url))||''}}catch(_){return null}}
async function apiProd(id,dg){
  try{const h=await cabMl(dg);if(!h.authorization)return null;
    const r=await D.fetch('https://api.mercadolibre.com/products/'+id,{signal:AbortSignal.timeout(6000),headers:h});if(!r.ok){dg&&dg.push('products:'+r.status+await corpo(r));return null}
    const j=await r.json();if(!j.name)return null;const p=j.pictures&&j.pictures[0],bb=j.buy_box_winner||{};
    return{nome:ent(j.name).slice(0,160),descricao:ent((j.short_description&&j.short_description.content)||'').slice(0,500),preco:numero(bb.price),moeda:bb.currency_id||'BRL',imagem:(p&&(p.secure_url||p.url))||''}}catch(_){return null}}
async function apiBusca(id,nome,dg){
  try{if(!nome)return null;const h=await cabMl(dg);if(!h.authorization)return null;
    const r=await D.fetch('https://api.mercadolibre.com/sites/MLB/search?limit=50&q='+encodeURIComponent(nome),{signal:AbortSignal.timeout(7000),headers:h});
    if(!r.ok){dg&&dg.push('busca:'+r.status+await corpo(r));return null}
    const j=await r.json(),x=(j.results||[]).find(y=>y.id===id);
    if(!x){dg&&dg.push('busca:item_fora_dos_resultados');return null}
    return{nome:ent(x.title).slice(0,160),descricao:'',preco:numero(x.price),moeda:x.currency_id||'BRL',imagem:String(x.thumbnail||'').replace(/^http:/,'https:').replace(/-I\.(jpg|webp)$/,'-O.$1')}}catch(_){return null}}
async function apiMl(id,dg){
  try{const h=await cabMl(dg);const r=await D.fetch('https://api.mercadolibre.com/items/'+id,{signal:AbortSignal.timeout(6000),headers:h});if(!r.ok){dg&&dg.push('items:'+r.status+await corpo(r));return null}
    const j=await r.json(),n=numero(j.price);if(!j.title)return null;
    let desc='';try{const rd=await D.fetch('https://api.mercadolibre.com/items/'+id+'/description',{signal:AbortSignal.timeout(5000),headers:h});if(rd.ok){const jd=await rd.json();desc=ent(jd.plain_text||'').slice(0,500)}}catch(_){}
    return{nome:ent(j.title).slice(0,160),descricao:desc,preco:n,moeda:j.currency_id||'BRL',imagem:(j.pictures&&j.pictures[0]&&(j.pictures[0].secure_url||j.pictures[0].url))||j.thumbnail||''}}catch(_){return null}}
async function resolve(url,dg=[]){
  const vistos=new Set();let alvo=url,ult=null,ultUrl=null,errPg=null;
  for(let i=0;i<4&&alvo;i++){
    vistos.add(alvo);let pg;try{pg=await baixa(alvo,{max:1.5e6,accept:'text/html,application/xhtml+xml',truncar:true})}catch(e){if(!e.status||e.status<400)throw e;errPg=e;dg.push('pagina:'+(e.http||e.status));(e.cadeia||[]).forEach(c=>vistos.add(c));break}
    const html=pg.buf.toString('utf8'),d=extrair(html,pg.url.href);vistos.add(pg.url.href);
    if(!ult||(!util(ult)&&util(d))||(util(d)&&d.preco>ult.preco)){ult=d;ultUrl=pg.url}
    if(d.preco>0)break;
    alvo=proximo(html,pg.url.href,vistos)}
  if(!(ult&&ult.preco>0)){const tudo=[...vistos].reverse().concat(ultUrl?[ultUrl.href]:[],[url]);const id=idMl(...tudo);if(!id)dg.push('sem_codigo_MLB_no_link');let a=id?await apiMl(id,dg):null;if(!a&&id)a=await apiProd(id,dg);if(!a&&id)a=await apiBusca(id,nomeDoLink(url),dg);if(!a){const up=idUp(...tudo);if(up)a=await apiUp(up,dg)}
    if(a&&(a.preco>0||!ult||!util(ult)))ult=a}
  if(ult&&!util(ult))dg.push('pagina_generica');
  if(!ult&&errPg)throw errPg;
  return{d:ult,url:ultUrl,dg}}

function nomeDoLink(u){try{
  const seg=new URL(u).pathname.split('/').map(x=>{try{return decodeURIComponent(x)}catch(_){return x}}).filter(x=>/[a-z]{3,}[a-z0-9]*-[a-z0-9-]*[a-z]{2,}/i.test(x)).sort((a,b)=>b.length-a.length);
  let t=(seg[0]||'').replace(/[-_]+(JM|NJ)$/i,'').replace(/\bMLB-?\d+/gi,'').replace(/[-_]+/g,' ').replace(/\s+/g,' ').trim();
  return t.length>=6?(t.charAt(0).toUpperCase()+t.slice(1)).slice(0,160):''}catch(_){return''}}

async function logado(tok){
  if(!tok)return false;
  const r=await D.fetch(SB+'/auth/v1/user',{headers:{apikey:KEY,authorization:'Bearer '+tok},signal:AbortSignal.timeout(6000)}).catch(()=>null);
  return !!(r&&r.ok)}

const R=(s,o)=>({statusCode:s,headers:{'content-type':'application/json','cache-control':'no-store'},body:JSON.stringify(o)});
exports.handler=async ev=>{
  try{
    if(ev.httpMethod!=='POST')return R(405,{erro:'Método não permitido.'});
    const tok=((ev.headers.authorization||ev.headers.Authorization||'').match(/^Bearer (.+)$/)||[])[1];
    if(!(await logado(tok)))return R(401,{erro:'Entre na sua conta para usar a busca.'});
    let url;try{url=JSON.parse(ev.body||'{}').url}catch(_){}
    if(typeof url!=='string'||url.length>2000)return R(400,{erro:'Link inválido.'});
    const dg=[];let rs=null;try{rs=await resolve(url,dg)}catch(e){if(!e.status||e.status<400)throw e;rs={err:e}}
    const d=rs.d;
    if(!d||!util(d)){const nm=nomeDoLink(url);if(nm)return R(200,{nome:nm,descricao:'',preco:0,moeda:'',imagem:'',fonte:new URL(url).hostname,parcial:true,diag:dg});
      if(rs.err)throw rs.err;return R(422,{erro:'Não consegui ler esse link (o site respondeu uma página genérica). Abra o link no navegador, copie o endereço da página do produto e cole aqui, ou preencha manualmente.',diag:dg})}
    d.fonte=rs.url?rs.url.hostname:new URL(url).hostname;
    if(d.imagem){try{const im=await baixa(d.imagem,{max:1.5e6,accept:'image/*'});
      if(/^image\/(jpeg|png|webp|gif)/i.test(im.ct))d.imagem='data:'+im.ct.split(';')[0]+';base64,'+im.buf.toString('base64');else d.imagem=''}catch(_){d.imagem=''}}
    d.diag=dg;return R(200,d)
  }catch(e){return R(e.status||500,{erro:e.status?e.message:'Não consegui ler esse link. Preencha manualmente.'})}};
exports._t={nomeDoLink,privado,seguro,extrair,numero,metas,util,proximo,idMl,resolve,D};
