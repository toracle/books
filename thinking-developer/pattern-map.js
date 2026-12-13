const map = document.querySelector('.pattern-map');
const focus = map.querySelector('select');
const graph = map.querySelector('.map-graph');
const nodes = map.querySelector('.map-nodes');
const lines = map.querySelector('.map-lines');
const referenceList = map.querySelector('.map-references ul');
const example = map.querySelector('.map-example');
const svgNamespace = 'http://www.w3.org/2000/svg';

// Keep the map in sync with the inventory and its translated link targets.
const patterns = new Map();
for (const chapter of document.querySelectorAll('.pattern-group')) {
  const group = document.createElement('optgroup');
  group.label = chapter.querySelector('h3').textContent;

  for (const article of chapter.querySelectorAll('.pattern')) {
    const title = article.querySelector('h4').firstChild.textContent.trim();
    const related = new Set(
      Array.from(article.querySelectorAll('.related a[href^="#"]'), link => link.hash.slice(1))
    );
    patterns.set(article.id, { title, related });
    group.append(new Option(title, article.id));
  }

  focus.append(group);
}

const overview = [
  'present-moment', 'detective-work', 'short-leash',
  'designing-in-the-run', 'tiny-experiment', 'baby-steps',
  'flowing-feedback', 'tight-loop', 'green-refuge',
];

function patternLink(id) {
  const link = document.createElement('a');
  link.href = '#' + id;
  link.textContent = patterns.get(id).title;
  return link;
}

function linksBetween(ids, center) {
  const shown = new Set(ids);
  const links = [];

  for (const from of shown) {
    for (const to of patterns.get(from).related) {
      if (!shown.has(to) || (center && from !== center && to !== center)) continue;

      const mutual = patterns.get(to).related.has(from);
      if (!mutual || from < to) links.push({ from, to, mutual });
    }
  }

  return links;
}

let visibleNodes = new Map();
let visibleLinks = [];

function drawLinks() {
  const origin = graph.getBoundingClientRect();

  function edgePoint(source, target) {
    const dx = (target.left + target.width / 2) - (source.left + source.width / 2);
    const dy = (target.top + target.height / 2) - (source.top + source.height / 2);
    const inset = 0.5 / Math.max(Math.abs(dx) / (source.width + 4), Math.abs(dy) / (source.height + 4));

    return {
      x: source.left + source.width / 2 + dx * inset - origin.left,
      y: source.top + source.height / 2 + dy * inset - origin.top,
    };
  }

  const bounds = new Map(Array.from(visibleNodes, ([id, node]) => [id, node.getBoundingClientRect()]));
  const segments = visibleLinks.map(({ from, to, mutual }) => {
    const source = bounds.get(from);
    const target = bounds.get(to);
    const path = document.createElementNS(svgNamespace, 'path');
    if (!focus.value && from === 'short-leash' && to === 'present-moment') {
      // Route above the first row so Detective Work does not cover the reference.
      const x1 = source.left + source.width / 2 - origin.left;
      const x2 = target.left + target.width / 2 - origin.left;
      const y1 = source.top - origin.top - 2;
      const y2 = target.top - origin.top - 2;
      path.setAttribute('d', `M ${x1} ${y1} V -8 Q ${x1} -12 ${x1 - 4} -12 H ${x2 + 4} Q ${x2} -12 ${x2} -8 V ${y2}`);
    } else {
      const start = edgePoint(source, target);
      const end = edgePoint(target, source);
      path.setAttribute('d', `M ${start.x} ${start.y} L ${end.x} ${end.y}`);
    }
    if (!mutual) {
      path.setAttribute('stroke-dasharray', '3 2');
      path.setAttribute('marker-end', 'url(#map-arrow)');
    }
    return path;
  });

  lines.replaceChildren(...segments);
}

function renderMap() {
  const center = focus.value;
  const neighbors = center
    ? Array.from(patterns.keys()).filter(id => id !== center && (
      patterns.get(center).related.has(id) || patterns.get(id).related.has(center)
    ))
    : [];
  const ids = center ? [center, ...neighbors] : overview;
  const rows = Math.max(1, Math.ceil(neighbors.length / 2));

  visibleNodes = new Map(ids.map((id, index) => {
    const link = patternLink(id);
    link.className = 'map-node';
    link.dataset.pattern = id;
    if (id === (center || 'tight-loop')) link.classList.add('map-node--focus');

    if (center) {
      link.style.gridColumn = index === 0 ? 2 : index <= rows ? 1 : 3;
      link.style.gridRow = index === 0 ? `1 / span ${rows}` : (index - 1) % rows + 1;
    }

    return [id, link];
  }));

  visibleLinks = linksBetween(ids, center);
  nodes.replaceChildren(...visibleNodes.values());
  example.hidden = Boolean(center);

  referenceList.replaceChildren(...visibleLinks.map(({ from, to, mutual }) => {
    const entry = document.createElement('li');
    entry.append(patternLink(from), mutual ? ' ↔ ' : ' → ', patternLink(to));
    return entry;
  }));
  drawLinks();
}

map.hidden = false;
renderMap();
focus.addEventListener('change', renderMap);
new ResizeObserver(drawLinks).observe(graph);
