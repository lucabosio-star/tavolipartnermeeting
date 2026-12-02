/* Pannello admin */
(() => {
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { const el = $('#toast'); el.textContent = m; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2200); };
  const api = async (path, opts = {}) => {
    const r = await fetch(path, { headers: { 'content-type': 'application/json' }, credentials: 'same-origin', ...opts, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) { S = null; renderLogin(); throw new Error('unauthorized'); }
    if (!r.ok) throw Object.assign(new Error(data.error || 'error'), { status: r.status, data });
    return data;
  };

  const inviteUrl = tok => `${location.origin}/?invite=${tok}`;
  const copy = async txt => { try { await navigator.clipboard.writeText(txt); toast('Link copiato'); } catch { prompt('Copia il link:', txt); } };
  const TABS = ['tavoli', 'invitati', 'setup', 'regole', 'programma', 'timer', 'domande', 'foto', 'log'];
  // /admin#timer apre direttamente una tab (link salvabile sul telefono); altrimenti l'ultima usata
  const hashTab = location.hash.replace('#', '');
  let S = null; let tab = TABS.includes(hashTab) ? hashTab : (localStorage.getItem('adminTab') || 'tavoli'); let filter = ''; let timer;
  window.addEventListener('hashchange', () => { const h = location.hash.replace('#', ''); if (TABS.includes(h) && h !== tab) { tab = h; localStorage.setItem('adminTab', tab); render(); } });
  let sortKey = 'lastName', sortDir = 1;

  // L'aggiornamento automatico dei Tavoli live non deve ridisegnare la pagina mentre l'admin sta agendo:
  // tendina di spostamento aperta, campo attivo o un tocco negli ultimi 20 secondi → si salta il giro.
  let lastInteract = 0;
  ['pointerdown', 'touchstart', 'focusin', 'keydown'].forEach(ev => document.addEventListener(ev, e => { if (e.target.closest && e.target.closest('#panel')) lastInteract = Date.now(); }, { passive: true }));
  const busy = () => { const a = document.activeElement; const panel = $('#panel'); const since = Date.now() - lastInteract; return since < 20000 || (a && panel && panel.contains(a) && /^(SELECT|INPUT|TEXTAREA)$/.test(a.tagName) && since < 90000) || (!!(panel && panel.querySelector('.actions:not(.hidden)')) && since < 90000); };
  async function refresh(silent) {
    try { S = await api('/api/admin/state'); S.tables.sort((a, b) => (a.number ?? a.id) - (b.number ?? b.id) || a.id - b.id); if (!silent) render(); else if (tab === 'tavoli' && !busy()) render(); } catch (e) { if (e.message !== 'unauthorized') toast('Errore: ' + e.message); }
  }

  function renderLogin() {
    clearInterval(timer);
    $('#topActions').innerHTML = '';
    app.innerHTML = `<div class="card" style="max-width:420px;margin:40px auto"><h1>Accesso admin</h1>
      <input type="password" id="pw" placeholder="Password" autofocus><p></p><button class="btn" id="login">Entra</button><p class="err" id="err"></p></div>`;
    const go = async () => {
      try { await api('/api/admin/login', { method: 'POST', body: { password: $('#pw').value } });
        const next = new URLSearchParams(location.search).get('next'); if (next && next.startsWith('/')) { location.href = next; return; }
        await refresh(); start(); }
      catch (e) { $('#err').textContent = e.status === 401 ? 'Password errata' : 'Errore: ' + (e.data?.error || e.message); }
    };
    $('#login').onclick = go; $('#pw').onkeydown = e => { if (e.key === 'Enter') go(); };
  }

  function start() { clearInterval(timer); timer = setInterval(() => refresh(true), 10000); }

  function render() {
    if (!S) return renderLogin();
    const st = S.stats;
    $('#sub').innerHTML = ''; $('#sub').style.fontSize = '15px'; $('#sub').textContent = `${st.seated} seduti · ${st.done} quiz fatti · ${st.consented} accessi · ${st.guests} invitati (${st.genders.M} M, ${st.genders.F} F${st.genders.nd ? `, ${st.genders.nd} n.d.` : ''})` + (st.waiting ? ` · ⚠️ ${st.waiting} in attesa di posto` : '');
    $('#topActions').innerHTML = `
      <label class="muted" style="font-size:13px"><input type="checkbox" id="locked" ${S.settings.locked === '1' ? 'checked' : ''}> Iscrizioni chiuse</label>
      <label class="muted" style="font-size:13px"><input type="checkbox" id="reveal" ${S.settings.reveal !== '0' ? 'checked' : ''}> Mostra tavolo subito</label>
      <a class="btn small secondary" href="/webapp" target="_blank">Webapp</a>
      <a class="btn small secondary" href="/grafica" target="_blank">Grafica</a>
      <a class="btn small secondary" href="/board" target="_blank">Tabellone</a>
      <a class="btn small secondary" href="/qr" target="_blank">QR</a>
      <a class="btn small secondary" href="/api/admin/export.csv">Export CSV</a>
      <button class="btn small secondary" id="logout">Esci</button>`;
    $('#locked').onchange = e => saveSettings({ locked: e.target.checked });
    $('#reveal').onchange = e => saveSettings({ reveal: e.target.checked });
    $('#logout').onclick = async () => { await api('/api/admin/logout', { method: 'POST' }); S = null; renderLogin(); };
    const openQ = S.counters?.openQuestions || 0;
    const tabs = [['tavoli', 'Tavoli live'], ['invitati', 'Invitati'], ['setup', 'Setup'], ['regole', 'Regole'], ['programma', 'Programma'], ['timer', 'Timer'], ['domande', `Domande${openQ ? ` (${openQ} da approvare)` : ''}`], ['foto', `Foto${S.counters?.photos ? ` (${S.counters.photos})` : ''}`], ['log', 'Log']];
    app.innerHTML = `<div class="tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-t="${k}">${l}</button>`).join('')}</div><div id="panel"></div>`;
    // Da telefono la barra delle tab scorre: tengo visibile quella attiva
    const onTab = app.querySelector('.tabs button.on'); const tabsEl = app.querySelector('.tabs');
    if (onTab && tabsEl && tabsEl.scrollWidth > tabsEl.clientWidth) tabsEl.scrollLeft = Math.max(0, onTab.offsetLeft - (tabsEl.clientWidth - onTab.offsetWidth) / 2);
    app.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { clearInterval(timerPoll); tab = b.dataset.t; localStorage.setItem('adminTab', tab); history.replaceState(null, '', '#' + tab); render(); });
    ({ tavoli: renderTables, invitati: renderGuests, setup: renderSetup, regole: renderRules, programma: renderProgram, timer: renderTimer, domande: renderQuestions, foto: renderPhotos, log: renderLog })[tab]();
  }

  async function saveSettings(patch) { try { S.settings = (await api('/api/admin/settings', { method: 'PUT', body: patch })).settings; toast('Salvato'); } catch (e) { toast('Errore: ' + e.message); } }

  const tlabel = t => t ? (/^(tavolo|table)\s*\d+$/i.test((t.name || '').trim()) ? esc(t.name) : `Tavolo ${t.number ?? t.id} · ${esc(t.name)}`) : '';
  const tlabelById = id => { const t = S.tables.find(x => x.id === id); return t ? tlabel(t) : `tavolo ${id}`; };
  const tableOptions = (sel) => `<option value="">— nessuno —</option>` + S.tables.map(t => `<option value="${t.id}" ${sel === t.id ? 'selected' : ''}>${tlabel(t)}</option>`).join('');

  // Eccezioni alle regole nello stato attuale, con la mossa che le risolve (un tocco). Le voci "soft" sono
  // situazioni che gli arrivi successivi dovrebbero sistemare da sole (es. esterno solo con colleghi ancora da giocare).
  function tableIssues(byTable) {
    const minExt = Number(S.settings.min_external) || 0, buddies = S.settings.buddies !== '0';
    const T = id => S.tables.find(t => t.id === id); const free = t => t.capacity - (byTable.get(t.id) || []).length;
    const name = g => `${esc(g.firstName)} ${esc(g.lastName)}`;
    const seated = S.guests.filter(g => g.tableId != null); const items = [];
    for (const g of seated) if (g.facilitatorTableId != null && g.tableId !== g.facilitatorTableId)
      items.push({ text: `★ ${name(g)} è facilitatore di ${tlabelById(g.facilitatorTableId)} ma siede a ${tlabelById(g.tableId)}`, actions: [{ label: `Sposta a ${tlabelById(g.facilitatorTableId)}`, gid: g.id, tid: g.facilitatorTableId }] });
    for (const gr of S.together || []) {
      const mem = (gr.members || []).map(id => S.guests.find(g => g.id === id)).filter(g => g && g.tableId != null);
      const tabs = [...new Set(mem.map(g => g.tableId))]; if (tabs.length < 2) continue;
      const facM = mem.find(g => g.facilitatorTableId != null && g.facilitatorTableId === g.tableId);
      const target = facM ? facM.tableId : tabs.sort((a, b) => mem.filter(g => g.tableId === b).length - mem.filter(g => g.tableId === a).length)[0];
      const movers = mem.filter(g => g.tableId !== target && g.facilitatorTableId == null);
      items.push({ text: `Gruppo “${esc(gr.name || '')}” diviso: ${mem.map(g => `${esc(g.lastName)} (${tlabelById(g.tableId)})`).join(', ')}`, actions: movers.map(g => ({ label: `Sposta ${esc(g.lastName)} a ${tlabelById(target)}${free(T(target)) < 1 ? ' (pieno)' : ''}`, gid: g.id, tid: target })) });
    }
    if (buddies) for (const t of S.tables) {
      const list = byTable.get(t.id) || [];
      for (const g of list) {
        if (g.internal || g.togetherId != null || !g.groupKey) continue;
        if (list.filter(x => x.groupKey === g.groupKey && x.togetherId == null).length !== 1) continue;
        const elsewhere = seated.filter(x => x.groupKey === g.groupKey && x.togetherId == null && x.tableId !== t.id);
        const pending = S.guests.filter(x => x.tableId == null && x.groupKey === g.groupKey && x.togetherId == null).length;
        if (!elsewhere.length && !pending) continue;                       // unico della sua azienda presente: nulla da fare
        const cand = [...new Set(elsewhere.map(x => x.tableId))].map(id => ({ t: T(id), n: elsewhere.filter(x => x.tableId === id).length })).sort((a, b) => (a.n === 1 ? 0 : 1) - (b.n === 1 ? 0 : 1) || free(b.t) - free(a.t));
        const actions = [];
        for (const c of cand.slice(0, 2)) {
          if (free(c.t) > 0) actions.push({ label: `Sposta ${esc(g.lastName)} a ${tlabel(c.t)} (${c.n} collegh${c.n > 1 ? 'i' : 'a/o'})`, gid: g.id, tid: c.t.id });
          else if (c.n === 1 && free(t) > 0) { const coll = elsewhere.find(x => x.tableId === c.t.id); actions.push({ label: `Porta qui ${esc(coll.lastName)} da ${tlabel(c.t)}`, gid: coll.id, tid: t.id }); }
        }
        items.push({ soft: pending > 0 && !elsewhere.length, text: `${name(g)} (${esc(g.company)}) è l'unico della sua azienda a ${tlabel(t)}${pending ? ` · ${pending} collegh${pending > 1 ? 'i' : 'a/o'} ancora da giocare` : ''}${!actions.length && elsewhere.length ? ' · i tavoli dei colleghi sono pieni: serve uno scambio a mano' : ''}`, actions });
      }
    }
    if (minExt > 0) for (const t of S.tables) {
      const list = byTable.get(t.id) || []; const ext = list.filter(g => !g.internal).length;
      if (list.length && ext < minExt && free(t) <= minExt - ext) items.push({ soft: free(t) > 0, text: `${tlabel(t)} ha ${ext} estern${ext === 1 ? 'o' : 'i'} su ${list.length} seduti e ${free(t)} post${free(t) === 1 ? 'o libero' : 'i liberi'}: ${free(t) > 0 ? 'i posti restanti sono riservati agli esterni' : 'sotto il minimo di ' + minExt}`, actions: [] });
    }
    for (const t of S.tables) if ((byTable.get(t.id) || []).length > t.capacity) items.push({ text: `${tlabel(t)} è oltre la capienza: ${(byTable.get(t.id) || []).length}/${t.capacity}`, actions: [] });
    return items;
  }
  function renderTables() {
    const byTable = new Map(S.tables.map(t => [t.id, []]));
    const waiting = [];
    for (const g of S.guests) { if (g.tableId != null) byTable.get(g.tableId)?.push(g); else if (g.done) waiting.push(g); }
    const dimLbl = v => v == null ? '' : S.dimensions.map((d, i) => `${v[i] >= 0 ? d.high : d.low}`).join(' · ');
    const issues = tableIssues(byTable); const hard = issues.filter(i => !i.soft).length;
    const pendingN = S.guests.filter(g => g.tableId == null).length;
    $('#panel').innerHTML = `
      ${waiting.length ? `<div class="card danger"><b>In attesa di un posto (${waiting.length})</b>: ${waiting.map(g => `${esc(g.firstName)} ${esc(g.lastName)} <select data-move="${g.id}">${tableOptions(null)}</select>`).join(' · ')}</div>` : ''}
      <div class="card ${hard ? 'danger' : ''}" style="padding:12px 14px"><b>Da sistemare: ${hard ? hard + (issues.length > hard ? ` (+${issues.length - hard} in attesa degli arrivi)` : '') : 'niente'}</b> <span class="muted" style="font-size:12px">· ${S.guests.length - pendingN} seduti, ${pendingN} ancora da giocare, ${S.tables.reduce((a, t) => a + t.capacity, 0) - S.guests.length} post${S.tables.reduce((a, t) => a + t.capacity, 0) - S.guests.length === 1 ? 'o' : 'i'} di margine</span>
        ${issues.length ? `<ul class="issues">${issues.map(i => `<li class="${i.soft ? 'muted' : ''}">${i.text}${i.actions.map(a => ` <button class="btn small secondary" data-fix="${a.gid}:${a.tid}">${a.label}</button>`).join('')}</li>`).join('')}</ul>` : '<span class="muted" style="font-size:12px">Tutte le regole sono rispettate con chi è seduto finora.</span>'}
      </div>
      <div class="grid">${S.tables.map(t => {
        const list = (byTable.get(t.id) || []).sort((a, b) => (b.facilitatorTableId === t.id) - (a.facilitatorTableId === t.id) || a.lastName.localeCompare(b.lastName));
        const full = list.length >= t.capacity;
        const nF = list.filter(g => g.gender === 'F').length, nM = list.filter(g => g.gender === 'M').length;
        const nExt = list.filter(g => !g.internal).length, minExt = Number(S.settings.min_external) || 0;
        const extWarn = minExt > 0 && list.length > 0 && nExt < minExt;
        return `<div class="tcard"><h3><span>${tlabel(t)}</span><span class="cap ${full ? 'full' : ''}" title="${nM} uomini, ${nF} donne, ${nExt} di aziende esterne">${list.length}/${t.capacity} <small>(${nM}M ${nF}F · <span class="${extWarn ? 'warn' : ''}">${nExt} est.</span>)</small></span></h3>
          ${t.seed ? `<div class="muted" style="font-size:11px;margin-bottom:4px">Profilo: ${dimLbl(t.seed)}</div>` : '<div class="muted" style="font-size:11px;margin-bottom:4px">Facilitatore non ancora giocato</div>'}
          <ul>${list.map(g => { const alone = !g.internal && g.togetherId == null && S.settings.buddies !== '0' && list.filter(x => x.groupKey === g.groupKey && x.togetherId == null).length === 1; return `<li class="${g.facilitatorTableId === t.id ? 'fac' : ''}" title="${esc(g.archetype || '')}">
              <span class="person" data-person="${g.id}">${g.facilitatorTableId === t.id ? '★ ' : ''}${esc(g.firstName)} ${esc(g.lastName)}${g.togetherId != null ? ` <span title="Gruppo stesso tavolo${(S.together || []).find(x => x.id === g.togetherId)?.name ? ': ' + esc((S.together || []).find(x => x.id === g.togetherId).name) : ''}">⛓</span>` : ''}</span>
              <span class="co ${alone ? 'warn' : ''}" title="${alone ? 'Unico della sua azienda a questo tavolo' : ''}">${esc(g.department || g.company)}${alone ? ' · solo' : ''}</span>
              <span class="actions hidden" data-actions="${g.id}">
                <select data-move="${g.id}" title="Sposta a un altro tavolo">${tableOptions(g.tableId)}</select>
                <button class="btn small secondary" data-reset="${g.id}" title="Azzera quiz e tavolo: potrà rifare il test">↺</button>
              </span></li>`; }).join('') || '<li class="muted">vuoto</li>'}</ul></div>`;
      }).join('')}</div>
      ${!S.tables.length ? '<p class="muted">Nessun tavolo: vai in Setup.</p>' : '<p class="muted">Tocca un nome per spostarlo a un altro tavolo o azzerarne il quiz (↺): la persona potrà rifare il test.</p>'}`;
    const p = $('#panel');
    p.querySelectorAll('select[data-move]').forEach(s => s.onchange = () => move(Number(s.dataset.move), s.value ? Number(s.value) : null));
    p.querySelectorAll('button[data-fix]').forEach(b => b.onclick = () => { const [gid, tid] = b.dataset.fix.split(':').map(Number); move(gid, tid); });
    p.querySelectorAll('.person').forEach(el => el.onclick = () => { const a = p.querySelector(`[data-actions="${el.dataset.person}"]`); const open = !a.classList.contains('hidden'); p.querySelectorAll('.actions').forEach(x => x.classList.add('hidden')); if (!open) a.classList.remove('hidden'); });
    p.querySelectorAll('button[data-reset]').forEach(b => b.onclick = async () => {
      const g = S.guests.find(x => x.id === Number(b.dataset.reset));
      if (!confirm(`Azzerare quiz e tavolo di ${g.firstName} ${g.lastName}? Potrà rifare il test.`)) return;
      await api(`/api/admin/guests/${g.id}/reset`, { method: 'POST' }); toast('Azzerato: può rifare il test'); await refresh();
    });
  }

  async function move(id, tableId) {
    try { await api(`/api/admin/guests/${id}/move`, { method: 'POST', body: { tableId } }); toast('Spostato'); await refresh(); }
    catch (e) {
      if (e.data?.error === 'table_full' && confirm('Il tavolo è pieno. Forzare comunque?')) { await api(`/api/admin/guests/${id}/move`, { method: 'POST', body: { tableId, force: true } }); await refresh(); }
      else toast('Errore: ' + (e.data?.error || e.message));
    }
  }

  function renderGuests() {
    const f = filter.toLowerCase();
    const statusOf = g => g.done ? 3 : g.started ? 2 : g.consent ? 1 : 0;
    const val = g => ({ lastName: g.lastName, firstName: g.firstName, company: g.company, department: g.department, gender: g.gender, status: statusOf(g), archetype: g.archetype || '', tableId: g.tableId != null ? (S.tables.find(t => t.id === g.tableId)?.number ?? g.tableId) : 999, facilitatorTableId: g.facilitatorTableId != null ? (S.tables.find(t => t.id === g.facilitatorTableId)?.number ?? g.facilitatorTableId) : 999 })[sortKey];
    const cmp = (a, b) => { const x = val(a), y = val(b); const r = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'it', { sensitivity: 'base' }); return (r || a.lastName.localeCompare(b.lastName, 'it')) * sortDir; };
    const list = S.guests.filter(g => !f || `${g.firstName} ${g.lastName} ${g.company} ${g.department}`.toLowerCase().includes(f)).sort(cmp);
    const th = (key, label) => `<th class="sortable ${sortKey === key ? 'on' : ''}" data-sort="${key}">${label}${sortKey === key ? (sortDir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
    $('#panel').innerHTML = `
      <div class="row"><input type="text" id="f" placeholder="Filtra…" value="${esc(filter)}">
        <input type="text" id="nf" placeholder="Nome"><input type="text" id="nl" placeholder="Cognome"><input type="text" id="nc" placeholder="Azienda"><input type="text" id="nd" placeholder="Dipartimento (Danfoss)"><select id="ng"><option value="">Genere</option><option value="M">M</option><option value="F">F</option></select><button class="btn small" id="add">+ Aggiungi</button></div>
      <div class="card scrollx" style="padding:0;max-height:70vh"><table class="list"><thead><tr>${th('lastName', 'Cognome')}${th('firstName', 'Nome')}${th('company', 'Azienda')}${th('department', 'Dip.')}${th('gender', 'Genere')}${th('status', 'Stato')}${th('archetype', 'Archetipo')}${th('tableId', 'Tavolo')}${th('facilitatorTableId', 'Facilitatore di')}<th></th></tr></thead><tbody>
      ${list.map(g => `<tr>
        <td><b>${esc(g.lastName)}</b>${g.selfRegistered ? ' <span class="tag self" title="Si è aggiunto da solo dall’app">aggiunto da sé</span>' : ''}</td><td>${esc(g.firstName)}</td><td>${esc(g.company)}</td><td><input type="text" data-dept="${g.id}" value="${esc(g.department)}" style="width:110px;font-size:12px;padding:4px 6px;border-radius:8px"></td>
        <td><select data-gender="${g.id}"><option value="" ${!g.gender ? 'selected' : ''}>—</option><option value="M" ${g.gender === 'M' ? 'selected' : ''}>M</option><option value="F" ${g.gender === 'F' ? 'selected' : ''}>F</option></select></td>
        <td>${g.done ? '<span class="ok">✓ quiz</span>' : g.started ? 'in corso' : g.consent ? 'entrato' : '—'}</td>
        <td style="font-size:11px">${esc(g.archetype || '')}</td>
        <td><select data-move="${g.id}">${tableOptions(g.tableId)}</select></td>
        <td><select data-fac="${g.id}">${tableOptions(g.facilitatorTableId)}</select></td>
        <td style="white-space:nowrap"><button class="btn small secondary" data-link="${g.id}" data-tok="${g.inviteToken || ''}" title="Copia link personale">🔗</button> <button class="btn small secondary" data-reset="${g.id}" title="Azzera quiz e tavolo">↺</button> <button class="btn small secondary" data-del="${g.id}" title="Elimina">🗑</button></td>
      </tr>`).join('')}</tbody></table></div>
      <p class="muted">${list.length} persone. 🔗 copia il link personale (salta la ricerca del nome), ↺ azzera il quiz (la persona potrà rigiocare).</p>`;
    $('#f').oninput = e => { filter = e.target.value; renderGuests(); $('#f').focus(); $('#f').setSelectionRange(filter.length, filter.length); };
    $('#panel').querySelectorAll('th.sortable').forEach(h => h.onclick = () => { const k = h.dataset.sort; if (sortKey === k) sortDir = -sortDir; else { sortKey = k; sortDir = 1; } renderGuests(); });
    $('#add').onclick = async () => {
      try { await api('/api/admin/guests', { method: 'POST', body: { firstName: $('#nf').value, lastName: $('#nl').value, company: $('#nc').value, department: $('#nd').value, gender: $('#ng').value } }); toast('Aggiunto'); await refresh(); }
      catch (e) { toast('Errore: ' + (e.data?.error || e.message)); }
    };
    const p = $('#panel');
    p.querySelectorAll('select[data-move]').forEach(s => s.onchange = () => move(Number(s.dataset.move), s.value ? Number(s.value) : null));
    p.querySelectorAll('select[data-gender]').forEach(s => s.onchange = async () => { await api(`/api/admin/guests/${s.dataset.gender}`, { method: 'PATCH', body: { gender: s.value } }); toast('Genere aggiornato'); await refresh(true); });
    p.querySelectorAll('input[data-dept]').forEach(i => i.onchange = async () => { await api(`/api/admin/guests/${i.dataset.dept}`, { method: 'PATCH', body: { department: i.value } }); toast('Dipartimento aggiornato'); await refresh(true); });
    p.querySelectorAll('select[data-fac]').forEach(s => s.onchange = async () => { try { await api(`/api/admin/guests/${s.dataset.fac}/facilitator`, { method: 'POST', body: { tableId: s.value ? Number(s.value) : null } }); toast('Facilitatore aggiornato'); await refresh(); } catch (e) { toast('Errore: ' + e.message); } });
    p.querySelectorAll('button[data-link]').forEach(b => b.onclick = async () => {
      let tok = b.dataset.tok;
      if (!tok) { tok = (await api(`/api/admin/guests/${b.dataset.link}/invite`, { method: 'POST', body: {} })).inviteToken; await refresh(true); }
      copy(inviteUrl(tok));
    });
    p.querySelectorAll('button[data-reset]').forEach(b => b.onclick = async () => { if (!confirm('Azzerare quiz e tavolo di questa persona?')) return; await api(`/api/admin/guests/${b.dataset.reset}/reset`, { method: 'POST' }); toast('Azzerato'); await refresh(); });
    p.querySelectorAll('button[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Eliminare questa persona?')) return; await api(`/api/admin/guests/${b.dataset.del}`, { method: 'DELETE' }); toast('Eliminato'); await refresh(); });
  }

  function renderSetup() {
    $('#panel').innerHTML = `
      <div class="card"><h2>1. Tavoli</h2>
        <div class="row">Crea <input type="number" id="genN" min="1" max="99" value="${S.tables.length || 12}" style="width:70px"> tavoli da <input type="number" id="genC" min="1" max="50" value="${S.settings.default_capacity || 10}" style="width:70px"> posti <button class="btn small" id="gen">Genera mancanti</button></div>
        ${(() => { const seen = {}; const dups = []; S.tables.forEach(t => { const n = t.number ?? t.id; (seen[n] = seen[n] || []).push(t); }); Object.values(seen).forEach(l => { if (l.length > 1) dups.push(l); }); return dups.length ? `<p class="err"><b>Attenzione:</b> ${dups.map(l => `il numero ${l[0].number} compare in ${l.length} tavoli (ID ${l.map(t => t.id).join(', ')})`).join('; ')}. Gli ospiti vedono il numero scritto nel nome: rinomina per evitare confusione.</p>` : ''; })()}
        <div class="scrollx"><table class="list"><thead><tr><th title="Identificativo interno: non è quello che vedono gli ospiti">ID</th><th>Nome (il numero nel nome è quello mostrato agli ospiti)</th><th>Posti</th><th>Facilitatore</th><th>Link personale per il test</th><th></th></tr></thead><tbody id="tbody">
          ${S.tables.map(t => { const fac = S.guests.find(g => g.facilitatorTableId === t.id); return `<tr><td>${t.id}</td><td><input type="text" data-name="${t.id}" value="${esc(t.name)}" style="width:100%"></td><td><input type="number" data-cap="${t.id}" value="${t.capacity}" min="1" max="50" style="width:70px"></td>
            <td class="facell">${fac
              ? `<span class="facname">★ ${esc(fac.firstName)} ${esc(fac.lastName)} <small class="muted">${esc(fac.company)}</small></span> <button class="btn small secondary" data-facclear="${t.id}" title="Rimuovi facilitatore">✕</button>`
              : `<span class="facsearch"><input type="text" data-facq="${t.id}" placeholder="Cerca nome…" autocomplete="off"><div class="sugg hidden" data-facsugg="${t.id}"></div></span>`}</td>
            <td>${fac && fac.inviteToken ? `<button class="btn small secondary" data-copy="${fac.inviteToken}">📋 Copia link</button> <span class="muted">${fac.done ? '✓ test fatto' : 'test non ancora fatto'}</span>` : '<span class="muted">—</span>'}</td>
            <td><button class="btn small secondary" data-rm="${t.id}">🗑</button></td></tr>`; }).join('')}
        </tbody></table></div>
        <p></p><button class="btn small" id="saveTables">Salva nomi e posti</button> <button class="btn small secondary" id="copyAll">📋 Copia tutti i link</button> <span class="muted">Un tavolo si elimina solo se vuoto; la capienza non può scendere sotto gli occupanti. Il facilitatore si salva subito alla selezione.</span>
        <p class="muted">Invia a ogni facilitatore il suo link personale via email: aprendolo salta la ricerca del nome e fa subito il test. Il suo profilo diventa il "seme" del tavolo, quindi è bene che lo faccia prima degli ospiti.</p></div>

      <div class="card"><h2>2. Invitati (CSV)</h2>
        <p class="muted">Colonne riconosciute (intestazione obbligatoria, separatore ; o ,): <code>nome; cognome; azienda; dipartimento; genere; tavolo</code>. “genere” = M o F (serve per il bilanciamento), “tavolo” = numero del tavolo di cui la persona è facilitatore (vuoto per gli altri). Per Danfoss il dipartimento è usato come gruppo da distribuire. Reimportando lo stesso file le persone già presenti vengono aggiornate, non duplicate.</p>
        <input type="file" id="csvFile" accept=".csv,text/csv"> <p></p>
        <textarea id="csv" rows="6" placeholder="nome;cognome;azienda;dipartimento;genere;tavolo&#10;Mario;Rossi;Danfoss;Sales;M;1&#10;Anna;Bianchi;Partner Srl;;F;"></textarea><p></p>
        <div class="row"><button class="btn small" id="imp">Importa (aggiungi/aggiorna)</button><button class="btn small secondary" id="impR">Sostituisci tutta la lista</button></div></div>

      <div class="card"><h2>3. Riazzera assegnazioni</h2>
        <div class="row"><button class="btn small secondary" id="resetAll">Riazzera assegnazioni di tutti</button><span class="muted">Cancella quiz, archetipo e tavolo di tutti gli invitati: tutti potranno rifare il test. Lista invitati, facilitatori, link personali e tavoli restano. Utile dopo le prove, prima dell'evento.</span></div></div>

      <div class="card danger"><h2>Fine evento</h2><div class="row"><button class="btn small secondary" id="wipe">Cancella tutti i dati personali</button><span class="muted">Irreversibile. Restano solo i tavoli.</span></div></div>`;
    const p = $('#panel');
    $('#gen').onclick = async () => {
      const n = Number($('#genN').value), cap = Number($('#genC').value);
      const tables = S.tables.map(t => ({ id: t.id, name: t.name, capacity: t.capacity }));
      for (let i = 1; i <= n; i++) if (!tables.find(t => t.id === i)) tables.push({ id: i, name: `Tavolo ${i}`, capacity: cap });
      await saveSettings({ default_capacity: cap });
      await saveTables(tables);
    };
    $('#saveTables').onclick = () => saveTables(S.tables.map(t => ({ id: t.id, name: p.querySelector(`[data-name="${t.id}"]`).value, capacity: Number(p.querySelector(`[data-cap="${t.id}"]`).value) })));
    const setFac = async (guestId, tid) => { try { await api(`/api/admin/guests/${guestId}/facilitator`, { method: 'POST', body: { tableId: tid } }); toast('Facilitatore aggiornato'); await refresh(); } catch (e) { toast('Errore: ' + (e.data?.error || e.message)); } };
    p.querySelectorAll('button[data-facclear]').forEach(b => b.onclick = () => { const tid = Number(b.dataset.facclear); const prev = S.guests.find(g => g.facilitatorTableId === tid); if (prev && confirm(`Rimuovere ${prev.firstName} ${prev.lastName} come facilitatore (${tlabelById(tid)})?`)) setFac(prev.id, null); });
    p.querySelectorAll('input[data-facq]').forEach(inp => {
      const tid = Number(inp.dataset.facq); const box = p.querySelector(`[data-facsugg="${tid}"]`);
      const show = () => {
        const q = inp.value.trim().toLowerCase();
        if (q.length < 2) { box.classList.add('hidden'); box.innerHTML = ''; return; }
        const hits = S.guests.filter(g => `${g.firstName} ${g.lastName} ${g.lastName} ${g.firstName} ${g.company}`.toLowerCase().includes(q)).slice(0, 8);
        box.innerHTML = hits.length ? hits.map(g => `<div class="sugg-item" data-g="${g.id}"><b>${esc(g.lastName)}</b> ${esc(g.firstName)} <small class="muted">${esc(g.company)}${g.facilitatorTableId != null ? ` · già facilitatore (${tlabelById(g.facilitatorTableId)})` : ''}</small></div>`).join('') : '<div class="sugg-item muted">Nessun risultato</div>';
        box.classList.remove('hidden');
        box.querySelectorAll('.sugg-item[data-g]').forEach(it => it.onmousedown = e => { e.preventDefault(); setFac(Number(it.dataset.g), tid); });
      };
      inp.oninput = show; inp.onfocus = show; inp.onblur = () => setTimeout(() => box.classList.add('hidden'), 150);
      inp.onkeydown = e => { if (e.key === 'Enter') { const first = box.querySelector('.sugg-item[data-g]'); if (first) setFac(Number(first.dataset.g), tid); } if (e.key === 'Escape') box.classList.add('hidden'); };
    });
    p.querySelectorAll('button[data-copy]').forEach(b => b.onclick = () => copy(inviteUrl(b.dataset.copy)));
    $('#copyAll').onclick = () => {
      const lines = S.tables.map(t => { const f = S.guests.find(g => g.facilitatorTableId === t.id); const lab = tlabel(t).replace(/&amp;/g, '&'); return f && f.inviteToken ? `${lab} - ${f.firstName} ${f.lastName} - ${inviteUrl(f.inviteToken)}` : `${lab} - (nessun facilitatore)`; });
      copy(lines.join('\n'));
    };
    p.querySelectorAll('button[data-rm]').forEach(b => b.onclick = () => { if (confirm(`Eliminare ${tlabelById(Number(b.dataset.rm))}?`)) saveTables(S.tables.filter(t => t.id !== Number(b.dataset.rm)).map(t => ({ id: t.id, name: t.name, capacity: t.capacity }))); });
    $('#csvFile').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(t => $('#csv').value = t); };
    const imp = async mode => {
      const csv = $('#csv').value; if (!csv.trim()) return toast('CSV vuoto');
      if (mode === 'replace' && !confirm('Sostituire TUTTA la lista invitati?')) return;
      try { const r = await api('/api/admin/guests/import', { method: 'POST', body: { csv, mode } }); toast(`Inseriti ${r.inserted}, aggiornati ${r.updated}, duplicati ${r.skipped}` + (r.unknownTables.length ? ` · tavoli inesistenti: ${r.unknownTables.join(',')}` : '')); await refresh(); }
      catch (e) { toast(e.data?.error === 'replace_blocked_quiz_done' ? 'Impossibile sostituire: ci sono già quiz completati' : 'Errore: ' + (e.data?.error || e.message)); }
    };
    $('#imp').onclick = () => imp('merge'); $('#impR').onclick = () => imp('replace');
    $('#resetAll').onclick = async () => { const c = prompt(`Riazzerare quiz e tavolo di tutti i ${S.stats.guests} invitati? Scrivi AZZERA per confermare`); if (c !== 'AZZERA') return; await api('/api/admin/reset-all', { method: 'POST', body: { confirm: c } }); toast('Assegnazioni azzerate: tutti possono rigiocare'); await refresh(); };
    $('#wipe').onclick = async () => { const c = prompt('Scrivi CANCELLA TUTTO per confermare'); if (c !== 'CANCELLA TUTTO') return; await api('/api/admin/wipe', { method: 'POST', body: { confirm: c } }); toast('Dati cancellati'); await refresh(); };
  }

  function renderRules() {
    const ext = S.guests.filter(g => !g.internal).length, intl = S.guests.length - ext;
    $('#panel').innerHTML = `
      <div class="card"><h2>Regole di assegnazione</h2>
        <p class="muted">L'affinità del quiz decide il tavolo; queste regole correggono la scelta. Si applicano a ogni nuova assegnazione e al ricalcolo globale. Invitati: ${intl} Danfoss, ${ext} di aziende esterne.</p>
        <div class="row"><b>1.</b> Max persone dello stesso gruppo per tavolo: <input type="number" id="msg" min="1" max="20" value="${S.settings.max_same_group}" style="width:70px"> <button class="btn small" id="saveMsg">Salva</button></div>
        <p class="muted">Vale per i dipartimenti Danfoss: oltre la soglia la penalità diventa molto forte. Per le aziende esterne vale invece la regola 3.</p>
        <div class="row"><b>2.</b> Almeno <input type="number" id="minext" min="0" max="10" value="${S.settings.min_external ?? 2}" style="width:70px"> persone di aziende esterne per tavolo <button class="btn small" id="saveMinExt">Salva</button></div>
        <p class="muted">I posti necessari a raggiungere il minimo restano riservati agli esterni: un Danfoss non può occuparli. Gli esterni vengono attratti dai tavoli ancora sotto il minimo. Con 0 la regola è spenta. Nei Tavoli live il conteggio "est." diventa rosso se un tavolo è sotto il minimo.</p>
        <div class="row"><b>3.</b> <label><input type="checkbox" id="bud" ${S.settings.buddies !== '0' ? 'checked' : ''}> Nessun esterno da solo</label></div>
        <p class="muted">I colleghi della stessa azienda esterna si siedono a coppie; chi resterebbe spaiato si unisce a una coppia e forma un trio (azienda di 3 = trio, di 5 = coppia + trio, di 7 = due coppie + trio). Il posto accanto a un esterno ancora solo resta riservato al collega. Nei Tavoli live un esterno senza colleghi al tavolo è evidenziato in rosso: se un collega non si presenta, usa il ricalcolo o spostalo a mano.</p>
        <div class="row"><b>4.</b> <label><input type="checkbox" id="gb" ${S.settings.gender_balance !== '0' ? 'checked' : ''}> Bilanciamento di genere</label></div>
        <p class="muted">Distribuisce uomini e donne su ogni tavolo in proporzione alla lista invitati, così la minoranza non si concentra.</p>
      </div>
      <div class="card"><h2>5. Persone che devono stare allo stesso tavolo</h2>
        <p class="muted">Crea un gruppo con <b>+</b> e aggiungi le persone cercandole per nome. Il primo del gruppo che fa il test sceglie il tavolo, tenendo liberi i posti per gli altri; gli altri lo raggiungono qualunque sia il loro quiz. Una persona può stare in un solo gruppo. Se nel gruppo c'è un facilitatore, il tavolo è il suo.</p>
        <div id="togList">${(S.together || []).map(gr => `
          <div class="tog" data-tog="${gr.id}">
            <div class="row"><input type="text" data-togname="${gr.id}" value="${esc(gr.name)}" placeholder="Nome del gruppo (facoltativo)" style="width:260px"> <button class="btn small secondary" data-togdel="${gr.id}" title="Elimina gruppo">🗑</button></div>
            <div class="chips">${gr.members.map(id => { const g = S.guests.find(x => x.id === id); return g ? `<span class="chip">${esc(g.firstName)} ${esc(g.lastName)} <small class="muted">${esc(g.company)}</small>${g.tableId != null ? ` <small class="muted">· ${tlabelById(g.tableId)}</small>` : ''} <button data-togrm="${gr.id}:${g.id}" title="Togli">✕</button></span>` : ''; }).join('') || '<span class="muted">Nessuno ancora</span>'}</div>
            <span class="facsearch"><input type="text" data-togq="${gr.id}" placeholder="Aggiungi persona…" autocomplete="off"><div class="sugg hidden" data-togsugg="${gr.id}"></div></span>
          </div>`).join('')}</div>
        <p><button class="btn small" id="togAdd">+ Nuovo gruppo</button></p>
      </div>

      <div class="card"><h2>Ricalcolo</h2>
        <div class="row"><button class="btn small secondary" id="rebal">Ricalcola tutte le assegnazioni</button><button class="btn small" id="rebalReveal">Ricalcola e poi mostra i tavoli</button><span class="muted">Facilitatori fissi, tutti gli altri ridistribuiti applicando affinità e regole. Da usare prima della cena, non durante.</span></div>
        <p class="muted"><b>Modalità consigliata.</b> In tempo reale le regole sono rispettate quasi sempre, ma con molti arrivi nello stesso istante qualche eccezione è possibile. Il ricalcolo invece le garantisce tutte. Per un risultato perfetto: durante la giornata tieni spenta l'opzione "Mostra tavolo subito" (gli ospiti vedono solo l'archetipo), prima della cena premi Ricalcola e poi accendi "Mostra tavolo subito": tutti vedranno il tavolo definitivo riaprendo la pagina.</p>
      </div>`;
    $('#saveMsg').onclick = () => saveSettings({ max_same_group: Number($('#msg').value) });
    $('#saveMinExt').onclick = () => saveSettings({ min_external: Number($('#minext').value) });
    $('#gb').onchange = e => saveSettings({ gender_balance: e.target.checked });
    $('#bud').onchange = e => saveSettings({ buddies: e.target.checked });
    const p = $('#panel');
    $('#togAdd').onclick = async () => { await api('/api/admin/together', { method: 'POST', body: { name: '' } }); await refresh(); };
    p.querySelectorAll('input[data-togname]').forEach(i => i.onchange = async () => { await api(`/api/admin/together/${i.dataset.togname}`, { method: 'PATCH', body: { name: i.value } }); toast('Nome salvato'); });
    p.querySelectorAll('button[data-togdel]').forEach(b => b.onclick = async () => { if (!confirm('Eliminare il gruppo? Le persone restano in lista, senza vincolo.')) return; await api(`/api/admin/together/${b.dataset.togdel}`, { method: 'DELETE' }); await refresh(); });
    p.querySelectorAll('button[data-togrm]').forEach(b => b.onclick = async () => { const [gid, id] = b.dataset.togrm.split(':'); await api(`/api/admin/together/${gid}/members/${id}`, { method: 'DELETE' }); await refresh(); });
    p.querySelectorAll('input[data-togq]').forEach(inp => {
      const gid = Number(inp.dataset.togq); const box = p.querySelector(`[data-togsugg="${gid}"]`);
      const show = () => {
        const q = inp.value.trim().toLowerCase();
        if (q.length < 2) { box.classList.add('hidden'); box.innerHTML = ''; return; }
        const hits = S.guests.filter(g => `${g.firstName} ${g.lastName} ${g.lastName} ${g.firstName} ${g.company}`.toLowerCase().includes(q)).slice(0, 8);
        box.innerHTML = hits.length ? hits.map(g => `<div class="sugg-item" data-g="${g.id}"><b>${esc(g.lastName)}</b> ${esc(g.firstName)} <small class="muted">${esc(g.company)}${g.togetherId != null ? (g.togetherId === gid ? ' · già nel gruppo' : ' · in un altro gruppo') : ''}</small></div>`).join('') : '<div class="sugg-item muted">Nessun risultato</div>';
        box.classList.remove('hidden');
        box.querySelectorAll('.sugg-item[data-g]').forEach(it => it.onmousedown = async e => { e.preventDefault(); try { await api(`/api/admin/together/${gid}/members`, { method: 'POST', body: { guestId: Number(it.dataset.g) } }); toast('Aggiunto al gruppo'); await refresh(); } catch (err) { toast('Errore: ' + (err.data?.error || err.message)); } });
      };
      inp.oninput = show; inp.onfocus = show; inp.onblur = () => setTimeout(() => box.classList.add('hidden'), 150);
      inp.onkeydown = e => { if (e.key === 'Escape') box.classList.add('hidden'); };
    });
    $('#rebal').onclick = async () => { if (!confirm('Ricalcolare tutte le assegnazioni? Le persone vedranno il nuovo tavolo al prossimo accesso.')) return; const r = await api('/api/admin/rebalance', { method: 'POST' }); toast(`Riassegnati ${r.moved}` + (r.unseated ? `, senza posto ${r.unseated}` : '')); await refresh(); };
    $('#rebalReveal').onclick = async () => { if (!confirm('Ricalcolare tutte le assegnazioni e poi mostrare i tavoli agli ospiti?')) return; const r = await api('/api/admin/rebalance', { method: 'POST' }); await saveSettings({ reveal: true }); toast(`Riassegnati ${r.moved}` + (r.unseated ? `, senza posto ${r.unseated}` : '') + ' · tavoli visibili'); await refresh(); };
  }

  async function saveTables(tables) {
    try { await api('/api/admin/tables', { method: 'PUT', body: { tables } }); toast('Tavoli salvati'); await refresh(); }
    catch (e) { toast({ table_not_empty: `${tlabelById(e.data?.table)} non è vuoto`, capacity_below_occupancy: `${tlabelById(e.data?.table)}: capienza sotto gli occupanti (${e.data?.occupancy})`, duplicate_name: `Nome doppio: "${e.data?.name}" è usato da due tavoli (ID ${(e.data?.tables || []).join(' e ')}). Ogni tavolo deve avere un nome diverso.`, duplicate_number: `Numero doppio: il numero ${e.data?.number} compare nel nome di due tavoli (ID ${(e.data?.tables || []).join(' e ')}). Gli ospiti vedono il numero scritto nel nome.` }[e.data?.error] || 'Errore: ' + (e.data?.error || e.message)); }
  }

  // ---------------- Programma
  async function renderProgram() {
    const { program } = await api('/api/program?all=1');
    const sel = (f, v, opts) => `<select data-f="${f}">${opts.map(([k, l]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const TRACKS = [['partner', 'Partner Meeting'], ['leadership', 'Leadership (solo timer)']], TYPES = [['sessione', 'Sessione'], ['workshop', 'Workshop'], ['qa', 'Q&A'], ['pausa', 'Pausa'], ['serale', 'Serata'], ['facoltativo', 'Facoltativo'], ['marker', 'Inizio/fine']];
    const row = (x, i) => `<tr data-i="${i}"><td>${sel('track', x.track || 'partner', TRACKS)}</td><td><input type="date" data-f="day" value="${esc(x.day)}"></td><td><input type="time" data-f="start" value="${esc(x.start)}" style="width:92px"></td><td><input type="time" data-f="end" value="${esc(x.end || '')}" style="width:92px"></td>
      <td><input type="text" data-f="title" value="${esc(x.title)}" style="width:100%"></td><td>${sel('type', x.type || 'sessione', TYPES)}</td><td><input type="text" data-f="place" value="${esc(x.place || '')}" style="width:140px"></td><td><input type="text" data-f="address" value="${esc(x.address || '')}" style="width:170px" placeholder="Via…, Torino"></td>
      <td><input type="text" data-f="nav" value="${esc(x.nav || '')}" style="width:120px" placeholder="https://…maps…"></td><td><input type="text" data-f="note" value="${esc(x.note || '')}" style="width:140px"></td><td><input type="number" data-f="block" value="${x.block || ''}" min="1" max="180" style="width:64px" placeholder="—"></td><td><button class="btn small secondary" data-rm="${i}">🗑</button></td></tr>`;
    $('#panel').innerHTML = `<div class="card"><h2>Programma dell'evento</h2>
      <p class="muted">È quello mostrato nella Webapp (tab Live) con la barra del tempo. L'ora di fine, se vuota, coincide con l'inizio dello slot successivo dello stesso giorno. Se c'è un indirizzo, nella webapp compare "Portami lì" che apre la navigazione. Orario di Torino.</p>
      <p class="muted">Il pulsante "Portami lì" compare solo sul primo slot di ogni giornata e sugli slot di tipo "Serata" (il ristorante). Il campo "Link navigazione" sostituisce l'indirizzo per quel pulsante.</p>
      <p class="muted">"Blocchi timer": se uno slot ha più relatori in sequenza, scrivi la durata indicativa di ciascuno in minuti: il numero di blocchi è durata dello slot ÷ minuti (arrotondato) e i minuti vengono ripartiti in parti uguali (105 min con 12 → 9 blocchi da 11-12). Solo il timer lo vede spezzato ("Titolo · 3/9") e "Slot successivo" passa al relatore dopo; nella webapp resta uno slot unico.</p>
      <div class="scrollx"><table class="list" id="progTable"><thead><tr><th>Giorno</th><th>Inizio</th><th>Fine</th><th>Titolo</th><th>Tipo</th><th>Luogo</th><th>Indirizzo</th><th>Link navigazione</th><th>Nota</th><th title="Solo per il timer: spezza lo slot in blocchi di N minuti, uno per relatore">Blocchi timer (min)</th><th></th></tr></thead><tbody>${program.map(row).join('')}</tbody></table></div>
      <p></p><div class="row"><button class="btn small secondary" id="progAdd">+ Aggiungi slot</button><button class="btn small" id="progSave">Salva programma</button><button class="btn small secondary" id="progReset">Ripristina quello dei badge</button></div></div>`;
    const read = () => [...$('#progTable tbody').querySelectorAll('tr')].map(tr => Object.fromEntries([...tr.querySelectorAll('input,select')].map(i => [i.dataset.f, i.value])));
    $('#progAdd').onclick = () => { const cur = read(); const last = cur[cur.length - 1]; cur.push({ track: last?.track || 'partner', day: last?.day || '2026-12-02', start: last?.end || '', end: '', title: '', type: 'sessione', place: last?.place || '', address: last?.address || '', nav: last?.nav || '', note: '' }); $('#progTable tbody').innerHTML = cur.map(row).join(''); bind(); };
    $('#progSave').onclick = async () => { try { await api('/api/admin/program', { method: 'PUT', body: { program: read() } }); toast('Programma salvato'); renderProgram(); } catch (e) { toast('Errore: ' + e.message); } };
    $('#progReset').onclick = async () => { if (!confirm('Ripristinare il programma stampato sui badge? Le modifiche andranno perse.')) return; await api('/api/admin/program/reset', { method: 'POST' }); toast('Ripristinato'); renderProgram(); };
    const bind = () => $('#panel').querySelectorAll('button[data-rm]').forEach(b => b.onclick = () => { const cur = read(); cur.splice(Number(b.dataset.rm), 1); $('#progTable tbody').innerHTML = cur.map(row).join(''); bind(); });
    bind();
  }

  // ---------------- Timer (telecomando per lo schermo dello speaker)
  let timerPoll = null;
  async function renderTimer() {
    clearInterval(timerPoll);
    const { state, program, agendaIndex } = await api('/api/timer');   // il timer vede tutto il programma, Leadership compreso
    const TZ = '+01:00'; const slotDate = (d, t) => new Date(`${d}T${t}:00${TZ}`).getTime();
    const durOf = sl => Math.max(60, Math.round((slotDate(sl.day, sl.end) - slotDate(sl.day, sl.start)) / 1000));
    const fmt = sec => { const neg = sec < 0; sec = Math.abs(Math.round(sec)); const m = Math.floor(sec / 60), s2 = sec % 60; return (neg ? '−' : '') + `${m}:${String(s2).padStart(2, '0')}`; };
    // Slot di riferimento per "precedente / successivo": quello scelto dal telecomando, altrimenti quello a cui
    // lo schermo è agganciato in agenda (non avanza da solo); prima del primo slot, "successivo" avvia il primo.
    const now0 = Date.now();
    const upcomingIdx = program.findIndex(sl => slotDate(sl.day, sl.start) > now0);
    const agendaIdx = Number.isInteger(agendaIndex) ? agendaIndex : null;
    const baseIdx = state.slotIndex ?? agendaIdx ?? (upcomingIdx >= 0 ? upcomingIdx - 1 : program.length - 1);
    const curIdx = Math.max(0, Math.min(program.length - 1, baseIdx < 0 ? 0 : baseIdx));
    $('#panel').innerHTML = `
      <div class="card"><h2>Timer per lo speaker</h2>
        <p class="muted">Apri <a href="/timer" target="_blank">/timer</a> sul PC in sala e premi "Schermo intero": resta acceso da solo. Di default segue l'agenda: parte da solo col primo slot della giornata e <b>resta sull'argomento</b> (anche oltre l'orario, in rosso) finché non premi “Slot successivo”. Da qui prendi il controllo come un telecomando: lo schermo si aggiorna entro 2 secondi. Sotto vedi esattamente quello che vede lo speaker.</p>
        <div class="tpreview"><iframe src="/timer?preview=1" title="Anteprima timer"></iframe></div>
        <div class="tstate"><span class="pill ${state.mode === 'manual' ? '' : 'grey'}">${state.mode === 'manual' ? 'TELECOMANDO' : 'SEGUE L’AGENDA'}</span><span class="muted" id="tstatus"></span></div>
        <div class="tctl">
          <button class="btn small span2 ${state.mode === 'manual' ? 'secondary' : ''}" id="tAgenda">Segui l’agenda</button>
          <button class="btn small secondary" id="tPrev">◀ Slot precedente</button>
          <button class="btn small secondary" id="tNext">Slot successivo ▶</button>
          <button class="btn small secondary" id="tPause">${state.paused ? '▶ Riprendi' : '⏸ Pausa'}</button>
          <button class="btn small secondary" id="tReset">↺ Riparti da capo</button>
          <button class="btn small secondary" id="tMinus">−1 min</button>
          <button class="btn small secondary" id="tPlus">+1 min</button>
          <button class="btn small secondary" id="tSoft" title="Campanello gentile sul PC in sala">🔔 Suono soft</button>
          <button class="btn small secondary" id="tHard" title="Cicalino deciso + lampo sullo schermo">🚨 Suono deciso</button>
        </div>
        <div class="tblock"><label for="tSlot">Avvia uno slot dell’agenda</label>
          <div class="tline"><select id="tSlot">${program.map((sl, i) => `<option value="${i}" ${i === curIdx ? 'selected' : ''}>${sl.track === 'leadership' ? 'L · ' : ''}${sl.day.slice(8)}/${sl.day.slice(5, 7)} ${sl.start}–${sl.end} · ${esc(sl.title)}</option>`).join('')}</select><button class="btn small" id="tStartSlot">▶ Avvia</button></div></div>
        <div class="tblock"><label for="tTitle">Oppure un intervento libero</label>
          <div class="tline"><input type="text" id="tTitle" placeholder="Titolo (es. Relatore 2)"><span class="tnum"><input type="number" id="tMin" min="1" max="180" value="15"> min</span><button class="btn small" id="tStartFree">▶ Avvia</button></div></div>
        <div class="tblock"><label for="tMsg">Messaggio sullo schermo</label>
          <div class="tline"><input type="text" id="tMsg" value="${esc(state.message || '')}" placeholder="es. Ultima domanda"><button class="btn small secondary" id="tMsgSave">Mostra</button><button class="btn small secondary" id="tMsgClear">Togli</button></div></div>
        <div class="tblock"><label for="tWarn">Giallo quando mancano</label>
          <div class="tline"><span class="tnum"><input type="number" id="tWarn" min="0" max="60" value="${state.warnMin ?? 5}"> min</span><button class="btn small secondary" id="tWarnSave">Salva</button></div></div>
        <div class="tblock"><label>Schermo in sala</label>
          <div class="tline"><button class="btn small secondary" id="tReload">⟳ Ricarica schermo</button><span class="muted" style="font-size:13px">Forza il refresh della pagina /timer sul PC (entro 2 secondi), utile dopo un aggiornamento. Per i suoni: sul PC alza il volume e clicca una volta sulla pagina del timer (il browser sblocca l'audio solo dopo un clic; finché è bloccato lo schermo mostra un avviso in alto).</span></div></div>
      </div>`;
    // Anteprima: l'iframe è sempre 1280×720 e viene scalato alla larghezza disponibile (anche su telefono).
    const fitPreview = () => { const box = $('.tpreview'); if (!box) return; const w = box.clientWidth; box.style.height = Math.round(w * 9 / 16) + 'px'; const f = box.querySelector('iframe'); if (f) f.style.transform = `scale(${w / 1280})`; };
    fitPreview(); window.removeEventListener('resize', window.__fitPreview || (() => {})); window.__fitPreview = fitPreview; window.addEventListener('resize', fitPreview);
    const put = async (patch) => { const r = await api('/api/admin/timer', { method: 'PUT', body: { ...state, ...patch } }); await renderTimer(); return r; };
    const remainingNow = () => {
      if (state.mode !== 'manual') { const sl = agendaIdx != null ? program[agendaIdx] : null; return sl ? (slotDate(sl.day, sl.end) - Date.now()) / 1000 : null; }
      const dur = state.durationSec || 0; return state.paused ? (state.pausedRemaining ?? dur) : dur - (Date.now() - (state.startedAt || Date.now())) / 1000;
    };
    const startSlot = i => { const sl = program[i]; if (!sl) return; return put({ mode: 'manual', slotIndex: i, title: sl.title, durationSec: durOf(sl), startedAt: Date.now(), paused: false, pausedRemaining: undefined }); };
    $('#tAgenda').onclick = () => put({ mode: 'agenda', slotIndex: undefined, startedAt: undefined, paused: false, title: '', anchorAt: Date.now() });
    $('#tPrev').onclick = () => startSlot(Math.max(0, baseIdx - 1));
    $('#tNext').onclick = () => startSlot(Math.min(program.length - 1, baseIdx + 1));
    $('#tStartSlot').onclick = () => startSlot(Number($('#tSlot').value));
    $('#tStartFree').onclick = () => put({ mode: 'manual', slotIndex: undefined, title: $('#tTitle').value.trim() || 'Intervento', durationSec: Math.max(1, Number($('#tMin').value)) * 60, startedAt: Date.now(), paused: false, pausedRemaining: undefined });
    // In agenda, i comandi del telecomando "adottano" lo slot agganciato: si passa al libero (manuale) partendo
    // dal tempo residuo attuale, così +1/−1 min, pausa e riparti funzionano subito senza prima avviare uno slot.
    const adopt = () => {
      const sl = agendaIdx != null ? program[agendaIdx] : null;
      if (!sl) { toast('Nessuno slot in corso: avvia uno slot o un intervento libero'); return null; }
      const dur = durOf(sl), rem = remainingNow();
      return { mode: 'manual', slotIndex: agendaIdx, title: sl.title, durationSec: dur, startedAt: Date.now() - (dur - rem) * 1000, paused: false, pausedRemaining: undefined };
    };
    const shift = delta => {
      if (state.mode !== 'manual') { const a = adopt(); if (!a) return; return put({ ...a, startedAt: a.startedAt + delta * 1000 }); }
      put({ durationSec: Math.max(0, (state.durationSec || 0) + delta), pausedRemaining: state.paused ? Math.max(0, (state.pausedRemaining || 0) + delta) : undefined });
    };
    $('#tPause').onclick = () => {
      if (state.mode !== 'manual') { const a = adopt(); if (!a) return; return put({ ...a, paused: true, pausedRemaining: remainingNow() }); }
      if (state.paused) { const rem = state.pausedRemaining ?? state.durationSec; put({ paused: false, startedAt: Date.now() - ((state.durationSec || 0) - rem) * 1000, pausedRemaining: undefined }); } else put({ paused: true, pausedRemaining: remainingNow() });
    };
    $('#tReset').onclick = () => { if (state.mode !== 'manual') { const a = adopt(); if (!a) return; return put({ ...a, startedAt: Date.now() }); } put({ startedAt: Date.now(), paused: false, pausedRemaining: undefined }); };
    $('#tPlus').onclick = () => shift(60);
    $('#tMinus').onclick = () => shift(-60);
    $('#tWarnSave').onclick = () => put({ warnMin: Number($('#tWarn').value) });
    $('#tMsgSave').onclick = () => put({ message: $('#tMsg').value.trim() });
    $('#tMsgClear').onclick = () => put({ message: '' });
    $('#tSoft').onclick = async () => { await put({ sound: { kind: 'soft', at: Date.now() } }); toast('Campanello inviato allo schermo'); };
    $('#tHard').onclick = async () => { await put({ sound: { kind: 'hard', at: Date.now() } }); toast('Cicalino inviato allo schermo'); };
    $('#tReload').onclick = async () => { await put({ reloadAt: Date.now() }); toast('Lo schermo si ricarica entro 2 secondi'); };
    const delayText = r => { const sl = state.mode === 'manual' ? (state.slotIndex != null ? program[state.slotIndex] : null) : (agendaIdx != null ? program[agendaIdx] : null); if (!sl || !sl.end || r == null) return ''; const d = Math.round((Date.now() + Math.max(r, 0) * 1000 - slotDate(sl.day, sl.end)) / 60000); return d > 0 ? ` · ritardo +${d} min` : d < 0 ? ` · anticipo ${-d} min` : ''; };
    const tick = () => { const r = remainingNow(); $('#tstatus').textContent = (state.mode === 'manual' ? `${state.title || ''} · ${r != null ? (r <= 0 ? 'oltre di ' + fmt(-r) : 'mancano ' + fmt(r)) : ''}${state.paused ? ' · in pausa' : ''}` : (agendaIdx != null ? `agenda · ${program[agendaIdx].title} · ${r <= 0 ? 'oltre di ' + fmt(-r) : 'mancano ' + fmt(r)}` : 'agenda · in attesa del primo slot della giornata')) + delayText(r); };
    tick(); timerPoll = setInterval(tick, 1000);
  }

  // ---------------- Domande
  async function renderQuestions() {
    const qs = await api('/api/admin/questions');
    const pending = qs.filter(q => !q.approved && !q.hidden);
    const sorted = [...pending, ...qs.filter(q => !(!q.approved && !q.hidden))];
    $('#panel').innerHTML = `<div class="card"><h2>Domande dagli ospiti ${pending.length ? `<span class="tag">${pending.length} da approvare</span>` : ''}</h2><p class="muted">Una domanda nuova la vede solo chi l'ha scritta. Con <b>Approva</b> diventa visibile a tutti nella webapp; la risposta scritta qui compare sotto la domanda; "gestita" segna che è stata affrontata dal vivo; "nascosta" la toglie dalla webapp.</p>
      ${qs.length ? `<div class="scrollx"><table class="list"><thead><tr><th>Quando</th><th>Chi</th><th>Domanda</th><th>Risposta pubblicata</th><th>Stato</th><th></th></tr></thead><tbody>
      ${sorted.map(q => `<tr class="${q.hidden ? 'muted' : ''} ${!q.approved && !q.hidden ? 'pendrow' : ''}"><td style="white-space:nowrap">${esc(q.created_at.slice(5, 16))}</td><td>${esc(q.author)}</td><td style="max-width:360px">${esc(q.text)}</td>
        <td><input type="text" data-ans="${q.id}" value="${esc(q.answer || '')}" placeholder="Risposta…" style="width:260px"></td>
        <td style="white-space:nowrap">${q.approved ? '<span class="ok">✓ approvata</span>' : `<button class="btn small" data-approve="${q.id}">Approva</button>`} <label><input type="checkbox" data-done="${q.id}" ${q.answered ? 'checked' : ''}> gestita</label> <label><input type="checkbox" data-hide="${q.id}" ${q.hidden ? 'checked' : ''}> nascosta</label></td>
        <td><button class="btn small secondary" data-qdel="${q.id}">🗑</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nessuna domanda ancora.</p>'}</div>`;
    const p = $('#panel');
    p.querySelectorAll('button[data-approve]').forEach(b => b.onclick = async () => { await api(`/api/admin/questions/${b.dataset.approve}`, { method: 'PATCH', body: { approved: true } }); toast('Approvata: ora è visibile a tutti'); await refresh(true); renderQuestions(); });
    p.querySelectorAll('input[data-ans]').forEach(i => i.onchange = async () => { await api(`/api/admin/questions/${i.dataset.ans}`, { method: 'PATCH', body: { answer: i.value } }); toast('Risposta pubblicata'); });
    p.querySelectorAll('input[data-done]').forEach(i => i.onchange = async () => { await api(`/api/admin/questions/${i.dataset.done}`, { method: 'PATCH', body: { answered: i.checked } }); await refresh(true); });
    p.querySelectorAll('input[data-hide]').forEach(i => i.onchange = async () => { await api(`/api/admin/questions/${i.dataset.hide}`, { method: 'PATCH', body: { hidden: i.checked } }); toast(i.checked ? 'Nascosta' : 'Visibile'); });
    p.querySelectorAll('button[data-qdel]').forEach(b => b.onclick = async () => { if (!confirm('Eliminare la domanda?')) return; await api(`/api/admin/questions/${b.dataset.qdel}`, { method: 'DELETE' }); renderQuestions(); });
  }

  // ---------------- Foto
  async function renderPhotos() {
    const { originals, photos: ph } = await api('/api/admin/photos');
    const mb = (ph.reduce((n, p) => n + (p.size || 0), 0) / 1048576).toFixed(1), mbO = (ph.reduce((n, p) => n + (p.original_size || 0), 0) / 1048576).toFixed(0);
    const starred = ph.filter(p => p.starred);
    $('#panel').innerHTML = `<div class="card"><h2>Foto caricate (${ph.length}, ${mb} MB ridotte${originals ? `, ${mbO} MB di originali` : ''})</h2>
      <p class="muted">${originals ? 'Gli originali in alta risoluzione sono conservati su R2: ogni foto ha il link "Originale". ' : '<b>Originali non attivi</b>: per conservarli in alta risoluzione crea il bucket R2 "tavoli-foto" nel dashboard Cloudflare e attiva il binding (vedi README). Per ora si conserva la versione da 1600 px. '}Segna con ★ le foto migliori e scaricale tutte insieme. Nascondi toglie dalla galleria senza cancellare; elimina rimuove tutto.</p>
      <div class="row"><button class="btn small" id="dlStar" ${starred.length ? '' : 'disabled'}>⬇ Scarica le ${starred.length} migliori</button><button class="btn small secondary" id="dlAll">⬇ Scarica tutte (${ph.length})</button><span class="muted">Il browser scaricherà un file alla volta: consenti i download multipli se te lo chiede.</span></div>
      <div class="row"><label><input type="checkbox" id="selAll"> Seleziona tutte</label><button class="btn small secondary" id="delSel" disabled>🗑 Elimina selezionate (0)</button><button class="btn small secondary" id="hideSel" disabled>Nascondi selezionate</button></div>
      <div class="gallery admin-gallery">${ph.map(p => `<div class="ph ${p.hidden ? 'hiddenph' : ''}"><label class="pick"><input type="checkbox" data-pick="${p.id}"></label><a href="/api/photos/${p.id}/full" target="_blank"><img loading="lazy" src="/api/photos/${p.id}/thumb" alt=""></a>
        <div class="phmeta"><button class="star ${p.starred ? 'on' : ''}" data-star="${p.id}" title="Tra le migliori">★</button> ${esc(p.author)} · ${esc(p.created_at.slice(11, 16))}${p.width ? ` · ${p.width}×${p.height}` : ''}<br>
        <a href="/api/admin/photos/${p.id}/original">${p.original_key ? `Originale (${(p.original_size / 1048576).toFixed(1)} MB)` : 'Scarica (1600 px)'}</a> · <label><input type="checkbox" data-phide="${p.id}" ${p.hidden ? 'checked' : ''}> nascosta</label> <button class="btn small secondary" data-pdel="${p.id}">🗑</button></div></div>`).join('') || '<p class="muted">Nessuna foto ancora.</p>'}</div></div>`;
    const p = $('#panel');
    p.querySelectorAll('button[data-star]').forEach(b => b.onclick = async () => { await api(`/api/admin/photos/${b.dataset.star}`, { method: 'PATCH', body: { starred: !b.classList.contains('on') } }); renderPhotos(); });
    p.querySelectorAll('input[data-phide]').forEach(i => i.onchange = async () => { await api(`/api/admin/photos/${i.dataset.phide}`, { method: 'PATCH', body: { hidden: i.checked } }); renderPhotos(); });
    p.querySelectorAll('button[data-pdel]').forEach(b => b.onclick = async () => { if (!confirm('Eliminare la foto (anche l’originale)?')) return; await api(`/api/admin/photos/${b.dataset.pdel}`, { method: 'DELETE' }); renderPhotos(); });
    const picked = () => [...p.querySelectorAll('input[data-pick]:checked')].map(i => Number(i.dataset.pick));
    const syncSel = () => { const n = picked().length; $('#delSel').disabled = !n; $('#delSel').textContent = `🗑 Elimina selezionate (${n})`; $('#hideSel').disabled = !n; };
    p.querySelectorAll('input[data-pick]').forEach(i => i.onchange = syncSel);
    $('#selAll').onchange = e => { p.querySelectorAll('input[data-pick]').forEach(i => i.checked = e.target.checked); syncSel(); };
    $('#delSel').onclick = async () => { const ids = picked(); if (!confirm(`Eliminare definitivamente ${ids.length} foto (anche gli originali)?`)) return; const r = await api('/api/admin/photos/delete', { method: 'POST', body: { ids } }); toast(`Eliminate ${r.deleted} foto`); renderPhotos(); };
    $('#hideSel').onclick = async () => { const ids = picked(); for (const id of ids) await api(`/api/admin/photos/${id}`, { method: 'PATCH', body: { hidden: true } }); toast(`Nascoste ${ids.length} foto`); renderPhotos(); };
    const downloadAll = list => { let i = 0; const next = () => { if (i >= list.length) { toast('Download avviati: ' + list.length); return; } const a = document.createElement('a'); a.href = `/api/admin/photos/${list[i].id}/original`; a.download = ''; document.body.appendChild(a); a.click(); a.remove(); i++; setTimeout(next, 1200); }; next(); };
    $('#dlStar').onclick = () => downloadAll(starred);
    $('#dlAll').onclick = () => { if (confirm(`Scaricare tutte le ${ph.length} foto?`)) downloadAll(ph); };
  }

  async function renderLog() {
    const ev = await api('/api/admin/events');
    const names = new Map(S.guests.map(g => [g.id, `${g.firstName} ${g.lastName}`]));
    $('#panel').innerHTML = `<div class="card scrollx" style="padding:0;max-height:75vh"><table class="list"><thead><tr><th>Quando (UTC)</th><th>Evento</th><th>Persona</th><th>Dettaglio</th></tr></thead><tbody>
      ${ev.map(e => `<tr><td>${esc(e.at)}</td><td>${esc(e.kind)}</td><td>${esc(names.get(e.guest_id) || e.guest_id || '')}</td><td style="font-size:11px">${esc(e.detail || '')}</td></tr>`).join('')}</tbody></table></div>`;
  }

  refresh().then(() => { if (S) start(); });
})();
