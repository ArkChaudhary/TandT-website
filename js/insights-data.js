/** Numbers for the admin Analytics tab: demo events and the calculations over events. */
const DAY = 86400000;
const CONTACT = ['whatsapp_click', 'email_click', 'phone_click'];
const LEAD = [...CONTACT, 'enquiry_prepared'];

const startOfDay = (time) => new Date(time).setHours(0, 0, 0, 0);
const addDays = (time, n) => { const d = new Date(time); d.setDate(d.getDate() + n); return d.getTime(); };

/** The last `days` calendar days (today included) and the same stretch just before. */
export function periods(days, now = Date.now()) {
  const start = addDays(startOfDay(now), 1 - days);
  return { start, end: now, previousStart: addDays(start, -days), previousEnd: addDays(now, -days) };
}

/** Made-up but repeatable visitor activity. Never sent anywhere. */
export function demoEvents(products, days = 180, now = Date.now()) {
  let seed = 20260101;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (pairs) => {
    let left = random() * pairs.reduce((sum, [, weight]) => sum + weight, 0);
    return (pairs.find(([, weight]) => (left -= weight) < 0) || pairs[pairs.length - 1])[0];
  };
  const list = products.length ? products : [{ slug: 'brass-diya', category: 'home-kitchen' }];
  const popular = list.map((p, i) => [p, (p.featured ? 3 : 1) * (0.4 + ((i * 7) % 11) / 5)]);
  const categories = [...new Set(list.map((p) => p.category))].map((key, i) => [key, 8 - (i % 7)]);
  const hours = [1, 1, 0, 0, 0, 1, 2, 3, 5, 6, 7, 7, 8, 7, 6, 6, 7, 8, 9, 11, 13, 12, 8, 4].map((w, h) => [h, w]);
  const events = [];
  const returning = [];
  let visitors = 0;

  for (let back = days - 1; back >= 0; back -= 1) {
    const day = addDays(startOfDay(now), -back);
    const weekend = [0, 6].includes(new Date(day).getDay()) ? 1.3 : 1;
    const growth = 0.6 + 0.6 * ((days - back) / days);
    const count = Math.round(38 * weekend * growth * (0.75 + random() * 0.5));
    for (let n = 0; n < count; n += 1) {
      let person;
      if (returning.length && random() < 0.28) person = returning[Math.floor(random() * returning.length)];
      else {
        visitors += 1;
        person = { visitor: `demo-v${visitors}`, device: pick([['mobile', 72], ['desktop', 23], ['tablet', 5]]), accepted: random() < 0.65 };
        returning.push(person);
        if (returning.length > 400) returning.shift();
      }
      const source = pick([[null, 36], ['l.instagram.com', 27], ['www.google.com', 21], ['whatsapp', 9], ['l.facebook.com', 7]]);
      const intent = source === 'whatsapp' ? 1.5 : source === 'l.instagram.com' ? 0.8 : 1;
      let time = day + pick(hours) * 3600000 + Math.floor(random() * 3600000);
      const session = `demo-s${day}-${n}`;
      const add = (name, product = null, detail = null, path = '/') => {
        time += 4000 + Math.floor(random() * 40000);
        const { visitor, device, accepted } = person;
        if (time > now || (!accepted && name.startsWith('search'))) return;
        events.push(accepted
          ? { at: time, visitor, device, session, source, name, product, detail, path }
          : { at: time, visitor: null, device: null, session: null, source: null, name, product, detail: name === 'category' ? detail : null, path });
      };
      const entry = pick([['/', 55], ['/shop/', 30], ['/about/', 5], ['/bulk-orders/', 5], ['product', source ? 12 : 4]]);
      if (entry !== 'product') add('page_view', null, null, entry);
      if (entry === 'product' || random() < 0.7) {
        if (entry !== 'product') {
          if (random() < 0.45) add('category', null, pick(categories), '/shop/');
          if (random() < 0.14) {
            const term = pick([['diya', 9], ['bag', 8], ['brush', 7], ['spoon', 6], ['massager', 3], ['copper bottle', 4], ['gift set', 3], ['candle', 2]]);
            add(['copper bottle', 'gift set', 'candle'].includes(term) ? 'search_empty' : 'search', null, term, '/shop/');
          }
        }
        const looks = 1 + Math.floor(random() * random() * 5);
        for (let v = 0; v < looks; v += 1) {
          const product = pick(popular);
          if (v || entry !== 'product') add('product_click', product.slug, null, '/shop/');
          add('page_view', product.slug, null, '/product/');
          if (random() < 0.11 * intent) {
            add('add_enquiry', product.slug, null, '/product/');
            if (random() < 0.12) add('remove_enquiry', product.slug, null, '/product/');
          }
          if (random() < 0.025) add('share', product.slug, null, '/product/');
        }
      }
      if (random() < 0.055 * intent) add(pick([['whatsapp_click', 8], ['phone_click', 2], ['email_click', 1]]));
      if (random() < 0.022 * intent) {
        add('page_view', null, null, '/contact/');
        add('enquiry_prepared', null, pick([['contact', 3], ['bulk', 1]]), '/contact/');
      }
    }
  }
  return events;
}

const bump = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by);
const ranked = (map) => [...map].sort((a, b) => b[1] - a[1]);

