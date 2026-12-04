import { Hono } from 'hono';
import type { Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { makeAdminToken, verifyAdminToken, timingSafeEqual, randomToken, signValue, verifyValue } from './auth';
import { DIMENSIONS, DIM_KEYS, pickQuestionIds, serializeQuestions, scoreAnswers, archetypeKey, describeArchetype, describeTraits, type Locale } from './quiz';
import { rankTables, rebalance, genderShares, DEFAULT_WEIGHTS, type TableState, type Weights } from './assign';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  PHOTOS?: R2Bucket;       // bucket R2 per gli originali (facoltativo)
  ADMIN_PASSWORD: string;
  SESSION_SECRET: string;
  EVENT_NAME?: string;
}

type App = { Bindings: Env; Variables: { guest?: GuestRow } };
const app = new Hono<App>();

// ---------------------------------------------------------------- tipi DB
interface GuestRow {
  id: number; first_name: string; last_name: string; company: string; department: string; group_key: string; gender: string;
  facilitator_table_id: number | null; consent_at: string | null; device_token: string | null; locale: string | null;
  quiz_question_ids: string | null; answers: string | null; vector: string | null; archetype: string | null;
  table_id: number | null; assigned_at: string | null; assigned_by: string | null; created_at: string; invite_token: string | null; together_id: number | null; self_registered: number;
}
interface TableRow { id: number; name: string; capacity: number; seed_vector: string | null }

// ---------------------------------------------------------------- helpers
const parseJson = <T>(s: string | null, fallback: T): T => { try { return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; } };

async function getSettings(db: D1Database): Promise<Record<string, string>> {
  const { results } = await db.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>();
  return Object.fromEntries(results.map(r => [r.key, r.value]));
}

async function weightsFrom(db: D1Database, settings: Record<string, string>): Promise<Weights> {
  const [{ results }, pend] = await Promise.all([
    db.prepare('SELECT gender FROM guests').all<{ gender: string }>(),
    db.prepare('SELECT together_id, COUNT(*) AS n FROM guests WHERE together_id IS NOT NULL AND table_id IS NULL GROUP BY together_id').all<{ together_id: number; n: number }>(),
  ]);
  return {
    ...DEFAULT_WEIGHTS,
    maxSameGroup: Math.max(1, Number(settings.max_same_group) || 2),
    gender: settings.gender_balance === '0' ? 0 : DEFAULT_WEIGHTS.gender,
    genderShare: genderShares(results.map(r => r.gender)),
    minExternal: Math.max(0, Number(settings.min_external) || 0),
    buddies: settings.buddies !== '0',
    togetherPending: Object.fromEntries(pend.results.map(r => [r.together_id, r.n])),
  };
}
/** Interno = Danfoss (il gruppo calcolato all'import inizia con "danfoss"). */
const isInternal = (groupKey: string) => groupKey.startsWith('danfoss');

const normGender = (v: unknown): string => {
  const s = String(v ?? '').trim().toLowerCase();
  if (['m', 'uomo', 'maschio', 'male', 'homme', 'h'].includes(s)) return 'M';
  if (['f', 'donna', 'femmina', 'female', 'femme', 'w'].includes(s)) return 'F';
  return '';
};

function pickLocale(c: Context<App>, explicit?: unknown): Locale {
  if (explicit === 'fr' || explicit === 'it') return explicit;
  const al = (c.req.header('accept-language') || '').toLowerCase();
  return al.startsWith('fr') || /,\s*fr/.test(al.split(';')[0]) ? 'fr' : 'it';
}

const isSecure = (c: Context<App>) => new URL(c.req.url).protocol === 'https:';
const cookieOpts = (c: Context<App>, maxAge: number) => ({ httpOnly: true, sameSite: 'Lax' as const, secure: isSecure(c), path: '/', maxAge });

async function log(db: D1Database, kind: string, guestId: number | null, detail?: unknown) {
  await db.prepare('INSERT INTO events (kind, guest_id, detail) VALUES (?, ?, ?)')
    .bind(kind, guestId, detail === undefined ? null : JSON.stringify(detail)).run();
}

async function loadTableStates(db: D1Database): Promise<{ rows: TableRow[]; states: TableState[] }> {
  const [t, g] = await db.batch([
    db.prepare('SELECT id, name, capacity, seed_vector FROM tables ORDER BY id'),
    db.prepare('SELECT table_id, vector, group_key, gender, together_id FROM guests WHERE table_id IS NOT NULL'),
  ]);
  const rows = t.results as unknown as TableRow[];
  const states: TableState[] = rows.map(r => ({ id: r.id, capacity: r.capacity, seed: parseJson<number[] | null>(r.seed_vector, null), occupants: [] }));
  const byId = new Map(states.map(s => [s.id, s]));
  for (const o of g.results as unknown as { table_id: number; vector: string | null; group_key: string; gender: string; together_id: number | null }[]) {
    byId.get(o.table_id)?.occupants.push({ vector: parseJson<number[] | null>(o.vector, null), group: o.group_key, gender: o.gender, internal: isInternal(o.group_key), together: o.together_id });
  }
  return { rows, states };
}

