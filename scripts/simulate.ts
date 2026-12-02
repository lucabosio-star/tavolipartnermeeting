/**
 * Simulazione Monte Carlo con la configurazione reale esportata dal pannello admin.
 *   curl -sS https://<worker>/api/admin/state -H "Authorization: Bearer <password>" -o state.json
 *   npx tsx scripts/simulate.ts state.json 1000
 * Scenario A: ricalcolo globale. Scenario B: arrivi uno alla volta in ordine casuale, con e senza assenti.
 */
import { rebalance, rankTables, DEFAULT_WEIGHTS, genderShares, seatsReservedForTogether, type TableState, type Candidate, type Weights } from '../src/assign';
import { pickQuestionIds, scoreAnswers, getQuestion } from '../src/quiz';
import * as fs from 'fs';
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const RUNS = Number(process.argv[3] || 1000);
const guests = st.guests as any[];
const tables = st.tables as { id: number; name: string; capacity: number }[];
const settings = st.settings;
const randomVector = () => { const ids = pickQuestionIds(); const ans: Record<string, number> = {}; for (const id of ids) ans[id] = Math.floor(Math.random() * getQuestion(id)!.options.length); return scoreAnswers(ids, ans); };
const baseW = (): Weights => ({ ...DEFAULT_WEIGHTS, maxSameGroup: Number(settings.max_same_group) || 2, gender: settings.gender_balance === '0' ? 0 : DEFAULT_WEIGHTS.gender,
  genderShare: genderShares(guests.map(g => g.gender)), minExternal: Number(settings.min_external) || 0, buddies: settings.buddies !== '0' });
const isInt = (g: any) => g.internal;

interface Outcome { seat: Map<number, number>; present: any[] }
function check(o: Outcome, label: string, stats: Record<string, number>, worst: Record<string, string>) {
  const byT = new Map<number, any[]>(); for (const t of tables) byT.set(t.id, []);
  for (const g of o.present) { const t = o.seat.get(g.id); if (t != null) byT.get(t)!.push(g); }
  const fail = (k: string, detail: string) => { stats[k] = (stats[k] || 0) + 1; if (!worst[k]) worst[k] = detail; };
  const unseated = o.present.filter(g => !o.seat.has(g.id));
  if (unseated.length) fail('persone senza posto', unseated.map(g => g.lastName).join(','));
  for (const t of tables) if (byT.get(t.id)!.length > t.capacity) fail('tavolo oltre capienza', `tavolo ${t.id}: ${byT.get(t.id)!.length}/${t.capacity}`);
  for (const g of o.present) if (g.facilitatorTableId != null && o.seat.get(g.id) !== g.facilitatorTableId) fail('facilitatore fuori dal suo tavolo', g.lastName);
  for (const gr of st.together) { const ts = new Set(gr.members.filter((m: number) => o.present.some(g => g.id === m)).map((m: number) => o.seat.get(m))); if (ts.size > 1) { fail('gruppo stesso tavolo diviso', `${gr.name}: tavoli ${[...ts].join(',')}`); if (!tracedSplit && trace[gr.id]) { tracedSplit = true; console.log(`   [traccia gruppo ${gr.name}]\n      ` + trace[gr.id].join('\n      ')); } } }
  for (const t of tables) {
    const list = byT.get(t.id)!; const ext = list.filter(g => !isInt(g));
    if (list.length && ext.length < (Number(settings.min_external) || 0)) fail('tavolo con meno di 2 esterni', `tavolo ${t.id}: ${ext.length} esterni su ${list.length}`);
    for (const g of ext) if (g.togetherId == null && ext.filter(x => x.groupKey === g.groupKey && x.togetherId == null).length === 1) {
      const colleaguesPresent = o.present.filter(x => x.groupKey === g.groupKey && x.togetherId == null).length;
      fail(colleaguesPresent > 1 ? 'esterno da solo (con colleghi presenti)' : 'esterno da solo (unico della sua azienda presente)', `${g.lastName} (${g.company}) tavolo ${t.id}`);
    }
    const dep: Record<string, number> = {}; for (const g of list) if (isInt(g)) dep[g.groupKey] = (dep[g.groupKey] || 0) + 1;
    for (const [k, n] of Object.entries(dep)) if (n > 3) fail('più di 3 dello stesso dipartimento Danfoss', `tavolo ${t.id}: ${k} ×${n}`);
    const women = list.filter(g => g.gender === 'F').length;
    if (list.length >= 6 && women === 0) fail('tavolo pieno senza nessuna donna', `tavolo ${t.id}`);
  }
}

