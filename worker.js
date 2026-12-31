/* پشتیبانی — Cloudflare Worker + Durable Object
   دو Secret لازم است: OWNER_EMAIL و OWNER_PASSWORD */
const PERMS = {view: 'دیدن پیام‌ها', reply: 'جواب دادن', close: 'بستن و باز کردن', delete: 'حذف پیام', block: 'مسدود کردن کاربر'};
const CATS = ['مشکل فنی بازی', 'حساب و سکه', 'خرید', 'گزارش تقلب و چیت', 'پیشنهاد', 'سایر'];
const DAY = 864e5;
const PAGE = "<!doctype html>\n<html lang=\"fa\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>پشتیبانی</title>\n<style>\n*{box-sizing:border-box}body{margin:0;background:linear-gradient(160deg,#141c3a,#2a1a4a);min-height:100vh;color:#eef;font:15px/1.8 Tahoma,sans-serif}\nheader{display:flex;justify-content:space-between;align-items:center;padding:12px 16px}header b{font-size:20px}\nmain{max-width:640px;margin:auto;padding:0 16px 40px}\n.card{background:#ffffff14;border:1px solid #ffffff22;border-radius:18px;padding:16px;margin-bottom:12px}\ninput,textarea,select{width:100%;padding:11px;margin:5px 0;border-radius:12px;border:1px solid #ffffff33;background:#0d1330;color:#fff;font:inherit}\ntextarea{min-height:110px;resize:vertical}\nbutton{font:inherit;border:0;border-radius:12px;padding:9px 16px;margin:4px 0 4px 4px;background:#4a6cf7;color:#fff;cursor:pointer}\nbutton.gray{background:#ffffff26}button.red{background:#d8434e}button.green{background:#1f9d63}button.on{background:#e8902a}\n.full{width:100%}.cats{display:grid;grid-template-columns:1fr 1fr;gap:8px}.cats button{margin:0;background:#ffffff1c}.cats button.on{background:#e8902a}\n.msg{padding:9px 13px;border-radius:14px;margin:7px 0;white-space:pre-wrap;overflow-wrap:anywhere;background:#ffffff1a;margin-left:36px}\n.msg.admin{background:#1f6f52;margin-left:0;margin-right:36px}.msg small,.muted{color:#b9c0e0;font-size:12px;display:block}\n.row{cursor:pointer;overflow-wrap:anywhere}.code{direction:ltr;font-size:26px;letter-spacing:3px;background:#fff;color:#14285c;border-radius:12px;text-align:center;padding:8px}\n.tag{font-size:12px;border-radius:8px;padding:1px 8px;background:#e8902a}.tag.answered{background:#1f9d63}.tag.closed{background:#666}\nlabel{display:inline-block;margin-left:12px}label input{width:auto;margin-left:4px}\n#toast{position:fixed;bottom:16px;right:16px;left:16px;text-align:center;background:#000d;border-radius:12px;padding:10px;display:none}\n</style></head><body>\n<header><b>🎧 پشتیبانی</b><button class=\"gray\" id=\"corner\">🔐 ورود ادمین</button></header>\n<main id=\"app\"></main><div id=\"toast\"></div>\n<script>\nconst $=s=>document.querySelector(s),app=$('#app');\nconst h=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.filter(k=>k!=null&&k!==false));return e;};\nconst btn=(text,fn,cls='')=>h('button',{textContent:text,className:cls,onclick:async e=>{const b=e.currentTarget;b.disabled=true;try{await fn();}catch(err){toast(err.message);}b.disabled=false;}});\nconst card=(...k)=>h('div',{className:'card'},...k);\nconst save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};\nconst load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d;}catch(e){return d;}};\nlet token=load('sup_token',''),me=null,PERMS={},cats=[],filter='open',timer;\nfunction toast(t){const e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(timer);timer=setTimeout(()=>e.style.display='none',3500);}\nasync function api(path,body={}){\n  let r,j;try{r=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(body)});j=await r.json();}catch(e){throw new Error('اتصال برقرار نشد.');}\n  if(r.status==401&&path!='login'){token='';me=null;save('sup_token','');corner();login();}\n  if(!r.ok)throw new Error(j.error||'خطا');return j;\n}\nconst when=t=>new Date(t).toLocaleString('fa-IR',{dateStyle:'short',timeStyle:'short'});\nconst STATUS={open:'منتظر جواب',answered:'جواب داده شده',closed:'بسته'};\nconst tag=s=>h('span',{className:'tag '+s,textContent:STATUS[s]});\nconst bubble=(m,who)=>h('div',{className:'msg '+m.from},m.text,h('small',{textContent:who+' · '+when(m.at)}));\nfunction show(...k){app.replaceChildren(...k.filter(x=>x!=null&&x!==false));scrollTo(0,0);}\nfunction corner(){const b=$('#corner');b.textContent=me?'⬅ خروج':'🔐 ورود ادمین';b.onclick=me?async()=>{try{await api('logout');}catch(e){}token='';me=null;save('sup_token','');corner();home();}:login;}\n\n/* ---------- کاربر ---------- */\nasync function home(){\n  try{cats=(await api('info')).cats;}catch(e){return show(card(e.message,h('br'),btn('دوباره',home)));}\n  let cat='';\n  const grid=h('div',{className:'cats'});\n  for(const c of cats){const b=h('button',{textContent:c,onclick:()=>{cat=c;grid.querySelectorAll('button').forEach(x=>x.className=x===b?'on':'');}});grid.append(b);}\n  const name=h('input',{placeholder:'اسم (اختیاری)',maxLength:40}),contact=h('input',{placeholder:'راه تماس، مثل آیدی روبیکا (اختیاری)',maxLength:80}),text=h('textarea',{placeholder:'پیامت را بنویس…',maxLength:2000});\n  const mine=load('sup_codes',[]),code=h('input',{placeholder:'کد پیگیری',dir:'ltr'});\n  show(card(h('b',{textContent:'۱) موضوع را انتخاب کن'}),grid),\n    card(h('b',{textContent:'۲) پیامت را بفرست'}),name,contact,text,btn('ارسال پیام',async()=>{\n      if(!cat)return toast('اول موضوع را انتخاب کن.');\n      const j=await api('new',{cat,text:text.value,name:name.value,contact:contact.value});\n      save('sup_codes',[{code:j.code,cat},...mine].slice(0,10));\n      show(card(h('b',{textContent:'✅ پیامت رسید'}),h('p',{textContent:'این کد را نگه دار؛ با آن جواب را می‌بینی:'}),h('div',{className:'code',textContent:j.code}),btn('دیدن گفت‌وگو',()=>chat(j.code),'green full'),btn('برگشت',home,'gray full')));\n    },'full')),\n    card(h('b',{textContent:'پیگیری جواب'}),...mine.map(m=>btn(m.cat+' — '+m.code,()=>chat(m.code),'gray full')),code,btn('دیدن جواب',()=>chat(code.value.trim()),'green full')));\n}\nasync function chat(code){\n  const draw=t=>{const text=h('textarea',{placeholder:'ادامه‌ی پیام…',maxLength:2000});\n    show(card(h('b',{textContent:t.cat+' '}),tag(t.status),...t.msgs.map(m=>bubble(m,m.from=='admin'?'پشتیبانی':'تو')),\n      t.status!='closed'&&text,t.status!='closed'&&btn('فرستادن',async()=>draw((await api('more',{code:t.code,text:text.value})).ticket),'full')),\n      btn('تازه کردن',()=>chat(t.code),'green'),btn('برگشت',home,'gray'));};\n  draw((await api('mine',{code})).ticket);\n}\n\n/* ---------- ادمین ---------- */\nfunction login(){\n  const email=h('input',{type:'email',placeholder:'ایمیل',dir:'ltr',autocomplete:'username'}),pass=h('input',{type:'password',placeholder:'رمز',dir:'ltr',autocomplete:'current-password'});\n  show(card(h('b',{textContent:'ورود ادمین'}),email,pass,btn('ورود',async()=>{token=(await api('login',{email:email.value,password:pass.value})).token;save('sup_token',token);await enter();},'full'),btn('برگشت',home,'gray full')));\n}\nasync function enter(){const j=await api('me');me=j.me;PERMS=j.perms;cats=j.cats;corner();await inbox();}\nconst tabs=cur=>h('div',{},btn('📥 پیام‌ها',inbox,cur=='in'?'on':'gray'),\n  me.owner&&btn('👥 ادمین‌ها',adminsView,cur=='ad'?'on':'gray'),me.owner&&btn('🗂 موضوع‌ها',catsView,cur=='ct'?'on':'gray'),\n  !me.owner&&btn('🔑 تغییر رمز',passView,cur=='pw'?'on':'gray'));\nasync function inbox(){\n  const j=await api('tickets',{status:filter});\n  show(tabs('in'),h('div',{},...[['open','منتظر'],['answered','جواب‌داده'],['closed','بسته'],['','همه']].map(([v,n])=>btn(n+(v?' ('+j.count[v].toLocaleString('fa-IR')+')':''),()=>{filter=v;return inbox();},filter==v?'on':'gray'))),\n    ...j.tickets.map(t=>h('div',{className:'card row',onclick:()=>open(t.code).catch(e=>toast(e.message))},h('b',{textContent:t.cat+' '}),tag(t.status),h('div',{textContent:t.last}),h('small',{className:'muted',textContent:(t.name||'بی‌نام')+' · '+when(t.updated)}))),\n    !j.tickets.length&&card('پیامی نیست.'));\n}\nasync function open(code){draw((await api('ticket',{code})).ticket);}\nfunction draw(t){\n  const can=p=>me.perms.includes(p),text=h('textarea',{placeholder:'جواب…',maxLength:2000}),act=async(path,extra)=>draw((await api(path,{code:t.code,...extra})).ticket);\n  show(tabs('in'),card(h('b',{textContent:t.cat+' '}),tag(t.status),h('small',{className:'muted',textContent:(t.name||'بی‌نام')+(t.contact?' · '+t.contact:'')+' · کد '+t.code}),\n      ...t.msgs.map(m=>bubble(m,m.from=='admin'?m.by:'کاربر')),can('reply')&&text,can('reply')&&btn('فرستادن جواب',()=>act('reply',{text:text.value}),'green full')),\n    btn('برگشت',inbox,'gray'),\n    can('close')&&btn(t.status=='closed'?'باز کردن':'بستن گفت‌وگو',()=>act('status',{closed:t.status!='closed'})),\n    can('block')&&btn(t.blocked?'رفع مسدودی':'مسدود کردن کاربر',()=>act('block',{on:!t.blocked}),'on'),\n    can('delete')&&btn('حذف',async()=>{if(!confirm('این گفت‌وگو برای همیشه پاک شود؟'))return;await api('remove',{code:t.code});await inbox();},'red'));\n}\nasync function adminsView(){\n  const j=await api('admins');\n  const form=(a)=>{\n    const email=h('input',{type:'email',placeholder:'ایمیل ادمین',dir:'ltr',value:a?a.email:'',readOnly:!!a}),name=h('input',{placeholder:'اسم',value:a?a.name:''}),\n      pass=h('input',{type:'text',dir:'ltr',autocomplete:'off',placeholder:a?'رمز تازه (خالی = همان قبلی)':'رمز (حداقل ۸ حرف)'});\n    const boxes=Object.entries(PERMS).map(([k,n])=>{const c=h('input',{type:'checkbox',value:k,checked:a?a.perms.includes(k):k=='view'||k=='reply',disabled:k=='view'});return [c,h('label',{},c,n)];});\n    return card(h('b',{textContent:a?a.name:'➕ ادمین تازه'}),email,name,pass,h('div',{},...boxes.map(x=>x[1])),\n      btn('ذخیره',async()=>{await api('admin-save',{email:email.value,name:name.value,password:pass.value,perms:boxes.filter(x=>x[0].checked).map(x=>x[0].value)});toast('ذخیره شد.');await adminsView();},'green'),\n      a&&btn('برداشتن ادمین',async()=>{if(!confirm('ادمین '+a.email+' برداشته شود؟'))return;await api('admin-remove',{email:a.email});await adminsView();},'red'));\n  };\n  show(tabs('ad'),form(),...j.admins.map(form),card(h('b',{textContent:'📜 کارهای اخیر'}),...j.log.slice(0,30).map(l=>h('small',{className:'muted',textContent:when(l.at)+' — '+l.who+' — '+l.what}))));\n}\nfunction catsView(){\n  const area=h('textarea',{value:cats.join('\\n')});\n  show(tabs('ct'),card(h('b',{textContent:'موضوع‌ها (هر خط یکی)'}),area,btn('ذخیره',async()=>{cats=(await api('cats-save',{text:area.value})).cats;toast('ذخیره شد.');},'green full')));\n}\nfunction passView(){\n  const old=h('input',{type:'password',placeholder:'رمز فعلی',dir:'ltr'}),nw=h('input',{type:'password',placeholder:'رمز تازه',dir:'ltr'});\n  show(tabs('pw'),card(old,nw,btn('تغییر رمز',async()=>{await api('password',{old:old.value,password:nw.value});token='';me=null;save('sup_token','');corner();login();toast('رمز عوض شد؛ دوباره وارد شو.');},'full')));\n}\ncorner();token?enter().catch(e=>{toast(e.message);home();}):home();\n</script></body></html>\n";

