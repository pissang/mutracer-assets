export async function kernel(observe, options = {}) {
  const m = options.module;
  const parts = [];
  function surface(
    mat,
    net,
    U = 48,
    V = 32,
    sign = 1,
    step = 0,
    form = null,
    bounds = null,
    guide = null
  ) {
    const h = m._controls() / 8;
    m.HEAPF64.set(net.flat(2), h);
    const skin = form === "crown" || form === "skinPoles";
    const code = (skin ? m._skin : m._create)(net.length, net[0].length);
    if (code < 0) throw Error(mat + " create " + code);
    // A skinned section and the generic tensor constructor use different
    // V knots. Use the section basis for both sides of a shared edge.
    if (skin) {
      const size = m._poleGrid();
      if (size >>> 16 !== net.length || (size & 65535) !== net[0].length)
        throw Error("section basis");
      m.HEAPF64.set(net.flat(2), m._result() / 8);
      if (m._updateNet() < 0) throw Error("section poles");
    }
    // Diagnostic only. Evaluate the natural domain before knot insertion,
    // boundary trimming or constructing the independent transition.
    let source;
    if (mat && options.edges) {
      const r = net.length,
        c = net[0].length;
      const u = Math.min(104, Math.max(12, 4 * (r - 1))),
        v = Math.min(104, Math.max(12, 4 * (c - 1)));
      const length = m._sample(u, v);
      if (length !== 6 * (u + 1) * (v + 1)) throw Error("source grid");
      const k = m._result() / 8;
      source = {
        r,
        c,
        p: Float32Array.from(net.flat(2)),
        skin,
        sign,
        columns: V + 1,
        u,
        v,
        data: Float32Array.from(m.HEAPF64.subarray(k, k + length)),
      };
    }
    const stages = form?.prior
      ? [form.prior, form]
      : form && !skin
      ? [form]
      : [];
    let rows = net.length,
      cols = net[0].length;
    for (const stage of stages) {
      const { u, v, shape } = stage;
      rows += u.length;
      cols += v.length;
      m.HEAPF64.set([...u, ...v], h);
      const count = m._refineNet(u.length, v.length);
      if (count !== rows * cols)
        throw Error("refine " + count + " expected " + rows * cols);
      const p = m._result() / 8;
      shape(m.HEAPF64.subarray(p, p + count * 3), rows, cols);
      const changed = m._updateNet();
      if (changed < 0) throw Error("update " + changed);
    }
    if (m._bindFace() < 0) throw Error("face");
    if (form?.border) {
      const { count, accept } = form.border;
      if (m._sample(count, 1) < 0) throw Error("boundary samples");
      const start = m._result() / 8;
      accept(m.HEAPF64.slice(start, start + 12 * (count + 1)));
    }
    let tangent;
    if (form === "crown" && mat === "key") {
      // Exact first transverse handle of the skinned section, before trim.
      const cols = m._poleGrid() & 65535;
      if (cols !== net[0].length) throw Error("skin basis");
      const at = m._result() / 8;
      tangent = net[0].map((p, j) =>
        p.map((v, k) => v - m.HEAPF64[at + 3 * (cols + j) + k])
      );
    }
    if (bounds) {
      if (guide?.crown) {
        let side;
        if (guide.outer) {
          if (m._sample(U, 1) < 0) throw Error("edge evaluation");
          const off = m._result() / 8;
          side = Array.from({ length: U + 1 }, (_, i) =>
            Array.from(m.HEAPF64.subarray(off + 12 * i + 6, off + 12 * i + 9))
          );
        }
        guide.crown(m._crownHeight, side);
      }
      if (guide?.edge) {
        if (m._sample(1, V) < 0) throw Error("edge evaluation");
        const k = m._result() / 8;
        guide.edge(
          Float64Array.from(
            { length: 3 * (V + 1) },
            (_, j) => m.HEAPF64[k + 6 * Math.floor(j / 3) + (j % 3)]
          )
        );
      }
      m.HEAPF64.set(bounds.flat(), h);
      const len = m._domain(
        U,
        V,
        bounds.length,
        sign,
        ...(form?.sampling ?? [0, 0, 1]),
        form?.band ?? 0
      );
      if (len <= 0) throw Error(mat + " domain " + len);
      const k = m._result() / 8,
        p = new Float32Array(len / 2),
        n = new Float32Array(len / 2);
      const q = m.HEAPF64;
      for (let j = 0; j < len; j += 6) {
        const a = k + j,
          b = j / 2;
        const factor = sign / Math.hypot(q[a + 3], q[a + 4], q[a + 5]);
        for (let c = 0; c < 3; c++) {
          p[b + c] = q[a + c];
          n[b + c] = factor * q[a + 3 + c];
        }
      }
      const i = new Uint32Array(
        q.buffer,
        m._indexData(),
        m._indexSize()
      ).slice();
      const part = { m: mat, p, n, i };
      if (options.edges && form?.band && mat === "rubber") {
        const offset = m._jointData() / 8;
        part.contact = q.slice(offset, offset + m._jointSize());
        const a = m._stripData() / 8;
        part.sweep = {
          iso: { p: p.slice(-193 * 11 * 3), r: 193, c: 11 },
          poles: {
            p: Float32Array.from(q.subarray(a, a + m._stripSize())),
            r: m._stripSize() / 18,
            c: 6,
          },
        };
      }
      if (options.edges)
        part.addr = new Uint32Array(
          q.buffer,
          m._addressData(),
          p.length / 3
        ).slice();
      if (options.edges)
        part.diag = new Uint8Array(
          q.buffer,
          m._diagonalData(),
          i.length / 3
        ).slice();
      if (tangent) part.leading = tangent;
      return emit(part, source);
    }
    const len = step ? m._triangulate(step) : m._sample(U, V);
    if (len <= 0) throw Error(mat + " tess " + len);
    const src = m.HEAPF64.subarray(m._result() / 8, m._result() / 8 + len);
    const p = [],
      n = [],
      i = [],
      map = new Map();
    for (let j = 0; j < len; j += 6) {
      const [x, y, z, a, b, c] = src.subarray(j, j + 6);
      if (step) {
        const key = x + "/" + y + "/" + z;
        if (map.has(key)) {
          i.push(map.get(key));
          continue;
        }
        map.set(key, p.length / 3);
        i.push(p.length / 3);
      }
      p.push(x, y, z);
      const l = sign / Math.hypot(a, b, c);
      n.push(l * a, l * b, l * c);
    }
    if (!step && mat)
      for (let a = 0; a < U; a++)
        for (let b = 0; b < V; b++) {
          const s = a * (V + 1) + b;
          i.push(s, s + V + 1, s + 1, s + 1, s + V + 1, s + V + 2);
        }
    if (sign < 0)
      for (let j = 0; j < i.length; j += 3) [i[j], i[j + 1]] = [i[j + 1], i[j]];
    if (!n.every(Number.isFinite)) throw Error(mat + " normal");
    const part = {
      m: mat,
      p: new Float32Array(p),
      n: new Float32Array(n),
      i: new Uint32Array(i),
    };
    if (options.edges) {
      part.diag = new Uint8Array(i.length / 3);
      if (!step)
        for (let j = 0; j < part.diag.length; j += 2) {
          part.diag[j] = sign < 0 ? 2 : 1;
          part.diag[j + 1] = 3;
        }
    }
    if (tangent) part.leading = tangent;
    return emit(part, source);
  }
  function emit(part, source) {
    if (source) part.source = source;
    if (part.m) observe?.(part);
    parts.push(part);
    return part;
  }
  return { surface, parts };
}