/** Numero del tavolo mostrato agli ospiti: quello scritto nel nome ("Tavolo 2" → 2), non l'id interno. */
export function tableNumber(t: { id: number; name: string | null }): number { const m = /\d+/.exec(t.name || ''); return m ? Number(m[0]) : t.id; }
const tableInfo = (t: { id: number; name: string | null }) => ({ id: t.id, number: tableNumber(t), name: t.name || '' });
function guestView(g: GuestRow, tables: Map<number, TableRow>, settings: Record<string, string>, locale: Locale) {
  const done = !!g.vector;
  const reveal = settings.reveal !== '0';
  const table = g.table_id != null ? tables.get(g.table_id) : undefined;
  return {
    id: g.id, firstName: g.first_name, lastName: g.last_name, company: g.company,
    consent: !!g.consent_at, done, locked: settings.locked === '1',
    isFacilitator: g.facilitator_table_id != null,
    facilitatorTable: g.facilitator_table_id != null ? tableInfo({ id: g.facilitator_table_id, name: tables.get(g.facilitator_table_id)?.name ?? '' }) : null,
    archetype: done && g.archetype ? describeArchetype(g.archetype, locale) : null,
    vector: done ? parseJson<number[]>(g.vector, []) : null,
    traits: done ? describeTraits(parseJson<number[]>(g.vector, []), parseJson<string[]>(g.quiz_question_ids, []), parseJson<Record<string, number>>(g.answers, {}), locale) : null,
    table: done && reveal && table ? tableInfo(table) : null,
    waitingTable: done && !g.table_id,     // quiz fatto ma nessun posto libero: l'admin interviene
    revealLater: done && !reveal,
    assignedAt: g.assigned_at ? g.assigned_at.replace(' ', 'T') + (g.assigned_at.endsWith('Z') ? '' : 'Z') : null,
    now: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------- Programma evento
// Precaricato dall'agenda stampata sul retro dei badge; modificabile dall'admin (settings.program).
export type Track = 'partner' | 'leadership';
export type SlotType = 'marker' | 'sessione' | 'workshop' | 'qa' | 'pausa' | 'serale' | 'facoltativo';
export interface Slot { day: string; start: string; end?: string; title: string; place?: string; address?: string; note?: string; track?: Track; type?: SlotType; nav?: string; block?: number }
// Luoghi (dal brief): indirizzi corretti e link di navigazione ufficiali.
const EATALY = { place: 'Eataly Lingotto', address: 'Via Ermanno Fenoglietti 14, 10126 Torino', nav: 'https://www.google.com/maps/dir/?api=1&destination=Eataly+Torino+Lingotto,+Via+Ermanno+Fenoglietti+14,+10126+Torino&travelmode=driving' };
const OGR = { place: 'SNODO · OGR Torino', address: 'Corso Castelfidardo 22, 10128 Torino', nav: 'https://www.google.com/maps/dir/?api=1&destination=OGR+Torino,+Corso+Castelfidardo+22,+10128+Torino&travelmode=driving' };
const TC = { place: 'Training Center Danfoss Drives', address: 'Corso Enrico Tazzoli 221, 10137 Torino', nav: 'https://www.google.com/maps/dir/?api=1&destination=Danfoss,+Corso+Enrico+Tazzoli+221,+10137+Torino&travelmode=driving' };
const SANCARLO = { place: 'Piazza San Carlo', address: 'Piazza San Carlo, Torino', nav: 'https://www.google.com/maps/dir/?api=1&destination=Piazza+San+Carlo,+Torino&travelmode=walking' };
const SAVONA = { place: 'Antico Ristorante Porto di Savona', address: 'Piazza Vittorio Veneto 2, 10123 Torino', nav: 'https://www.google.com/maps/dir/?api=1&destination=Antico+Ristorante+Porto+di+Savona,+Piazza+Vittorio+Veneto+2,+10123+Torino&travelmode=walking' };
const PISTA = { place: 'Pista 500 · Lingotto', address: 'Via Nizza 262, Torino', nav: 'https://www.google.com/maps/dir/?api=1&destination=Pista+500,+Via+Nizza+262,+Torino&travelmode=walking' };
const P = (day: string, start: string, end: string | undefined, title: string, type: SlotType, loc: object, track: Track = 'partner', note?: string): Slot => ({ day, start, end, title, type, track, note, ...loc });
const DEFAULT_PROGRAM: Slot[] = [
  // ---- Partner Leadership Meeting (titolari + management): usato SOLO dal timer per lo speaker
  P('2026-12-01', '12:00', '14:00', 'Pranzo (facoltativo)', 'facoltativo', TC, 'leadership'),
  P('2026-12-01', '14:00', '14:30', 'Welcome e tour della sede Danfoss', 'sessione', TC, 'leadership'),
  P('2026-12-01', '14:30', '15:30', 'Sales figures – Organizzazione Danfoss Drives Italia', 'sessione', TC, 'leadership'),
  P('2026-12-01', '15:30', '16:30', 'Workshop – Academy & Training Center', 'workshop', TC, 'leadership'),
  P('2026-12-01', '16:30', '16:45', 'Coffee break', 'pausa', TC, 'leadership'),
  P('2026-12-01', '16:45', '17:30', 'Workshop – Sviluppo Vertical, approccio End User', 'workshop', TC, 'leadership'),
  P('2026-12-01', '17:30', '17:45', 'Fine lavori', 'marker', TC, 'leadership'),
  P('2026-12-01', '19:00', '20:00', 'Tour a piedi nel centro storico', 'serale', SANCARLO, 'leadership'),
  P('2026-12-01', '20:00', '23:00', 'Cena · Antico Ristorante Porto di Savona', 'serale', SAVONA, 'leadership'),
  P('2026-12-02', '08:30', '09:30', 'Workshop – Evoluzione del Partner Program e nuovo mindset', 'workshop', EATALY, 'leadership'),
  P('2026-12-02', '09:30', '10:30', 'Workshop – Lo stock come leva competitiva', 'workshop', EATALY, 'leadership'),
  P('2026-12-02', '10:30', '11:00', 'Coffee break', 'pausa', EATALY, 'leadership'),
  P('2026-12-02', '11:00', '12:00', 'Workshop – Sfide 2027', 'workshop', EATALY, 'leadership'),
  P('2026-12-02', '12:00', '12:15', 'Fine lavori', 'marker', EATALY, 'leadership'),
  // ---- Partner Meeting (operativi)
  P('2026-12-02', '12:00', '12:15', 'Arrivo e registrazione', 'marker', EATALY, 'partner', 'All’ingresso prosegui dritto fino in fondo: scale e ascensore portano alla sala, segui «Meeting Danfoss»'),
  P('2026-12-02', '12:15', '13:30', 'Pranzo insieme', 'pausa', EATALY),
  P('2026-12-02', '13:30', '13:45', 'Benvenuto', 'sessione', EATALY),
  P('2026-12-02', '13:45', '15:30', 'Presentazione delle aziende partecipanti', 'sessione', EATALY),
  P('2026-12-02', '15:30', '16:00', 'Coffee break', 'pausa', EATALY),
  P('2026-12-02', '16:00', '16:30', 'Presentazione Gruppo Danfoss e nuova organizzazione', 'sessione', EATALY),
  P('2026-12-02', '16:30', '17:00', 'Il futuro per la distribuzione: iC5', 'sessione', EATALY),
  P('2026-12-02', '17:00', '17:30', 'Domande e risposte', 'qa', EATALY),
  P('2026-12-02', '17:30', '17:45', 'Fine lavori', 'marker', EATALY),
  P('2026-12-02', '20:00', '23:30', 'Cena · SNODO OGR Torino', 'serale', OGR, 'partner', 'Ritrovo alle 20:00 all’ingresso OGR (ingresso SNODO). Parcheggio sui controviali di Corso Castelfidardo'),
  P('2026-12-03', '08:30', '09:30', 'Nuova organizzazione: strategia e attività in corso', 'sessione', EATALY),
  P('2026-12-03', '09:30', '10:00', 'Training Center e Formazione Tecnica', 'sessione', EATALY),
  P('2026-12-03', '10:00', '10:30', 'CSC Italia', 'sessione', EATALY),
  P('2026-12-03', '10:30', '11:00', 'Domande e risposte', 'qa', EATALY),
  P('2026-12-03', '11:00', '11:30', 'Coffee break', 'pausa', EATALY),
  P('2026-12-03', '11:30', '12:00', 'Evoluzione del Service Italia', 'sessione', EATALY),
  P('2026-12-03', '12:00', '12:30', 'Growth mindset', 'sessione', EATALY),
  P('2026-12-03', '12:30', '13:00', 'Domande e risposte, conclusioni', 'qa', EATALY),
  P('2026-12-03', '13:00', '14:00', 'Pranzo', 'pausa', EATALY),
  P('2026-12-03', '14:30', '15:30', 'Visita alla Pista 500 con vista su Torino (facoltativa)', 'facoltativo', PISTA, 'partner', 'La pista sul tetto del Lingotto, adiacente a Eataly'),
];
async function getProgram(db: D1Database): Promise<Slot[]> {
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'program'").first<{ value: string }>();
  const slots = row ? parseJson<Slot[]>(row.value, DEFAULT_PROGRAM) : DEFAULT_PROGRAM;
  return normalizeProgram(slots);
}
/** Ordina e riempie l'ora di fine con l'inizio dello slot successivo dello stesso giorno (ultimo: +60 min). */
function normalizeProgram(slots: Slot[]): Slot[] {
  const clean = slots.filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.day) && /^\d{2}:\d{2}$/.test(x.start) && x.title)
    .map(x => ({ ...x, track: (x.track === 'leadership' ? 'leadership' : 'partner') as Track, type: (x.type || 'sessione') as SlotType }))
    .sort((a, b) => (a.track + a.day + a.start).localeCompare(b.track + b.day + b.start));
  return clean.map((x, i) => {
    let end = x.end && /^\d{2}:\d{2}$/.test(x.end) ? x.end : undefined;
    if (!end) { const nx = clean[i + 1]; end = nx && nx.day === x.day && nx.track === x.track ? nx.start : addMinutes(x.start, 60); }
    return { ...x, end };
  });
}
const addMinutes = (hhmm: string, m: number) => { const [h, mi] = hhmm.split(':').map(Number); const t = (h * 60 + mi + m) % (24 * 60); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

/** Programma per la webapp: solo Partner Meeting operativi. Con ?all=1 (admin, timer) anche il Leadership. */
app.get('/api/program', async c => {
  const all = c.req.query('all') === '1';
  const program = (await getProgram(c.env.DB)).filter(x => all || x.track !== 'leadership');
  return c.json({ program, tz: 'Europe/Rome' });
});

// ---------------------------------------------------------------- Timer per lo speaker
// Stato condiviso tra lo schermo (/timer) e il telecomando (admin). mode 'agenda' = segue il programma;
// 'manual' = conto alla rovescia impostato dall'admin (slot scelto, durata, avvio/pausa).
interface TimerState { mode: 'agenda' | 'manual'; slotIndex?: number; title?: string; durationSec?: number; startedAt?: number; paused?: boolean; pausedRemaining?: number; warnMin: number; message?: string; anchorAt?: number; reloadAt?: number; sound?: { kind: 'soft' | 'hard'; at: number }; updatedAt: number }
const DEFAULT_TIMER: TimerState = { mode: 'agenda', warnMin: 5, updatedAt: 0 };
async function getTimer(db: D1Database): Promise<TimerState> {
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'timer'").first<{ value: string }>();
  return row ? { ...DEFAULT_TIMER, ...parseJson<Partial<TimerState>>(row.value, {}) } : DEFAULT_TIMER;
}
/**
 * Slot mostrato in modalità agenda. Lo schermo NON avanza da solo: si aggancia a uno slot e ci resta (anche oltre
 * l'orario, in rosso) finché l'admin non preme "Slot successivo". Regola: lo slot in corso nel momento in cui l'admin
 * ha premuto "Segui l'agenda" (anchorAt); altrimenti il primo slot della giornata partito dopo quel momento.
 * Si considera solo la giornata odierna (ora di Torino), così ogni mattina riparte da solo con il primo slot.
 */
function agendaSlotIndex(program: Slot[], state: TimerState, now: number): number | null {
  const t = (d: string, h: string) => Date.parse(`${d}T${h}:00+01:00`);
  const today = new Date(now + 3600_000).toISOString().slice(0, 10);
  const anchor = state.anchorAt || 0;
  const todays = program.map((sl, i) => ({ i, day: sl.day, from: t(sl.day, sl.start), to: sl.end ? t(sl.day, sl.end) : NaN })).filter(x => x.day === today && Number.isFinite(x.to)).sort((a, b) => a.from - b.from);
  const liveAtAnchor = todays.find(x => x.from <= anchor && anchor < x.to && x.from <= now);
  if (liveAtAnchor) return liveAtAnchor.i;
  const started = todays.find(x => x.from > anchor && x.from <= now);
  return started ? started.i : null;
}
/**
 * Programma per il timer: uno slot con `block` (minuti) viene spezzato in blocchi consecutivi
 * ("Titolo · 2/11"), così il telecomando passa da un relatore all'altro dentro lo stesso slot.
 * La webapp continua a mostrare lo slot intero.
 */
function expandForTimer(program: Slot[]): Slot[] {
  const out: Slot[] = [];
  const mins = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  for (const sl of program) {
    const dur = sl.end ? mins(sl.end) - mins(sl.start) : 0;
    if (!sl.block || dur <= sl.block) { out.push(sl); continue; }
    // Numero di blocchi = durata / minuti indicati (arrotondato); i minuti vengono poi ripartiti in parti uguali,
    // così non resta un ultimo blocco "monco" (105 min con 12 → 9 blocchi: sei da 12 e tre da 11).
    const n = Math.max(2, Math.round(dur / sl.block));
    const base = Math.floor(dur / n), extra = dur - base * n;
    let off = 0;
    for (let k = 0; k < n; k++) {
      const len = base + (k < extra ? 1 : 0);
      out.push({ ...sl, start: addMinutes(sl.start, off), end: addMinutes(sl.start, off + len), title: `${sl.title} · ${k + 1}/${n}` });
      off += len;
    }
  }
  return out;
}
app.get('/api/timer', async c => {
  const [state, raw] = await Promise.all([getTimer(c.env.DB), getProgram(c.env.DB)]);
  const program = expandForTimer(raw);
  const now = Date.now();
  return c.json({ state, program, now, agendaIndex: agendaSlotIndex(program, state, now) });
});
// ---------------------------------------------------------------- Domande e risposte
const guestIdentity = async (c: Context<App>, fallback: string) => {
  const g = await guestFromCookie(c);
  return { guestId: g?.id ?? null, author: g ? `${g.first_name} ${g.last_name}` : String(fallback || '').trim().slice(0, 60) };
};
// Chi scrive senza aver fatto il test viene riconosciuto da un cookie anonimo, così rivede ed elimina le sue domande.
const QA_COOKIE = 'qa_token';
const qaToken = (c: Context<App>) => { const v = getCookie(c, QA_COOKIE); return v && /^[a-f0-9]{16,64}$/.test(v) ? v : null; };
/** Domande approvate dall'admin per tutti; le proprie, anche in attesa, solo a chi le ha scritte. */
app.get('/api/questions', async c => {
  const g = await guestFromCookie(c); const tok = qaToken(c);
  const { results } = await c.env.DB.prepare(
    `SELECT id, author, text, answer, answered, approved, hidden, guest_id, author_token, created_at FROM questions
     WHERE (approved = 1 AND hidden = 0) OR (guest_id IS NOT NULL AND guest_id = ?1) OR (author_token IS NOT NULL AND author_token = ?2)
     ORDER BY id DESC LIMIT 200`).bind(g?.id ?? null, tok).all<any>();
  return c.json(results.map(q => ({ id: q.id, author: q.author, text: q.text, answer: q.answer, answered: q.answered, approved: q.approved, hidden: q.hidden, created_at: q.created_at,
    mine: (g && q.guest_id === g.id) || (tok && q.author_token === tok) ? 1 : 0 })));
});
app.post('/api/questions', async c => {
  const b = await c.req.json<{ text?: string; author?: string }>().catch(() => ({} as any));
  const text = String(b.text ?? '').trim().slice(0, 500);
  if (text.length < 3) return c.json({ error: 'text_required' }, 400);
  const who = await guestIdentity(c, b.author ?? '');
  let tok = qaToken(c);
  if (!tok) { tok = randomToken(); setCookie(c, QA_COOKIE, tok, cookieOpts(c, 60 * 60 * 24 * 30)); }
  // anti-spam leggero: max 10 domande l'ora per persona/telefono
  const recent = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM questions WHERE ((guest_id IS NOT NULL AND guest_id = ?) OR author_token = ?) AND created_at >= datetime('now', '-1 hour')").bind(who.guestId, tok).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 10) return c.json({ error: 'too_many' }, 429);
  const r = await c.env.DB.prepare('INSERT INTO questions (guest_id, author, text, author_token) VALUES (?, ?, ?, ?)').bind(who.guestId, who.author || 'Ospite', text, tok).run();
  return c.json({ id: r.meta.last_row_id, pending: true });
});
/** L'autore può eliminare la propria domanda. */
app.delete('/api/questions/:id', async c => {
  const id = Number(c.req.param('id'));
  const g = await guestFromCookie(c); const tok = qaToken(c);
  const r = await c.env.DB.prepare('DELETE FROM questions WHERE id = ? AND ((guest_id IS NOT NULL AND guest_id = ?) OR (author_token IS NOT NULL AND author_token = ?))').bind(id, g?.id ?? null, tok).run();
  if (r.meta.changes === 0) return c.json({ error: 'forbidden' }, 403);
  return c.json({ ok: true });
});

// ---------------------------------------------------------------- Foto (archiviate nel database, ridimensionate dal telefono)
const MAX_PHOTO = 1_800_000, MAX_THUMB = 200_000;
app.get('/api/photos', async c => {
  const g = await guestFromCookie(c); let tok = qaToken(c);
  // Il token anonimo viene assegnato prima del primo caricamento: con più upload in parallelo nascerebbero token diversi
  if (!tok) { tok = randomToken(); setCookie(c, QA_COOKIE, tok, cookieOpts(c, 60 * 60 * 24 * 365)); }
  const { results } = await c.env.DB.prepare('SELECT id, author, width, height, size, created_at, guest_id, owner_token FROM photos WHERE hidden = 0 ORDER BY id DESC LIMIT 5000').all<any>();
  return c.json(results.map(p => ({ id: p.id, author: p.author, width: p.width, height: p.height, size: p.size, created_at: p.created_at,
    mine: (g && p.guest_id === g.id) || (tok && p.owner_token === tok) ? 1 : 0 })));
});
/** Chi ha caricato una foto può eliminarla (anche l'originale su R2). */
app.delete('/api/photos/:id', async c => {
  const id = Number(c.req.param('id'));
  const g = await guestFromCookie(c); const tok = qaToken(c);
  const row = await c.env.DB.prepare('SELECT id, original_key, web_key, thumb_key FROM photos WHERE id = ? AND ((guest_id IS NOT NULL AND guest_id = ?) OR (owner_token IS NOT NULL AND owner_token = ?))').bind(id, g?.id ?? null, tok).first<PhotoKeys & { id: number }>();
  if (!row) return c.json({ error: 'forbidden' }, 403);
  await deleteR2(c, [row]);
  await c.env.DB.prepare('DELETE FROM photos WHERE id = ?').bind(id).run();
  await log(c.env.DB, 'photo_delete_own', g?.id ?? null, { id });
  return c.json({ ok: true });
});
type PhotoKeys = { original_key: string | null; web_key: string | null; thumb_key: string | null };
/** Elimina da R2 tutti i file collegati alle foto (originale, versione web, anteprima). */
const deleteR2 = async (c: Context<App>, rows: PhotoKeys[]) => {
  if (!c.env.PHOTOS) return;
  const keys = rows.flatMap(r => [r.original_key, r.web_key, r.thumb_key]).filter((k): k is string => !!k);
  for (let i = 0; i < keys.length; i += 500) await c.env.PHOTOS.delete(keys.slice(i, i + 500)).catch(() => {});
};
const servePhoto = async (c: Context<App>, column: 'data' | 'thumb') => {
  const id = Number(c.req.param('id'));
  const row = await c.env.DB.prepare(`SELECT web_key, thumb_key, mime, (${column} IS NOT NULL AND length(${column}) > 0) AS has_blob FROM photos WHERE id = ?`).bind(id).first<{ web_key: string | null; thumb_key: string | null; mime: string; has_blob: number }>();
  if (!row) return c.json({ error: 'not_found' }, 404);
  const headers: Record<string, string> = { 'content-type': row.mime || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' };
  // ?download=1 → il browser salva il file invece di aprirlo (pulsante "Scarica" nella galleria)
  if (c.req.query('download')) headers['content-disposition'] = `attachment; filename="partner-meeting-2026-foto-${String(id).padStart(4, '0')}.jpg"`;
  // 1) R2 (foto caricate dopo il passaggio a R2). Se manca l'anteprima si serve la versione web.
  const key = column === 'thumb' ? (row.thumb_key || row.web_key) : row.web_key;
  if (key && c.env.PHOTOS) {
    const obj = await c.env.PHOTOS.get(key);
    if (obj) { headers['content-length'] = String(obj.size); return new Response(obj.body, { headers }); }
  }
  // 2) D1 (foto storiche). D1 può restituire il BLOB come ArrayBuffer oppure come array di numeri: normalizziamo.
  const col = column === 'thumb' && !row.has_blob ? 'data' : column;
  const rb = await c.env.DB.prepare(`SELECT ${col} AS blob FROM photos WHERE id = ?`).bind(id).first<{ blob: unknown }>();
  const b = rb?.blob as any;
  const bytes: Uint8Array = !b ? new Uint8Array(0) : b instanceof ArrayBuffer ? new Uint8Array(b) : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : Array.isArray(b) ? Uint8Array.from(b) : new Uint8Array(0);
  if (!bytes.length) return c.json({ error: 'not_found' }, 404);
  headers['content-length'] = String(bytes.length);
  return new Response(bytes, { headers });
};
app.get('/api/photos/:id/full', c => servePhoto(c, 'data'));
app.get('/api/photos/:id/thumb', c => servePhoto(c, 'thumb'));
app.post('/api/photos', async c => {
  const form = await c.req.parseBody().catch(() => null);
  if (!form) return c.json({ error: 'bad_request' }, 400);
  const file = form['photo'], thumb = form['thumb'];
  if (!(file instanceof File)) return c.json({ error: 'photo_required' }, 400);
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return c.json({ error: 'unsupported_type' }, 415);
  if (file.size > MAX_PHOTO) return c.json({ error: 'too_large', max: MAX_PHOTO }, 413);
  const who = await guestIdentity(c, typeof form['author'] === 'string' ? form['author'] : '');
  let tok = qaToken(c);
  if (!tok) { tok = randomToken(); setCookie(c, QA_COOKIE, tok, cookieOpts(c, 60 * 60 * 24 * 365)); }
  // Tetto anti-abuso per persona (o per telefono anonimo): largo, perché dopo l'evento si caricano rullini interi
  const recent = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM photos WHERE ((guest_id IS NOT NULL AND guest_id = ?) OR owner_token = ?) AND created_at >= datetime('now', '-1 hour')").bind(who.guestId, tok).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 400) return c.json({ error: 'too_many' }, 429);
  const data = await file.arrayBuffer();
  const th = thumb instanceof File && thumb.size <= MAX_THUMB ? await thumb.arrayBuffer() : null;
  const w = Number(form['width']) || null, h = Number(form['height']) || null;
  let webKey: string | null = null, thumbKey: string | null = null;
  if (c.env.PHOTOS) {
    // Su R2: il database tiene solo i metadati, così non si riempie con centinaia di foto
    const base = randomToken().slice(0, 24);
    webKey = `web/${base}.jpg`; thumbKey = th ? `thumb/${base}.jpg` : null;
    await c.env.PHOTOS.put(webKey, data, { httpMetadata: { contentType: file.type } });
    if (th && thumbKey) await c.env.PHOTOS.put(thumbKey, th, { httpMetadata: { contentType: 'image/jpeg' } });
  }
  const r = await c.env.DB.prepare('INSERT INTO photos (guest_id, author, mime, size, width, height, data, thumb, owner_token, web_key, thumb_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(who.guestId, who.author || 'Ospite', file.type, file.size, w, h, webKey ? new Uint8Array(0) : data, webKey ? null : th, tok, webKey, thumbKey).run();
  await log(c.env.DB, 'photo', who.guestId, { id: r.meta.last_row_id, size: file.size, r2: !!webKey });
  return c.json({ id: r.meta.last_row_id });
});

/** Originale in alta risoluzione (solo se il bucket R2 è configurato): corpo grezzo, max 30 MB. */
const MAX_ORIGINAL = 30_000_000;
app.post('/api/photos/:id/original', async c => {
  if (!c.env.PHOTOS) return c.json({ error: 'originals_disabled' }, 404);
  const id = Number(c.req.param('id'));
  const row = await c.env.DB.prepare('SELECT id, guest_id, owner_token, created_at, original_key FROM photos WHERE id = ?').bind(id).first<{ id: number; guest_id: number | null; owner_token: string | null; created_at: string; original_key: string | null }>();
  if (!row) return c.json({ error: 'not_found' }, 404);
  if (row.original_key) return c.json({ ok: true, already: true });
  // Solo chi ha caricato la foto (stesso ospite o stesso telefono) e solo entro 6 ore dal caricamento.
  const g = await guestFromCookie(c); const tok = qaToken(c);
  const ageOk = Date.now() - new Date(row.created_at.replace(' ', 'T') + 'Z').getTime() < 6 * 3600_000;
  const owner = (row.guest_id != null && g?.id === row.guest_id) || (!!row.owner_token && row.owner_token === tok);
  if (!ageOk || !owner) return c.json({ error: 'forbidden' }, 403);
  const len = Number(c.req.header('content-length') || 0);
  if (len > MAX_ORIGINAL) return c.json({ error: 'too_large' }, 413);
  const type = (c.req.header('content-type') || 'image/jpeg').split(';')[0];
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(type)) return c.json({ error: 'unsupported_type' }, 415);
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : /heic|heif/.test(type) ? 'heic' : 'jpg';
  const key = `photos/${id}.${ext}`;
  const body = await c.req.arrayBuffer();
  if (body.byteLength > MAX_ORIGINAL || body.byteLength < 1000) return c.json({ error: 'bad_size' }, 400);
  await c.env.PHOTOS.put(key, body, { httpMetadata: { contentType: type } });
  await c.env.DB.prepare('UPDATE photos SET original_key = ?, original_size = ? WHERE id = ?').bind(key, body.byteLength, id).run();
  return c.json({ ok: true, size: body.byteLength });
});

// ---------------------------------------------------------------- API pubblica
app.get('/api/config', async c => {
  const s = await getSettings(c.env.DB);
  return c.json({ eventName: c.env.EVENT_NAME || 'Partner Meeting', locked: s.locked === '1', reveal: s.reveal !== '0', locale: pickLocale(c), originals: !!c.env.PHOTOS });
});

app.get('/api/guests/search', async c => {
  const q = (c.req.query('q') || '').trim().toLowerCase();
  if (q.length < 2) return c.json([]);
  const like = `%${q.replace(/[%_]/g, '')}%`;
  const { results } = await c.env.DB.prepare(
    `SELECT id, first_name, last_name, company, (vector IS NOT NULL) AS done
     FROM guests
     WHERE lower(first_name || ' ' || last_name) LIKE ?1 OR lower(last_name || ' ' || first_name) LIKE ?1
     ORDER BY last_name, first_name LIMIT 12`).bind(like).all();
  return c.json(results.map((r: any) => ({ id: r.id, firstName: r.first_name, lastName: r.last_name, company: r.company, done: !!r.done })));
});

const DEVICE_COOKIE = 'device_done';
/** Marca il telefono: ha già completato il quiz per questo ospite (cookie firmato, 60 giorni). */
async function markDeviceDone(c: Context<App>, guestId: number) {
  setCookie(c, DEVICE_COOKIE, await signValue(c.env.SESSION_SECRET || 'dev', String(guestId)), cookieOpts(c, 60 * 60 * 24 * 60));
}
/** Id dell'ospite per cui questo telefono ha già giocato, se il cookie è valido. */
async function deviceDoneGuestId(c: Context<App>): Promise<number | null> {
  const v = await verifyValue(c.env.SESSION_SECRET || 'dev', getCookie(c, DEVICE_COOKIE));
  return v && /^\d+$/.test(v) ? Number(v) : null;
}

async function guestFromCookie(c: Context<App>): Promise<GuestRow | null> {
  const tok = getCookie(c, 'guest_token');
  if (!tok) return null;
  return (await c.env.DB.prepare('SELECT * FROM guests WHERE device_token = ?').bind(tok).first<GuestRow>()) ?? null;
}

app.get('/api/me', async c => {
  const g = await guestFromCookie(c);
  if (!g) return c.json({ guest: null });
  const [s, t] = await Promise.all([getSettings(c.env.DB), c.env.DB.prepare('SELECT * FROM tables').all<TableRow>()]);
  const locale = pickLocale(c, c.req.query('locale'));
  return c.json({ guest: guestView(g, new Map(t.results.map(r => [r.id, r])), s, locale) });
});

/** Link personale: chi lo apre vede il proprio nome già selezionato. */
app.get('/api/invite/:token', async c => {
  const token = c.req.param('token');
  if (!/^[a-f0-9]{16,64}$/.test(token)) return c.json({ error: 'not_found' }, 404);
  const g = await c.env.DB.prepare('SELECT * FROM guests WHERE invite_token = ?').bind(token).first<GuestRow>();
  if (!g) return c.json({ error: 'not_found' }, 404);
  const t = g.facilitator_table_id != null ? await c.env.DB.prepare('SELECT id, name FROM tables WHERE id = ?').bind(g.facilitator_table_id).first<TableRow>() : null;
  return c.json({ guest: { id: g.id, firstName: g.first_name, lastName: g.last_name, company: g.company, done: !!g.vector,
    facilitatorTable: t ? tableInfo(t) : null } });
});

/** L'utente sceglie il proprio nome (o arriva da un link personale) e accetta l'informativa. */
app.post('/api/claim', async c => {
  const body = await c.req.json<{ guestId?: number; inviteToken?: string; consent?: boolean; locale?: string }>().catch(() => ({} as any));
  if (body.consent !== true) return c.json({ error: 'consent_required' }, 400);
  const locale = pickLocale(c, body.locale);
  const db = c.env.DB;
  let g: GuestRow | null = null;
  if (typeof body.inviteToken === 'string' && /^[a-f0-9]{16,64}$/.test(body.inviteToken)) {
    g = await db.prepare('SELECT * FROM guests WHERE invite_token = ?').bind(body.inviteToken).first<GuestRow>();
  } else {
    const id = Number(body.guestId);
    if (!Number.isInteger(id)) return c.json({ error: 'bad_request' }, 400);
    g = await db.prepare('SELECT * FROM guests WHERE id = ?').bind(id).first<GuestRow>();
  }
  if (!g) return c.json({ error: 'not_found' }, 404);
  const id = g.id;
  // Anti-scherzo: un telefono che ha già completato il quiz per qualcuno non può giocare per un altro nome.
  const lockedTo = await deviceDoneGuestId(c);
  if (lockedTo != null && lockedTo !== id) {
    const other = await db.prepare('SELECT id, first_name, last_name, vector FROM guests WHERE id = ?').bind(lockedTo).first<{ id: number; first_name: string; last_name: string; vector: string | null }>();
    if (other && other.vector) {
      await log(db, 'device_blocked', id, { deviceGuest: lockedTo });
      return c.json({ error: 'device_used', by: { firstName: other.first_name, lastName: other.last_name } }, 409);
    }
  }
  if (!g.device_token) {
    // Primo accesso: creiamo il token. L'UPDATE condizionale evita che due telefoni creino due token.
    const tok = randomToken();
    const r = await db.prepare("UPDATE guests SET device_token = ?, consent_at = datetime('now'), locale = ? WHERE id = ? AND device_token IS NULL")
      .bind(tok, locale, id).run();
    if (r.meta.changes === 0) g = (await db.prepare('SELECT * FROM guests WHERE id = ?').bind(id).first<GuestRow>())!;
    else { g = { ...g, device_token: tok, consent_at: new Date().toISOString(), locale }; await log(db, 'claim', id, { locale }); }
  } else {
    await log(db, 'reclaim', id, { ua: c.req.header('user-agent') });
  }
  setCookie(c, 'guest_token', g.device_token!, cookieOpts(c, 60 * 60 * 24 * 30));
  if (g.vector) await markDeviceDone(c, g.id);
  const [s, t] = await Promise.all([getSettings(db), db.prepare('SELECT * FROM tables').all<TableRow>()]);
  return c.json({ guest: guestView(g, new Map(t.results.map(r => [r.id, r])), s, locale) });
});

/** "Non trovi il tuo nome? Aggiungilo": l'ospite si registra da solo e poi gioca come gli altri. */
app.post('/api/self-register', async c => {
  const body = await c.req.json<{ firstName?: string; lastName?: string; company?: string; consent?: boolean; locale?: string }>().catch(() => ({} as any));
  const clean = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const firstName = clean(body.firstName, 40), lastName = clean(body.lastName, 40), company = clean(body.company, 60);
  if (firstName.length < 2 || lastName.length < 2) return c.json({ error: 'name_required' }, 400);
  if (body.consent !== true) return c.json({ error: 'consent_required' }, 400);
  const db = c.env.DB;
  const settings = await getSettings(db);
  if (settings.locked === '1') return c.json({ error: 'locked' }, 423);
  const locale = pickLocale(c, body.locale);
  // Telefono che ha già giocato per qualcuno: niente seconda identità.
  const lockedTo = await deviceDoneGuestId(c);
  if (lockedTo != null) {
    const other = await db.prepare('SELECT first_name, last_name, vector FROM guests WHERE id = ?').bind(lockedTo).first<{ first_name: string; last_name: string; vector: string | null }>();
    if (other?.vector) return c.json({ error: 'device_used', by: { firstName: other.first_name, lastName: other.last_name } }, 409);
  }
  // Nome già in lista: non duplichiamo, l'app lo seleziona.
  const existing = await db.prepare('SELECT id, first_name, last_name, company FROM guests WHERE lower(first_name) = lower(?) AND lower(last_name) = lower(?)').bind(firstName, lastName).first<{ id: number; first_name: string; last_name: string; company: string }>();
  if (existing) return c.json({ error: 'exists', guest: { id: existing.id, firstName: existing.first_name, lastName: existing.last_name, company: existing.company } }, 409);
  const tok = randomToken();
  const r = await db.prepare(`INSERT INTO guests (first_name, last_name, company, department, group_key, gender, device_token, consent_at, locale, self_registered)
                              VALUES (?, ?, ?, '', ?, '', ?, datetime('now'), ?, 1)`).bind(firstName, lastName, company, groupKeyFor(company, ''), tok, locale).run();
  const id = Number(r.meta.last_row_id);
  await log(db, 'self_register', id, { firstName, lastName, company, ua: c.req.header('user-agent') });
  setCookie(c, 'guest_token', tok, cookieOpts(c, 60 * 60 * 24 * 30));
  const g = (await db.prepare('SELECT * FROM guests WHERE id = ?').bind(id).first<GuestRow>())!;
  const t = await db.prepare('SELECT * FROM tables').all<TableRow>();
  return c.json({ guest: guestView(g, new Map(t.results.map(x => [x.id, x])), settings, locale) });
});

app.post('/api/logout', c => { deleteCookie(c, 'guest_token', { path: '/' }); return c.json({ ok: true }); });

/** Estrae (una volta sola) le 4 domande della persona. */
app.post('/api/quiz/start', async c => {
  const g = await guestFromCookie(c);
  if (!g) return c.json({ error: 'unauthorized' }, 401);
  if (g.vector) return c.json({ error: 'already_done' }, 409);
  const body = await c.req.json<{ locale?: string }>().catch(() => ({} as any));
  const locale = pickLocale(c, body.locale);
  let ids = parseJson<string[] | null>(g.quiz_question_ids, null);
  if (!ids || !ids.length) {
    ids = pickQuestionIds();
    await c.env.DB.prepare('UPDATE guests SET quiz_question_ids = ?, locale = ? WHERE id = ? AND quiz_question_ids IS NULL')
      .bind(JSON.stringify(ids), locale, g.id).run();
    const fresh = await c.env.DB.prepare('SELECT quiz_question_ids FROM guests WHERE id = ?').bind(g.id).first<{ quiz_question_ids: string }>();
    ids = parseJson<string[]>(fresh!.quiz_question_ids, ids);
  }
  return c.json({ questions: serializeQuestions(ids, locale) });
});

/**
 * Ricongiungimento compagni di tavolo (rete di sicurezza). Due colleghi che inviano il quiz nello stesso istante possono
 * aprire due coppie separate: qui chi è rimasto solo raggiunge il collega solo (o, se è l'ultimo
 * dell'azienda, la coppia più piccola). Si sposta solo la persona che sta inviando ora (selfId),
 * che non ha ancora visto il tavolo. Chi ha il tavolo con numero più basso aspetta un attimo prima
 * di muoversi, così due colleghi non si scambiano il posto a vicenda.
 */
async function repairBuddies(db: D1Database, selfId: number, groupKey: string, w: Weights) {
  if (!w.buddies || !groupKey || isInternal(groupKey)) return;
  const tryMove = async (id: number, from: number, to: number) => {
    // Capienza al netto dei posti riservati ai membri non ancora seduti dei gruppi "stesso tavolo" presenti lì.
    const r = await db.prepare(`UPDATE guests SET table_id=?1, assigned_at=datetime('now'), assigned_by='buddy'
      WHERE id=?2 AND table_id=?3 AND facilitator_table_id IS NULL
        AND (SELECT COUNT(*) FROM guests WHERE table_id=?1)
            + (SELECT COUNT(*) FROM guests u WHERE u.table_id IS NULL AND u.together_id IS NOT NULL
                 AND u.together_id IN (SELECT together_id FROM guests WHERE table_id=?1 AND together_id IS NOT NULL))
            < (SELECT capacity FROM tables WHERE id=?1)`).bind(to, id, from).run();
    if (r.meta.changes === 1) await log(db, 'buddy_move', id, { from, to });
    return r.meta.changes === 1;
  };
  for (let iter = 0; iter < 4; iter++) {
    const members = (await db.prepare('SELECT id, table_id FROM guests WHERE group_key = ? AND table_id IS NOT NULL').bind(groupKey).all<{ id: number; table_id: number }>()).results;
    const me = members.find(m => m.id === selfId);
    if (!me) return;
    const meRow = await db.prepare('SELECT together_id FROM guests WHERE id = ?').bind(selfId).first<{ together_id: number | null }>();
    if (meRow?.together_id != null) return;                                // la regola "stesso tavolo" prevale: non mi muovo
    const byTable = new Map<number, number[]>();
    for (const m of members) byTable.set(m.table_id, [...(byTable.get(m.table_id) || []), m.id]);
    if ((byTable.get(me.table_id)?.length ?? 0) >= 2) return;            // non sono solo: tutto bene
    const otherAlone = [...byTable.entries()].filter(([tid, ids]) => tid !== me.table_id && ids.length === 1).map(([tid]) => tid).sort((a, b) => a - b);
    let moved = false;
    if (otherAlone.length) {
      for (const tid of otherAlone) if (await tryMove(selfId, me.table_id, tid)) { moved = true; break; }
      if (!moved) {
        // Il tavolo del collega è pieno: come ultima risorsa porto lui da me, ma solo se gli è stato assegnato
        // da meno di un minuto (sta ancora guardando lo schermo, non è ancora andato a sedersi).
        const recent = (await db.prepare(`SELECT id, table_id FROM guests WHERE group_key = ? AND table_id IS NOT NULL AND id <> ? AND together_id IS NULL
          AND facilitator_table_id IS NULL AND assigned_at >= datetime('now', '-60 seconds')`).bind(groupKey, selfId).all<{ id: number; table_id: number }>()).results;
        for (const o of recent) if (otherAlone.includes(o.table_id) && await tryMove(o.id, o.table_id, me.table_id)) { moved = true; break; }
      }
    } else {
      const unassigned = await db.prepare('SELECT COUNT(*) AS n FROM guests WHERE group_key = ? AND table_id IS NULL').bind(groupKey).first<{ n: number }>();
      if ((unassigned?.n ?? 0) > 0) return;                                 // arriverà un collega: lo aspetto al mio tavolo
      const pairs = [...byTable.entries()].filter(([tid]) => tid !== me.table_id).sort((a, b) => a[1].length - b[1].length || a[0] - b[0]);
      for (const [tid] of pairs) if (await tryMove(selfId, me.table_id, tid)) { moved = true; break; }
    }
    if (!moved) return;
  }
}

/** Riceve le risposte, calcola l'archetipo e assegna il tavolo in modo atomico. */
app.post('/api/quiz/submit', async c => {
  const db = c.env.DB;
  const g = await guestFromCookie(c);
  if (!g) return c.json({ error: 'unauthorized' }, 401);
  const body = await c.req.json<{ answers?: Record<string, number>; locale?: string }>().catch(() => ({} as any));
  const locale = pickLocale(c, body.locale);
  const settings = await getSettings(db);
  const tablesAll = await db.prepare('SELECT * FROM tables').all<TableRow>();
  const tableMap = new Map(tablesAll.results.map(r => [r.id, r]));
  const respond = async (row: GuestRow, status = 200) => {
    if (row.vector) await markDeviceDone(c, row.id);
    return c.json({ guest: guestView(row, tableMap, settings, locale) }, status as any);
  };

  if (g.vector) { // idempotente: doppio tap, refresh, ecc.
    const ageMs = g.assigned_at ? Date.now() - new Date(g.assigned_at.replace(' ', 'T') + 'Z').getTime() : Infinity;
    if (g.table_id && !isInternal(g.group_key) && ageMs < 15000) {
      await repairBuddies(db, g.id, g.group_key, await weightsFrom(db, settings));
      return respond((await db.prepare('SELECT * FROM guests WHERE id = ?').bind(g.id).first<GuestRow>())!);
    }
    return respond(g);
  }
  if (settings.locked === '1') return c.json({ error: 'locked' }, 423);
  const ids = parseJson<string[] | null>(g.quiz_question_ids, null);
  if (!ids) return c.json({ error: 'quiz_not_started' }, 400);

  let vector: number[];
  try { vector = scoreAnswers(ids, body.answers || {}); } catch { return c.json({ error: 'invalid_answers' }, 400); }
  const arch = archetypeKey(vector);
  const w = await weightsFrom(db, settings);
  const vecJson = JSON.stringify(vector), ansJson = JSON.stringify(body.answers);

  // --- Facilitatore: va al suo tavolo e ne diventa il seme. Non è soggetto al limite posti.
  if (g.facilitator_table_id != null && tableMap.has(g.facilitator_table_id)) {
    const tid = g.facilitator_table_id;
    const r = await db.prepare(
      `UPDATE guests SET answers=?, vector=?, archetype=?, table_id=?, assigned_at=datetime('now'), assigned_by='facilitator'
       WHERE id=? AND table_id IS NULL AND vector IS NULL`).bind(ansJson, vecJson, arch, tid, g.id).run();
    if (r.meta.changes === 1) {
      await db.prepare('UPDATE tables SET seed_vector = ? WHERE id = ?').bind(vecJson, tid).run();
      await log(db, 'assign', g.id, { table: tid, by: 'facilitator', vector });
    }
    return respond((await db.prepare('SELECT * FROM guests WHERE id = ?').bind(g.id).first<GuestRow>())!);
  }

  // --- Tavolo già deciso dall'admin prima del quiz (spostamento manuale): il quiz serve solo per l'archetipo.
  if (g.table_id != null && tableMap.has(g.table_id)) {
    await db.prepare(`UPDATE guests SET answers=?, vector=?, archetype=?, assigned_by=COALESCE(assigned_by, 'admin') WHERE id=? AND vector IS NULL`).bind(ansJson, vecJson, arch, g.id).run();
    await log(db, 'assign', g.id, { table: g.table_id, by: 'admin-pre', vector });
    return respond((await db.prepare('SELECT * FROM guests WHERE id = ?').bind(g.id).first<GuestRow>())!);
  }

  // --- Ospite normale: tenta i tavoli in ordine di affinità. L'UPDATE è atomico:
  //     assegna solo se la persona è ancora libera E il tavolo ha ancora posto.
  //     Per gli esterni l'UPDATE pretende anche che il numero di colleghi già seduti non sia cambiato
  //     da quando ho letto lo stato: se un collega si è seduto nel frattempo, rileggo e decido di nuovo
  //     (così lo raggiungo invece di aprire una coppia separata). Nessun lock, solo concorrenza ottimistica.
  const buddyMode = !isInternal(g.group_key) && !!g.group_key && w.buddies && g.together_id == null;
  for (let attempt = 0; attempt < 12; attempt++) {
    if (attempt > 0) await new Promise(r => setTimeout(r, 30 + Math.random() * 120));
    const { states } = await loadTableStates(db);
    const internal = isInternal(g.group_key);
    // Esterni ancora da assegnare per azienda (me escluso): serve a riservare i posti ai colleghi in arrivo.
    const rem = await db.prepare(`SELECT group_key, COUNT(*) AS n FROM guests WHERE table_id IS NULL AND id <> ? AND group_key <> '' AND group_key NOT LIKE 'danfoss%' AND together_id IS NULL GROUP BY group_key`).bind(g.id).all<{ group_key: string; n: number }>();
    w.remainingByGroup = Object.fromEntries(rem.results.map(r => [r.group_key, r.n]));
    const remaining = internal || g.together_id != null ? undefined : (w.remainingByGroup[g.group_key] ?? 0);
    const together = g.together_id;
    const togetherRemaining = together != null ? Math.max(0, (w.togetherPending?.[together] ?? 1) - 1) : undefined;
    const ranked = rankTables(states, { vector, group: g.group_key, gender: g.gender, internal, remaining, together, togetherRemaining }, w);
    if (!ranked.length) break;
    const seatedColleagues = buddyMode ? states.reduce((n, t) => n + t.occupants.filter(o => o.group === g.group_key).length, 0) : -1;
    const seatedMates = together != null ? states.reduce((n, t) => n + t.occupants.filter(o => o.together === together).length, 0) : -1;
    // Negli ultimi tentativi le riserve vengono ignorate: meglio un posto "imperfetto" che nessun posto.
    const strict = attempt < 8 ? 1 : 0;
    const minExtForMe = internal && strict ? w.minExternal : 0;
    for (const tid of ranked.slice(0, (buddyMode || together != null) && strict ? 1 : 3)) {
      // Capienza "effettiva" calcolata nello stesso statement: posti occupati + posti riservati
      //   a) ai membri non ancora seduti dei gruppi "stesso tavolo" già presenti (non il mio gruppo),
      //   b) al collega in arrivo di ogni azienda esterna che ha qui una sola persona (non la mia azienda),
      //   c) per un interno, agli esterni che mancano al minimo per tavolo.
      // Così due richieste simultanee non possono mai rubarsi i posti riservati.
      const r = await db.prepare(
        `UPDATE guests SET answers=?1, vector=?2, archetype=?3, table_id=?4, assigned_at=datetime('now'), assigned_by='quiz'
         WHERE id=?5 AND table_id IS NULL AND vector IS NULL
           AND (SELECT COUNT(*) FROM guests WHERE table_id=?4)
               + (CASE WHEN ?11 = 1 THEN (SELECT COUNT(*) FROM guests u WHERE u.table_id IS NULL AND u.id<>?5 AND u.together_id IS NOT NULL
                    AND u.together_id <> ?8 AND u.together_id IN (SELECT together_id FROM guests WHERE table_id=?4 AND together_id IS NOT NULL)) ELSE 0 END)
               + (CASE WHEN ?11 = 1 AND ?12 = 1 THEN (SELECT COUNT(*) FROM (SELECT g2.group_key AS gk FROM guests g2 WHERE g2.table_id=?4 AND g2.together_id IS NULL AND g2.group_key<>'' AND g2.group_key NOT LIKE 'danfoss%' AND g2.group_key<>?6 GROUP BY g2.group_key HAVING COUNT(*)=1) s
                    WHERE EXISTS (SELECT 1 FROM guests u WHERE u.group_key=s.gk AND u.table_id IS NULL AND u.together_id IS NULL AND u.id<>?5)) ELSE 0 END)
               + MAX(0, ?10 - (SELECT COUNT(*) FROM guests WHERE table_id=?4 AND group_key NOT LIKE 'danfoss%'))
             < (SELECT capacity FROM tables WHERE id=?4)
           AND (?7 < 0 OR (SELECT COUNT(*) FROM guests WHERE group_key=?6 AND table_id IS NOT NULL AND id<>?5) = ?7)
           AND (?9 < 0 OR (SELECT COUNT(*) FROM guests WHERE together_id=?8 AND table_id IS NOT NULL AND id<>?5) = ?9)`)
        .bind(ansJson, vecJson, arch, tid, g.id, g.group_key, seatedColleagues, together ?? 0, seatedMates, minExtForMe, strict, w.buddies ? 1 : 0).run();
      if (r.meta.changes === 1) {
        await log(db, 'assign', g.id, { table: tid, by: 'quiz', attempt, vector });
        if (!internal) await repairBuddies(db, g.id, g.group_key, w);
        return respond((await db.prepare('SELECT * FROM guests WHERE id = ?').bind(g.id).first<GuestRow>())!);
      }
      // 0 righe: o il tavolo si è riempito nel frattempo, o la persona è già stata assegnata altrove.
      const cur = await db.prepare('SELECT * FROM guests WHERE id = ?').bind(g.id).first<GuestRow>();
      if (cur?.vector) return respond(cur);
    }
  }
  // Ultima spiaggia: qualunque tavolo con un posto libero, senza regole (succede solo con tutti i tavoli quasi pieni).
  for (const t of tablesAll.results.sort((a, b) => a.id - b.id)) {
    const r = await db.prepare(
      `UPDATE guests SET answers=?1, vector=?2, archetype=?3, table_id=?4, assigned_at=datetime('now'), assigned_by='quiz'
       WHERE id=?5 AND table_id IS NULL AND vector IS NULL
         AND (SELECT COUNT(*) FROM guests WHERE table_id=?4) < (SELECT capacity FROM tables WHERE id=?4)`).bind(ansJson, vecJson, arch, t.id, g.id).run();
    if (r.meta.changes === 1) { await log(db, 'assign', g.id, { table: t.id, by: 'quiz-fallback', vector }); return respond((await db.prepare('SELECT * FROM guests WHERE id = ?').bind(g.id).first<GuestRow>())!); }
    const cur = await db.prepare('SELECT * FROM guests WHERE id = ?').bind(g.id).first<GuestRow>();
    if (cur?.vector) return respond(cur);
  }
  // Nessun posto libero: salviamo comunque il risultato, l'admin vedrà la persona "in attesa".
  await db.prepare('UPDATE guests SET answers=?, vector=?, archetype=? WHERE id=? AND vector IS NULL').bind(ansJson, vecJson, arch, g.id).run();
  await log(db, 'no_seat', g.id, { vector });
  return respond((await db.prepare('SELECT * FROM guests WHERE id = ?').bind(g.id).first<GuestRow>())!);
});

// ---------------------------------------------------------------- Admin
app.post('/api/admin/login', async c => {
  const body = await c.req.json<{ password?: string }>().catch(() => ({} as any));
  const expected = c.env.ADMIN_PASSWORD || '';
  if (!expected || !c.env.SESSION_SECRET) return c.json({ error: 'server_not_configured' }, 500);
  if (typeof body.password !== 'string' || !timingSafeEqual(body.password, expected)) {
    await new Promise(r => setTimeout(r, 400));
    return c.json({ error: 'invalid_password' }, 401);
  }
  setCookie(c, 'admin_session', await makeAdminToken(c.env.SESSION_SECRET), cookieOpts(c, 60 * 60 * 24));
  return c.json({ ok: true });
});
app.post('/api/admin/logout', c => { deleteCookie(c, 'admin_session', { path: '/' }); return c.json({ ok: true }); });

const admin = new Hono<App>();
admin.use('*', async (c, next) => {
  // Due modi per autenticarsi: cookie di sessione (pannello web) oppure
  // header "Authorization: Bearer <ADMIN_PASSWORD>" per automazioni/API.
  const bearer = (c.req.header('authorization') || '').replace(/^Bearer\s+/i, '');
  const byHeader = !!bearer && !!c.env.ADMIN_PASSWORD && timingSafeEqual(bearer, c.env.ADMIN_PASSWORD);
  if (!byHeader && !(await verifyAdminToken(c.env.SESSION_SECRET || '', getCookie(c, 'admin_session')))) return c.json({ error: 'unauthorized' }, 401);
  await next();
});

admin.get('/state', async c => {
  const db = c.env.DB;
  const [s, t, g] = await Promise.all([
    getSettings(db),
    db.prepare('SELECT * FROM tables ORDER BY id').all<TableRow>(),
    db.prepare('SELECT * FROM guests ORDER BY last_name, first_name').all<GuestRow>(),
  ]);
  const guests = g.results.map(x => ({
    id: x.id, firstName: x.first_name, lastName: x.last_name, company: x.company, department: x.department, groupKey: x.group_key, gender: x.gender, internal: isInternal(x.group_key),
    facilitatorTableId: x.facilitator_table_id, consent: !!x.consent_at, started: !!x.quiz_question_ids, done: !!x.vector,
    vector: parseJson<number[] | null>(x.vector, null), archetype: x.archetype ? describeArchetype(x.archetype, 'it').name : null,
    tableId: x.table_id, assignedAt: x.assigned_at, assignedBy: x.assigned_by, locale: x.locale, inviteToken: x.invite_token, togetherId: x.together_id, selfRegistered: !!x.self_registered,
  }));
  const groups = await db.prepare('SELECT id, name FROM together_groups ORDER BY id').all<{ id: number; name: string }>();
  const qa = await db.prepare('SELECT COUNT(*) AS n, SUM(CASE WHEN approved = 0 AND hidden = 0 THEN 1 ELSE 0 END) AS open FROM questions').first<{ n: number; open: number }>();
  const ph = await db.prepare('SELECT COUNT(*) AS n, SUM(CASE WHEN original_key IS NOT NULL THEN 1 ELSE 0 END) AS originals, SUM(starred) AS starred FROM photos WHERE hidden = 0').first<{ n: number; originals: number; starred: number }>();
  return c.json({
    settings: s,
    tables: t.results.map(r => ({ id: r.id, number: tableNumber(r), name: r.name, capacity: r.capacity, seed: parseJson<number[] | null>(r.seed_vector, null) })),
    guests,
    dimensions: DIMENSIONS.map(d => ({ key: d.key, low: d.low.it, high: d.high.it })),
    together: groups.results.map(gr => ({ id: gr.id, name: gr.name, members: guests.filter(x => x.togetherId === gr.id).map(x => x.id) })),
    counters: { questions: qa?.n ?? 0, openQuestions: qa?.open ?? 0, photos: ph?.n ?? 0, originals: ph?.originals ?? 0, starred: ph?.starred ?? 0, r2: !!c.env.PHOTOS },
    stats: { guests: guests.length, consented: guests.filter(x => x.consent).length, done: guests.filter(x => x.done).length,
             seated: guests.filter(x => x.tableId != null).length, waiting: guests.filter(x => x.done && x.tableId == null).length,
             genders: Object.fromEntries(['M', 'F', ''].map(k => [k || 'nd', guests.filter(x => x.gender === k).length])) },
  });
});

admin.put('/settings', async c => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
  const allowed: Record<string, (v: unknown) => string | null> = {
    locked: v => (v === true || v === '1' || v === 1 ? '1' : '0'),
    reveal: v => (v === false || v === '0' || v === 0 ? '0' : '1'),
    gender_balance: v => (v === false || v === '0' || v === 0 ? '0' : '1'),
    min_external: v => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= 10 ? String(n) : null; },
    buddies: v => (v === false || v === '0' || v === 0 ? '0' : '1'),
    max_same_group: v => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 20 ? String(n) : null; },
    default_capacity: v => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 50 ? String(n) : null; },
  };
  const stmts = [];
  for (const [k, fn] of Object.entries(allowed)) if (k in body) {
    const v = fn(body[k]); if (v === null) return c.json({ error: `invalid_${k}` }, 400);
    stmts.push(c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, v));
  }
  if (stmts.length) await c.env.DB.batch(stmts);
  await log(c.env.DB, 'admin_settings', null, body);
  return c.json({ settings: await getSettings(c.env.DB) });
});

