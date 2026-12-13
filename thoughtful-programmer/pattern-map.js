const map = document.querySelector('.pattern-map');
const graph = map.querySelector('.map-graph');
const nodes = map.querySelector('.map-nodes');
const lines = map.querySelector('.map-lines');
const referenceList = map.querySelector('.map-references ul');
const copy = map.querySelector('.map-copy').dataset;
const svgNamespace = 'http://www.w3.org/2000/svg';
let selectedBridge = null;

const areas = new Map();
const patterns = new Map();

// Use the book itself for membership, localized titles, and references.
for (const [index, section] of Array.from(document.querySelectorAll('.pattern-group')).entries()) {
  const chapter = 'chapter-' + (index + 1);
  const title = document.querySelector('.contents a[href="#' + chapter + '"]').textContent;
  const ids = [];
  areas.set(section.id, { title, chapter, ids, color: index + 1 });

  for (const article of section.querySelectorAll('.pattern')) {
    const title = article.querySelector('h4').firstChild.textContent.trim();
    const related = new Set(
      Array.from(article.querySelectorAll('.related a[href^="#"]'), link => link.hash.slice(1))
    );
    for (const id of article.dataset.detailRelated?.split(' ') || []) {
      if (id) related.add(id);
    }
    const description = article.querySelector('p').textContent;
    patterns.set(article.id, { title, area: section.id, related, description });
    ids.push(article.id);
  }
}

const connections = [];
const bridges = new Map();
for (const [from, pattern] of patterns) {
  for (const to of pattern.related) {
    const target = patterns.get(to);
    if (!target || from === to) continue;
    const mutual = target.related.has(from);
    if (mutual && from > to) continue;

    const pair = { from, to, mutual };
    connections.push(pair);
    if (pattern.area !== target.area) {
      const [first, second] = [pattern.area, target.area].sort();
      const key = first + ':' + second;
      if (!bridges.has(key)) bridges.set(key, { from: first, to: second, pairs: [] });
      bridges.get(key).pairs.push(pair);
    }
  }
}

// Keep the busiest paths between cards where readers can trace them.
const areaOrder = [
  ['artisan-mind', 'present-moment', 'cognitive-microscope', 'single-focus'],
  ['complexity-taming', 'data-as-foundation', 'two-worlds', 'names-as-design', 'language-building', 'metaphor-thinking', 'living-vocabulary'],
  ['green-refuge', 'tight-loop', 'designing-in-the-run', 'atomic-commit', 'baby-steps', 'working-first', 'short-leash', 'tiny-experiment', 'the95-percent-rule'],
  ['direct-path', 'clean-isolation', 'design-through-test', 'organic-growth', 'strong-center', 'safety-net', 'rough-whole-first'],
  ['participatory-design', 'shared-mind', 'building-bridge', 'master-apprentice', 'technical-community', 'flowing-feedback', 'augmented-investigation', 'craft-path', 'thinking-mirror', 'detective-work', 'tiny-research', 'active-reflection', 'root-hunting', 'pattern-hunting', 'instinctive-choice'],
];
const atlasPositions = [[1, 2], [3, 1], [2, 3], [3, 3], [2, 1]];

const view = new URLSearchParams(location.search).get('map');
const pattern = patterns.get(view);
const areaId = pattern ? pattern.area : view;
const area = areas.get(areaId);
const level = pattern ? 'pattern' : area ? 'area' : 'atlas';
const korean = document.documentElement.lang === 'ko';

function countLabel(count, type) {
  if (korean) return type === 'patterns' ? count + '개 패턴' : count + '쌍';
  const unit = type === 'patterns' ? 'pattern' : 'connection';
  return count + ' ' + unit + (count === 1 ? '' : 's');
}

function pageLink(text, href) {
  const link = document.createElement('a');
  link.href = href;
  link.textContent = text;
  return link;
}

function detailLink(id) {
  return pageLink(copy.read, './patterns/' + id + '.html');
}

function mapLink(id) {
  if (!id) return pageLink(copy.all, location.pathname + '#pattern-map');
  const item = areas.get(id) || patterns.get(id);
  return pageLink(item.title, '?map=' + encodeURIComponent(id) + '#pattern-map');
}

function bridgeLabel(from, to, count) {
  return areas.get(from).title + ' ↔ ' + areas.get(to).title + ' · ' + countLabel(count, 'pairs');
}

function bridgeHref(from, to) {
  return '?map=' + from + '&with=' + to + '#map-bridge-' + to;
}

