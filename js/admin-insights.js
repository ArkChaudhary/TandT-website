/** Admin "Analytics" tab. Draws demo data or the real events table. */
import { categoryLabel } from './product-data.mjs';
import { demoEvents, periods, summarise } from './insights-data.js';

const MODE_KEY = 'tt-insights-mode';
const PAGE = 1000;
const LIMIT = 100000;
const METRICS = { visitors: 'Visitors', sessions: 'Visits', views: 'Page views', added: 'Added to enquiry', leads: 'Contact actions' };
const SOURCES = { direct: 'Direct', 'l.instagram.com': 'Instagram', 'www.google.com': 'Google', 'l.facebook.com': 'Facebook', whatsapp: 'WhatsApp' };
const ACTIONS = { whatsapp_click: 'WhatsApp', phone_click: 'Phone call', email_click: 'Email', enquiry_prepared: 'Order slip or form', receipt_tear: 'Slip torn or sent' };
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const number = (n) => n.toLocaleString('en-IN');
const percent = (n) => `${(n * 100).toFixed(1)}%`;
const shortDay = (time) => new Date(time).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const sourceName = (key) => SOURCES[key] || key;

/** Create an element. Text is always set as text, never as HTML. */
function el(tag, attrs = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  element.append(...children.filter((child) => child !== null && child !== undefined));
  return element;
}
function svg(tag, attrs = {}) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  return element;
}