/** Crea/aggiorna tavoli. Un tavolo si può eliminare solo se vuoto; la capienza non può scendere sotto gli occupanti. */
admin.put('/tables', async c => {
  const db = c.env.DB;
  const body = await c.req.json<{ tables?: { id: number; name?: string; capacity?: number }[] }>().catch(() => ({} as any));
  if (!Array.isArray(body.tables)) return c.json({ error: 'bad_request' }, 400);
  const s = await getSettings(db);
  const defCap = Number(s.default_capacity) || 10;
  const occ = await db.prepare('SELECT table_id, COUNT(*) AS n FROM guests WHERE table_id IS NOT NULL GROUP BY table_id').all<{ table_id: number; n: number }>();
  const occMap = new Map(occ.results.map(r => [r.table_id, r.n]));
  const existing = await db.prepare('SELECT id FROM tables').all<{ id: number }>();
  const keep = new Set<number>();
  const stmts: D1PreparedStatement[] = [];
  // Il numero mostrato agli ospiti è quello nel nome: due tavoli con lo stesso nome o numero sarebbero indistinguibili
  const seenName = new Map<string, number>(), seenNum = new Map<number, number>();
  for (const t of body.tables) {
    const nm = String(t.name ?? '').trim().toLowerCase(), num = tableNumber({ id: Number(t.id), name: String(t.name ?? '') });
    if (nm && seenName.has(nm)) return c.json({ error: 'duplicate_name', name: String(t.name), tables: [seenName.get(nm), Number(t.id)] }, 409);
    if (seenNum.has(num)) return c.json({ error: 'duplicate_number', number: num, tables: [seenNum.get(num), Number(t.id)] }, 409);
    if (nm) seenName.set(nm, Number(t.id)); seenNum.set(num, Number(t.id));
  }
  for (const t of body.tables) {
    const id = Number(t.id);
    if (!Number.isInteger(id) || id < 1 || id > 999) return c.json({ error: 'invalid_table_id' }, 400);
    const cap = t.capacity == null ? defCap : Number(t.capacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > 50) return c.json({ error: 'invalid_capacity', table: id }, 400);
    if (cap < (occMap.get(id) ?? 0)) return c.json({ error: 'capacity_below_occupancy', table: id, occupancy: occMap.get(id) }, 409);
    keep.add(id);
    stmts.push(db.prepare(`INSERT INTO tables (id, name, capacity) VALUES (?1, ?2, ?3)
                           ON CONFLICT(id) DO UPDATE SET name = excluded.name, capacity = excluded.capacity`)
      .bind(id, String(t.name ?? '').slice(0, 80), cap));
  }
  for (const e of existing.results) if (!keep.has(e.id)) {
    if ((occMap.get(e.id) ?? 0) > 0) return c.json({ error: 'table_not_empty', table: e.id }, 409);
    stmts.push(db.prepare('UPDATE guests SET facilitator_table_id = NULL WHERE facilitator_table_id = ?').bind(e.id));
    stmts.push(db.prepare('DELETE FROM tables WHERE id = ?').bind(e.id));
  }
  if (stmts.length) await db.batch(stmts);
  await log(db, 'admin_tables', null, { count: keep.size });
  return c.json({ ok: true });
});