function referenceItems(list, atlas = false) {
  return list.map(({ from, to, mutual, pairs }) => {
    const entry = document.createElement('li');
    if (atlas) {
      const link = pageLink(bridgeLabel(from, to, pairs.length), bridgeHref(from, to));
      link.dataset.bridge = from + ':' + to;
      link.setAttribute('aria-controls', 'map-bridge-preview');
      link.setAttribute('aria-expanded', 'false');
      entry.append(link);
    } else {
      entry.append(mapLink(from), mutual ? ' ↔ ' : ' → ', mapLink(to));
    }
    return entry;
  });
}

let shownIds;
let shownConnections;
if (level === 'atlas') {
  shownIds = Array.from(areas.keys());
  shownConnections = Array.from(bridges.values()).sort((a, b) => b.pairs.length - a.pairs.length);
} else if (level === 'area') {
  const preferred = areaOrder[area.color - 1] || [];
  shownIds = Array.from(new Set([...preferred.filter(id => area.ids.includes(id)), ...area.ids]));
  shownConnections = connections.filter(({ from, to }) => (
    patterns.get(from).area === areaId && patterns.get(to).area === areaId
  ));
} else {
  shownConnections = connections.filter(({ from, to }) => from === view || to === view);
  const neighbors = shownConnections.map(({ from, to }) => from === view ? to : from);
  shownIds = [view, ...neighbors];
}

map.dataset.level = level;
const visibleNodes = new Map();
const neighborRows = Math.max(1, Math.ceil((shownIds.length - 1) / 2));

for (const [index, id] of shownIds.entries()) {
  const node = document.createElement('div');
  node.className = 'map-node';
  node.dataset.node = id;
  node.dataset.area = level === 'atlas' ? areas.get(id).color : areas.get(patterns.get(id).area).color;
  node.append(mapLink(id));

  if (level === 'atlas') {
    const [row, column] = atlasPositions[index] || [index + 1, 2];
    node.style.gridRow = row;
    node.style.gridColumn = column;
    const count = document.createElement('span');
    count.textContent = countLabel(areas.get(id).ids.length, 'patterns');
    node.append(count);
  } else {
    const entry = detailLink(id);
    entry.className = 'map-node-entry';
    entry.setAttribute('aria-label', copy.read + ' · ' + patterns.get(id).title);
    node.append(entry);
    if (level === 'pattern') {
      node.style.gridColumn = index === 0 ? 2 : index <= neighborRows ? 1 : 3;
      node.style.gridRow = index === 0 ? `1 / span ${neighborRows}` : (index - 1) % neighborRows + 1;
      if (index === 0) node.classList.add('map-node--focus');
    }
  }

  visibleNodes.set(id, node);
}
nodes.replaceChildren(...visibleNodes.values());
referenceList.replaceChildren(...referenceItems(shownConnections, level === 'atlas'));

