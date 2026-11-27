/* Google's public HTML presentation supplies page order, revision, artwork and accessible text. */
(() => {
  const deckNav = document.querySelector('.category-nav');
  const labels = {personajes:'Personajes y vestuario', accesorios:'Accesorios y cotillón', show:'Información del show'};
  const clean = value => value.replace(/[\u200b\ufeff]/g, '').replace(/\s+/g,' ').trim();
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  function externalLink(value) {
    try {
      let u = new URL(value);
      if (u.hostname === 'www.google.com' && u.pathname === '/url') u = new URL(u.searchParams.get('q'));
      return u.protocol === 'https:' ? u.href : '';
    } catch { return ''; }
  }
  async function readDeck(key) {
    const base = 'https://docs.google.com/presentation/d/' + encodeURIComponent(key);
    const resp = await fetch(base + '/htmlpresent',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(25000)});
    if (!resp.ok) throw Error('Google Slides');
    const template = document.createElement('template');
    template.innerHTML = await resp.text();
    let revision;
    let previousGroup = 'show';
    const pages = Array.from(template.content.querySelectorAll('section.slide-content'), (node,index) => {
      const image = new URL(node.style.backgroundImage.slice(4,-1).replace(/^["']|["']$/g,''));
      if (image.origin !== 'https://docs.google.com' || image.pathname !== '/presentation/d/'+key+'/viewpage') throw Error('Imagen de Slides');
      const id = image.searchParams.get('pageid');
      const rev = image.searchParams.get('rev');
      if (!id || !rev || (revision && rev !== revision)) throw Error('Revisión incompleta');
      revision = rev;
      const lines = Array.from(node.querySelectorAll('p'), p => clean(p.textContent)).filter(Boolean);
      const first = normalize(lines[0] || '');
      const intro = (!index && !first) || /^(tematica\b|presentacion\b|personajes$|opening\b|ingreso de personajes|condiciones|recomendaciones|contacto)/.test(first) ||
        (index === 1 && lines.join(' ').length > 175);
      let category = 'personajes';
      if (intro || (index<4 && /^carnaval brasil$/i.test(clean(lines.join(' '))))) category='show';
      else if (/cotillon/.test(normalize(lines.join(' '))) || /^(accesorio|cuadro|marco (de|para) foto|alas (led|negras)|chaleco|cascos |vincha|sombreros |lentes |tutu led)/.test(first)) category='accesorios';
      else if (!first) category=previousGroup;
      previousGroup = category;
      const urls = Array.from(node.querySelectorAll('a[href]'), a => externalLink(a.getAttribute('href'))).filter(Boolean);
      const songs = [];
      for (const row of node.querySelectorAll('tr')) {
        const cells = Array.from(row.querySelectorAll('td'), c=>clean(c.textContent));
        const address = urls.find(u=>cells.some(v=>v.includes(u))) || externalLink(cells.at(-1) || '');
        if (address && cells.length>1) songs.push([cells.slice(0,-1).filter(Boolean).join(' · ') || 'Escuchar canción',address]);
      }
      const width=parseFloat(node.style.width), height=parseFloat(node.style.height);
      const captions=Array.from(node.querySelectorAll('.shape')).map(shape=>({
        name:clean(shape.querySelector('p')?.textContent || '').toLowerCase(),
        cx:(parseFloat(shape.style.left)+parseFloat(shape.style.width)/2)/width,
        y:parseFloat(shape.style.top)/width
      })).filter(c=>c.name);
      const mixed=category!=='show' && captions.some(a=>captions.some(b=>
        a.name!==b.name && Math.abs(a.cx-b.cx)>.19 && Math.abs(a.y-b.y)<.10));
      const photos=Array.from(node.querySelectorAll('.shape[role="img"]'),sh=>({
        x:parseFloat(sh.style.left), y:parseFloat(sh.style.top),
        w:parseFloat(sh.style.width), h:parseFloat(sh.style.height)
      })).filter(b=>b.h>height*.4 && b.w>width*.2 && b.w<width*.91 && b.x>=0 && b.y>=0 && b.x+b.w<=width+1 && b.y+b.h<=height+1);
      const titleShape=Array.from(node.querySelectorAll('.shape')).find(shape=>clean(shape.textContent).toLowerCase()===lines[0]?.toLowerCase());
      const cx=titleShape ? parseFloat(titleShape.style.left)+parseFloat(titleShape.style.width)/2 : null;
      photos.sort((a,b)=>cx===null ? a.x-b.x : Math.abs(a.x+a.w/2-cx)-Math.abs(b.x+b.w/2-cx));
      const box=photos[0];
      const crop=box && [box.y/height,1-(box.x+box.w)/width,1-(box.y+box.h)/height,box.x/width].map(x=>(Math.max(0,x)*100).toFixed(2)+'%').join(' ');
      let viewInset='', mixedInset='';
      if(photos.length && (mixed || (lines.length && lines.every(line=>line.toLowerCase()===lines[0].toLowerCase())))){
        const left=Math.min(...photos.map(p=>p.x)),top=Math.min(...photos.map(p=>p.y));
        const right=Math.max(...photos.map(p=>p.x+p.w)),bottom=Math.max(...photos.map(p=>p.y+p.h));
        const inset=[top/height,1-right/width,1-bottom/height,left/width].map(v=>(Math.max(0,v)*100)+'%').join(' ');
        if(mixed){
          if(photos.some(a=>photos.some(b=>Math.abs(a.x-b.x)>width*.15)))mixedInset=inset;
        }else viewInset=inset;
      }
      let columns=[];
      if(mixedInset){
        const bottom=Math.max(...photos.map(photo=>photo.y+photo.h));
        const centers=[];
        for(const x of photos.map(photo=>photo.x+photo.w/2).sort((a,b)=>a-b)){
          if(!centers.length || x-centers.at(-1)>width*.12)centers.push(x);
        }
        const groups=centers.map(()=>[]);
        const shapes=Array.from(node.querySelectorAll('.shape')).sort((a,b)=>parseFloat(a.style.top)-parseFloat(b.style.top));
        for(const sh of shapes){
          if(parseFloat(sh.style.top)<bottom-height*.08)continue;
          const x=parseFloat(sh.style.left)+parseFloat(sh.style.width)/2;
          const distances=centers.map(center=>Math.abs(x-center));
          const distance=Math.min(...distances);
          if(distance>width*.15)continue;
          const group=groups[distances.indexOf(distance)];
          for(const tag of sh.querySelectorAll('p')){
            const line=clean(tag.textContent);
            if(line && !group.includes(line))group.push(line);
          }
        }
        if(groups.length>1 && groups.every(group=>group.length))columns=groups;
      }
      const isOpening = /^(opening|ingreso de personajes)/.test(first);
      return {id,category,lines,urls,songs,isOpening,crop,viewInset,mixed,mixedInset,columns,image:image.href,
        full:base+'/export/png?pageid='+encodeURIComponent(id),
        source:base+'/edit#slide=id.'+encodeURIComponent(id)};
    });
    if (!pages.length) throw Error('Presentación vacía');
    return {revision,pages};
  }
  function addText(parent,text) {
    for (const chunk of text.split(/((?:S\s*\/\.?|US\$|\$)\s*\d+(?:[.,]\d+)*)/gi)) {
      if (/^(?:S\s*\/|US\$|\$)/i.test(chunk)) parent.append(el('strong',chunk,'price'));
      else parent.append(document.createTextNode(chunk));
    }
  }
  function link(label,url) {
    const a=el('a',label); a.href=url; a.target='_blank'; a.rel='noopener';return a;
  }
  function cardFor(p,theme) {
    if (p.isOpening) {
      const a=el('article','','opening');
      a.append(el('h2','Apertura del show'));
      const notes=p.lines.slice(1);
      const table=notes.findIndex(v=>/^(ingreso de personajes|personaje$|canci[oó]n$)/i.test(v));
      const info=el('p');addText(info,(table<0?notes:notes.slice(0,table)).join(' '));a.append(info);
      if (p.songs.length) {
        a.append(el('h3','Canciones de ingreso'));const ul=el('ul');
        for(const [label,url] of p.songs){const li=el('li');li.append(link(label,url));ul.append(li)}a.append(ul);
      }
      a.append(link('Ver ficha original',p.source));return a;
    }
    const a=el('a','','card');a.href=p.full;a.dataset.pageId=p.id;
    const img=new Image();img.alt='';img.loading='lazy';img.src=p.mixed?p.full:p.image;
    if(p.mixed){
      a.classList.add('mixed-slide');
      if(p.mixedInset && CSS.supports('object-view-box','inset(1%)')){
        img.src=p.image;img.style.objectViewBox='inset('+p.mixedInset+')';
        a.dataset.view=p.image;a.dataset.viewInset=p.mixedInset;
      }
    }
    if(!p.mixed && p.crop && p.category==='personajes' && CSS.supports('object-view-box','inset(1%)')){
      img.style.objectViewBox='inset('+p.crop+')';a.classList.add('portrait');
    }
    if(!p.mixed && p.viewInset && CSS.supports('object-view-box','inset(1%)')){
      a.dataset.view=p.image;a.dataset.viewInset=p.viewInset;
    }
    const first=p.lines[0] || '';
    const heading=first.length<=110 && first || theme;
    const h=el('h2');addText(h,heading);a.append(img,h);
    const details=p.lines.slice(first===heading?1:0).filter(line=>line.toLowerCase()!==heading.toLowerCase()).join('\n');
    if(details){const note=el('p');addText(note,details);a.append(note)}
    if(p.columns.length && a.dataset.viewInset){
      const captions=el('span','','photo-captions');
      for(const [name,...info] of p.columns){
        const col=el('span');col.append(el('strong',name));
        if(info.length)col.append(el('small',info.join(' · ')));
        captions.append(col);
      }
      a.append(captions);
    }
    return a;
  }
  async function deduplicate(pages) {
    const buckets=new Map();
    for(const page of pages){
      const key=JSON.stringify([page.lines,page.urls,page.songs]);
      if(!buckets.has(key))buckets.set(key,[]);
      buckets.get(key).push(page);
    }
    const removed=new Set();
    const queue=Array.from(buckets.values()).filter(matches=>matches.length>1);
    async function compare(){
      while(queue.length){
        const matches=queue.shift(),known=new Set();
        for(const p of matches){
          try {
            const r=await fetch(p.image,{credentials:'omit',signal:AbortSignal.timeout(8000)});
            if(!r.ok || !r.headers.get('content-type')?.startsWith('image/'))continue;
            const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer())).join(',');
            if(known.has(hash))removed.add(p.id);
            known.add(hash);
          } catch { /* Keep both entries when a comparison cannot be verified. */ }
        }
      }
    }
    await Promise.all([compare(),compare(),compare()]);
    return pages.filter(p=>!removed.has(p.id));
  }
  function render(deck,pages) {
    const main=document.querySelector('main');
    const panels=[];
    const buttons=[];
    for(const [key,label] of Object.entries(labels)){
      const subset=pages.filter(p=>p.category===key);
      if(!subset.length)continue;
      const panel=el('section','','grid gallery group-panel');panel.id=key;panel.setAttribute('aria-label',label);
      for(const page of subset)panel.append(cardFor(page,main.querySelector('h1').textContent));
      const button=el('button',label);button.type='button';button.dataset.group=key;button.setAttribute('aria-controls',key);
      buttons.push(button);panels.push(panel);
    }
    main.querySelectorAll('.group-panel').forEach(p=>p.remove());
    deckNav.replaceChildren(...buttons);
    main.querySelector('.bar').after(...panels);
    const hero=main.querySelector('.theme-hero img');
    if(hero)hero.src=(pages.find(p=>p.category==='personajes')||pages[0]).image;
    reindexCatalog();
  }
  if(deckNav) {
    const status=el('p','','drive-status');status.setAttribute('role','status');deckNav.before(status);
    let busy=false, revision=deckNav.dataset.revision, confirmed=false;
    async function refresh(){
      if(busy || document.hidden || document.querySelector('dialog[open]'))return;
      busy=true;
      if(!confirmed)status.textContent='Consultando Google Slides…';
      try {
        const deck=await readDeck(deckNav.dataset.deck);
        if(deck.revision!==revision){
          status.textContent='Actualizando las fichas desde Google Slides…';
          const pages=await deduplicate(deck.pages);
          if(document.querySelector('dialog[open]'))return;
          render(deck,pages);
          revision=deck.revision;
        }
        // Google rotates signed artwork URLs independently of the slide revision.
        const fresh=new Map(deck.pages.map(p=>[p.id,p.mixed && !p.mixedInset?p.full:p.image]));
        for(const card of deckNav.parentElement.querySelectorAll('[data-page-id]')){
          const img=card.querySelector('img'),url=fresh.get(card.dataset.pageId);
          if(url && url!==img.src && (!img.complete || !img.naturalWidth))img.src=url;
        }
        confirmed=true;status.textContent='Sincronizado con Google Slides';
      } catch {
        status.textContent='Google Slides no está disponible. Estás viendo la última versión cargada.';
      } finally {busy=false}
    }
    refresh();setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    document.querySelector('dialog')?.addEventListener('close',refresh);
  } else {
    startIndex().catch(()=>{});
  }
  async function startIndex(){
    const r=await fetch('fuentes.json',{cache:'no-cache'});if(!r.ok)return;
    const sources=new Map((await r.json()).map(s=>[s.slug,s]));
    const entries=Array.from(document.querySelectorAll('a.card'));
    const times=new WeakMap(), queue=new Set();
    let running=0;
    function request(card){
      if(Date.now()-(times.get(card)||0)<60000)return;
      queue.add(card);pump();
    }
    function pump(){
      while(running<3 && queue.size){
        const c=queue.values().next().value;queue.delete(c);times.set(c,Date.now());running++;
        update(c).catch(()=>{}).finally(()=>{running--;pump()});
      }
    }
    async function update(c){
      const slug=c.getAttribute('href').split('/')[1],s=sources.get(slug);
      if(!s)return;
      const deck=await readDeck(s.key);
      if(deck.revision===(c.dataset.liveRevision || s.revision))return;
      const pages=await deduplicate(deck.pages);
      c.dataset.liveRevision=deck.revision;
      c.dataset.terms=pages.flatMap(p=>p.lines).join(' ');
      c.querySelector('.small').textContent=pages.length+' fichas';
      c.querySelector('img').src=(pages.find(p=>p.category==='personajes')||pages[0]).image;
      reindexCatalog();
    }
    const visible=new Set();
    const observer=new IntersectionObserver(items=>items.forEach(i=>{
      if(i.isIntersecting){visible.add(i.target);request(i.target)}else visible.delete(i.target);
    }));
    entries.forEach(c=>observer.observe(c));
    let timer;
    function refreshIndex(){
      if(document.hidden)return;
      (search.value.trim()?entries:visible).forEach(request);
    }
    search.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(refreshIndex,450)});
    setInterval(refreshIndex,60000);document.addEventListener('visibilitychange',refreshIndex);
  }
})();