// ---- Invitati
function parseCsv(text: string): Record<string, string>[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',';
  const split = (line: string) => {
    const out: string[] = []; let cur = ''; let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { if (inQ && line[i + 1] === '"') { cur += '"'; i++; } else inQ = !inQ; }
      else if (ch === sep && !inQ) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur); return out.map(x => x.trim());
  };
  const norm = (h: string) => h.toLowerCase().replace(/[^a-z]/g, '');
  const aliases: Record<string, string> = {
    nome: 'first_name', firstname: 'first_name', prenom: 'first_name', name: 'first_name',
    cognome: 'last_name', lastname: 'last_name', nom: 'last_name', surname: 'last_name',
    azienda: 'company', company: 'company', societe: 'company', societa: 'company', partner: 'company',
    dipartimento: 'department', department: 'department', reparto: 'department', dept: 'department', funzione: 'department',
    tavolo: 'table', table: 'table', facilitatore: 'table', facilitator: 'table',
    genere: 'gender', gender: 'gender', sesso: 'gender', sexe: 'gender', sex: 'gender',
  };
  const header = split(lines[0]).map(h => aliases[norm(h)] ?? norm(h));
  return lines.slice(1).map(split).map(cells => Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ''])));
}

export function groupKeyFor(company: string, department: string): string {
  const co = company.trim().toLowerCase();
  if (co.includes('danfoss')) return department.trim() ? `danfoss:${department.trim().toLowerCase()}` : 'danfoss';
  return co;
}
const nameKey = (f: string, l: string) => `${f.trim().toLowerCase()}|${l.trim().toLowerCase()}`;

