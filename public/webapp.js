/* Webapp evento: Live (programma con barra del tempo), Il mio tavolo, Domande, Foto */
(() => {
  const I18N = {
    it: { live: 'Live', table: 'Il mio tavolo', qa: 'Domande', photos: 'Foto', info: 'Info',
      types: { marker: '', sessione: '', workshop: 'Workshop', qa: 'Q&A', pausa: 'Pausa', serale: 'Serata', facoltativo: 'Facoltativo' },
      infoIntro: 'Luoghi, parcheggi, metro e contatti.',
      installTitle: 'Salva l’app sul telefono', installText: 'Un tocco e la ritrovi nella schermata Home, a tutto schermo.', installBtn: 'Aggiungi alla Home', installLater: 'Non ora',
      installIos: 'Su iPhone: tocca il pulsante Condividi <span class="iosshare">⎙</span> in basso e poi «Aggiungi alla schermata Home».', navGoogle: 'Naviga con Google Maps →', dress: 'Dress code: business casual', contact: 'Riferimento evento',
      now: 'In corso ora', next: 'Prossimo', later: 'Più tardi', done: 'Concluso', today: 'Oggi', navigate: 'Portami lì', noProgram: 'Programma in arrivo.',
      ended: 'Programma concluso. Grazie di essere stati con noi!', notStarted: n => `Si comincia tra ${n}`, elapsed: (a, b) => `${a} di ${b} min`,
      days: ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'],
      qaIntro: 'Hai una domanda per i relatori o per l’organizzazione? Scrivila qui: lo staff la legge e, se utile a tutti, la pubblica con la risposta.',
      pendingApproval: 'In attesa di approvazione: la vedi solo tu', deleteQ: 'Elimina', deletedQ: 'Domanda eliminata',
      yourName: 'Il tuo nome', question: 'La tua domanda…', send: 'Invia', sent: 'Domanda inviata! La vedrai pubblicata appena lo staff la approva.', answered: 'Risposta', pending: 'in attesa', noQa: 'Nessuna domanda ancora: rompi il ghiaccio tu.',
      photosIntro: 'Carica le tue foto dell’evento e sfoglia quelle di tutti.', upload: 'Carica foto', uploading: 'Caricamento…', uploadingHq: 'invio dell’originale in alta risoluzione…', downloadAll: n => `Scarica tutte le foto (${n})`, deletePhoto: 'Elimina la mia foto', deletedPhoto: 'Foto eliminata', downloadOne: 'Scarica questa foto', progress: (i, n, pct) => `Foto ${i} di ${n} · ${pct}%`, preparing: (i, n) => `Preparo la foto ${i} di ${n}…`, zipping: (a, b) => `Preparo l’archivio: ${a} di ${b}…`, zipReady: 'Archivio pronto', zipFail: 'Download non riuscito, riprova con una connessione migliore.', uploaded: n => `${n} foto caricate`, noPhotos: 'Ancora nessuna foto: fai tu la prima!', by: 'di', close: 'Chiudi',
      error: 'Qualcosa è andato storto, riprova.', tooMany: 'Hai raggiunto il limite per ora, riprova più tardi.' },
    fr: { live: 'Live', table: 'Ma table', qa: 'Questions', photos: 'Photos', info: 'Infos',
      types: { marker: '', sessione: '', workshop: 'Atelier', qa: 'Q&R', pausa: 'Pause', serale: 'Soirée', facoltativo: 'Facultatif' },
      infoIntro: 'Lieux, parkings, métro et contacts.',
      installTitle: 'Enregistre l’app sur ton téléphone', installText: 'Un geste et tu la retrouves sur l’écran d’accueil, en plein écran.', installBtn: 'Ajouter à l’accueil', installLater: 'Plus tard',
      installIos: 'Sur iPhone : touche le bouton Partager <span class="iosshare">⎙</span> en bas, puis « Sur l’écran d’accueil ».', navGoogle: 'Naviguer avec Google Maps →', dress: 'Dress code : business casual', contact: 'Contact événement',
      now: 'En ce moment', next: 'À suivre', later: 'Plus tard', done: 'Terminé', today: 'Aujourd’hui', navigate: 'M’y emmener', noProgram: 'Programme à venir.',
      ended: 'Programme terminé. Merci d’avoir été avec nous !', notStarted: n => `On commence dans ${n}`, elapsed: (a, b) => `${a} sur ${b} min`,
      days: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
      qaIntro: 'Une question pour les intervenants ou l’organisation ? Écris-la ici : le staff la lit et, si elle est utile à tous, la publie avec la réponse.',
      pendingApproval: 'En attente d’approbation : toi seul la vois', deleteQ: 'Supprimer', deletedQ: 'Question supprimée',
      yourName: 'Ton nom', question: 'Ta question…', send: 'Envoyer', sent: 'Question envoyée ! Elle sera publiée dès que le staff l’aura approuvée.', answered: 'Réponse', pending: 'en attente', noQa: 'Pas encore de question : brise la glace !',
      photosIntro: 'Partage tes photos de l’événement et parcours celles de tout le monde.', upload: 'Ajouter des photos', uploading: 'Envoi…', uploadingHq: 'envoi de l’original en haute résolution…', downloadAll: n => `Télécharger toutes les photos (${n})`, deletePhoto: 'Supprimer ma photo', deletedPhoto: 'Photo supprimée', downloadOne: 'Télécharger cette photo', progress: (i, n, pct) => `Photo ${i} sur ${n} · ${pct}%`, preparing: (i, n) => `Préparation de la photo ${i} sur ${n}…`, zipping: (a, b) => `Préparation de l’archive : ${a} sur ${b}…`, zipReady: 'Archive prête', zipFail: 'Téléchargement échoué, réessaie avec une meilleure connexion.', uploaded: n => `${n} photos envoyées`, noPhotos: 'Pas encore de photo : fais la première !', by: 'de', close: 'Fermer',
      error: 'Quelque chose a cloché, réessaie.', tooMany: 'Limite atteinte pour le moment, réessaie plus tard.' },
  };
  let lang = localStorage.getItem('lang') || ((navigator.language || 'it').toLowerCase().startsWith('fr') ? 'fr' : 'it');
  const t = k => I18N[lang][k];
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const api = async (path, opts = {}) => {
    const r = await fetch(path, { credentials: 'same-origin', ...opts, headers: opts.body && !(opts.body instanceof FormData) ? { 'content-type': 'application/json', ...(opts.headers || {}) } : (opts.headers || {}), body: opts.body && !(opts.body instanceof FormData) ? JSON.stringify(opts.body) : opts.body });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || 'error'), { status: r.status, data });
    return data;
  };
  const TABS = ['live', 'table', 'qa', 'photos', 'info'];
  let tab = (location.hash || '').replace('#', '') || 'live'; if (!TABS.includes(tab)) tab = 'live';
  let program = [], me = null, timer = null, config = {};

  const TZ_OFFSET = '+01:00'; // Torino a dicembre (CET)
  const slotDate = (day, hhmm) => new Date(`${day}T${hhmm}:00${TZ_OFFSET}`);
  const fmtDay = day => { const d = slotDate(day, '12:00'); return `${t('days')[d.getDay()]} ${d.getDate()}`; };
  const mapsUrl = s => s.nav || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.address || s.place)}&travelmode=walking`;
  // "Portami lì" solo dove serve: la cena al ristorante e l'inizio di ogni giornata.
  const showNav = (s, all) => !!(s.address || s.nav) && (s.type === 'serale' || all.filter(x => x.day === s.day)[0] === s);
  const typeBadge = s => { const l = t('types')[s.type || 'sessione']; return l ? `<span class="tbadge ${s.type}">${l}</span>` : ''; };

  function setLang(l) { lang = l; localStorage.setItem('lang', l); document.documentElement.lang = l; document.querySelectorAll('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === l)); const hl = $('#homelink'); if (hl) hl.textContent = l === 'fr' ? '← Accueil' : '← Home'; window.TavoloGame.setLang(l); renderTabs(); render(); renderInstallBanner(); }
  const goHome = e => { e.preventDefault(); tab = 'live'; location.hash = 'live'; renderTabs(); render(); window.scrollTo(0, 0); };
  $('#homelink').onclick = goHome; $('#homehead').onclick = goHome;
  document.querySelectorAll('.lang button').forEach(b => b.onclick = () => setLang(b.dataset.lang));

  function renderTabs() {
    const icons = { live: '●', table: '🍽', qa: '💬', photos: '📷', info: 'ℹ' };
    $('#tabbar').innerHTML = TABS.map(k => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}"><span class="ic ${k === 'live' ? 'pulse' : ''}">${icons[k]}</span>${t(k)}</button>`).join('');
    $('#tabbar').querySelectorAll('button').forEach(b => b.onclick = () => { tab = b.dataset.tab; location.hash = tab; renderTabs(); render(); });
  }
  function render() { clearInterval(timer); window.TavoloGame.unmount(); ({ live: renderLive, table: renderTable, qa: renderQa, photos: renderPhotos, info: renderInfo })[tab](); }

  // ---------------------------------------------------------------- LIVE
  function renderLive() {
    if (!program.length) { app.innerHTML = `<div class="card"><p class="muted">${t('noProgram')}</p></div>`; return; }
    // La struttura della pagina viene costruita solo quando cambia qualcosa (uno slot inizia o finisce, o il
    // programma viene aggiornato); ogni secondo si aggiornano soltanto le barre e i minuti, senza ridisegnare.
    let signature = ''; let lastFetch = Date.now();
    const compute = () => {
      const now = Date.now();
      const slots = program.map(s => ({ ...s, from: slotDate(s.day, s.start).getTime(), to: slotDate(s.day, s.end).getTime() }));
      const state = x => now >= x.to ? 'past' : now >= x.from ? 'now' : 'future';
      return { now, slots, sig: slots.map(x => state(x)[0]).join('') + '|' + slots.length, state };
    };
    const build = ({ now, slots, state }) => {
      const current = slots.filter(x => state(x) === 'now');
      const upcoming = slots.filter(x => x.from > now);
      const days = [...new Set(slots.map(x => x.day))];
      let head = '';
      if (current.length) {
        head = current.map(x => `<div class="card nowcard" data-now="${x.day}T${x.start}"><div class="pill">${t('now')}</div> ${typeBadge(x)}<div class="nowtitle">${esc(x.title)}</div>
            <div class="nowmeta">${x.start}–${x.end}${x.place ? ` · ${esc(x.place)}` : ''}</div>${x.note ? `<div class="nowmeta">${esc(x.note)}</div>` : ''}
            <div class="livebar"><i data-bar style="width:0%"></i></div><div class="nowmeta" data-elapsed></div>
            ${showNav(x, slots) ? `<a class="btn small" href="${mapsUrl(x)}" target="_blank" rel="noopener">📍 ${t('navigate')}</a>` : ''}</div>`).join('');
      } else if (upcoming.length) {
        const n = upcoming[0];
        head = `<div class="card nowcard" data-next="${n.day}T${n.start}"><div class="pill grey">${t('next')}</div><div class="nowtitle">${esc(n.title)}</div><div class="nowmeta">${fmtDay(n.day)} · ${n.start}${n.place ? ` · ${esc(n.place)}` : ''}</div><p class="muted" data-countdown></p>
          ${showNav(n, slots) ? `<a class="btn small secondary" href="${mapsUrl(n)}" target="_blank" rel="noopener">📍 ${t('navigate')}</a>` : ''}</div>`;
      } else head = `<div class="card nowcard"><p>${t('ended')}</p></div>`;
      const list = days.map(d => `<div class="card"><h2 class="dayh">${fmtDay(d)}</h2>${slots.filter(x => x.day === d).map(x => {
        const st = state(x);
        return `<div class="slot ${st} t-${x.type || 'sessione'}" data-slot="${x.day}T${x.start}"><div class="slot-time">${x.start}</div><div class="slot-body"><div class="slot-title">${esc(x.title)} ${typeBadge(x)}</div>
          ${x.place ? `<div class="slot-place">${esc(x.place)}${showNav(x, slots) ? ` · <a href="${mapsUrl(x)}" target="_blank" rel="noopener">📍 ${t('navigate')}</a>` : ''}</div>` : ''}
          ${x.note ? `<div class="slot-place">${esc(x.note)}</div>` : ''}
          <div class="slotbar"><i data-slotbar style="width:${st === 'past' ? 100 : 0}%"></i></div></div></div>`; }).join('')}</div>`).join('');
      const scrollY = window.scrollY;
      app.innerHTML = head + list; window.scrollTo(0, scrollY);
    };
    const tick = ({ now, slots, state }) => {
      for (const x of slots) {
        if (state(x) !== 'now') continue;
        const pct = Math.min(100, ((now - x.from) / (x.to - x.from)) * 100);
        const key = `${x.day}T${x.start}`;
        const card = app.querySelector(`[data-now="${key}"]`);
        if (card) { card.querySelector('[data-bar]').style.width = pct + '%'; card.querySelector('[data-elapsed]').textContent = t('elapsed')(Math.floor((now - x.from) / 60000), Math.round((x.to - x.from) / 60000)); }
        const row = app.querySelector(`[data-slot="${key}"] [data-slotbar]`); if (row) row.style.width = pct + '%';
      }
      const next = app.querySelector('[data-next]');
      if (next) { const n = slots.find(x => `${x.day}T${x.start}` === next.dataset.next); if (n) { const mins = Math.round((n.from - now) / 60000); const when = mins < 60 ? `${mins} min` : mins < 24 * 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${Math.floor(mins / 1440)} g`; next.querySelector('[data-countdown]').textContent = t('notStarted')(when); } }
    };
    const paint = () => {
      const c = compute();
      if (c.sig !== signature) { signature = c.sig; build(c); }
      tick(c);
      // Ogni 10 minuti ricarico il programma dal server (eventuali modifiche dell'admin) e ricostruisco solo se è cambiato.
      if (Date.now() - lastFetch > 10 * 60 * 1000) {
        lastFetch = Date.now();
        api('/api/program').then(p => { const fresh = JSON.stringify(p.program || []); if (fresh !== JSON.stringify(program)) { program = p.program || []; signature = ''; paint(); } }).catch(() => {});
      }
    };
    paint(); timer = setInterval(paint, 1000);
  }

  // ---------------------------------------------------------------- IL MIO TAVOLO (il gioco, dentro la webapp)
  function renderTable() {
    window.TavoloGame.mount(app, { lang, onChange: g => { me = g; } });
  }

  // ---------------------------------------------------------------- DOMANDE
  async function renderQa() {
    const list = await api('/api/questions').catch(() => []);
    const savedName = localStorage.getItem('qaName') || '';
    app.innerHTML = `<div class="card"><h1>${t('qa')}</h1><p class="muted">${t('qaIntro')}</p>
      ${me ? `<p class="muted"><b>${esc(me.firstName)} ${esc(me.lastName)}</b></p>` : `<input type="text" id="qaName" placeholder="${t('yourName')}" value="${esc(savedName)}" autocomplete="name">`}
      <p></p><textarea id="qaText" rows="3" placeholder="${t('question')}" maxlength="500"></textarea><p></p>
      <button class="btn" id="qaSend">${t('send')}</button><p class="ok" id="qaMsg"></p></div>
      <div class="card">${list.length ? list.map(q => `<div class="qitem ${q.mine && !q.approved ? 'pending' : ''}"><div class="qtext">${esc(q.text)}</div>
        <div class="qmeta">${esc(q.author || 'Ospite')} · ${q.created_at.slice(11, 16)}${q.mine && !q.approved ? ` · <span class="tag pend">${t('pendingApproval')}</span>` : ''}${q.answered && !q.answer ? ` · <span class="tag">${t('answered')}</span>` : ''}${q.mine ? ` · <a href="#" class="qdel" data-qdel="${q.id}">${t('deleteQ')}</a>` : ''}</div>
        ${q.answer && q.approved ? `<div class="qanswer"><b>${t('answered')}:</b> ${esc(q.answer)}</div>` : ''}</div>`).join('') : `<p class="muted">${t('noQa')}</p>`}</div>`;
    app.querySelectorAll('a[data-qdel]').forEach(a => a.onclick = async e => { e.preventDefault(); if (!confirm(t('deleteQ') + '?')) return; try { await api(`/api/questions/${a.dataset.qdel}`, { method: 'DELETE' }); renderQa(); } catch (err) { alert(t('error')); } });
    $('#qaSend').onclick = async () => {
      const text = $('#qaText').value.trim(); const author = me ? '' : ($('#qaName')?.value || '').trim();
      if (text.length < 3) return;
      if (!me) localStorage.setItem('qaName', author);
      $('#qaSend').disabled = true;
      try { await api('/api/questions', { method: 'POST', body: { text, author } }); $('#qaMsg').textContent = t('sent'); setTimeout(renderQa, 800); }
      catch (e) { $('#qaMsg').textContent = e.status === 429 ? t('tooMany') : t('error'); $('#qaSend').disabled = false; }
    };
  }

  // ---------------------------------------------------------------- FOTO
  async function renderPhotos() {
    const list = await api('/api/photos').catch(() => []);
    const savedName = localStorage.getItem('qaName') || '';
    app.innerHTML = `<div class="card"><h1>${t('photos')}</h1><p class="muted">${t('photosIntro')}</p>
      ${me ? '' : `<input type="text" id="phName" placeholder="${t('yourName')}" value="${esc(savedName)}" autocomplete="name"><p></p>`}
      <label class="btn" for="phFile">📷 ${t('upload')}</label><input type="file" id="phFile" accept="image/*" multiple style="display:none"><div class="pbar hidden" id="phBar"><div class="pfill" id="phFill"></div></div><p class="muted" id="phMsg"></p>
      ${list.length ? `<button class="btn secondary" id="phZip">⬇ ${t('downloadAll')(list.length)}</button><p class="muted" id="zipMsg" style="margin-top:8px"></p>` : ''}</div>
      <div class="gallery">${list.length ? list.map(p => `<a class="ph ${p.mine ? 'mine' : ''}" href="#" data-id="${p.id}" title="${esc(p.author)}"><img loading="lazy" src="/api/photos/${p.id}/thumb" alt=""><span>${p.mine ? '● ' : ''}${esc(p.author)}</span></a>`).join('') : `<p class="muted">${t('noPhotos')}</p>`}</div>
      <div class="lightbox hidden" id="lb"><img id="lbImg" alt=""><div class="lbmeta" id="lbMeta"></div><div class="row"><button class="btn small secondary" id="lbClose">${t('close')}</button><a class="btn small" id="lbDown" href="#" download>⬇ ${t('downloadOne')}</a><button class="btn small hidden" id="lbDel">🗑 ${t('deletePhoto')}</button></div></div>`;
    // Upload con barra di avanzamento (XMLHttpRequest: fetch non espone i byte inviati).
    const xhrUpload = (url, body, headers, onProgress) => new Promise((resolve, reject) => {
      const x = new XMLHttpRequest(); x.open('POST', url); x.withCredentials = true;
      Object.entries(headers || {}).forEach(([k, v]) => x.setRequestHeader(k, v));
      x.upload.onprogress = ev => { if (ev.lengthComputable) onProgress(ev.loaded, ev.total); };
      x.onload = () => { let data = {}; try { data = JSON.parse(x.responseText || '{}'); } catch (e) {} if (x.status >= 200 && x.status < 300) resolve(data); else reject(Object.assign(new Error(data.error || 'error'), { status: x.status, data })); };
      x.onerror = () => reject(new Error('network')); x.send(body);
    });
    $('#phFile').onchange = async e => {
      const files = [...e.target.files]; if (!files.length) return;
      const author = me ? '' : ($('#phName')?.value || '').trim(); if (!me) localStorage.setItem('qaName', author);
      const bar = $('#phBar'), fill = $('#phFill'), msg = $('#phMsg'); bar.classList.remove('hidden'); fill.style.width = '0%';
      const N = files.length; let n = 0;
      const setBar = (i, frac) => { const pct = Math.min(100, Math.round(((i - 1) + Math.max(0, Math.min(1, frac))) / N * 100)); fill.style.width = pct + '%'; msg.textContent = t('progress')(i, N, pct); };
      for (let i = 1; i <= N; i++) {
        const f = files[i - 1];
        try {
          msg.textContent = t('preparing')(i, N);
          const { full, thumb, w, h } = await shrink(f);
          const withOrig = config.originals && f.size <= 30_000_000;
          const part1 = full.size + thumb.size, total = part1 + (withOrig ? f.size : 0);
          const fd = new FormData(); fd.append('photo', full, 'photo.jpg'); fd.append('thumb', thumb, 'thumb.jpg'); fd.append('width', w); fd.append('height', h); fd.append('author', author);
          const created = await xhrUpload('/api/photos', fd, {}, (loaded, tot) => setBar(i, (loaded / tot) * part1 / total)); n++;
          // Originale in alta risoluzione, in un secondo passaggio: se fallisce resta comunque la versione ridotta.
          if (withOrig) { try { await xhrUpload(`/api/photos/${created.id}/original`, f, { 'content-type': f.type || 'image/jpeg' }, (loaded, tot) => setBar(i, (part1 + (loaded / tot) * f.size) / total)); } catch (e) {} }
          setBar(i, 1);
        } catch (err) { msg.textContent = err.status === 429 ? t('tooMany') : t('error'); fill.style.width = '0%'; await new Promise(r => setTimeout(r, 1500)); }
      }
      fill.style.width = '100%'; msg.textContent = t('uploaded')(n);
      setTimeout(() => { bar.classList.add('hidden'); renderPhotos(); }, 900);
    };
    const zipBtn = $('#phZip');
    if (zipBtn) zipBtn.onclick = async () => {
      zipBtn.disabled = true; const msg = $('#zipMsg');
      try {
        if (!window.fflate) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = '/vendor/fflate.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
        const files = {}; let i = 0;
        for (const p of list) {
          msg.textContent = t('zipping')(++i, list.length);
          const r = await fetch(`/api/photos/${p.id}/full`); if (!r.ok) continue;
          const name = `foto-${String(p.id).padStart(4, '0')}-${(p.author || 'ospite').replace(/[^\w\-]+/g, '_').slice(0, 30)}.jpg`;
          files[name] = [new Uint8Array(await r.arrayBuffer()), { level: 0 }];
        }
        const zipped = window.fflate.zipSync(files);
        const blob = new Blob([zipped], { type: 'application/zip' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'partner-meeting-2026-foto.zip'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        msg.textContent = `${t('zipReady')} · ${(blob.size / 1048576).toFixed(0)} MB`;
      } catch (e) { msg.textContent = t('zipFail'); }
      zipBtn.disabled = false;
    };
    let current = null;
    app.querySelectorAll('.ph').forEach(a => a.onclick = ev => { ev.preventDefault(); const p = list.find(x => String(x.id) === a.dataset.id); current = p; $('#lbImg').src = `/api/photos/${p.id}/full`; const dl = $('#lbDown'); dl.href = `/api/photos/${p.id}/full?download=1`; dl.setAttribute('download', `partner-meeting-2026-foto-${String(p.id).padStart(4, '0')}.jpg`); $('#lbMeta').textContent = `${p.author} · ${p.created_at.slice(11, 16)}`; $('#lbDel').classList.toggle('hidden', !p.mine); $('#lb').classList.remove('hidden'); });
    $('#lbDel').onclick = async () => { if (!current || !confirm(t('deletePhoto') + '?')) return; try { await api(`/api/photos/${current.id}`, { method: 'DELETE' }); $('#lb').classList.add('hidden'); renderPhotos(); } catch (e) { alert(t('error')); } };
    $('#lbClose').onclick = () => $('#lb').classList.add('hidden'); $('#lb').onclick = e => { if (e.target.id === 'lb') $('#lb').classList.add('hidden'); };
  }
  // Ridimensiona sul telefono: piena 1600px (JPEG 0.82), anteprima 400px.
  async function shrink(file) {
    const bmp = await createImageBitmap(file).catch(() => null);
    if (!bmp) throw new Error('decode');
    const make = (max, q) => { const sc = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return new Promise(res => c.toBlob(b => res({ blob: b, w: c.width, h: c.height }), 'image/jpeg', q)); };
    const full = await make(1600, 0.82), thumb = await make(400, 0.7);
    return { full: full.blob, thumb: thumb.blob, w: full.w, h: full.h };
  }

  // ---------------------------------------------------------------- INFO (dal brief ufficiale)
  function renderInfo() {
    const nav = (url, label) => `<a class="btn small" href="${url}" target="_blank" rel="noopener">${label || t('navGoogle')}</a>`;
    const navSec = (url, label) => `<a class="btn small secondary" href="${url}" target="_blank" rel="noopener">${label}</a>`;
    const partner = `
      <div class="card"><h2>Eataly Lingotto</h2><p class="muted">Via Ermanno Fenoglietti 14, 10126 Torino</p>
        <p>All’ingresso prosegui dritto fino in fondo: scale e ascensore portano alla sala, segui le indicazioni «Meeting Danfoss».</p>
        <p class="muted">🅿️ Parcheggio a pagamento accanto a Eataly, lato Via Carlo Martinotti, pochi minuti a piedi dall’ingresso.<br>🚇 Metro linea 1, fermata Spezia, circa 300 m a piedi.</p>
        ${nav('https://www.google.com/maps/dir/?api=1&destination=Eataly+Torino+Lingotto,+Via+Ermanno+Fenoglietti+14,+10126+Torino&travelmode=driving')}</div>
      <div class="card"><h2>SNODO · OGR Torino</h2><p class="muted">Corso Castelfidardo 22, 10128 Torino · mercoledì 2 dicembre, ore 20:00</p>
        <p>Ritrovo alle 20:00 all’ingresso OGR (ingresso SNODO).</p><p class="muted">🅿️ Parcheggio sui controviali di Corso Castelfidardo.</p>
        ${nav('https://www.google.com/maps/dir/?api=1&destination=OGR+Torino,+Corso+Castelfidardo+22,+10128+Torino&travelmode=driving')}</div>
      <div class="card"><h2>Pista 500 · Lingotto</h2><p class="muted">Giovedì 3 dicembre, 14:30, facoltativa</p><p>La pista sul tetto del Lingotto, adiacente a Eataly, con vista su Torino.</p>
        ${navSec('https://www.google.com/maps/dir/?api=1&destination=Pista+500,+Via+Nizza+262,+Torino&travelmode=walking', t('navGoogle'))}</div>`;
    app.innerHTML = `<div class="card"><h1>${t('info')}</h1><p class="muted">${t('infoIntro')}</p><p>👔 ${t('dress')}</p><p class="muted">${t('contact')}: Lorenzo Colombo · <a href="mailto:lorenzo.colombo@danfoss.com">lorenzo.colombo@danfoss.com</a></p></div>${partner}`;
  }

  // ---------------------------------------------------------------- installazione come app (banner iniziale)
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; renderInstallBanner(); });
  window.addEventListener('appinstalled', () => { localStorage.setItem('installDismissed', 'done'); $('#installBanner').classList.add('hidden'); });
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  function renderInstallBanner() {
    const el = $('#installBanner'); if (!el) return;
    if (isStandalone() || localStorage.getItem('installDismissed')) { el.classList.add('hidden'); return; }
    const canPrompt = !!deferredInstall;
    el.className = 'install';
    el.innerHTML = `<img src="/img/icon-192.png" alt=""><div class="install-body"><b>${t('installTitle')}</b><div class="muted">${canPrompt ? t('installText') : isIos() ? t('installIos') : t('installText')}</div>
      <div class="row" style="margin:8px 0 0">${canPrompt ? `<button class="btn small" id="installGo">${t('installBtn')}</button>` : ''}<button class="btn small secondary" id="installLater">${t('installLater')}</button></div></div>`;
    const go = $('#installGo'); if (go) go.onclick = async () => { deferredInstall.prompt(); const r = await deferredInstall.userChoice.catch(() => null); deferredInstall = null; if (r && r.outcome === 'accepted') localStorage.setItem('installDismissed', 'done'); el.classList.add('hidden'); };
    $('#installLater').onclick = () => { localStorage.setItem('installDismissed', String(Date.now())); el.classList.add('hidden'); };
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

  // ---------------------------------------------------------------- avvio
  (async () => {
    try { const [p, m, cfg] = await Promise.all([api('/api/program'), api('/api/me?locale=' + lang), api('/api/config')]); program = p.program || []; me = m.guest; config = cfg || {}; } catch (e) {}
    setLang(lang);
    renderInstallBanner();
  })();
})();