// ---------- Scenario A: ricalcolo globale
function runRebalance(present: any[]): Outcome {
  const vec = new Map(present.map(g => [g.id, randomVector()]));
  const fixed = present.filter(g => g.facilitatorTableId != null).map(g => ({ guestId: g.id, tableId: g.facilitatorTableId, vector: vec.get(g.id)!, group: g.groupKey, gender: g.gender, internal: isInt(g), together: g.togetherId }));
  const movable = present.filter(g => g.facilitatorTableId == null).map(g => ({ guestId: g.id, vector: vec.get(g.id)!, group: g.groupKey, gender: g.gender, internal: isInt(g), together: g.togetherId }));
  const plan = rebalance(tables.map(t => ({ id: t.id, capacity: t.capacity, seed: null })), fixed, movable, baseW(), 12);
  const seat = new Map<number, number>(); for (const f of fixed) seat.set(f.guestId, f.tableId); for (const [g, t] of plan) seat.set(g, t);
  return { seat, present };
}
// ---------- Scenario B: arrivi uno alla volta in ordine casuale (facilitatori prima), come fa il server
let trace: Record<number, string[]> = {};
function runOnline(present: any[], fromCurrent = false): Outcome {
  trace = {};
  const state: TableState[] = tables.map(t => ({ id: t.id, capacity: t.capacity, seed: fromCurrent ? ((st.tables.find((x: any) => x.id === t.id) || {}).seed ?? null) : null, occupants: [] }));
  const byId = new Map(state.map(t => [t.id, t]));
  const seat = new Map<number, number>();
  if (fromCurrent) for (const g of present) if (g.tableId != null) { const t = byId.get(g.tableId); if (t) { t.occupants.push({ vector: g.vector || [0, 0, 0, 0, 0], group: g.groupKey, gender: g.gender, internal: isInt(g), together: g.togetherId }); seat.set(g.id, g.tableId); } }
  const order = [...present].filter(g => !seat.has(g.id)).sort(() => Math.random() - 0.5).sort((a, b) => Number(a.facilitatorTableId == null) - Number(b.facilitatorTableId == null));
  for (const g of order) {
    const vector = randomVector(); const w = baseW();
    const unassigned = present.filter(x => !seat.has(x.id) && x.id !== g.id);
    w.remainingByGroup = {}; for (const x of unassigned) if (!isInt(x) && x.togetherId == null && x.groupKey) w.remainingByGroup[x.groupKey] = (w.remainingByGroup[x.groupKey] || 0) + 1;
    w.togetherPending = {}; for (const x of unassigned) if (x.togetherId != null) w.togetherPending[x.togetherId] = (w.togetherPending[x.togetherId] || 0) + 1;
    let tid: number | undefined;
    if (g.facilitatorTableId != null) { tid = g.facilitatorTableId; byId.get(tid)!.seed = vector; }
    else {
      const cand: Candidate = { vector, group: g.groupKey, gender: g.gender, internal: isInt(g),
        remaining: isInt(g) || g.togetherId != null ? undefined : (w.remainingByGroup[g.groupKey] || 0),
        together: g.togetherId, togetherRemaining: g.togetherId != null ? (w.togetherPending[g.togetherId] || 0) : undefined };
      const ranked = rankTables(state, cand, w);
      tid = ranked[0];
      if (tid == null) { const free = state.find(t => t.occupants.length < t.capacity); tid = free?.id; }
    }
    if (tid == null) continue;
    const t = byId.get(tid)!;
    if (g.togetherId != null) (trace[g.togetherId] ||= []).push(`${g.lastName}: pending=${w.togetherPending[g.togetherId] || 0} → T${tid} (occ ${t.occupants.length}/${t.capacity}, membri già lì ${t.occupants.filter(o => o.together === g.togetherId).length})`);
    if (t.occupants.length >= t.capacity && g.facilitatorTableId == null) continue;
    t.occupants.push({ vector, group: g.groupKey, gender: g.gender, internal: isInt(g), together: g.togetherId });
    seat.set(g.id, tid);
    // --- repairBuddies (come nel server): esterno solo → raggiungo un collega solo, o se sono l'ultimo, una coppia
    if (!isInt(g) && g.togetherId == null && g.facilitatorTableId == null && g.groupKey) {
      const mine = (tt: TableState) => tt.occupants.filter(o => o.group === g.groupKey && o.together == null).length;
      if (mine(t) === 1) {
        const room = (tt: TableState) => tt.occupants.length + seatsReservedForTogether(tt, w, null) < tt.capacity;
        const singles = state.filter(tt => tt !== t && mine(tt) === 1 && room(tt)).sort((a, b) => a.id - b.id);
        const stillComing = present.some(x => x.groupKey === g.groupKey && x.togetherId == null && !seat.has(x.id));
        let target = singles[0];
        if (!target && !stillComing) target = state.filter(tt => tt !== t && mine(tt) >= 2 && room(tt)).sort((a, b) => mine(a) - mine(b) || a.id - b.id)[0];
        if (target) { const i = t.occupants.findIndex(o => o.group === g.groupKey && o.together == null); const occ = t.occupants.splice(i, 1)[0]; target.occupants.push(occ); seat.set(g.id, target.id); }
      }
    }
  }
  return { seat, present };
}

