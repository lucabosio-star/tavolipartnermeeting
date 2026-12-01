/* Webapp evento: Live (programma con barra del tempo), Il mio tavolo, Domande, Foto */
(() => {
  const I18N = {
    it: { live: 'Live', table: 'Il mio tavolo', qa: 'Domande', photos: 'Foto', info: 'Info',
      trackPartner: 'Partner Meeting', trackLeadership: 'Leadership', trackHint: 'Scegli il tuo programma',
      types: { marker: '', sessione: '', workshop: 'Workshop', qa: 'Q&A', pausa: 'Pausa', serale: 'Serata', facoltativo: 'Facoltativo' },
      infoIntro: 'Luoghi, parcheggi, metro e contatti.', navGoogle: 'Naviga con Google Maps →', dress: 'Dress code: business casual', contact: 'Riferimento evento',
      now: 'In corso ora', next: 'Prossimo', later: 'Più tardi', done: 'Concluso', today: 'Oggi', navigate: 'Portami lì', noProgram: 'Programma in arrivo.',
      ended: 'Programma concluso. Grazie di essere stati con noi!', notStarted: n => `Si comincia tra ${n}`, elapsed: (a, b) => `${a} di ${b} min`,
      days: ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'],
      tableIntro: 'Cinque domande, zero pensieri: scopri il tuo archetipo e il tavolo della cena. Chi ha già giocato ritrova il suo tavolo.', tableBtn: 'Trova il mio tavolo', tableAgain: 'Rivedi il mio tavolo',
      qaIntro: 'Hai una domanda per i relatori o per l’organizzazione? Scrivila qui: la vede lo staff e, se utile a tutti, la risposta compare sotto.',
      yourName: 'Il tuo nome', question: 'La tua domanda…', send: 'Invia', sent: 'Domanda inviata, grazie!', answered: 'Risposta', pending: 'in attesa', noQa: 'Nessuna domanda ancora: rompi il ghiaccio tu.',
      photosIntro: 'Carica le tue foto dell’evento e sfoglia quelle di tutti.', upload: 'Carica foto', uploading: 'Caricamento…', uploaded: n => `${n} foto caricate`, noPhotos: 'Ancora nessuna foto: fai tu la prima!', by: 'di', close: 'Chiudi',
      error: 'Qualcosa è andato storto, riprova.', tooMany: 'Hai raggiunto il limite per ora, riprova più tardi.' },
    fr: { live: 'Live', table: 'Ma table', qa: 'Questions', photos: 'Photos', info: 'Infos',
      trackPartner: 'Partner Meeting', trackLeadership: 'Leadership', trackHint: 'Choisis ton programme',
      types: { marker: '', sessione: '', workshop: 'Atelier', qa: 'Q&R', pausa: 'Pause', serale: 'Soirée', facoltativo: 'Facultatif' },
      infoIntro: 'Lieux, parkings, métro et contacts.', navGoogle: 'Naviguer avec Google Maps →', dress: 'Dress code : business casual', contact: 'Contact événement',
      now: 'En ce moment', next: 'À suivre', later: 'Plus tard', done: 'Terminé', today: 'Aujourd’hui', navigate: 'M’y emmener', noProgram: 'Programme à venir.',
      ended: 'Programme terminé. Merci d’avoir été avec nous !', notStarted: n => `On commence dans ${n}`, elapsed: (a, b) => `${a} sur ${b} min`,
      days: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
      tableIntro: 'Cinq questions, zéro prise de tête : découvre ton archétype et ta table pour le dîner. Qui a déjà joué retrouve sa table.', tableBtn: 'Trouver ma table', tableAgain: 'Revoir ma table',
      qaIntro: 'Une question pour les intervenants ou l’organisation ? Écris-la ici : le staff la voit et, si elle est utile à tous, la réponse apparaît en dessous.',
      yourName: 'Ton nom', question: 'Ta question…', send: 'Envoyer', sent: 'Question envoyée, merci !', answered: 'Réponse', pending: 'en attente', noQa: 'Pas encore de question : brise la glace !',
      photosIntro: 'Partage tes photos de l’événement et parcours celles de tout le monde.', upload: 'Ajouter des photos', uploading: 'Envoi…', uploaded: n => `${n} photos envoyées`, noPhotos: 'Pas encore de photo : fais la première !', by: 'de', close: 'Fermer',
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
  let program = [], me = null, timer = null;
  const qsTrack = new URLSearchParams(location.search).get('evento');
  let track = qsTrack === 'leadership' ? 'leadership' : qsTrack === 'partner' ? 'partner' : (localStorage.getItem('track') || 'partner');
  localStorage.setItem('track', track);
  const TZ_OFFSET = '+01:00'; // Torino a dicembre (CET)
  const slotDate = (day, hhmm) => new Date(`${day}T${hhmm}:00${TZ_OFFSET}`);
  const fmtDay = day => { const d = slotDate(day, '12:00'); return `${t('days')[d.getDay()]} ${d.getDate()}`; };
  const mapsUrl = s => s.nav || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.address || s.place)}&travelmode=walking`;
  const hasTracks = () => program.some(s => s.track === 'leadership') && program.some(s => s.track !== 'leadership');
  const trackChips = () => hasTracks() ? `<div class="chips-track"><span class="muted">${t('trackHint')}</span><button class="${track === 'partner' ? 'on' : ''}" data-track="partner">${t('trackPartner')}</button><button class="${track === 'leadership' ? 'on' : ''}" data-track="leadership">${t('trackLeadership')}</button></div>` : '';
  const bindTrack = () => app.querySelectorAll('[data-track]').forEach(b => b.onclick = () => { track = b.dataset.track; localStorage.setItem('track', track); render(); });
  const typeBadge = s => { const l = t('types')[s.type || 'sessione']; return l ? `<span class="tbadge ${s.type}">${l}</span>` : ''; };

  function setLang(l) { lang = l; localStorage.setItem('lang', l); document.documentElement.lang = l; document.querySelectorAll('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === l)); renderTabs(); render(); }
  document.querySelectorAll('.lang button').forEach(b => b.onclick = () => setLang(b.dataset.lang));

  function renderTabs() {
    const icons = { live: '●', table: '🍽', qa: '💬', photos: '📷', info: 'ℹ' };
    $('#tabbar').innerHTML = TABS.map(k => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}"><span class="ic ${k === 'live' ? 'pulse' : ''}">${icons[k]}</span>${t(k)}</button>`).join('');
    $('#tabbar').querySelectorAll('button').forEach(b => b.onclick = () => { tab = b.dataset.tab; location.hash = tab; renderTabs(); render(); });
  }
  function render() { clearInterval(timer); ({ live: renderLive, table: renderTable, qa: renderQa, photos: renderPhotos, info: renderInfo })[tab](); }

  // ---------------------------------------------------------------- LIVE
  function renderLive() {
    if (!program.length) { app.innerHTML = `<div class="card"><p class="muted">${t('noProgram')}</p></div>`; return; }
    const paint = () => {
      const now = Date.now();
      const slots = program.filter(s => !hasTracks() || (s.track || 'partner') === track).map(s => ({ ...s, from: slotDate(s.day, s.start).getTime(), to: slotDate(s.day, s.end).getTime() }));
      const current = slots.filter(s => now >= s.from && now < s.to);
      const upcoming = slots.filter(s => s.from > now);
      const days = [...new Set(slots.map(s => s.day))];
      let head = '';
      if (current.length) {
        head = current.map(s => {
          const pct = Math.min(100, ((now - s.from) / (s.to - s.from)) * 100);
          const el = Math.floor((now - s.from) / 60000), tot = Math.round((s.to - s.from) / 60000);
          return `<div class="card nowcard"><div class="pill">${t('now')}</div> ${typeBadge(s)}<div class="nowtitle">${esc(s.title)}</div>
            <div class="nowmeta">${s.start}–${s.end}${s.place ? ` · ${esc(s.place)}` : ''}</div>${s.note ? `<div class="nowmeta">${esc(s.note)}</div>` : ''}
            <div class="livebar"><i style="width:${pct}%"></i></div><div class="nowmeta">${t('elapsed')(el, tot)}</div>
            ${s.address ? `<a class="btn small" href="${mapsUrl(s)}" target="_blank" rel="noopener">📍 ${t('navigate')}</a>` : ''}</div>`;
        }).join('');
      } else if (upcoming.length) {
        const n = upcoming[0]; const mins = Math.round((n.from - now) / 60000);
        const when = mins < 60 ? `${mins} min` : mins < 24 * 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${Math.floor(mins / 1440)} g`;
        head = `<div class="card nowcard"><div class="pill grey">${t('next')}</div><div class="nowtitle">${esc(n.title)}</div><div class="nowmeta">${fmtDay(n.day)} · ${n.start}${n.place ? ` · ${esc(n.place)}` : ''}</div><p class="muted">${t('notStarted')(when)}</p>
          ${n.address ? `<a class="btn small secondary" href="${mapsUrl(n)}" target="_blank" rel="noopener">📍 ${t('navigate')}</a>` : ''}</div>`;
      } else head = `<div class="card nowcard"><p>${t('ended')}</p></div>`;
      const list = days.map(d => `<div class="card"><h2 class="dayh">${fmtDay(d)}</h2>${slots.filter(s => s.day === d).map(s => {
        const state = now >= s.to ? 'past' : now >= s.from ? 'now' : 'future';
        const pct = state === 'now' ? Math.min(100, ((now - s.from) / (s.to - s.from)) * 100) : state === 'past' ? 100 : 0;
        return `<div class="slot ${state} t-${s.type || 'sessione'}"><div class="slot-time">${s.start}</div><div class="slot-body"><div class="slot-title">${esc(s.title)} ${typeBadge(s)}</div>
          ${s.place ? `<div class="slot-place">${esc(s.place)}${s.address ? ` · <a href="${mapsUrl(s)}" target="_blank" rel="noopener">${t('navigate')}</a>` : ''}</div>` : ''}
          ${s.note ? `<div class="slot-place">${esc(s.note)}</div>` : ''}
          <div class="slotbar"><i style="width:${pct}%"></i></div></div></div>`; }).join('')}</div>`).join('');
      const scrollY = window.scrollY;
      app.innerHTML = trackChips() + head + list; bindTrack(); window.scrollTo(0, scrollY);
    };
    paint(); timer = setInterval(paint, 1000);
  }

  // ---------------------------------------------------------------- IL MIO TAVOLO
  function renderTable() {
    const done = me && me.done;
    app.innerHTML = `<div class="card"><h1>${t('table')}</h1><p class="muted">${t('tableIntro')}</p>
      ${done && me.table ? `<div class="big-table"><div class="muted">${lang === 'fr' ? 'Ta table' : 'Il tuo tavolo'}</div><div class="n">${me.table.id}</div>${me.table.name ? `<div class="name">${esc(me.table.name)}</div>` : ''}</div>` : ''}
      <a class="btn" href="/">${done ? t('tableAgain') : t('tableBtn')}</a></div>`;
  }

  // ---------------------------------------------------------------- DOMANDE
  async function renderQa() {
    const list = await api('/api/questions').catch(() => []);
    const savedName = localStorage.getItem('qaName') || '';
    app.innerHTML = `<div class="card"><h1>${t('qa')}</h1><p class="muted">${t('qaIntro')}</p>
      ${me ? `<p class="muted"><b>${esc(me.firstName)} ${esc(me.lastName)}</b></p>` : `<input type="text" id="qaName" placeholder="${t('yourName')}" value="${esc(savedName)}" autocomplete="name">`}
      <p></p><textarea id="qaText" rows="3" placeholder="${t('question')}" maxlength="500"></textarea><p></p>
      <button class="btn" id="qaSend">${t('send')}</button><p class="ok" id="qaMsg"></p></div>
      <div class="card">${list.length ? list.map(q => `<div class="qitem"><div class="qtext">${esc(q.text)}</div><div class="qmeta">${esc(q.author || 'Ospite')} · ${q.created_at.slice(11, 16)}${q.answered && q.answer ? '' : q.answered ? ` · <span class="tag">${t('answered')}</span>` : ''}</div>${q.answer ? `<div class="qanswer"><b>${t('answered')}:</b> ${esc(q.answer)}</div>` : ''}</div>`).join('') : `<p class="muted">${t('noQa')}</p>`}</div>`;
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
      <label class="btn" for="phFile">📷 ${t('upload')}</label><input type="file" id="phFile" accept="image/*" multiple style="display:none"><p class="muted" id="phMsg"></p></div>
      <div class="gallery">${list.length ? list.map(p => `<a class="ph" href="#" data-id="${p.id}" title="${esc(p.author)}"><img loading="lazy" src="/api/photos/${p.id}/thumb" alt=""><span>${esc(p.author)}</span></a>`).join('') : `<p class="muted">${t('noPhotos')}</p>`}</div>
      <div class="lightbox hidden" id="lb"><img id="lbImg" alt=""><div class="lbmeta" id="lbMeta"></div><button class="btn small secondary" id="lbClose">${t('close')}</button></div>`;
    $('#phFile').onchange = async e => {
      const files = [...e.target.files]; if (!files.length) return;
      const author = me ? '' : ($('#phName')?.value || '').trim(); if (!me) localStorage.setItem('qaName', author);
      let n = 0; $('#phMsg').textContent = t('uploading');
      for (const f of files) {
        try {
          const { full, thumb, w, h } = await shrink(f);
          const fd = new FormData(); fd.append('photo', full, 'photo.jpg'); fd.append('thumb', thumb, 'thumb.jpg'); fd.append('width', w); fd.append('height', h); fd.append('author', author);
          await api('/api/photos', { method: 'POST', body: fd }); n++; $('#phMsg').textContent = t('uploaded')(n);
        } catch (err) { $('#phMsg').textContent = err.status === 429 ? t('tooMany') : t('error'); }
      }
      setTimeout(renderPhotos, 600);
    };
    app.querySelectorAll('.ph').forEach(a => a.onclick = ev => { ev.preventDefault(); const p = list.find(x => String(x.id) === a.dataset.id); $('#lbImg').src = `/api/photos/${p.id}/full`; $('#lbMeta').textContent = `${p.author} · ${p.created_at.slice(11, 16)}`; $('#lb').classList.remove('hidden'); });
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
    const leadership = `
      <div class="card"><h2>Training Center Danfoss Drives</h2><p class="muted">Corso Enrico Tazzoli 221, 10137 Torino · martedì 1 dicembre</p>
        <p class="muted">🅿️ Parcheggio interno alla sede: si entra dal cancello su Corso Tazzoli 221, piazzale davanti all’edificio.</p>
        ${nav('https://www.google.com/maps/dir/?api=1&destination=Danfoss,+Corso+Enrico+Tazzoli+221,+10137+Torino&travelmode=driving')}</div>
      <div class="card"><h2>Serata in centro</h2><p class="muted">Martedì 1 dicembre · ritrovo ore 19:00 in Piazza San Carlo · cena ore 20:00</p>
        <p><b>Tour a piedi</b> dal centro storico fino all’<b>Antico Ristorante Porto di Savona</b>, Piazza Vittorio Veneto 2 (circa 15 minuti a piedi lungo il tour).</p>
        <p class="muted">🅿️ Consigliato il parcheggio coperto Roma – San Carlo: ingresso auto dalla rampa in Piazza Carlo Felice, davanti a Porta Nuova, poi 5 minuti a piedi lungo Via Roma.<br>🚇 In alternativa metro linea 1, fermata Porta Nuova, 8 minuti a piedi.</p>
        <div class="row">${nav('https://www.google.com/maps/dir/?api=1&destination=45.0640239,7.6803829&travelmode=driving', '🅿️ Parcheggio Roma – San Carlo →')}${navSec('https://www.google.com/maps/dir/?api=1&destination=Piazza+San+Carlo,+Torino&travelmode=walking', 'Piazza San Carlo →')}${navSec('https://www.google.com/maps/dir/?api=1&destination=Antico+Ristorante+Porto+di+Savona,+Piazza+Vittorio+Veneto+2,+10123+Torino&travelmode=walking', 'Porto di Savona →')}</div></div>
      <div class="card"><h2>Eataly Lingotto</h2><p class="muted">Via Ermanno Fenoglietti 14, 10126 Torino · mercoledì 2 dicembre, mattina</p>
        <p>All’ingresso prosegui dritto fino in fondo: scale e ascensore portano alla sala, segui le indicazioni «Meeting Danfoss».</p>
        <p class="muted">🅿️ Parcheggio a pagamento accanto a Eataly, lato Via Carlo Martinotti.<br>🚇 Metro linea 1, fermata Spezia, circa 300 m a piedi.</p>
        ${nav('https://www.google.com/maps/dir/?api=1&destination=Eataly+Torino+Lingotto,+Via+Ermanno+Fenoglietti+14,+10126+Torino&travelmode=driving')}</div>`;
    app.innerHTML = `${trackChips()}<div class="card"><h1>${t('info')}</h1><p class="muted">${t('infoIntro')}</p><p>👔 ${t('dress')}</p><p class="muted">${t('contact')}: Lorenzo Colombo · <a href="mailto:lorenzo.colombo@danfoss.com">lorenzo.colombo@danfoss.com</a></p></div>
      ${(!hasTracks() || track === 'partner') ? partner : leadership}`;
    bindTrack();
  }

  // ---------------------------------------------------------------- avvio
  (async () => {
    try { const [p, m] = await Promise.all([api('/api/program'), api('/api/me?locale=' + lang)]); program = p.program || []; me = m.guest; } catch (e) {}
    setLang(lang);
  })();
})();
