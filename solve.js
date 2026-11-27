// Exact line identities include the terminating newline, when present.
function lines(text) {
  const out = [];
  let start = 0, end;
  while ((end = text.indexOf('\n', start)) !== -1) {
    out.push(text.slice(start, end + 1));
    start = end + 1;
  }
  if (start < text.length) out.push(text.slice(start));
  return out;
}

function intern(a, b) {
  const ids = new Map();
  const encode = (text) => {
    const out = new Int32Array(text.length);
    for (let i = 0; i < text.length; i++) {
      let id = ids.get(text[i]);
      if (id === undefined) { id = ids.size + 1; ids.set(text[i], id); }
      out[i] = id;
    }
    return out;
  };
  return [encode(a), encode(b)];
}

function append(runs, kind, count) {
  if (!count) return;
  const last = runs[runs.length - 1];
  if (last && last.kind === kind) last.count += count;
  else runs.push({ kind, count });
}

// Full forward trace: row d stores k=-d,-d+2,...,d, in that order.
// Coordinates count consumed lines; -1 denotes an unreachable state.
function search(a, b) {
  const n = a.length, m = b.length;
  let x = 0;
  while (x < n && x < m && a[x] === b[x]) x++;
  const trace = [Int32Array.of(x)];
  if (x === n && x === m) return x ? [{ kind: '=', count: x }] : [];
  for (let d = 1; d <= n + m; d++) {
    // About 400 MB of trace: restart with persistent path histories.
    if ((d + 1) * (d + 2) * 2 > 400_000_000) return pathSearch(a, b);
    const prev = trace[d - 1];
    const row = new Int32Array(d + 1);
    row.fill(-1);
    trace.push(row);
    for (let j = 0, k = -d; j <= d; j++, k += 2) {
      const r = j > 0 ? prev[j - 1] : -1;
      const s = j < d ? prev[j] : -1;
      const del = r >= 0 && r < n ? r + 1 : -1;
      const ins = s >= 0 && s - k - 1 < m ? s : -1;
      x = del >= ins ? del : ins;
      if (x < 0) continue;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      row[j] = x;
      if (x === n && y === m) return recover(trace, d, k, n, m);
    }
  }
  throw new Error('unreachable edit search');
}

function recover(trace, d, k, n, m) {
  const reverse = [];
  let x = n;
  for (; d > 0; d--) {
    const j = (k + d) / 2, prev = trace[d - 1];
    const r = j > 0 ? prev[j - 1] : -1;
    const s = j < d ? prev[j] : -1;
    const del = r >= 0 && r < n ? r + 1 : -1;
    const ins = s >= 0 && s - k - 1 < m ? s : -1;
    const deletion = del >= ins;
    const start = deletion ? del : ins;
    append(reverse, '=', x - start);
    append(reverse, deletion ? '-' : '+', 1);
    x = deletion ? r : s;
    k += deletion ? -1 : 1;
  }
  append(reverse, '=', x);
  return reverse.reverse();
}

// Memory fallback uses the identical recurrence, with immutable run nodes.
function pathSearch(a, b) {
  const n = a.length, m = b.length;
  let x = 0;
  while (x < n && x < m && a[x] === b[x]) x++;
  let prev = [{ x, node: x ? { kind: '=', count: x } : undefined }];
  const extend = (node, kind, count) => node?.kind === kind
    ? { kind, count: node.count + count, prev: node.prev }
    : { kind, count, prev: node };
  for (let d = 1; d <= n + m; d++) {
    const row = new Array(d + 1);
    for (let j = 0, k = -d; j <= d; j++, k += 2) {
      const r = prev[j - 1], s = prev[j];
      const del = r && r.x < n ? r.x + 1 : -1;
      const ins = s && s.x - k - 1 < m ? s.x : -1;
      x = Math.max(del, ins);
      if (x < 0) continue;
      const deletion = del >= ins;
      let node = extend((deletion ? r : s).node, deletion ? '-' : '+', 1);
      const start = x;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      if (x > start) node = extend(node, '=', x - start);
      if (x === n && y === m) {
        const runs = [];
        for (; node; node = node.prev) runs.push({ kind: node.kind, count: node.count });
        return runs.reverse();
      }
      row[j] = { x, node };
    }
    prev = row;
  }
  throw new Error('unreachable edit search');
}

export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  const a = lines(input.old), b = lines(input.new);
  const [ai, bi] = intern(a, b);
  const n = a.length, m = b.length;
  let prefix = 0, suffix = 0;
  while (prefix < n && prefix < m && ai[prefix] === bi[prefix]) prefix++;
  while (suffix < n - prefix && suffix < m - prefix && ai[n - suffix - 1] === bi[m - suffix - 1]) suffix++;
  const runs = [];
  append(runs, '=', prefix);
  for (const r of search(ai.subarray(prefix, n - suffix), bi.subarray(prefix, m - suffix))) append(runs, r.kind, r.count);
  append(runs, '=', suffix);
  return patch(a, b, runs);
}

function patch(a, b, runs) {
  const changes = [];
  let o = 0, p = 0, deleted = 0, inserted = 0;
  for (const { kind, count } of runs) {
    if (kind === '=') { o += count; p += count; continue; }
    let c = changes[changes.length - 1];
    if (!c || c.o + c.d !== o || c.p + c.i !== p) {
      c = { o, p, d: 0, i: 0 };
      changes.push(c);
    }
    if (kind === '-') { c.d += count; o += count; deleted += count; }
    else { c.i += count; p += count; inserted += count; }
  }
  const hunks = [];
  for (const c of changes) {
    const h = hunks[hunks.length - 1];
    const last = h && h[h.length - 1];
    if (last && c.o - last.o - last.d <= 6) h.push(c);
    else hunks.push([c]);
  }
  const out = [`makefun-diff/1 old=${a.length} new=${b.length} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  const emit = (op, line) => out.push(op, line, line.endsWith('\n') ? '' : '\n%\n');
  for (const h of hunks) {
    const first = h[0], last = h[h.length - 1];
    const os = Math.max(0, first.o - 3);
    const ns = first.p - (first.o - os);
    const after = Math.min(3, a.length - last.o - last.d);
    const oe = last.o + last.d + after, ne = last.p + last.i + after;
    out.push(`@ ${os + 1} ${oe - os} ${ns + 1} ${ne - ns}\n`);
    let at = os;
    for (const c of h) {
      for (; at < c.o; at++) emit('=', a[at]);
      for (let i = 0; i < c.d; i++) emit('-', a[c.o + i]);
      for (let i = 0; i < c.i; i++) emit('+', b[c.p + i]);
      at = c.o + c.d;
    }
    for (; at < oe; at++) emit('=', a[at]);
  }
  return out.join('');
}
