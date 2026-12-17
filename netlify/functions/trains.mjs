// netlify/functions/trains.mjs
// Trains due over Stockport Viaduct, from National Rail's live departure boards, for the window of
// the noughties office. It exists only to keep the key secret: the page cannot hold one safely.
// Settings (Netlify > Site configuration > Environment variables):
//   RDM_KEY   your consumer key for a "Live Departure Board" product on raildata.org.uk
//   RDM_URL   the address on that product's Specification page, up to and including GetDepartureBoard
//   ALLOWED   optional: the page allowed to ask, e.g. https://samthurrell-dot.github.io
// Not yet tried against the live service: it was written without a key. docs/trains.md says how to check.
export const config = { path: '/api/trains' };

// "14:07" today (UK time) as a moment, allowing for boards that run past midnight
export function ukMoment(hhmm, now = new Date()) {
  const m = /^(\d\d):(\d\d)$/.exec(hhmm || ''); if (!m) return null;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, +x.value]));
  let mins = +m[1] * 60 + +m[2] - (p.hour * 60 + p.minute);
  if (mins < -720) mins += 1440; if (mins > 720) mins -= 1440;
  return new Date(Math.floor(now.getTime() / 60e3) * 60e3 + mins * 60e3);
}
// a board's services as crossings: `after` minutes from leaving the station to being on the viaduct
export function crossings(board, dir, after, now = new Date()) {
  return (board.trainServices || []).filter((s) => !s.isCancelled).map((s) => {
    const real = /^\d\d:\d\d$/.test(s.etd || '') ? s.etd : s.std, at = ukMoment(real, now);
    return at && { at: new Date(at.getTime() + after * 60e3).toISOString(), dir, operator: s.operator || '', cars: s.length || (/avanti/i.test(s.operator) ? 9 : 4), to: s.destination?.[0]?.locationName || '' };
  }).filter(Boolean);
}
export default async () => {
  const headers = { 'content-type': 'application/json', 'cache-control': 'public, max-age=45', 'access-control-allow-origin': process.env.ALLOWED || '*' };
  const { RDM_KEY, RDM_URL } = process.env;
  if (!RDM_KEY || !RDM_URL) return new Response(JSON.stringify({ error: 'RDM_KEY and RDM_URL are not set' }), { status: 503, headers });
  const ask = async (from, to) => {
    const r = await fetch(`${RDM_URL.replace(/\/$/, '')}/${from}?numRows=20&filterCrs=${to}&filterType=to&timeWindow=60`, { headers: { 'x-apikey': RDM_KEY } });
    if (!r.ok) throw new Error(`${from}: ${r.status}`);
    return r.json();
  };
  try {
    // the viaduct starts just beyond Stockport station; from Piccadilly it is about seven minutes
    const [up, down] = await Promise.all([ask('SPT', 'MAN'), ask('MAN', 'SPT')]);
    const trains = [...crossings(up, 1, 1), ...crossings(down, -1, 7)].sort((a, b) => a.at.localeCompare(b.at));
    return new Response(JSON.stringify({ trains }), { headers });
  } catch (e) { return new Response(JSON.stringify({ error: String(e.message || e) }), { status: 502, headers }); }
};