/** Headline numbers for a set of events. */
function totals(events) {
  const sessions = new Map();
  const visitors = new Map();
  let views = 0; let productViews = 0; let added = 0; let contacts = 0; let prepared = 0;
  for (const e of events) {
    // Views and clicks count everyone, including anonymous events.
    if (e.name === 'page_view') { views += 1; if (e.product) productViews += 1; }
    if (e.name === 'add_enquiry') added += 1;
    if (CONTACT.includes(e.name)) contacts += 1;
    if (e.name === 'enquiry_prepared') prepared += 1;
    if (!e.session) continue; // no ID, so it cannot be part of a visit
    let s = sessions.get(e.session);
    if (!s) sessions.set(e.session, s = { source: null, device: e.device, product: false, added: false, lead: false });
    s.source ||= e.source;
    if (!visitors.has(e.visitor)) visitors.set(e.visitor, new Set());
    visitors.get(e.visitor).add(e.session);
    if ((e.name === 'page_view' || e.name === 'consent') && e.product) s.product = true;
    if (e.name === 'add_enquiry') s.added = true;
    if (LEAD.includes(e.name)) s.lead = true;
  }
  const leads = [...sessions.values()].filter((s) => s.lead).length;
  return {
    sessions,
    kpi: {
      visitors: visitors.size,
      sessions: sessions.size,
      views,
      productViews,
      added,
      contacts,
      prepared,
      leadRate: sessions.size ? leads / sessions.size : 0,
      returning: visitors.size ? [...visitors.values()].filter((set) => set.size > 1).length / visitors.size : 0,
    },
  };
}

/** Everything the Analytics tab shows. */
export function summarise(all, { days, device = '', source = '', now = Date.now() }) {
  const range = periods(days, now);
  const time = (e) => (typeof e.at === 'number' ? e.at : Date.parse(e.at));
  let events = all.filter((e) => !device || e.device === device);
  if (source) {
    const wanted = new Set(events.filter((e) => e.session && (e.source || 'direct') === source).map((e) => e.session));
    events = events.filter((e) => wanted.has(e.session));
  }
  const current = events.filter((e) => time(e) >= range.start && time(e) <= range.end);
  const before = events.filter((e) => time(e) >= range.previousStart && time(e) <= range.previousEnd);
  const now_ = totals(current);
  const past = totals(before);

  const series = (list, start) => {
    const buckets = Array.from({ length: days }, (_, i) => ({
      day: addDays(start, i), visitors: new Set(), sessions: new Set(), views: 0, added: 0, leads: 0,
    }));
    const index = new Map(buckets.map((b, i) => [b.day, i]));
    for (const e of list) {
      const b = buckets[index.get(startOfDay(time(e)))];
      if (!b) continue;
      if (e.session) {
        b.visitors.add(e.visitor);
        b.sessions.add(e.session);
      }
      if (e.name === 'page_view') b.views += 1;
      if (e.name === 'add_enquiry') b.added += 1;
      if (LEAD.includes(e.name)) b.leads += 1;
    }
    return buckets.map((b) => ({ ...b, visitors: b.visitors.size, sessions: b.sessions.size }));
  };

  const products = new Map();
  const searches = new Map();
  const empty = new Map();
  const categories = new Map();
  const pages = new Map();
  const actions = new Map();
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  const seen = new Set();
  for (const e of current) {
    if (e.product) {
      if (!products.has(e.product)) products.set(e.product, { slug: e.product, views: 0, clicks: 0, added: 0, removed: 0, shares: 0 });
      const row = products.get(e.product);
      const key = { page_view: 'views', product_click: 'clicks', add_enquiry: 'added', remove_enquiry: 'removed', share: 'shares' }[e.name];
      if (key) row[key] += 1;
    }
    if (e.name === 'search' && e.detail) bump(searches, e.detail);
    if (e.name === 'search_empty' && e.detail) bump(empty, e.detail);
    if (e.name === 'category' && e.detail) bump(categories, e.detail);
    if (e.name === 'page_view' && e.path) bump(pages, e.path.replace(/index\.html$/, ''));
    if (LEAD.includes(e.name) || e.name === 'receipt_tear') bump(actions, e.name);
    if (e.session && !seen.has(e.session)) {
      seen.add(e.session);
      const when = new Date(time(e));
      heat[(when.getDay() + 6) % 7][when.getHours()] += 1; // Monday first
    }
  }

  const sessions = [...now_.sessions.values()];
  const group = (field) => {
    const map = new Map();
    for (const s of sessions) {
      const key = s[field] || (field === 'source' ? 'direct' : 'unknown');
      if (!map.has(key)) map.set(key, { key, sessions: 0, leads: 0 });
      map.get(key).sessions += 1;
      if (s.lead) map.get(key).leads += 1;
    }
    return [...map.values()].sort((a, b) => b.sessions - a.sessions);
  };
  const viewed = sessions.filter((s) => s.product);
  const addedTo = viewed.filter((s) => s.added);

  return {
    range,
    total: current.length,
    anonymous: current.filter((e) => !e.session).length,
    kpi: now_.kpi,
    previous: before.length ? past.kpi : null,
    series: series(current, range.start),
    previousSeries: before.length ? series(before, range.previousStart) : null,
    funnel: [
      ['Visited the site', sessions.length],
      ['Viewed a product', viewed.length],
      ['Added to enquiry list', addedTo.length],
      ['Then contacted you', addedTo.filter((s) => s.lead).length],
    ],
    products: [...products.values()],
    sources: group('source'),
    devices: group('device'),
    allSources: [...new Set(all.map((e) => e.source || 'direct'))].sort(),
    searches: ranked(searches),
    emptySearches: ranked(empty),
    categories: ranked(categories),
    pages: ranked(pages),
    actions: ranked(actions),
    heat,
  };
}