admin.post('/guests/import', async c => {
  const db = c.env.DB;
  const body = await c.req.json<{ csv?: string; mode?: 'merge' | 'replace' }>().catch(() => ({} as any));
  if (typeof body.csv !== 'string') return c.json({ error: 'bad_request' }, 400);
  const rows = parseCsv(body.csv).filter(r => (r.first_name || '') && (r.last_name || ''));
  if (!rows.length) return c.json({ error: 'no_rows' }, 400);
  const mode = body.mode === 'replace' ? 'replace' : 'merge';
  if (mode === 'replace') {
    const done = await db.prepare('SELECT COUNT(*) AS n FROM guests WHERE vector IS NOT NULL').first<{ n: number }>();
    if ((done?.n ?? 0) > 0) return c.json({ error: 'replace_blocked_quiz_done', done: done?.n }, 409);
    await db.batch([db.prepare('DELETE FROM guests'), db.prepare('UPDATE tables SET seed_vector = NULL')]);
  }
  const existing = await db.prepare('SELECT id, first_name, last_name FROM guests').all<{ id: number; first_name: string; last_name: string }>();
  const byName = new Map(existing.results.map(r => [nameKey(r.first_name, r.last_name), r.id]));
  const tables = new Set((await db.prepare('SELECT id FROM tables').all<{ id: number }>()).results.map(r => r.id));
  let inserted = 0, updated = 0, skipped = 0; const unknownTables: number[] = [];
  const stmts: D1PreparedStatement[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const key = nameKey(r.first_name, r.last_name);
    if (seen.has(key)) { skipped++; continue; } seen.add(key);
    const company = (r.company || '').trim(), department = (r.department || '').trim();
    const gk = groupKeyFor(company, department);
    const gender = normGender(r.gender);
    let tid: number | null = null;
    if (r.table && r.table.trim()) { const n = Number(r.table); if (Number.isInteger(n) && tables.has(n)) tid = n; else unknownTables.push(n); }
    const id = byName.get(key);
    if (id) {
      updated++;
      stmts.push(db.prepare(`UPDATE guests SET company=?, department=?, group_key=?, gender=CASE WHEN ?<>'' THEN ? ELSE gender END,
                             facilitator_table_id=COALESCE(?, facilitator_table_id),
                             invite_token=CASE WHEN ? IS NOT NULL THEN COALESCE(invite_token, ?) ELSE invite_token END WHERE id=?`)
        .bind(company, department, gk, gender, gender, tid, tid, randomToken(), id));
    } else {
      inserted++;
      stmts.push(db.prepare(`INSERT INTO guests (first_name, last_name, company, department, group_key, gender, facilitator_table_id, invite_token) VALUES (?,?,?,?,?,?,?,?)`)
        .bind(r.first_name.trim(), r.last_name.trim(), company, department, gk, gender, tid, tid != null ? randomToken() : null));
    }
  }
  for (let i = 0; i < stmts.length; i += 50) await db.batch(stmts.slice(i, i + 50));
  await log(db, 'admin_import', null, { mode, inserted, updated, skipped });
  return c.json({ inserted, updated, skipped, unknownTables });
});