const json = (data, status = 200) => new Response(JSON.stringify(data), {status, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}});
const fail = (msg, status = 400) => { throw Object.assign(new Error(msg), {status}); };
const hex = buf => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const rand = n => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(n))].map(x => A[x % 32]).join(''); };
const str = (v, max) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').trim().slice(0, max);
const mail = v => str(v, 120).toLowerCase();
async function pbkdf(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000}, key, 256));
}

export class Desk {
  constructor(state, env) { this.db = state.storage; this.env = env; }

  async fetch(req) {
    try {
      const path = new URL(req.url).pathname.slice(5);
      const body = req.method === 'POST' ? await req.json().catch(() => fail('درخواست خراب است.')) : {};
      const ip = await sha('ip:' + (req.headers.get('cf-connecting-ip') || 'local'));
      const token = (req.headers.get('authorization') || '').replace('Bearer ', '');
      return json(await this.route(path, body || {}, ip, token));
    } catch (e) {
      if (!e.status) console.log(e.stack);
      return json({error: e.status ? e.message : 'خطای سرور'}, e.status || 500);
    }
  }

  /* محدودیت تعداد: هر کلید حداکثر max بار در بازه‌ی ms */
  async limit(key, max, ms, msg) {
    const k = 'r:' + key, now = Date.now();
    let r = await this.db.get(k);
    if (!r || r.until < now) r = {n: 0, until: now + ms};
    if (r.n >= max) fail(msg, 429);
    r.n++;
    await this.db.put(k, r);
  }
  async cats() { return (await this.db.get('cats')) || CATS; }
  async log(who, what) {
    const list = (await this.db.get('log')) || [];
    list.unshift({who, what, at: Date.now()});
    await this.db.put('log', list.slice(0, 200));
  }