export function initInsights({ api, getProducts }) {
  const root = document.querySelector('[data-insights]');
  const $ = (name) => root.querySelector(`[data-in="${name}"]`);
  let mode = 'demo';
  try { mode = localStorage.getItem(MODE_KEY) || mode; } catch { /* keep demo */ }
  let demo;
  let live; // { days, events, capped }
  let data;
  let sort = { key: 'views', dir: -1 };
  let request = 0;

  const productName = (slug) => getProducts().find((p) => p.slug === slug)?.name || slug;

  async function loadLive(days) {
    if (live && live.days >= days) return live;
    const since = new Date(periods(days).previousStart).toISOString();
    const events = [];
    let before = '';
    // Newest first, continuing from the last id, so a server row limit cannot cut the list short.
    for (;;) {
      const response = await api(`/rest/v1/events?select=id,at,visitor,session,name,product,detail,path,source,device&at=gte.${since}&order=id.desc&limit=${PAGE}${before}`);
      const rows = await response.json();
      if (!rows.length) break;
      events.push(...rows);
      if (events.length >= LIMIT) break;
      before = `&id=lt.${rows[rows.length - 1].id}`;
    }
    events.reverse();
    live = { days, events, capped: events.length >= LIMIT };
    return live;
  }

  async function refresh() {
    const current = ++request;
    const days = Number($('days').value);
    const status = $('status');
    root.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    $('demo-note').hidden = mode !== 'demo';
    status.textContent = 'Loading…';
    let events;
    let capped = false;
    try {
      if (mode === 'demo') events = demo ||= demoEvents(getProducts());
      else ({ events, capped } = await loadLive(days));
    } catch (error) {
      if (current !== request) return;
      $('body').hidden = true;
      status.textContent = `Live data could not be loaded: ${error.message}. Check that the analytics SQL has been run in Supabase.`;
      return;
    }
    if (current !== request) return;
    data = summarise(events, { days, device: $('device').value, source: $('source').value });
    if (capped) { data.previous = null; data.previousSeries = null; }
    const chosen = $('source').value;
    const keys = [...new Set([...data.allSources, chosen].filter(Boolean))];
    $('source').replaceChildren(new Option('All sources', ''), ...keys.map((key) => new Option(sourceName(key), key)));
    $('source').value = chosen;
    $('body').hidden = data.total === 0;
    if (!data.total) status.textContent = 'No activity recorded for this choice yet.';
    else status.textContent = `${shortDay(data.range.start)} to ${shortDay(data.range.end)}, compared with the ${days} days before. ${$('device').value || $('source').value
      ? 'Device and source filters show only visitors who accepted.'
      : `Views and clicks count everyone (${percent(data.anonymous / data.total)} of events are anonymous). Visitors, visits, sources, devices, searches and the enquiry path count only those who accepted.`}${capped ? ` Only the newest ${number(LIMIT)} events are counted, so pick a shorter range.` : ''}`;
    if (data.total) render();
  }

  function renderTiles() {
    const tiles = [
      ['visitors', 'Visitors (accepted)', number], ['sessions', 'Visits (accepted)', number], ['views', 'Page views', number],
      ['productViews', 'Product views', number], ['added', 'Added to enquiry', number],
      ['contacts', 'WhatsApp, call, email taps', number], ['prepared', 'Enquiry forms', number],
      ['leadRate', 'Visits that contacted you', percent], ['returning', 'Returning visitors', percent],
    ];
    $('tiles').replaceChildren(...tiles.map(([key, label, format]) => {
      const value = data.kpi[key];
      const old = data.previous?.[key];
      let change = 'No earlier data';
      let trend = 'flat';
      if (old) {
        const diff = format === percent ? (value - old) * 100 : ((value - old) / old) * 100;
        trend = diff > 0.05 ? 'up' : diff < -0.05 ? 'down' : 'flat';
        change = `${{ up: '▲', down: '▼', flat: '•' }[trend]} ${Math.abs(diff).toFixed(1)}${format === percent ? ' points' : '%'}`;
      }
      return el('div', { class: 'in-tile' }, el('span', {}, label), el('strong', {}, format(value)),
        el('small', { 'data-trend': trend }, change));
    }));
  }

  function renderChart() {
    const metric = $('metric').value;
    const box = $('chart');
    const now = data.series.map((d) => d[metric]);
    const old = data.previousSeries?.map((d) => d[metric]);
    const width = Math.max(280, box.clientWidth);
    const height = 220;
    const left = 40;
    const bottom = 24;
    const rough = Math.max(4, ...now, ...(old || [])) / 4;
    const unit = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * unit).find((s) => s >= rough && Number.isInteger(s));
    const max = step * 4;
    const x = (i) => left + (i * (width - left - 8)) / Math.max(1, now.length - 1);
    const y = (v) => 8 + (1 - v / max) * (height - bottom - 8);
    const chart = svg('svg', { viewBox: `0 0 ${width} ${height}`, width, height, role: 'img', 'aria-label': `${METRICS[metric]} per day` });
    const text = (content, attrs) => { const t = svg('text', attrs); t.textContent = content; chart.append(t); };
    for (let i = 0; i <= 4; i += 1) {
      chart.append(svg('line', { class: 'in-grid', x1: left, x2: width - 8, y1: y(i * step), y2: y(i * step) }));
      text(number(i * step), { x: left - 6, y: y(i * step) + 4, 'text-anchor': 'end' });
    }
    const every = Math.ceil(now.length / Math.max(2, Math.floor(width / 80)));
    data.series.forEach((d, i) => {
      if ((now.length - 1 - i) % every === 0) {
        text(shortDay(d.day), { x: x(i), y: height - 6, 'text-anchor': i === now.length - 1 ? 'end' : i === 0 ? 'start' : 'middle' });
      }
    });
    const line = (values) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    if (old) chart.append(svg('path', { class: 'in-line in-line--old', d: line(old) }));
    chart.append(svg('path', { class: 'in-line', d: line(now) }));
    const cursor = svg('line', { class: 'in-cursor', y1: 8, y2: height - bottom, visibility: 'hidden' });
    const dot = svg('circle', { class: 'in-dot', r: 4, visibility: 'hidden' });
    chart.append(cursor, dot);
    const tip = el('div', { class: 'in-tip' });
    tip.hidden = true;
    const show = (event) => {
      const at = event.clientX - chart.getBoundingClientRect().left;
      const i = Math.max(0, Math.min(now.length - 1, Math.round(((at - left) / (width - left - 8)) * (now.length - 1))));
      for (const [node, attrs] of [[cursor, { x1: x(i), x2: x(i) }], [dot, { cx: x(i), cy: y(now[i]) }]]) {
        for (const [key, value] of Object.entries({ ...attrs, visibility: 'visible' })) node.setAttribute(key, value);
      }
      tip.hidden = false;
      tip.textContent = `${shortDay(data.series[i].day)}: ${number(now[i])}${old ? ` (before: ${number(old[i])})` : ''}`;
      tip.style.left = `${Math.max(0, Math.min(width - tip.offsetWidth, x(i) - tip.offsetWidth / 2))}px`;
    };
    chart.addEventListener('pointermove', show);
    chart.addEventListener('pointerdown', show);
    chart.addEventListener('pointerleave', () => {
      tip.hidden = true;
      cursor.setAttribute('visibility', 'hidden');
      dot.setAttribute('visibility', 'hidden');
    });
    box.replaceChildren(chart, tip);
    $('legend').hidden = !old;
  }

  /** Horizontal bars: [label, value, note]. */
  function bars(name, rows, emptyText = 'Nothing yet.') {
    const max = Math.max(1, ...rows.map((row) => row[1]));
    $(name).replaceChildren(...(rows.length ? rows.map(([label, value, note]) => {
      const fill = el('i');
      fill.style.width = `${(value / max) * 100}%`;
      return el('li', {}, el('span', {}, label), el('b', {}, number(value), note ? el('small', {}, ` ${note}`) : null),
        el('span', { class: 'in-track', 'aria-hidden': 'true' }, fill));
    }) : [el('li', { class: 'in-empty' }, emptyText)]));
  }

  function productRows() {
    const rows = data.products.map((p) => ({ ...p, name: productName(p.slug), rate: p.views ? p.added / p.views : 0 }));
    return rows.sort((a, b) => sort.dir * (sort.key === 'name' ? a.name.localeCompare(b.name) : a[sort.key] - b[sort.key]));
  }

  function renderProducts() {
    const columns = [['name', 'Product'], ['views', 'Views'], ['clicks', 'Clicks'], ['added', 'Added'], ['removed', 'Removed'], ['shares', 'Shares'], ['rate', 'Add rate']];
    const head = el('tr', {}, ...columns.map(([key, label]) => {
      const button = el('button', { type: 'button' }, label, sort.key === key ? (sort.dir > 0 ? ' ▲' : ' ▼') : '');
      button.addEventListener('click', () => {
        sort = { key, dir: sort.key === key ? -sort.dir : key === 'name' ? 1 : -1 };
        renderProducts();
        root.querySelector(`[data-sort="${key}"] button`).focus();
      });
      return el('th', { scope: 'col', 'data-sort': key }, button);
    }));
    const body = productRows().map((p) => el('tr', {}, el('th', { scope: 'row' }, p.name),
      ...['views', 'clicks', 'added', 'removed', 'shares'].map((key) => el('td', {}, number(p[key]))),
      el('td', {}, percent(p.rate))));
    $('products').replaceChildren(el('thead', {}, head), el('tbody', {}, ...body));
  }

  function renderInsights() {
    const notes = [];
    const { products, sources, emptySearches, funnel, kpi } = data;
    const views = products.reduce((sum, p) => sum + p.views, 0);
    const average = views ? products.reduce((sum, p) => sum + p.added, 0) / views : 0;
    const weak = products.filter((p) => p.views >= 20 && p.added / p.views < average * 0.6).sort((a, b) => b.views - a.views)[0];
    if (weak) notes.push(`${productName(weak.slug)} gets ${number(weak.views)} views but only ${percent(weak.added / weak.views)} add it (average ${percent(average)}). Check its photos, price and description.`);
    const strong = products.filter((p) => p.views >= 20).sort((a, b) => b.added / b.views - a.added / a.views)[0];
    if (strong && strong !== weak && strong.added) notes.push(`${productName(strong.slug)} has the best add rate (${percent(strong.added / strong.views)}). Consider featuring it on the home page.`);
    const best = sources.filter((s) => s.sessions >= 20 && s.leads).sort((a, b) => b.leads / b.sessions - a.leads / a.sessions)[0];
    if (best) notes.push(`${sourceName(best.key)} visits contact you most often (${percent(best.leads / best.sessions)}, compared with ${percent(kpi.leadRate)} overall).`);
    if (emptySearches.length) notes.push(`People searched for "${emptySearches[0][0]}" ${number(emptySearches[0][1])} times and found nothing.`);
    if (funnel[2][1] >= 20) notes.push(`${percent(1 - funnel[3][1] / funnel[2][1])} of visits that added a product left without contacting you.`);
    $('notes').replaceChildren(...(notes.length ? notes : ['Not enough activity yet for suggestions.']).map((note) => el('li', {}, note)));
  }

  function renderHeat() {
    const max = Math.max(1, ...data.heat.flat());
    const head = el('tr', {}, el('td'), ...Array.from({ length: 24 }, (_, h) => el('th', { scope: 'col' }, h % 3 ? '' : String(h))));
    const rows = data.heat.map((hours, day) => el('tr', {}, el('th', { scope: 'row' }, WEEK[day]), ...hours.map((value, h) => {
      const label = `${WEEK[day]} ${h}:00, ${number(value)} visits`;
      const cell = el('td', { title: label, 'aria-label': label });
      cell.style.setProperty('--share', `${Math.round((value / max) * 100)}%`);
      return cell;
    })));
    $('heat').replaceChildren(el('thead', {}, head), el('tbody', {}, ...rows));
  }

  function render() {
    renderTiles();
    renderChart();
    renderInsights();
    const [first] = data.funnel;
    bars('funnel', data.funnel.map(([label, value]) => [label, value, first[1] ? percent(value / first[1]) : '']));
    renderProducts();
    bars('sources', data.sources.slice(0, 8).map((s) => [sourceName(s.key), s.sessions, `· ${percent(s.leads / s.sessions)} contacted`]));
    bars('devices', data.devices.map((d) => [categoryLabel(d.key), d.sessions, `· ${percent(d.leads / d.sessions)} contacted`]));
    bars('actions', data.actions.map(([key, value]) => [ACTIONS[key], value]));
    bars('categories', data.categories.slice(0, 8).map(([key, value]) => [key === 'all' ? 'All products' : categoryLabel(key), value]));
    bars('searches', data.searches.slice(0, 8), 'No searches yet.');
    bars('empty-searches', data.emptySearches.slice(0, 8), 'Every search found something.');
    bars('pages', data.pages.slice(0, 8));
    renderHeat();
  }

  function exportCsv() {
    if (!data?.total) return;
    // A leading apostrophe stops spreadsheets running visitor-typed text as a formula.
    const cell = (value) => `"${String(value).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
    const rows = [
      [mode === 'demo' ? 'DEMO DATA (not real visitors)' : 'Live data', `${shortDay(data.range.start)} to ${shortDay(data.range.end)}`],
      ['Device', $('device').value || 'All'], ['Source', $('source').value ? sourceName($('source').value) : 'All'], [],
      ['Date', ...Object.values(METRICS)],
      ...data.series.map((d) => [new Date(d.day).toLocaleDateString('en-CA'), ...Object.keys(METRICS).map((key) => d[key])]), [],
      ['Product', 'Views', 'Clicks', 'Added', 'Removed', 'Shares'],
      ...productRows().map((p) => [p.name, p.views, p.clicks, p.added, p.removed, p.shares]), [],
      ['Source', 'Visits', 'Visits that contacted'], ...data.sources.map((s) => [sourceName(s.key), s.sessions, s.leads]), [],
      ['Search', 'Times'], ...data.searches, [], ['Search with no result', 'Times'], ...data.emptySearches,
    ];
    const blob = new Blob([`\ufeff${rows.map((row) => row.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv' });
    const link = el('a', { href: URL.createObjectURL(blob), download: `analytics-${mode}-${new Date().toLocaleDateString('en-CA')}.csv` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  $('metric').replaceChildren(...Object.entries(METRICS).map(([key, label]) => new Option(label, key)));
  $('metric').addEventListener('change', () => { if (data?.total) renderChart(); });
  for (const name of ['days', 'device', 'source']) $(name).addEventListener('change', refresh);
  root.querySelectorAll('[data-mode]').forEach((button) => button.addEventListener('click', () => {
    mode = button.dataset.mode;
    try { localStorage.setItem(MODE_KEY, mode); } catch { /* not remembered */ }
    $('source').value = '';
    refresh();
  }));
  $('reload').addEventListener('click', () => { live = undefined; refresh(); });
  $('export').addEventListener('click', exportCsv);
  let resize;
  window.addEventListener('resize', () => {
    clearTimeout(resize);
    resize = setTimeout(() => { if (!root.hidden && data?.total) renderChart(); }, 150);
  });

  return {
    show: refresh,
    /** Forget loaded visitor data, for sign-out. */
    reset() { live = undefined; data = undefined; request += 1; $('body').hidden = true; },
  };
}