admin.post('/guests', async c => {
  const b = await c.req.json<{ firstName?: string; lastName?: string; company?: string; department?: string; gender?: string }>().catch(() => ({} as any));
  if (!b.firstName?.trim() || !b.lastName?.trim()) return c.json({ error: 'name_required' }, 400);
  const company = (b.company || '').trim(), department = (b.department || '').trim();
  const r = await c.env.DB.prepare('INSERT INTO guests (first_name, last_name, company, department, group_key, gender) VALUES (?,?,?,?,?,?)')
    .bind(b.firstName.trim(), b.lastName.trim(), company, department, groupKeyFor(company, department), normGender(b.gender)).run();
  return c.json({ id: r.meta.last_row_id });
});

/** Modifica anagrafica (azienda, dipartimento, genere). */
admin.patch('/guests/:id', async c => {
  const id = Number(c.req.param('id'));
  const b = await c.req.json<{ firstName?: string; lastName?: string; company?: string; department?: string; gender?: string }>().catch(() => ({} as any));
  const g = await c.env.DB.prepare('SELECT * FROM guests WHERE id = ?').bind(id).first<GuestRow>();
  if (!g) return c.json({ error: 'not_found' }, 404);
  const firstName = b.firstName !== undefined && String(b.firstName).trim() ? String(b.firstName).trim() : g.first_name;
  const lastName = b.lastName !== undefined && String(b.lastName).trim() ? String(b.lastName).trim() : g.last_name;
  const company = b.company !== undefined ? String(b.company).trim() : g.company;
  const department = b.department !== undefined ? String(b.department).trim() : g.department;
  const gender = b.gender !== undefined ? normGender(b.gender) : g.gender;
  await c.env.DB.prepare('UPDATE guests SET first_name=?, last_name=?, company=?, department=?, group_key=?, gender=? WHERE id=?')
    .bind(firstName, lastName, company, department, groupKeyFor(company, department), gender, id).run();
  return c.json({ ok: true });
});

