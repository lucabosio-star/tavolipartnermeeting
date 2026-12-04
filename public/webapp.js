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
      photosIntro: 'Carica le tue foto del Partner Meeting e scarica quelle di tutti.', uploadAs: 'Le tue foto compariranno a nome di', nameLabel: 'Il tuo nome', nameHint: 'comparirà sotto le tue foto', nameRequired: 'Scrivi il tuo nome qui sopra prima di caricare le foto.',
      dropTitle: 'Carica le tue foto', dropMobile: 'Scegli dalla galleria o scatta una foto. Puoi selezionarne tante insieme.', dropDesktop: 'Trascina qui le foto oppure sceglile dal computer. Puoi selezionarne tante insieme.', choose: 'Scegli le foto', dropHint: 'JPG, PNG o HEIC · originale fino a 30 MB per foto',
      upTitle: (i, n) => `Caricamento foto ${i} di ${n}`, upSub: (a, b) => `${a} di ${b} · tieni aperta questa pagina finché non finisce`, upNothing: 'Nessuna foto caricata', failedN: n => `${n} non riuscit${n === 1 ? 'a' : 'e'}`, skippedN: n => `${n} già caricat${n === 1 ? 'a' : 'e'} in precedenza`,
      stQueued: 'in coda', stPrep: 'preparo…', stOrig: 'alta risoluzione', stDone: 'caricata', stDoneWeb: '✓ caricata (senza originale HD)', stSkip: 'già caricata', stCanceled: 'annullata',
      errDecode: 'formato non leggibile da questo browser: caricala dal telefono o in JPG', errType: 'non è una foto', errBig: 'foto troppo grande', errNet: 'connessione instabile: premi Riprova',
      cancel: 'Annulla', retryFailed: n => `Riprova (${n})`, closePanel: 'Chiudi', gallery: 'Galleria', allN: n => `Tutte · ${n}`, mineN: n => `Le mie · ${n}`, countN: n => `${n} foto`,
      downloadParts: n => `Scarica tutte le ${n} foto in più archivi, così il telefono non si appesantisce:`, downloadPart: (a, b, mb) => `Foto ${a}–${b} · ~${mb} MB`, zipMissing: n => `${n} non scaricat${n === 1 ? 'a' : 'e'}`, prev: 'Precedente', next: 'Successiva',
      upload: 'Carica foto', uploading: 'Caricamento…', uploadingHq: 'invio dell’originale in alta risoluzione…', downloadAll: n => `Scarica tutte le foto (${n})`, deletePhoto: 'Elimina la mia foto', deletedPhoto: 'Foto eliminata', downloadOne: 'Scarica questa foto', progress: (i, n, pct) => `Foto ${i} di ${n} · ${pct}%`, preparing: (i, n) => `Preparo la foto ${i} di ${n}…`, zipping: (a, b) => `Preparo l’archivio: ${a} di ${b}…`, zipReady: 'Archivio pronto', zipFail: 'Download non riuscito, riprova con una connessione migliore.', uploaded: n => `${n} foto caricate`, noPhotos: 'Ancora nessuna foto: fai tu la prima!', by: 'di', close: 'Chiudi',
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
      photosIntro: 'Partage tes photos du Partner Meeting et télécharge celles de tout le monde.', uploadAs: 'Tes photos apparaîtront au nom de', nameLabel: 'Ton nom', nameHint: 'il apparaîtra sous tes photos', nameRequired: 'Écris ton nom ci-dessus avant d’envoyer les photos.',
      dropTitle: 'Ajoute tes photos', dropMobile: 'Choisis dans la galerie ou prends une photo. Tu peux en sélectionner plusieurs.', dropDesktop: 'Glisse tes photos ici ou choisis-les sur l’ordinateur. Tu peux en sélectionner plusieurs.', choose: 'Choisir les photos', dropHint: 'JPG, PNG ou HEIC · original jusqu’à 30 Mo par photo',
      upTitle: (i, n) => `Envoi de la photo ${i} sur ${n}`, upSub: (a, b) => `${a} sur ${b} · garde cette page ouverte jusqu’à la fin`, upNothing: 'Aucune photo envoyée', failedN: n => `${n} échec${n === 1 ? '' : 's'}`, skippedN: n => `${n} déjà envoyée${n === 1 ? '' : 's'}`,
      stQueued: 'en attente', stPrep: 'préparation…', stOrig: 'haute résolution', stDone: 'envoyée', stDoneWeb: '✓ envoyée (sans original HD)', stSkip: 'déjà envoyée', stCanceled: 'annulée',
      errDecode: 'format illisible par ce navigateur : envoie-la depuis le téléphone ou en JPG', errType: 'ce n’est pas une photo', errBig: 'photo trop lourde', errNet: 'connexion instable : touche Réessayer',
      cancel: 'Annuler', retryFailed: n => `Réessayer (${n})`, closePanel: 'Fermer', gallery: 'Galerie', allN: n => `Toutes · ${n}`, mineN: n => `Les miennes · ${n}`, countN: n => `${n} photos`,
      downloadParts: n => `Télécharge les ${n} photos en plusieurs archives, pour ne pas surcharger le téléphone :`, downloadPart: (a, b, mb) => `Photos ${a}–${b} · ~${mb} Mo`, zipMissing: n => `${n} non téléchargée${n === 1 ? '' : 's'}`, prev: 'Précédente', next: 'Suivante',
      upload: 'Ajouter des photos', uploading: 'Envoi…', uploadingHq: 'envoi de l’original en haute résolution…', downloadAll: n => `Télécharger toutes les photos (${n})`, deletePhoto: 'Supprimer ma photo', deletedPhoto: 'Photo supprimée', downloadOne: 'Télécharger cette photo', progress: (i, n, pct) => `Photo ${i} sur ${n} · ${pct}%`, preparing: (i, n) => `Préparation de la photo ${i} sur ${n}…`, zipping: (a, b) => `Préparation de l’archive : ${a} sur ${b}…`, zipReady: 'Archive prête', zipFail: 'Téléchargement échoué, réessaie avec une meilleure connexion.', uploaded: n => `${n} photos envoyées`, noPhotos: 'Pas encore de photo : fais la première !', by: 'de', close: 'Fermer',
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
  function render() { clearInterval(timer); window.TavoloGame.unmount(); document.body.classList.toggle('wide', tab === 'photos'); if (tab !== 'photos') document.body.classList.remove('noscroll'); ({ live: renderLive, table: renderTable, qa: renderQa, photos: renderPhotos, info: renderInfo })[tab](); }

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
  // ---------------------------------------------------------------- FOTO
  // Caricamento robusto: coda con 2 invii in parallelo, barra di stato complessiva e per foto, nuovi tentativi
  // automatici su rete instabile, ripresa delle non riuscite, avviso se si chiude la pagina, schermo tenuto acceso.
  // Lo stato vive fuori dal render: si può cambiare tab e tornare senza perdere il caricamento in corso.
  const UP = { items: [], running: 0, canceled: false, seq: 0, wake: null, xhrs: new Set(), fresh: 0 };
  const GAL = { list: [], ids: new Set(), view: [], filter: 'all', sig: '', zipping: false };
  const LB = { list: [], i: 0 };
  const WORKERS = 2, MAX_ORIG = 30_000_000, IMG_EXT = /\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?)$/i;
  const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
  const fmtMB = b => b >= 1048576 ? (b / 1048576).toFixed(b >= 10485760 ? 0 : 1).replace('.', lang === 'fr' ? ',' : ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const upKey = f => `${f.name}|${f.size}`;          // la data del file cambia tra una selezione e l’altra su alcuni telefoni
  const doneMap = () => { try { return JSON.parse(localStorage.getItem('phDone') || '{}'); } catch (e) { return {}; } };
  const saveDoneMap = m => { const ks = Object.keys(m); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach(k => delete m[k]); try { localStorage.setItem('phDone', JSON.stringify(m)); } catch (e) {} };
  const isImage = f => /^image\//.test(f.type || '') || IMG_EXT.test(f.name || '');
  const ACTIVE = ['queued', 'prep', 'up', 'orig'];
  const upActive = () => UP.items.some(i => ACTIVE.includes(i.st));
  const safeName = s => String(s || 'ospite').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\-]+/g, '_').slice(0, 30);
  const photoWhen = p => { const d = new Date(String(p.created_at || '').replace(' ', 'T') + 'Z'); return isNaN(d) ? '' : d.toLocaleString(lang === 'fr' ? 'fr-FR' : 'it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }); };

  function authorNow() { return me ? '' : (($('#phName')?.value ?? localStorage.getItem('qaName')) || '').trim(); }
  function nameOk() {
    if (me) return true;
    const a = authorNow(); const ok = a.length >= 2; const err = $('#phNameErr');
    if (err) err.classList.toggle('hidden', ok);
    if (!ok) { const inp = $('#phName'); if (inp) { inp.focus(); inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
    else localStorage.setItem('qaName', a);
    return ok;
  }
  function addFiles(files) {
    files = [...(files || [])]; if (!files.length || !nameOk()) return;
    if (!upActive()) { UP.items.forEach(i => i.thumbUrl && URL.revokeObjectURL(i.thumbUrl)); UP.items = []; }
    const author = authorNow(); const done = doneMap();
    const seen = new Set(UP.items.filter(i => !['error', 'canceled'].includes(i.st)).map(i => i.key));
    for (const f of files) {
      const it = { id: ++UP.seq, file: f, name: f.name || 'foto.jpg', size: f.size || 0, key: upKey(f), st: 'queued', frac: 0, err: '', fatal: false, note: '', thumbUrl: null, author, w1: 0, w2: 0 };
      if (!isImage(f)) { it.st = 'error'; it.err = t('errType'); it.fatal = true; }
      else if (seen.has(it.key) || (done[it.key] && GAL.ids.has(done[it.key]))) it.st = 'skipped';
      seen.add(it.key); UP.items.push(it);
    }
    UP.canceled = false; startUploads(); paintUpload();
    const q = $('#upq'); if (q && isTouch()) setTimeout(() => q.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
  }
  function startUploads() {
    while (UP.running < WORKERS && UP.items.some(i => i.st === 'queued')) {
      UP.running++;
      (async () => { for (;;) { if (UP.canceled) break; const it = UP.items.find(i => i.st === 'queued'); if (!it) break; await processItem(it); } })()
        .finally(() => { UP.running--; if (!UP.running) finishBatch(); });
    }
    if (UP.running) keepAwake(true);
  }
  function finishBatch() { keepAwake(false); UP.canceled = false; paintUpload(); refreshGallery(); }
  async function processItem(it) {
    try {
      it.st = 'prep'; it.err = ''; it.note = ''; paintUpload();
      const { full, thumb, w, h } = await shrink(it.file);
      if (it.thumbUrl) URL.revokeObjectURL(it.thumbUrl);
      it.thumbUrl = URL.createObjectURL(thumb);
      const withOrig = !!config.originals && it.size > 1000 && it.size <= MAX_ORIG;
      it.w1 = full.size + thumb.size; it.w2 = withOrig ? it.size : 0;
      if (!it.photoId) {
        it.st = 'up'; paintUpload();
        const created = await sendRetry(() => { const fd = new FormData(); fd.append('photo', full, 'photo.jpg'); fd.append('thumb', thumb, 'thumb.jpg'); fd.append('width', w); fd.append('height', h); fd.append('author', it.author); return fd; },
          '/api/photos', {}, (l, tot) => { it.frac = (l / tot) * it.w1 / (it.w1 + it.w2); paintUpload(); });
        it.photoId = created.id; const m = doneMap(); m[it.key] = created.id; saveDoneMap(m); GAL.ids.add(created.id);
      }
      if (withOrig) {
        it.st = 'orig'; paintUpload();
        const type = it.file.type || (/\.hei[cf]$/i.test(it.name) ? 'image/heic' : 'image/jpeg');
        try { await sendRetry(() => it.file, `/api/photos/${it.photoId}/original`, { 'content-type': type }, (l, tot) => { it.frac = (it.w1 + (l / tot) * it.w2) / (it.w1 + it.w2); paintUpload(); }, 3); }
        catch (e) { if (e.canceled) throw e; it.note = t('stDoneWeb'); }
      } else if (it.size > MAX_ORIG) it.note = t('stDoneWeb');
      it.frac = 1; it.st = 'done';
      if (++UP.fresh >= 6) refreshGallery();
    } catch (e) {
      if (e.canceled || UP.canceled) it.st = it.photoId ? 'done' : 'canceled';
      else {
        it.st = 'error'; it.fatal = e.message === 'decode' || e.status === 413 || e.status === 415;
        it.err = e.message === 'decode' ? t('errDecode') : e.status === 429 ? t('tooMany') : e.status === 413 ? t('errBig') : e.status === 415 ? t('errType') : (!e.status || e.status >= 500) ? t('errNet') : t('error');
      }
    }
    paintUpload();
  }
  async function sendRetry(makeBody, url, headers, onProgress, tries = 5) {
    let last;
    for (let a = 0; a < tries; a++) {
      if (UP.canceled) throw Object.assign(new Error('canceled'), { canceled: true });
      try { return await xhrSend(url, makeBody(), headers, onProgress); }
      catch (e) {
        last = e; if (e.canceled) throw e;
        if (e.status && e.status < 500 && e.status !== 408) throw e;          // errore definitivo: inutile riprovare
        await new Promise(r => setTimeout(r, [1500, 4000, 8000, 15000][a] || 15000));
      }
    }
    throw last;
  }
  function xhrSend(url, body, headers, onProgress) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest(); let tick = Date.now(), settled = false;
      const end = (fn, v) => { if (settled) return; settled = true; clearInterval(dog); UP.xhrs.delete(x); fn(v); };
      const dog = setInterval(() => { if (Date.now() - tick > 60000) { x.abort(); end(reject, new Error('stall')); } }, 5000);   // rete bloccata
      UP.xhrs.add(x); x.open('POST', url); x.withCredentials = true;
      Object.entries(headers || {}).forEach(([k, v]) => x.setRequestHeader(k, v));
      x.upload.onprogress = ev => { tick = Date.now(); if (ev.lengthComputable && ev.total) onProgress(ev.loaded, ev.total); };
      x.onreadystatechange = () => { tick = Date.now(); };
      x.onload = () => { let data = {}; try { data = JSON.parse(x.responseText || '{}'); } catch (e) {} if (x.status >= 200 && x.status < 300) end(resolve, data); else end(reject, Object.assign(new Error(data.error || 'http'), { status: x.status })); };
      x.onerror = () => end(reject, new Error('network'));
      x.onabort = () => end(reject, Object.assign(new Error('canceled'), { canceled: UP.canceled }));
      x.send(body);
    });
  }
  function cancelUploads() { UP.canceled = true; UP.items.forEach(i => { if (i.st === 'queued') i.st = 'canceled'; }); UP.xhrs.forEach(x => x.abort()); paintUpload(); }
  function retryFailed() { if (!nameOk()) return; UP.items.forEach(i => { if ((i.st === 'error' && !i.fatal) || i.st === 'canceled') { i.st = 'queued'; i.err = ''; i.frac = 0; } }); UP.canceled = false; startUploads(); paintUpload(); }
  function clearUploads() { if (upActive()) return; UP.items.forEach(i => i.thumbUrl && URL.revokeObjectURL(i.thumbUrl)); UP.items = []; paintUpload(); }
  async function keepAwake(on) {
    try {
      if (on && !UP.wake && 'wakeLock' in navigator) { UP.wake = await navigator.wakeLock.request('screen'); UP.wake.addEventListener('release', () => { UP.wake = null; }); }
      else if (!on && UP.wake) { const w = UP.wake; UP.wake = null; await w.release(); }
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && upActive()) keepAwake(true); });
  window.addEventListener('beforeunload', e => { if (upActive()) { e.preventDefault(); e.returnValue = ''; } });

  let paintQueued = false;
  function paintUpload() { if (paintQueued) return; paintQueued = true; requestAnimationFrame(() => { paintQueued = false; drawUpload(); }); }
  function drawUpload() {
    const box = $('#upq'); if (!box) return;
    const items = UP.items; box.classList.toggle('hidden', !items.length); if (!items.length) return;
    const active = upActive();
    const counted = items.filter(i => !['skipped', 'canceled'].includes(i.st) && !(i.st === 'error'));
    const wt = i => (i.w1 || 600_000) + (i.w1 ? i.w2 : (config.originals && i.size <= MAX_ORIG ? i.size : 0));
    const tot = counted.reduce((a, i) => a + wt(i), 0), sent = counted.reduce((a, i) => a + wt(i) * (i.st === 'done' ? 1 : i.frac), 0);
    const pct = tot ? Math.min(100, Math.floor(sent / tot * 100)) : 100;
    const nDone = items.filter(i => i.st === 'done').length, nErr = items.filter(i => i.st === 'error').length, nSkip = items.filter(i => i.st === 'skipped').length;
    const nRetry = items.filter(i => (i.st === 'error' && !i.fatal) || i.st === 'canceled').length;
    const nTodo = items.filter(i => ACTIVE.includes(i.st) || i.st === 'done').length;
    box.classList.toggle('done', !active && !nErr); box.classList.toggle('active', active);
    $('#upqTitle').textContent = active ? t('upTitle')(Math.min(nTodo, nDone + 1), nTodo) : (nDone ? '✓ ' + t('uploaded')(nDone) : t('upNothing'));
    $('#upqPct').textContent = active || nDone ? pct + '%' : '';
    $('#upqFill').style.width = (active ? pct : nDone ? 100 : 0) + '%';
    $('#upqSub').textContent = active ? t('upSub')(fmtMB(sent), fmtMB(tot)) : [nErr ? t('failedN')(nErr) : '', nSkip ? t('skippedN')(nSkip) : ''].filter(Boolean).join(' · ');
    $('#upqCancel').classList.toggle('hidden', !active);
    const rb = $('#upqRetry'); rb.classList.toggle('hidden', active || !nRetry); rb.textContent = '↻ ' + t('retryFailed')(nRetry);
    $('#upqClose').classList.toggle('hidden', active);
    const ul = $('#upqList');
    const stText = i => ({ queued: t('stQueued'), prep: t('stPrep'), up: Math.floor(i.frac * 100) + '%', orig: t('stOrig') + ' ' + Math.floor(i.frac * 100) + '%', done: i.note || '✓ ' + t('stDone'), skipped: t('stSkip'), canceled: t('stCanceled'), error: '⚠ ' + i.err })[i.st];
    for (const i of items) {
      let li = ul.querySelector(`li[data-u="${i.id}"]`);
      if (!li) { li = document.createElement('li'); li.dataset.u = i.id; li.innerHTML = '<span class="uth">🖼</span><span class="un"></span><span class="ust"></span><span class="umini"><i></i></span>'; li.querySelector('.un').innerHTML = `${esc(i.name)}<small>${fmtMB(i.size)}</small>`; ul.appendChild(li); }
      li.className = 'st-' + i.st;
      if (i.thumbUrl && !li.querySelector('.uth img')) li.querySelector('.uth').innerHTML = `<img src="${i.thumbUrl}" alt="">`;
      li.querySelector('.ust').textContent = stText(i);
      li.querySelector('.umini i').style.width = (i.st === 'done' ? 100 : ['up', 'orig'].includes(i.st) ? Math.floor(i.frac * 100) : 0) + '%';
    }
    ul.querySelectorAll('li').forEach(li => { if (!items.some(i => String(i.id) === li.dataset.u)) li.remove(); });
  }

  async function refreshGallery() {
    UP.fresh = 0;
    try { GAL.list = await api('/api/photos'); } catch (e) { return; }
    GAL.ids = new Set(GAL.list.map(p => p.id));
    if (tab === 'photos') drawGallery();
  }
  function drawGallery() {
    const head = $('#galHead'), grid = $('#gal'); if (!head || !grid) return;
    const all = GAL.list, mine = all.filter(p => p.mine);
    if (GAL.filter === 'mine' && !mine.length) GAL.filter = 'all';
    const view = GAL.view = GAL.filter === 'mine' ? mine : all;
    if (!GAL.zipping) {
      const PART = isTouch() ? 60 : 200, asc = [...all].sort((a, b) => a.id - b.id), parts = [];
      for (let a = 0; a < asc.length; a += PART) parts.push([a, Math.min(asc.length, a + PART), Math.max(1, Math.round(asc.slice(a, a + PART).reduce((s, p) => s + (p.size || 450_000), 0) / 1048576))]);
      const dl = !all.length ? '' : parts.length === 1 ? `<button class="btn secondary" data-zip="0-${all.length}">⬇ ${t('downloadAll')(all.length)}</button>`
        : `<p class="muted" style="margin:4px 0 8px">${t('downloadParts')(all.length)}</p><div class="zipparts">${parts.map(([a, b, mb]) => `<button class="btn small secondary" data-zip="${a}-${b}">⬇ ${t('downloadPart')(a + 1, b, mb)}</button>`).join('')}</div>`;
      head.innerHTML = `<div class="galbar"><h2>${t('gallery')}</h2>${mine.length ? `<div class="chips"><button class="chipbtn ${GAL.filter === 'all' ? 'on' : ''}" data-f="all">${t('allN')(all.length)}</button><button class="chipbtn ${GAL.filter === 'mine' ? 'on' : ''}" data-f="mine">${t('mineN')(mine.length)}</button></div>` : `<span class="muted">${t('countN')(all.length)}</span>`}</div>
        ${dl}<div class="pbar hidden" id="zipBar"><div class="pfill" id="zipFill"></div></div><p class="muted" id="zipMsg" style="margin:6px 0 0"></p>`;
      head.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { GAL.filter = b.dataset.f; GAL.sig = ''; drawGallery(); });
      head.querySelectorAll('[data-zip]').forEach(b => b.onclick = () => { const [a, z] = b.dataset.zip.split('-').map(Number); zipRange(a, z, parts.length > 1); });
    }
    const sig = GAL.filter + ':' + view.map(p => p.id).join(',');
    if (sig === GAL.sig) return; GAL.sig = sig;
    grid.innerHTML = view.length ? view.map((p, i) => `<button class="ph ${p.mine ? 'mine' : ''}" data-i="${i}" aria-label="${esc(p.author)}"><img loading="lazy" decoding="async" src="/api/photos/${p.id}/thumb" alt=""><span>${p.mine ? '● ' : ''}${esc(p.author)}</span></button>`).join('')
      : `<p class="muted gal-empty">${t('noPhotos')}</p>`;
    grid.querySelectorAll('.ph').forEach(b => b.onclick = () => openLb(Number(b.dataset.i)));
  }
  async function zipRange(a, b, isPart) {
    if (GAL.zipping) return;
    const sel = [...GAL.list].sort((x, y) => x.id - y.id).slice(a, b); if (!sel.length) return;
    GAL.zipping = true; const head = $('#galHead');
    const btns = head ? [...head.querySelectorAll('[data-zip]')] : []; btns.forEach(x => x.disabled = true);
    const bar = $('#zipBar'), fill = $('#zipFill'), msg = $('#zipMsg'); bar?.classList.remove('hidden');
    let missing = 0;
    try {
      if (!window.fflate) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = '/vendor/fflate.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
      const files = {};
      for (let i = 0; i < sel.length; i++) {
        const p = sel[i]; if (msg) msg.textContent = t('zipping')(i + 1, sel.length); if (fill) fill.style.width = Math.round(i / sel.length * 100) + '%';
        let buf = null;
        for (let k = 0; k < 3 && !buf; k++) { try { const r = await fetch(`/api/photos/${p.id}/full`); if (r.ok) buf = new Uint8Array(await r.arrayBuffer()); } catch (e) {} if (!buf) await new Promise(r => setTimeout(r, 800)); }
        if (!buf) { missing++; continue; }
        files[`${String(p.id).padStart(4, '0')}-${safeName(p.author)}.jpg`] = [buf, { level: 0 }];
      }
      if (fill) fill.style.width = '100%';
      const blob = new Blob([window.fflate.zipSync(files)], { type: 'application/zip' });
      const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = isPart ? `partner-meeting-2026-foto-${a + 1}-${b}.zip` : 'partner-meeting-2026-foto.zip';
      document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 120000);
      if (msg) msg.textContent = `${t('zipReady')} · ${fmtMB(blob.size)}` + (missing ? ` · ${t('zipMissing')(missing)}` : '');
    } catch (e) { if (msg) msg.textContent = t('zipFail'); }
    GAL.zipping = false; btns.forEach(x => x.disabled = false); setTimeout(() => bar?.classList.add('hidden'), 1500);
  }

  function openLb(i) { LB.list = GAL.view.slice(); if (!LB.list.length) return; $('#lbx').classList.remove('hidden'); document.body.classList.add('noscroll'); showLb(i); }
  function closeLb() { const x = $('#lbx'); if (x) x.classList.add('hidden'); document.body.classList.remove('noscroll'); }
  function showLb(i) {
    const n = LB.list.length; if (!n) return closeLb();
    LB.i = ((i % n) + n) % n; const p = LB.list[LB.i], box = $('#lbx'), img = $('#lbImg');
    box.classList.add('loading'); img.onload = img.onerror = () => box.classList.remove('loading'); img.src = `/api/photos/${p.id}/full`;
    $('#lbCount').textContent = `${LB.i + 1} / ${n}`;
    $('#lbMeta').innerHTML = `<b>${esc(p.author)}</b> · ${esc(photoWhen(p))}`;
    const dl = $('#lbDown'); dl.href = `/api/photos/${p.id}/full?download=1`; dl.setAttribute('download', `partner-meeting-2026-foto-${String(p.id).padStart(4, '0')}.jpg`);
    $('#lbDel').classList.toggle('hidden', !p.mine);
    $('#lbPrev').classList.toggle('hidden', n < 2); $('#lbNext').classList.toggle('hidden', n < 2);
    [LB.i + 1, LB.i - 1].forEach(k => { const q = LB.list[((k % n) + n) % n]; if (q) new Image().src = `/api/photos/${q.id}/full`; });
  }
  async function deleteCurrent() {
    const p = LB.list[LB.i]; if (!p || !confirm(t('deletePhoto') + '?')) return;
    try { await api(`/api/photos/${p.id}`, { method: 'DELETE' }); } catch (e) { alert(t('error')); return; }
    const m = doneMap(); for (const k in m) if (m[k] === p.id) delete m[k]; saveDoneMap(m);
    LB.list.splice(LB.i, 1); GAL.list = GAL.list.filter(x => x.id !== p.id); GAL.ids.delete(p.id); GAL.sig = ''; drawGallery();
    if (LB.list.length) showLb(LB.i); else closeLb();
  }
  document.addEventListener('keydown', e => {
    const x = $('#lbx'); if (!x || x.classList.contains('hidden')) return;
    if (e.key === 'Escape') closeLb(); else if (e.key === 'ArrowRight') showLb(LB.i + 1); else if (e.key === 'ArrowLeft') showLb(LB.i - 1);
  });
  // Trascinando foto ovunque nella pagina Foto (desktop) si caricano; altrove il browser non apre il file per sbaglio
  document.addEventListener('dragover', e => { if (tab === 'photos' && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); $('#phDrop')?.classList.add('over'); } });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) $('#phDrop')?.classList.remove('over'); });
  document.addEventListener('drop', e => { if (tab !== 'photos' || !e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault(); $('#phDrop')?.classList.remove('over'); addFiles(e.dataTransfer.files); });

  async function renderPhotos() {
    const savedName = localStorage.getItem('qaName') || '';
    app.innerHTML = `
      <div class="card phup">
        <h1>${t('photos')}</h1><p class="muted">${t('photosIntro')}</p>
        ${me ? `<p class="phwho">${t('uploadAs')} <b>${esc(me.firstName)} ${esc(me.lastName)}</b></p>`
          : `<label class="fld" for="phName">${t('nameLabel')} <span class="muted">· ${t('nameHint')}</span></label><input type="text" id="phName" maxlength="60" placeholder="${t('yourName')}" value="${esc(savedName)}" autocomplete="name"><p class="err hidden" id="phNameErr">${t('nameRequired')}</p>`}
        <div class="drop" id="phDrop">
          <div class="drop-ic">📷</div>
          <div class="drop-t">${t('dropTitle')}</div>
          <div class="drop-s">${isTouch() ? t('dropMobile') : t('dropDesktop')}</div>
          <label class="btn drop-btn" for="phFile" id="phPick">${t('choose')}</label>
          <input type="file" id="phFile" accept="image/*,.heic,.heif" multiple class="vh">
          <div class="drop-h">${t('dropHint')}</div>
        </div>
        <div class="upq hidden" id="upq">
          <div class="upq-head"><b id="upqTitle"></b><span id="upqPct"></span></div>
          <div class="pbar"><div class="pfill" id="upqFill"></div></div>
          <div class="upq-sub" id="upqSub"></div>
          <ul class="upq-list" id="upqList"></ul>
          <div class="row upq-act"><button class="btn small secondary" id="upqCancel">${t('cancel')}</button><button class="btn small hidden" id="upqRetry"></button><button class="btn small secondary hidden" id="upqClose">${t('closePanel')}</button></div>
        </div>
      </div>
      <div class="card galhead" id="galHead"></div>
      <div class="gallery gal2" id="gal"><div class="spinner"></div></div>
      <div class="lbx hidden" id="lbx" role="dialog" aria-modal="true">
        <div class="lbx-top"><span id="lbCount"></span><button class="lbx-x" id="lbClose" aria-label="${t('close')}">✕</button></div>
        <div class="lbx-stage" id="lbStage"><button class="lbx-nav prev" id="lbPrev" aria-label="${t('prev')}">‹</button><img id="lbImg" alt=""><div class="spinner lbx-spin"></div><button class="lbx-nav next" id="lbNext" aria-label="${t('next')}">›</button></div>
        <div class="lbx-bot"><div class="lbx-meta" id="lbMeta"></div><div class="row"><a class="btn small" id="lbDown" href="#" download>⬇ ${t('downloadOne')}</a><button class="btn small secondary hidden" id="lbDel">🗑 ${t('deletePhoto')}</button></div></div>
      </div>`;
    GAL.sig = '';
    const inp = $('#phName'); if (inp) inp.oninput = () => { if (inp.value.trim().length >= 2) { $('#phNameErr')?.classList.add('hidden'); localStorage.setItem('qaName', inp.value.trim()); } };
    $('#phPick').onclick = e => { if (!nameOk()) e.preventDefault(); };
    $('#phFile').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f); };
    const drop = $('#phDrop');
    drop.onclick = e => { if (e.target.closest('label, input')) return; if (nameOk()) $('#phFile').click(); };
    $('#upqCancel').onclick = cancelUploads; $('#upqRetry').onclick = retryFailed; $('#upqClose').onclick = clearUploads;
    $('#lbClose').onclick = closeLb; $('#lbPrev').onclick = () => showLb(LB.i - 1); $('#lbNext').onclick = () => showLb(LB.i + 1); $('#lbDel').onclick = deleteCurrent;
    $('#lbx').onclick = e => { if (e.target.id === 'lbx' || e.target.id === 'lbStage') closeLb(); };
    let sx = null, sy = null; const st = $('#lbStage');
    st.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    st.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) showLb(LB.i + (dx < 0 ? 1 : -1)); else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) closeLb(); }, { passive: true });
    drawUpload();
    if (GAL.list.length) drawGallery();
    await refreshGallery();
    if (!GAL.list.length) drawGallery();
  }
  // Ridimensiona sul dispositivo: versione web 1600 px e anteprima 480 px, orientamento EXIF rispettato.
  // Se createImageBitmap non legge il formato (es. HEIC su Safari) si passa da <img>.
  async function decodeImage(file) {
    if (window.createImageBitmap) {
      for (const opts of [{ imageOrientation: 'from-image' }, null]) {
        try { const b = await (opts ? createImageBitmap(file, opts) : createImageBitmap(file)); if (b && b.width) return { src: b, w: b.width, h: b.height, close: () => b.close && b.close() }; } catch (e) {}
      }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.decoding = 'async';
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
      if (!img.naturalWidth) throw new Error('decode');
      return { src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
    } catch (e) { URL.revokeObjectURL(url); throw new Error('decode'); }
  }
  async function shrink(file) {
    const im = await decodeImage(file);
    try {
      const make = async (max, qs) => {
        const sc = Math.min(1, max / Math.max(im.w, im.h));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.w * sc)); c.height = Math.max(1, Math.round(im.h * sc));
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im.src, 0, 0, c.width, c.height);
        let blob = null;
        for (const q of qs) { blob = await new Promise(res => c.toBlob(res, 'image/jpeg', q)); if (blob && blob.size <= 1_600_000) break; }
        const out = { blob, w: c.width, h: c.height }; c.width = c.height = 0;          // libera subito la memoria (iPhone)
        if (!blob) throw new Error('decode');
        return out;
      };
      const full = await make(1600, [0.85, 0.72, 0.6]), thumb = await make(480, [0.72]);
      return { full: full.blob, thumb: thumb.blob, w: full.w, h: full.h };
    } finally { im.close(); }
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
    // Dopo l'evento il link serve solo per le foto: niente invito a installare l'app
    if (isStandalone() || localStorage.getItem('installDismissed') || Date.now() > Date.parse('2026-12-04T00:00:00+01:00')) { el.classList.add('hidden'); return; }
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