let tracedSplit = false;
function scenario(name: string, fn: (p: any[]) => Outcome, noShowRate: number) {
  const stats: Record<string, number> = {}; const worst: Record<string, string> = {}; const fill: number[] = [];
  let clean = 0;
  for (let r = 0; r < RUNS; r++) {
    const present = guests.filter(g => g.facilitatorTableId != null || Math.random() >= noShowRate);
    const before = JSON.stringify(stats);
    const o = fn(present); check(o, name, stats, worst);
    if (JSON.stringify(stats) === before) clean++;
    const byT: Record<number, number> = {}; for (const t of o.seat.values()) byT[t] = (byT[t] || 0) + 1;
    fill.push(Math.min(...tables.map(t => (byT[t.id] || 0))));
  }
  console.log(`\n=== ${name} (${RUNS} esecuzioni, assenti ${Math.round(noShowRate * 100)}%) → esecuzioni senza alcuna eccezione: ${clean}/${RUNS}`);
  for (const [k, n] of Object.entries(stats).sort((a, b) => b[1] - a[1])) console.log(`   ${k}: in ${n} esecuzioni (${(100 * n / RUNS).toFixed(1)}%) — es. ${worst[k]}`);
  console.log(`   tavolo meno pieno: min ${Math.min(...fill)}, mediana ${fill.sort((a, b) => a - b)[Math.floor(fill.length / 2)]}`);
}
console.log(`Dati: ${guests.length} invitati, ${tables.length} tavoli, ${tables.reduce((n, t) => n + t.capacity, 0)} posti, facilitatori ${guests.filter(g => g.facilitatorTableId != null).length}, gruppi ${st.together.length}`);
scenario('A · Ricalcolo globale, tutti presenti', runRebalance, 0);
scenario('A · Ricalcolo globale, 8% di assenti', runRebalance, 0.08);
scenario('B · Arrivi uno alla volta, tutti presenti', runOnline, 0);
scenario('B · Arrivi uno alla volta, 8% di assenti', runOnline, 0.08);
// ---------- Scenario C: si parte da chi è GIÀ seduto adesso (stato reale) e arrivano solo i mancanti
const seatedNow = guests.filter(g => g.tableId != null).length;
if (seatedNow) {
  const fromNow = (p: any[]) => runOnline(p.filter(g => g.tableId != null || true), true);
  console.log(`\n--- Stato attuale: ${seatedNow} già seduti, ${guests.length - seatedNow} da far arrivare ---`);
  scenario('C · Da adesso, arrivano tutti i mancanti', fromNow, 0);
  scenario('C · Da adesso, 8% dei mancanti non viene', p => runOnline(p, true), 0.08);
}