admin.delete('/guests/:id', async c => {
  const id = Number(c.req.param('id'));
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE tables SET seed_vector = NULL WHERE id = (SELECT facilitator_table_id FROM guests WHERE id = ?)").bind(id),
    c.env.DB.prepare('DELETE FROM guests WHERE id = ?').bind(id),
  ]);
  await log(c.env.DB, 'admin_delete_guest', id);
  return c.json({ ok: true });
});

/** Azzera quiz e tavolo di una persona: potrà rifare il test. */
admin.post('/guests/:id/reset', async c => {
  const id = Number(c.req.param('id'));
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE tables SET seed_vector = NULL WHERE id = (SELECT facilitator_table_id FROM guests WHERE id = ?)').bind(id),
    c.env.DB.prepare(`UPDATE guests SET quiz_question_ids=NULL, answers=NULL, vector=NULL, archetype=NULL, table_id=NULL, assigned_at=NULL, assigned_by=NULL WHERE id=?`).bind(id),
  ]);
  await log(c.env.DB, 'admin_reset', id);
  return c.json({ ok: true });
});

/** Spostamento manuale (o rimozione dal tavolo con tableId null). */
admin.post('/guests/:id/move', async c => {
  const db = c.env.DB;
  const id = Number(c.req.param('id'));
  const b = await c.req.json<{ tableId?: number | null; force?: boolean }>().catch(() => ({} as any));
  if (b.tableId == null) {
    await db.prepare('UPDATE guests SET table_id=NULL, assigned_at=NULL, assigned_by=NULL WHERE id=?').bind(id).run();
  } else {
    const tid = Number(b.tableId);
    const t = await db.prepare('SELECT id FROM tables WHERE id = ?').bind(tid).first();
    if (!t) return c.json({ error: 'table_not_found' }, 404);
    const r = b.force
      ? await db.prepare("UPDATE guests SET table_id=?1, assigned_at=datetime('now'), assigned_by='admin' WHERE id=?2").bind(tid, id).run()
      : await db.prepare(`UPDATE guests SET table_id=?1, assigned_at=datetime('now'), assigned_by='admin' WHERE id=?2
                          AND (SELECT COUNT(*) FROM guests WHERE table_id=?1 AND id<>?2) < (SELECT capacity FROM tables WHERE id=?1)`).bind(tid, id).run();
    if (r.meta.changes === 0) return c.json({ error: 'table_full' }, 409);
  }
  await log(db, 'admin_move', id, { tableId: b.tableId, force: !!b.force });
  return c.json({ ok: true });
});

/** Imposta / rimuove il ruolo di facilitatore. */
admin.post('/guests/:id/facilitator', async c => {
  const db = c.env.DB;
  const id = Number(c.req.param('id'));
  const b = await c.req.json<{ tableId?: number | null }>().catch(() => ({} as any));
  const g = await db.prepare('SELECT * FROM guests WHERE id = ?').bind(id).first<GuestRow>();
  if (!g) return c.json({ error: 'not_found' }, 404);
  const stmts: D1PreparedStatement[] = [];
  if (g.facilitator_table_id != null) stmts.push(db.prepare('UPDATE tables SET seed_vector = NULL WHERE id = ?').bind(g.facilitator_table_id));
  if (b.tableId == null) {
    stmts.push(db.prepare('UPDATE guests SET facilitator_table_id = NULL WHERE id = ?').bind(id));
  } else {
    const tid = Number(b.tableId);
    if (!(await db.prepare('SELECT id FROM tables WHERE id = ?').bind(tid).first())) return c.json({ error: 'table_not_found' }, 404);
    stmts.push(db.prepare('UPDATE guests SET facilitator_table_id = NULL WHERE facilitator_table_id = ? AND id <> ?').bind(tid, id));
    stmts.push(db.prepare('UPDATE guests SET facilitator_table_id = ?, invite_token = COALESCE(invite_token, ?) WHERE id = ?').bind(tid, randomToken(), id));
    if (g.vector) {
      stmts.push(db.prepare("UPDATE guests SET table_id = ?, assigned_at = datetime('now'), assigned_by = 'facilitator' WHERE id = ?").bind(tid, id));
      stmts.push(db.prepare('UPDATE tables SET seed_vector = ? WHERE id = ?').bind(g.vector, tid));
    }
  }
  await db.batch(stmts);
  await log(db, 'admin_facilitator', id, { tableId: b.tableId });
  return c.json({ ok: true });
});

/** Genera (o rigenera con force) il link personale di una persona. */
admin.post('/guests/:id/invite', async c => {
  const id = Number(c.req.param('id'));
  const b = await c.req.json<{ force?: boolean }>().catch(() => ({} as any));
  const tok = randomToken();
  await c.env.DB.prepare(b.force ? 'UPDATE guests SET invite_token = ? WHERE id = ?' : 'UPDATE guests SET invite_token = COALESCE(invite_token, ?) WHERE id = ?').bind(tok, id).run();
  const g = await c.env.DB.prepare('SELECT invite_token FROM guests WHERE id = ?').bind(id).first<{ invite_token: string }>();
  return c.json({ inviteToken: g?.invite_token });
});

/** Ricalcolo globale: facilitatori fissi, tutti gli altri ridistribuiti per affinità. */
admin.post('/rebalance', async c => {
  const db = c.env.DB;
  const s = await getSettings(db);
  const t = await db.prepare('SELECT * FROM tables').all<TableRow>();
  const g = await db.prepare('SELECT * FROM guests WHERE vector IS NOT NULL').all<GuestRow>();
  const tables = t.results.map(r => ({ id: r.id, capacity: r.capacity, seed: parseJson<number[] | null>(r.seed_vector, null) }));
  const fixed = g.results.filter(x => x.facilitator_table_id != null && x.table_id != null)
    .map(x => ({ guestId: x.id, tableId: x.table_id!, vector: parseJson<number[] | null>(x.vector, null), group: x.group_key, gender: x.gender, internal: isInternal(x.group_key), together: x.together_id }));
  const movable = g.results.filter(x => !(x.facilitator_table_id != null && x.table_id != null))
    .map(x => ({ guestId: x.id, vector: parseJson<number[]>(x.vector, []), group: x.group_key, gender: x.gender, internal: isInternal(x.group_key), together: x.together_id }));
  const plan = rebalance(tables, fixed, movable, await weightsFrom(db, s), 10);
  const stmts = movable.map(m => plan.has(m.guestId)
    ? db.prepare("UPDATE guests SET table_id=?, assigned_at=datetime('now'), assigned_by='rebalance' WHERE id=?").bind(plan.get(m.guestId), m.guestId)
    : db.prepare('UPDATE guests SET table_id=NULL WHERE id=?').bind(m.guestId));
  for (let i = 0; i < stmts.length; i += 50) await db.batch(stmts.slice(i, i + 50));
  await log(db, 'admin_rebalance', null, { moved: plan.size, unseated: movable.length - plan.size });
  return c.json({ moved: plan.size, unseated: movable.length - plan.size });
});

