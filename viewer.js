const CHUNK = 300;
const $ = (id) => document.getElementById(id);
const scroll = $("scroll");
const table = $("table");
const thead = table.tHead;
const tbody = table.tBodies[0];

let header = [];
let rows = [];
let view = []; // indices into rows, after filter + sort
let rendered = 0;
let sortCol = -1;
let sortDir = 1;

function detectDelimiter(text) {
  const candidates = [",", ";", "\t", "|"];
  const counts = [0, 0, 0, 0];
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') inQ = !inQ;
    else if (!inQ) {
      if (c === "\n") break;
      const k = candidates.indexOf(c);
      if (k >= 0) counts[k]++;
    }
  }
  return candidates[counts.indexOf(Math.max(...counts))];
}

function parseCSV(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const d = detectDelimiter(text);
  const out = [];
  let row = [];
  let field = "";
  let inQ = false;
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQ = false;
      } else field += c;
      i++;
    } else if (c === '"' && field === "") {
      inQ = true; i++;
    } else if (c === d) {
      row.push(field); field = ""; i++;
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); out.push(row);
      row = []; field = ""; i++;
    } else {
      // fast path: copy the run up to the next special char
      let j = i + 1;
      while (j < n) {
        const cj = text[j];
        if (cj === d || cj === "\n" || cj === "\r") break;
        j++;
      }
      field += text.slice(i, j);
      i = j;
    }
  }
  if (field !== "" || row.length) { row.push(field); out.push(row); }
  return out;
}

const isNum = (s) => s !== "" && !isNaN(s);

function renderHead() {
  const tr = document.createElement("tr");
  const corner = document.createElement("th");
  corner.className = "n";
  corner.textContent = "#";
  tr.append(corner);
  header.forEach((h, i) => {
    const th = document.createElement("th");
    th.textContent = h;
    th.title = h;
    th.dataset.col = i;
    if (i === sortCol) th.dataset.dir = sortDir;
    tr.append(th);
  });
  thead.replaceChildren(tr);
}

function renderMore() {
  const end = Math.min(rendered + CHUNK, view.length);
  const frag = document.createDocumentFragment();
  for (; rendered < end; rendered++) {
    const idx = view[rendered];
    const cells = rows[idx];
    const tr = document.createElement("tr");
    const num = document.createElement("td");
    num.className = "n";
    num.textContent = idx + 1;
    tr.append(num);
    for (let c = 0; c < header.length; c++) {
      const td = document.createElement("td");
      const v = cells[c] ?? "";
      td.textContent = v;
      if (isNum(v)) td.className = "num";
      else if (v.length > 40) td.title = v;
      tr.append(td);
    }
    frag.append(tr);
  }
  tbody.append(frag);
}

function fill() {
  while (
    rendered < view.length &&
    scroll.scrollTop + scroll.clientHeight > scroll.scrollHeight - 800
  ) renderMore();
}

function refresh() {
  const q = $("filter").value.trim().toLowerCase();
  view = [];
  for (let i = 0; i < rows.length; i++) {
    if (!q || rows[i].some((v) => v.toLowerCase().includes(q))) view.push(i);
  }
  if (sortCol >= 0) {
    const c = sortCol;
    view.sort((a, b) => {
      const x = rows[a][c] ?? "";
      const y = rows[b][c] ?? "";
      const r = isNum(x) && isNum(y) ? x - y : x.localeCompare(y);
      return (r || a - b) * sortDir;
    });
  }
  rendered = 0;
  tbody.replaceChildren();
  scroll.scrollTop = 0;
  $("stats").textContent =
    (view.length === rows.length
      ? `${rows.length.toLocaleString()} rows`
      : `${view.length.toLocaleString()} / ${rows.length.toLocaleString()} rows`) +
    ` × ${header.length} cols`;
  renderHead();
  fill();
}

async function load(file) {
  const data = parseCSV(await file.text());
  if (!data.length) {
    $("stats").textContent = "empty file";
    return;
  }
  header = data[0];
  rows = data.slice(1);
  const width = rows.reduce((m, r) => Math.max(m, r.length), header.length);
  while (header.length < width) header.push(`col${header.length + 1}`);
  sortCol = -1;
  sortDir = 1;
  $("filter").value = "";
  $("filter").hidden = false;
  $("empty").hidden = true;
  table.hidden = false;
  $("name").textContent = file.name;
  document.title = file.name;
  refresh();
}

thead.addEventListener("click", (e) => {
  const th = e.target.closest("th[data-col]");
  if (!th) return;
  const col = +th.dataset.col;
  // cycle: asc -> desc -> original order
  if (sortCol !== col) { sortCol = col; sortDir = 1; }
  else if (sortDir === 1) sortDir = -1;
  else { sortCol = -1; sortDir = 1; }
  refresh();
});

scroll.addEventListener("scroll", fill, { passive: true });
window.addEventListener("resize", fill);

let timer;
$("filter").addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(refresh, 150);
});

const THEMES = { light: "Light", grey: "Grey", dark: "Black" };
function setTheme(t) {
  if (!THEMES[t]) t = "grey";
  document.documentElement.dataset.theme = t;
  $("theme").textContent = `Theme: ${THEMES[t]}`;
}
setTheme(
  localStorage.theme ??
    (matchMedia("(prefers-color-scheme: dark)").matches ? "grey" : "light")
);
$("theme").addEventListener("click", () => {
  const keys = Object.keys(THEMES);
  const cur = document.documentElement.dataset.theme;
  const t = keys[(keys.indexOf(cur) + 1) % keys.length];
  localStorage.theme = t;
  setTheme(t);
});

$("open").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", (e) => {
  if (e.target.files[0]) load(e.target.files[0]);
  e.target.value = "";
});

// Without preventDefault on dragover/drop the browser navigates to the file instead
let depth = 0;
window.addEventListener("dragenter", (e) => {
  e.preventDefault();
  depth++;
  document.body.classList.add("dragging");
});
window.addEventListener("dragleave", () => {
  if (--depth <= 0) { depth = 0; document.body.classList.remove("dragging"); }
});
window.addEventListener("dragover", (e) => {
  e.preventDefault();
  e.dataTransfer.dropEffect = "copy";
});
window.addEventListener("drop", (e) => {
  e.preventDefault();
  depth = 0;
  document.body.classList.remove("dragging");
  const file = e.dataTransfer.files[0];
  if (file) load(file);
});