  async session(token) {
    const s = token && await this.db.get('s:' + await sha(token));
    if (!s || s.exp < Date.now()) fail('دوباره وارد شو.', 401);
    if (s.owner) {
      if (s.mark !== await sha(mail(this.env.OWNER_EMAIL) + '\n' + this.env.OWNER_PASSWORD)) fail('دوباره وارد شو.', 401);
      return {email: s.email, owner: true, perms: Object.keys(PERMS)};
    }
    const a = await this.db.get('a:' + s.email);
    if (!a || a.salt !== s.mark) fail('دسترسی تو برداشته شده است.', 401);
    return {email: s.email, owner: false, perms: a.perms};
  }

  async route(path, b, ip, token) {
    const now = Date.now();

    /* ---------- کاربر ---------- */
    if (path === 'info') return {cats: await this.cats()};

    if (path === 'new') {
      if (await this.db.get('b:' + ip)) fail('ارسال پیام برای شما بسته شده است.', 403);
      const cat = str(b.cat, 40), text = str(b.text, 2000);
      if (!(await this.cats()).includes(cat)) fail('موضوع را انتخاب کن.');
      if (text.length < 5) fail('پیام خیلی کوتاه است.');
      await this.limit('new:' + ip, 5, 36e5, 'زیاد پیام فرستادی؛ یک ساعت دیگر دوباره بفرست.');
      const code = rand(10);
      await this.db.put('t:' + code, {code, cat, name: str(b.name, 40), contact: str(b.contact, 80), status: 'open', created: now, updated: now, ip,
        msgs: [{from: 'user', text, at: now}]});
      return {code};
    }

    if (path === 'mine' || path === 'more') {
      await this.limit('look:' + ip, 120, 6e5, 'کمی صبر کن.');
      const t = await this.db.get('t:' + str(b.code, 20).toUpperCase());
      if (!t) fail('پیامی با این کد پیدا نشد.', 404);
      if (path === 'more') {
        if (await this.db.get('b:' + ip) || await this.db.get('b:' + t.ip)) fail('ارسال پیام برای شما بسته شده است.', 403);
        const text = str(b.text, 2000);
        if (!text) fail('پیام خالی است.');
        if (t.status === 'closed') fail('این گفت‌وگو بسته شده؛ پیام تازه بفرست.');
        if (t.msgs.length >= 60) fail('این گفت‌وگو پر شده؛ پیام تازه بفرست.');
        await this.limit('more:' + ip, 20, 36e5, 'زیاد پیام فرستادی؛ کمی بعد دوباره بفرست.');
        t.msgs.push({from: 'user', text, at: now}); t.status = 'open'; t.updated = now;
        await this.db.put('t:' + t.code, t);
      }
      return {ticket: {code: t.code, cat: t.cat, status: t.status, msgs: t.msgs.map(m => ({from: m.from, text: m.text, at: m.at}))}};
    }

    /* ---------- ورود ---------- */
    if (path === 'login') {
      await this.limit('login:' + ip, 8, 9e5, 'تلاش زیاد بود؛ ۱۵ دقیقه‌ی دیگر امتحان کن.');
      const email = mail(b.email), password = String(b.password || '').slice(0, 200);
      if (!this.env.OWNER_EMAIL || !this.env.OWNER_PASSWORD) fail('Secretهای OWNER_EMAIL و OWNER_PASSWORD در کلودفلر ساخته نشده‌اند.', 500);
      let s = null;
      if (email === mail(this.env.OWNER_EMAIL)) {
        if (await sha(password) === await sha(String(this.env.OWNER_PASSWORD))) s = {owner: true, mark: await sha(email + '\n' + this.env.OWNER_PASSWORD)};
      } else {
        const a = await this.db.get('a:' + email);
        if (a && a.hash === await pbkdf(password, a.salt)) s = {owner: false, mark: a.salt};
      }
      if (!s) fail('ایمیل یا رمز اشتباه است.', 401);
      await this.db.delete('r:login:' + ip);
      const t = rand(40);
      await this.db.put('s:' + await sha(t), {...s, email, exp: now + 7 * DAY});
      return {token: t};
    }

    /* ---------- پنل ---------- */
    const me = await this.session(token);
    const need = p => { if (!me.perms.includes(p)) fail('اجازه‌ی این کار را نداری.', 403); };
    const ownerOnly = () => { if (!me.owner) fail('فقط سازنده می‌تواند.', 403); };

    if (path === 'me') return {me, perms: PERMS, cats: await this.cats()};
    if (path === 'logout') { await this.db.delete('s:' + await sha(token)); return {ok: true}; }

    if (path === 'tickets') {
      need('view');
      const all = [...(await this.db.list({prefix: 't:'})).values()].sort((x, y) => y.updated - x.updated);
      const count = {open: 0, answered: 0, closed: 0};
      for (const t of all) count[t.status]++;
      return {count, tickets: all.filter(t => !b.status || t.status === b.status).slice(0, 200)
        .map(t => ({code: t.code, cat: t.cat, name: t.name, status: t.status, updated: t.updated, last: t.msgs.at(-1).text.slice(0, 90)}))};
    }

    if (['ticket', 'reply', 'status', 'remove', 'block'].includes(path)) {
      need('view');
      const t = await this.db.get('t:' + str(b.code, 20));
      if (!t) fail('پیدا نشد.', 404);
      if (path === 'reply') {
        need('reply');
        const text = str(b.text, 2000);
        if (!text) fail('پیام خالی است.');
        t.msgs.push({from: 'admin', by: me.email, text, at: now}); t.status = 'answered'; t.updated = now;
        await this.db.put('t:' + t.code, t); await this.log(me.email, 'جواب به ' + t.code);
      }
      if (path === 'status') {
        need('close');
        t.status = b.closed ? 'closed' : 'open'; t.updated = now;
        await this.db.put('t:' + t.code, t); await this.log(me.email, (b.closed ? 'بستن ' : 'باز کردن ') + t.code);
      }
      if (path === 'remove') { need('delete'); await this.db.delete('t:' + t.code); await this.log(me.email, 'حذف ' + t.code); return {ok: true}; }
      if (path === 'block') {
        need('block');
        if (b.on) await this.db.put('b:' + t.ip, 1); else await this.db.delete('b:' + t.ip);
        await this.log(me.email, (b.on ? 'مسدود کردن فرستنده‌ی ' : 'رفع مسدودی ') + t.code);
      }
      const {ip: from, ...rest} = t;
      return {ticket: {...rest, blocked: !!await this.db.get('b:' + from)}};
    }

    if (path === 'password') {
      if (me.owner) fail('رمز سازنده را از Secretهای کلودفلر عوض کن.');
      const a = await this.db.get('a:' + me.email);
      if (a.hash !== await pbkdf(String(b.old || ''), a.salt)) fail('رمز فعلی اشتباه است.');
      const password = String(b.password || '');
      if (password.length < 8 || password.length > 200) fail('رمز تازه حداقل ۸ حرف باشد.');
      a.salt = rand(16); a.hash = await pbkdf(password, a.salt);
      await this.db.put('a:' + me.email, a);
      return {ok: true, relogin: true};
    }

    /* ---------- فقط سازنده ---------- */
    ownerOnly();
    const admins = async () => [...(await this.db.list({prefix: 'a:'})).values()].map(a => ({email: a.email, name: a.name, perms: a.perms}));
    const clean = list => Object.keys(PERMS).filter(p => p === 'view' || (Array.isArray(list) && list.includes(p)));

    if (path === 'admins') return {admins: await admins(), log: (await this.db.get('log')) || []};

    if (path === 'admin-save') {
      const email = mail(b.email), password = String(b.password || '');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('ایمیل درست نیست.');
      if (email === mail(this.env.OWNER_EMAIL)) fail('این ایمیل سازنده است.');
      let a = await this.db.get('a:' + email);
      if (!a && password.length < 8) fail('برای ادمین تازه رمز حداقل ۸ حرفی بده.');
      if (password && (password.length < 8 || password.length > 200)) fail('رمز حداقل ۸ حرف باشد.');
      a = a || {email};
      a.name = str(b.name, 40) || a.name || email; a.perms = clean(b.perms);
      if (password) { a.salt = rand(16); a.hash = await pbkdf(password, a.salt); }
      await this.db.put('a:' + email, a); await this.log(me.email, 'ذخیره‌ی ادمین ' + email);
      return {admins: await admins()};
    }
    if (path === 'admin-remove') {
      const email = mail(b.email);
      await this.db.delete('a:' + email); await this.log(me.email, 'برداشتن ادمین ' + email);
      return {admins: await admins()};
    }
    if (path === 'cats-save') {
      const list = [...new Set(String(b.text || '').split('\n').map(x => str(x, 40)).filter(Boolean))].slice(0, 20);
      if (!list.length) fail('دست‌کم یک موضوع لازم است.');
      await this.db.put('cats', list);
      return {cats: list};
    }
    fail('پیدا نشد.', 404);
  }
}

export default {
  async fetch(req, env) {
    const {pathname} = new URL(req.url);
    if (pathname.startsWith('/api/')) return env.DESK.get(env.DESK.idFromName('main')).fetch(req);
    if (pathname !== '/') return new Response('پیدا نشد', {status: 404});
    return new Response(PAGE, {headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
    }});
  },
};