admin.get('/export.csv', async c => {
  const g = await c.env.DB.prepare(`SELECT g.*, t.name AS table_name FROM guests g LEFT JOIN tables t ON t.id = g.table_id ORDER BY g.table_id, g.last_name`).all<GuestRow & { table_name: string | null }>();
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['tavolo', 'nome_tavolo', 'cognome', 'nome', 'azienda', 'dipartimento', 'genere', 'facilitatore_di', 'gruppo_stesso_tavolo', 'archetipo', ...DIM_KEYS, 'assegnato_il', 'assegnato_da'];
  const lines = [head.join(';')];
  for (const x of g.results) {
    const v = parseJson<number[]>(x.vector, []);
    lines.push([x.table_id, x.table_name, x.last_name, x.first_name, x.company, x.department, x.gender, x.facilitator_table_id, x.together_id,
      x.archetype ? describeArchetype(x.archetype, 'it').name : '', ...DIM_KEYS.map((_, i) => v[i]), x.assigned_at, x.assigned_by].map(esc).join(';'));
  }
  return new Response('﻿' + lines.join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="tavoli.csv"' } });
});

admin.get('/events', async c => {
  const { results } = await c.env.DB.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 200').all();
  return c.json(results);
});

// ---- Timer (telecomando)
admin.put('/timer', async c => {
  const b = await c.req.json<Partial<TimerState>>().catch(() => ({} as Partial<TimerState>));
  const cur = await getTimer(c.env.DB);
  const next: TimerState = {
    mode: b.mode === 'manual' ? 'manual' : 'agenda',
    slotIndex: Number.isInteger(b.slotIndex) ? Number(b.slotIndex) : undefined,
    title: b.title !== undefined ? String(b.title).slice(0, 120) : cur.title,
    durationSec: Number.isFinite(b.durationSec) ? Math.max(0, Math.min(6 * 3600, Number(b.durationSec))) : cur.durationSec,
    startedAt: Number.isFinite(b.startedAt) ? Number(b.startedAt) : undefined,
    paused: !!b.paused,
    pausedRemaining: Number.isFinite(b.pausedRemaining) ? Number(b.pausedRemaining) : undefined,
    warnMin: Number.isFinite(b.warnMin) ? Math.max(0, Math.min(60, Number(b.warnMin))) : cur.warnMin,
    message: b.message !== undefined ? String(b.message).slice(0, 160) : cur.message,
    anchorAt: Number.isFinite(b.anchorAt) ? Number(b.anchorAt) : (cur.anchorAt || 0),
    reloadAt: Number.isFinite(b.reloadAt) ? Number(b.reloadAt) : (cur.reloadAt || 0),
    sound: b.sound && (b.sound.kind === 'soft' || b.sound.kind === 'hard') && Number.isFinite(b.sound.at) ? { kind: b.sound.kind, at: Number(b.sound.at) } : cur.sound,
    updatedAt: Date.now(),
  };
  await c.env.DB.prepare("INSERT INTO settings (key, value) VALUES ('timer', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(JSON.stringify(next)).run();
  return c.json({ state: next, now: Date.now() });
});


// ---- Programma
admin.put('/program', async c => {
  const b = await c.req.json<{ program?: Slot[] }>().catch(() => ({} as any));
  if (!Array.isArray(b.program)) return c.json({ error: 'bad_request' }, 400);
  const slots = normalizeProgram(b.program.map((x: Partial<Slot>) => ({ day: String(x.day ?? ''), start: String(x.start ?? ''), end: x.end ? String(x.end) : undefined,
    title: String(x.title ?? '').slice(0, 120), place: String(x.place ?? '').slice(0, 80), address: String(x.address ?? '').slice(0, 120), note: String(x.note ?? '').slice(0, 300),
    track: x.track as Track, type: x.type as SlotType, nav: x.nav && /^https:\/\//.test(String(x.nav)) ? String(x.nav).slice(0, 300) : undefined,
    block: Number.isInteger(Number(x.block)) && Number(x.block) >= 1 && Number(x.block) <= 180 ? Number(x.block) : undefined })));
  await c.env.DB.prepare("INSERT INTO settings (key, value) VALUES ('program', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(JSON.stringify(slots)).run();
  return c.json({ program: slots });
});
admin.post('/program/reset', async c => { await c.env.DB.prepare("DELETE FROM settings WHERE key = 'program'").run(); return c.json({ program: await getProgram(c.env.DB) }); });

// ---- Domande
admin.get('/questions', async c => c.json((await c.env.DB.prepare('SELECT * FROM questions ORDER BY id DESC LIMIT 500').all()).results));
admin.patch('/questions/:id', async c => {
  const id = Number(c.req.param('id'));
  const b = await c.req.json<{ answered?: boolean; answer?: string; hidden?: boolean; approved?: boolean }>().catch(() => ({} as any));
  const cur = await c.env.DB.prepare('SELECT * FROM questions WHERE id = ?').bind(id).first<any>();
  if (!cur) return c.json({ error: 'not_found' }, 404);
  await c.env.DB.prepare('UPDATE questions SET answered = ?, answer = ?, hidden = ?, approved = ? WHERE id = ?')
    .bind(b.answered !== undefined ? (b.answered ? 1 : 0) : cur.answered, b.answer !== undefined ? String(b.answer).slice(0, 1000) : cur.answer,
          b.hidden !== undefined ? (b.hidden ? 1 : 0) : cur.hidden, b.approved !== undefined ? (b.approved ? 1 : 0) : cur.approved, id).run();
  return c.json({ ok: true });
});
admin.delete('/questions/:id', async c => { await c.env.DB.prepare('DELETE FROM questions WHERE id = ?').bind(Number(c.req.param('id'))).run(); return c.json({ ok: true }); });

// ---- Foto
admin.get('/photos', async c => c.json({ originals: !!c.env.PHOTOS, photos: (await c.env.DB.prepare('SELECT id, guest_id, author, width, height, size, hidden, starred, original_key, original_size, created_at FROM photos ORDER BY id DESC LIMIT 5000').all()).results }));
admin.patch('/photos/:id', async c => {
  const b = await c.req.json<{ hidden?: boolean; starred?: boolean }>().catch(() => ({} as any));
  const id = Number(c.req.param('id'));
  const cur = await c.env.DB.prepare('SELECT hidden, starred FROM photos WHERE id = ?').bind(id).first<{ hidden: number; starred: number }>();
  if (!cur) return c.json({ error: 'not_found' }, 404);
  await c.env.DB.prepare('UPDATE photos SET hidden = ?, starred = ? WHERE id = ?').bind(b.hidden !== undefined ? (b.hidden ? 1 : 0) : cur.hidden, b.starred !== undefined ? (b.starred ? 1 : 0) : cur.starred, id).run();
  return c.json({ ok: true });
});
admin.delete('/photos/:id', async c => {
  const id = Number(c.req.param('id'));
  const row = await c.env.DB.prepare('SELECT original_key, web_key, thumb_key FROM photos WHERE id = ?').bind(id).first<PhotoKeys>();
  if (row) await deleteR2(c, [row]);
  await c.env.DB.prepare('DELETE FROM photos WHERE id = ?').bind(id).run();
  return c.json({ ok: true });
});
/** Eliminazione in blocco (anche gli originali su R2). */
admin.post('/photos/delete', async c => {
  const b = await c.req.json<{ ids?: number[] }>().catch(() => ({} as any));
  const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter((n: number) => Number.isInteger(n)).slice(0, 500);
  if (!ids.length) return c.json({ error: 'no_ids' }, 400);
  const ph = `(${ids.map(() => '?').join(',')})`;
  const rows = (await c.env.DB.prepare(`SELECT id, original_key, web_key, thumb_key FROM photos WHERE id IN ${ph}`).bind(...ids).all<PhotoKeys & { id: number }>()).results;
  await deleteR2(c, rows);
  await c.env.DB.prepare(`DELETE FROM photos WHERE id IN ${ph}`).bind(...ids).run();
  await log(c.env.DB, 'admin_photos_delete', null, { count: rows.length });
  return c.json({ deleted: rows.length });
});

/** Scarica l'originale in alta risoluzione (se presente), altrimenti la versione da 1600 px. */
admin.get('/photos/:id/original', async c => {
  const id = Number(c.req.param('id'));
  const row = await c.env.DB.prepare('SELECT original_key, author, created_at, mime FROM photos WHERE id = ?').bind(id).first<{ original_key: string | null; author: string; created_at: string; mime: string }>();
  if (!row) return c.json({ error: 'not_found' }, 404);
  const safe = (row.author || 'ospite').replace(/[^\w\-]+/g, '_').slice(0, 30);
  if (row.original_key && c.env.PHOTOS) {
    const obj = await c.env.PHOTOS.get(row.original_key);
    if (obj) {
      const ext = row.original_key.split('.').pop();
      return new Response(obj.body, { headers: { 'content-type': obj.httpMetadata?.contentType || 'image/jpeg', 'content-length': String(obj.size), 'content-disposition': `attachment; filename="foto-${String(id).padStart(4, '0')}-${safe}.${ext}"` } });
    }
  }
  const r = await servePhoto(c, 'data');
  r.headers.set('content-disposition', `attachment; filename="foto-${String(id).padStart(4, '0')}-${safe}-1600px.jpg"`);
  return r;
});

// ---- Gruppi "stesso tavolo"
admin.post('/together', async c => {
  const b = await c.req.json<{ name?: string }>().catch(() => ({} as any));
  const r = await c.env.DB.prepare('INSERT INTO together_groups (name) VALUES (?)').bind(String(b.name ?? '').slice(0, 60)).run();
  return c.json({ id: r.meta.last_row_id });
});
admin.patch('/together/:id', async c => {
  const b = await c.req.json<{ name?: string }>().catch(() => ({} as any));
  await c.env.DB.prepare('UPDATE together_groups SET name = ? WHERE id = ?').bind(String(b.name ?? '').slice(0, 60), Number(c.req.param('id'))).run();
  return c.json({ ok: true });
});
admin.delete('/together/:id', async c => {
  const id = Number(c.req.param('id'));
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE guests SET together_id = NULL WHERE together_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM together_groups WHERE id = ?').bind(id),
  ]);
  await log(c.env.DB, 'admin_together_delete', null, { id });
  return c.json({ ok: true });
});
/** Aggiunge una persona al gruppo (una persona può stare in un solo gruppo). */
admin.post('/together/:id/members', async c => {
  const id = Number(c.req.param('id'));
  const b = await c.req.json<{ guestId?: number }>().catch(() => ({} as any));
  const gid = Number(b.guestId);
  if (!(await c.env.DB.prepare('SELECT id FROM together_groups WHERE id = ?').bind(id).first())) return c.json({ error: 'not_found' }, 404);
  const r = await c.env.DB.prepare('UPDATE guests SET together_id = ? WHERE id = ?').bind(id, gid).run();
  if (r.meta.changes === 0) return c.json({ error: 'guest_not_found' }, 404);
  await log(c.env.DB, 'admin_together_add', gid, { id });
  return c.json({ ok: true });
});
admin.delete('/together/:id/members/:guestId', async c => {
  await c.env.DB.prepare('UPDATE guests SET together_id = NULL WHERE id = ? AND together_id = ?').bind(Number(c.req.param('guestId')), Number(c.req.param('id'))).run();
  return c.json({ ok: true });
});

/** Riazzera quiz e tavolo di TUTTI: lista invitati, facilitatori e tavoli restano. Tutti potranno rigiocare. */
admin.post('/reset-all', async c => {
  const b = await c.req.json<{ confirm?: string }>().catch(() => ({} as any));
  if (b.confirm !== 'AZZERA') return c.json({ error: 'confirmation_required' }, 400);
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE guests SET quiz_question_ids=NULL, answers=NULL, vector=NULL, archetype=NULL, table_id=NULL, assigned_at=NULL, assigned_by=NULL`),
    c.env.DB.prepare('UPDATE tables SET seed_vector = NULL'),
  ]);
  await log(c.env.DB, 'admin_reset_all', null);
  return c.json({ ok: true });
});

/** Cancella tutti i dati personali (da usare dopo l'evento). */
admin.post('/wipe', async c => {
  const b = await c.req.json<{ confirm?: string }>().catch(() => ({} as any));
  if (b.confirm !== 'CANCELLA TUTTO') return c.json({ error: 'confirmation_required' }, 400);
  await c.env.DB.batch([c.env.DB.prepare('DELETE FROM guests'), c.env.DB.prepare('DELETE FROM events'), c.env.DB.prepare('DELETE FROM questions'), c.env.DB.prepare('DELETE FROM photos'), c.env.DB.prepare('UPDATE tables SET seed_vector = NULL')]);
  return c.json({ ok: true });
});

app.route('/api/admin', admin);

app.notFound(c => c.req.path.startsWith('/api/') ? c.json({ error: 'not_found' }, 404) : c.env.ASSETS.fetch(c.req.raw));
app.onError((err, c) => { console.error(err); return c.json({ error: 'internal', message: String(err?.message || err) }, 500); });

export default app;