const preview = map.querySelector('#map-bridge-preview');
if (level === 'atlas' && preview) {
  const referenceDetails = referenceList.closest('details');
  let referenceTrigger = null;

  function highlightBridge(key) {
    selectedBridge = key;
    const bridge = bridges.get(key);
    for (const [id, node] of visibleNodes) {
      node.classList.toggle('map-node--connected', id === bridge?.from || id === bridge?.to);
    }
    for (const link of map.querySelectorAll('a[data-bridge]')) {
      const selected = link.dataset.bridge === key;
      link.classList.toggle('map-bridge--selected', selected);
      if (link.hasAttribute('aria-expanded')) link.setAttribute('aria-expanded', String(selected));
    }
  }

  function closePreview() {
    preview.hidden = true;
    highlightBridge(null);
    referenceTrigger = null;
  }

  map.addEventListener('click', event => {
    const trigger = event.target.closest('a[data-bridge]');
    if (!trigger || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const key = trigger.dataset.bridge;
    const { from, to, pairs } = bridges.get(key);
    event.preventDefault();
    highlightBridge(key);
    referenceTrigger = referenceDetails.contains(trigger) ? trigger : null;
    preview.querySelector('h3').textContent = bridgeLabel(from, to, pairs.length);
    preview.querySelector('ul').replaceChildren(...referenceItems(pairs));
    preview.querySelector('nav').replaceChildren(...[from, to].map(id => {
      const link = mapLink(id);
      link.textContent = copy.areaLink + ' · ' + link.textContent;
      return link;
    }));

    if (referenceTrigger) referenceTrigger.after(preview);
    else graph.after(preview);
    preview.hidden = false;
  });

  preview.querySelector('button').addEventListener('click', () => {
    referenceTrigger?.focus({ preventScroll: true });
    closePreview();
  });
  referenceDetails.addEventListener('toggle', () => {
    if (!referenceDetails.open && referenceDetails.contains(preview)) closePreview();
  });
}

// Details provide a second way to read every SVG edge and use its endpoints.
map.querySelector('.map-legend').hidden = level === 'atlas';
map.querySelector('.map-trails').hidden = level !== 'atlas';
if (area) {
  const breadcrumbs = map.querySelector('.map-breadcrumbs');
  const current = document.createElement('span');
  current.textContent = pattern ? pattern.title : area.title;
  current.setAttribute('aria-current', 'page');
  breadcrumbs.append(mapLink());
  if (pattern) breadcrumbs.append(' / ', mapLink(areaId));
  breadcrumbs.append(' / ', current);
  breadcrumbs.hidden = false;

  const intro = map.querySelector('.map-intro');
  const context = map.querySelector('.map-context');
  const heading = document.createElement('h3');
  heading.textContent = current.textContent;
  context.append(heading);
  if (pattern) {
    const description = document.createElement('p');
    description.textContent = pattern.description;
    context.append(description);
  }
  context.append(pattern ? detailLink(view) : pageLink(copy.chapter, '#' + area.chapter));
  context.hidden = false;
  intro.textContent = pattern ? copy.patternIntro : copy.areaIntro;
  map.querySelector('.map-references summary').textContent = copy.patternPairs;
}

if (level === 'area') {
  const bridgeSection = map.querySelector('.map-bridges');
  const neighbors = Array.from(bridges.values())
    .filter(({ from, to }) => from === areaId || to === areaId)
    .sort((a, b) => b.pairs.length - a.pairs.length);
  const requestedNeighbor = new URLSearchParams(location.search).get('with');

  for (const { from, to, pairs } of neighbors) {
    const neighbor = from === areaId ? to : from;
    const details = document.createElement('details');
    details.id = 'map-bridge-' + neighbor;
    details.open = neighbor === requestedNeighbor;
    const summary = document.createElement('summary');
    summary.textContent = areas.get(neighbor).title + ' · ' + countLabel(pairs.length, 'pairs');
    const list = document.createElement('ul');
    list.replaceChildren(...referenceItems(pairs));
    const next = mapLink(neighbor);
    next.textContent = copy.areaLink + ' · ' + areas.get(neighbor).title;
    details.append(summary, list, next);
    bridgeSection.querySelector('div').append(details);
  }

  bridgeSection.hidden = neighbors.length === 0;
}

function edgePoint(source, target, origin) {
  const dx = (target.left + target.width / 2) - (source.left + source.width / 2);
  const dy = (target.top + target.height / 2) - (source.top + source.height / 2);
  const inset = 0.5 / Math.max(Math.abs(dx) / (source.width + 4), Math.abs(dy) / (source.height + 4));
  return {
    x: source.left + source.width / 2 + dx * inset - origin.left,
    y: source.top + source.height / 2 + dy * inset - origin.top,
  };
}

function drawLinks() {
  const origin = graph.getBoundingClientRect();
  const bounds = new Map(Array.from(visibleNodes, ([id, node]) => [id, node.getBoundingClientRect()]));
  const paths = shownConnections.map(({ from, to, mutual, pairs }) => {
    const start = edgePoint(bounds.get(from), bounds.get(to), origin);
    const end = edgePoint(bounds.get(to), bounds.get(from), origin);
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('d', `M ${start.x} ${start.y} L ${end.x} ${end.y}`);
    if (pairs) {
      const link = document.createElementNS(svgNamespace, 'a');
      link.setAttribute('href', bridgeHref(from, to));
      link.setAttribute('tabindex', '-1');
      link.dataset.bridge = from + ':' + to;
      link.classList.toggle('map-bridge--selected', link.dataset.bridge === selectedBridge);
      const title = document.createElementNS(svgNamespace, 'title');
      title.textContent = bridgeLabel(from, to, pairs.length);
      const hitArea = path.cloneNode();
      hitArea.classList.add('map-edge-hit');
      path.style.strokeWidth = 1.1 + Math.sqrt(pairs.length) * 0.85;
      link.append(title, hitArea, path);
      return link;
    } else if (!mutual) {
      path.setAttribute('stroke-dasharray', '3 2');
      path.setAttribute('marker-end', 'url(#map-arrow)');
    }
    return path;
  });

  lines.replaceChildren(...paths);
}

map.hidden = false;
drawLinks();
new ResizeObserver(drawLinks).observe(graph);
