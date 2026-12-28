// Bouquet modeller for greeting cards (admin only). Runs as a Web Worker: receives a "recipe"
// (flower types, colours, positions), builds a new 3D bouquet petal by petal and returns it as
// separate image layers, so the card page can assemble it flower by flower.
// Input is validated in lib/bouquet.ts (tidy) before it is posted here. No network access.

// ตัวจัดช่อ: รับ "สูตรช่อ" (ชนิดดอก สี ตำแหน่ง) แล้วสร้างช่อสามมิติใหม่ทีละกลีบ คืนเป็นภาพแยกชั้น
// ทำงานใน Web Worker จึงไม่ทำให้หน้าเว็บค้าง
{
  const NX = 1080, NY = 1600, N = NX * NY, CW = 1, CH = 1.2, SM = 800;
  const TAU = Math.PI * 2, { sin, cos, sqrt, abs, max, min, PI, exp, floor } = Math;
  const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x, mix = (a, b, k) => a + (b - a) * k;
  const ss = (a, b, x) => { x = c01((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const rngOf = s => () => { s = (s + 0x6D2B79F5) | 0; let r = Math.imul(s ^ (s >>> 15), 1 | s); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  const mx3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

  const f32 = n => new Float32Array(n), zb = f32(N), gx = f32(N), gy = f32(N), gz = f32(N), ar = f32(N), ag = f32(N), ab = f32(N), tr = f32(N), sm = f32(SM * SM);
  const MAXV = 4096, wp = f32(MAXV * 3), nn = f32(MAXV * 3), sx = f32(MAXV), sy = f32(MAXV), iz = f32(MAXV), lx = f32(MAXV), ly = f32(MAXV), lz = f32(MAXV);
  const L = norm([-.62, .72, .58]), LU = norm(cross([0, 1, 0], L)), LV = cross(L, LU), LS = SM / 6.4;
  const DIST = 9.5, F = 3423, cy0 = 1.03, YAW = -.05, CY = cos(YAW), SY = sin(YAW);
  let bx0, bx1, by0, by1, vis = true, cast = true;

  let pieces = [], dots = [];
  const grid = (nu, nv, pos, col, g, trans) => {
    const home = f32(nu * nv * 3), cl = f32(nu * nv * 3);
    for (let j = 0, i = 0; j < nv; j++) for (let k = 0; k < nu; k++, i += 3) { const u = k / (nu - 1) * 2 - 1, v = j / (nv - 1); home.set(pos(u, v), i); cl.set(col(u, v), i); }
    return { nu, nv, home, cl, g, trans };
  };
  const project = n => {
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const x = wp[j], y = wp[j + 1], z = wp[j + 2], w = 1 / (DIST - z);
      iz[i] = w; sx[i] = NX / 2 + x * F * w / CW; sy[i] = NY / 2 - (y - cy0) * F * w / CH;
      lx[i] = SM / 2 + (x * LU[0] + (y - 1) * LU[1] + z * LU[2]) * LS; ly[i] = SM / 2 + (x * LV[0] + (y - 1) * LV[1] + z * LV[2]) * LS; lz[i] = x * L[0] + (y - 1) * L[1] + z * L[2];
    }
  };
  const normals = (nu, nv) => {
    for (let j = 0, i = 0; j < nv; j++) for (let k = 0; k < nu; k++, i++) {
      const a = (k > 0 ? i - 1 : i) * 3, b = (k < nu - 1 ? i + 1 : i) * 3, c = (j > 0 ? i - nu : i) * 3, d = (j < nv - 1 ? i + nu : i) * 3;
      const ux = wp[b] - wp[a], uy = wp[b + 1] - wp[a + 1], uz = wp[b + 2] - wp[a + 2], vx = wp[d] - wp[c], vy = wp[d + 1] - wp[c + 1], vz = wp[d + 2] - wp[c + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = 1 / (sqrt(x * x + y * y + z * z) + 1e-9);
      nn[i * 3] = x * l; nn[i * 3 + 1] = y * l; nn[i * 3 + 2] = z * l;
    }
  };
  const tri = (a, b, c, cl, trans) => {
    const x0 = sx[a], y0 = sy[a], x1 = sx[b], y1 = sy[b], x2 = sx[c], y2 = sy[c], D = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (abs(D) < 1e-6) return;
    const X0 = max(0, Math.ceil(min(x0, x1, x2) - .5)), X1 = min(NX - 1, floor(max(x0, x1, x2) - .5)), Y0 = max(0, Math.ceil(min(y0, y1, y2) - .5)), Y1 = min(NY - 1, floor(max(y0, y1, y2) - .5)), q = 1 / D;
    const A = a * 3, B = b * 3, C = c * 3;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const px = x + .5, py = y + .5, w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) * q, w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) * q, w0 = 1 - w1 - w2;
      if (w0 < -.001 || w1 < -.001 || w2 < -.001) continue;
      const i = y * NX + x, z = w0 * iz[a] + w1 * iz[b] + w2 * iz[c];
      if (z <= zb[i]) continue;
      zb[i] = z; tr[i] = trans; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
      gx[i] = w0 * nn[A] + w1 * nn[B] + w2 * nn[C]; gy[i] = w0 * nn[A + 1] + w1 * nn[B + 1] + w2 * nn[C + 1]; gz[i] = w0 * nn[A + 2] + w1 * nn[B + 2] + w2 * nn[C + 2];
      ar[i] = w0 * cl[A] + w1 * cl[B] + w2 * cl[C]; ag[i] = w0 * cl[A + 1] + w1 * cl[B + 1] + w2 * cl[C + 1]; ab[i] = w0 * cl[A + 2] + w1 * cl[B + 2] + w2 * cl[C + 2];
    }
  };
  const triS = (a, b, c) => {   // the same triangle seen from the light
    const x0 = lx[a], y0 = ly[a], x1 = lx[b], y1 = ly[b], x2 = lx[c], y2 = ly[c], D = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (abs(D) < 1e-6) return;
    const X0 = max(0, Math.ceil(min(x0, x1, x2) - .5)), X1 = min(SM - 1, floor(max(x0, x1, x2) - .5)), Y0 = max(0, Math.ceil(min(y0, y1, y2) - .5)), Y1 = min(SM - 1, floor(max(y0, y1, y2) - .5)), q = 1 / D;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const px = x + .5, py = y + .5, w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) * q, w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) * q, w0 = 1 - w1 - w2;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const i = y * SM + x, z = w0 * lz[a] + w1 * lz[b] + w2 * lz[c]; if (z > sm[i]) sm[i] = z;
    }
  };
  const drawGrid = (nu, nv, cl, trans) => {
    project(nu * nv); normals(nu, nv);
    for (let j = 0; j < nv - 1; j++) for (let k = 0; k < nu - 1; k++) {
      const i = j * nu + k;
      if (vis) { tri(i, i + 1, i + nu, cl, trans); tri(i + 1, i + nu + 1, i + nu, cl, trans); }
      if (cast) { triS(i, i + 1, i + nu); triS(i + 1, i + nu + 1, i + nu); }
    }
  };


  // Wrapping shape (recipe.shape), as weights of three profiles:
  //   mid   = half pointed cone + half round (the usual bouquet; the full cone is no longer offered)
  //   tall  = wide fan whose rounded back paper stands above a compact bed of flowers
  //   round = round collar around a low dome of flowers
  // RND = how "round" the paper is (softer ruffles, lower edge). PS = extra width so the flowers fit.
  let WC = .5, WR = .5, WT = 0, RND = .5, PS = 1;
  const W = (c, r, t) => WC * c + WR * r + WT * t;
  const RIM = a => W(.46 + 1.78 * ss(.10, 1.7, abs(a)), .8 + .9 * ss(.35, 1.6, abs(a)), .78 + 1.6 * ss(.3, 2.3, abs(a)));
  const RAD0 = y => y < 0 ? .19 + .27 * ss(0, .8, -y) + .04 * -y : W(.19 + .475 * y ** .95, .19 + .82 * (1 - exp(-2.2 * y)), .19 + .95 * (1 - exp(-1.6 * y)));
  const RAD = y => y < 0 ? RAD0(y) : .19 + (RAD0(y) - .19) * PS;
  const frame = A => { const X = norm(cross([0, .1, 1], A)); return [X, cross(X, A)]; };

  // ---------- สูตรช่อ -> ชิ้นส่วน ----------
  function build(rec) {
    pieces = []; dots = [];
    const shape = rec.shape === 'tall' || rec.shape === 'round' ? rec.shape : 'mid';
    WC = shape === 'mid' ? .5 : 0; WR = shape === 'mid' ? .5 : shape === 'round' ? 1 : 0; WT = shape === 'tall' ? 1 : 0; RND = WR; PS = 1;
    const r = rngOf(rec.seed || 23), S = (a, b) => a + (b - a) * r(), tone = (a, b, k) => mx3(a, b, c01(k));
    const W1 = [1, 1, 1], C = { leaf: tone(rgb(rec.leaf), [0, 0, 0], .45), stem: tone(rgb(rec.leaf), [.6, .75, .2], .30), pale: rgb('#fbe6c6'), white: rgb('#fff6f1'), gold: rgb('#e8b04e'), sage: tone(rgb(rec.leaf), [.75, .85, .75], .5) };
    const paperC = rgb(rec.paper), paper2 = rgb(rec.paper2), rib = rgb(rec.ribbon); C.rose = tone(rib, [0, 0, 0], .12); C.blush = tone(rib, W1, .26);
    const add = (g, nu, nv, pos, col, trans = .68) => pieces.push(grid(nu, nv, pos, col, g, trans));
    const dot = (g, at, rr, c) => dots.push({ g, at, r: rr, c });
    const tube = (g, a, b, bend, w, c) => add(g, 9, 26, (u, v) => { const m = [mix(a[0], b[0], .45) + bend[0], mix(a[1], b[1], .55) + bend[1], mix(a[2], b[2], .45) + bend[2]], q = u * PI, R = w * (1 - .35 * v); return [0, 1, 2].map(i => (1 - v) ** 2 * a[i] + 2 * v * (1 - v) * m[i] + v * v * b[i] + (i === 0 ? cos(q) * R : i === 2 ? sin(q) * R : 0)); }, () => c, .1);
    const stem = (g, c, A) => tube(g, [c[0] * .06, -.1, c[2] * .06], [0, 1, 2].map(i => c[i] - A[i] * .22), [0, 0, 0], .034, tone(C.leaf, C.stem, .55));
    // a petal that rises from the flower's heart and opens outward
    const petal = (g, c, A, R, ang, wide, reach, high, curl, ruf, colr) => {
      const [X, Z] = frame(A), ph = S(0, 6);
      add(g, 15, 15, (u, v) => {
        const s = v, half = wide * sin(PI * (.10 + .74 * s ** .8)) ** .55 * (1 - .10 * s ** 8), a = ang + u * half;
        const rad = R * (.05 + reach * sin(min(1, s * 1.08) * PI / 2) ** .85 + curl * s ** 4 - .05 * u * u * s + ruf * .35 * sin(u * 6 + ph) * s ** 3);
        const y = R * (high * s ** (1 + reach * .5) - curl * .55 * s ** 5 - .10 * u * u * s * (1 - curl) - .10 * u ** 4 * s + ruf * sin(u * 7.5 + ph) * s ** 2.5);
        return [0, 1, 2].map(i => c[i] + X[i] * cos(a) * rad + Z[i] * sin(a) * rad + A[i] * y);
      }, (u, v) => { const e = ss(.72, 1, v) * .55 + ss(.7, 1, abs(u)) * .3 * v; return colr(u, v, e, ph); });
    };
    // rose: twenty-four petals on the golden angle, tight in the heart and open outside
    const rose = (id, c, ax, R, inn, body, lip) => {
      const A = norm(ax), b = [0, 1, 2].map(i => c[i] - A[i] * R * .45); stem(id + '-s', c, A);
      for (let i = 23; i >= 0; i--) {
        const k = i / 23, L = k > .62 ? 'a' : k > .28 ? 'b' : 'c';
        petal(id + '-' + L, b, A, R, i * 2.39996 + S(-.12, .12), mix(1.5, .82, k ** .6), .10 + .74 * k ** 1.05, 1.08 - .60 * k ** 1.5, .02 + .22 * k ** 2, .012 + .02 * k,
          (u, v, e, ph) => tone(tone(inn, body, .15 + .55 * k + .45 * v), lip, e * (.55 + .5 * k) + .05 * sin(u * 13 + ph)));
      }
      
    };
    // the large open flower in the middle
    const open = (id, c, ax, R, inn, body, lip) => {
      const A = norm(ax), b = [0, 1, 2].map(i => c[i] - A[i] * R * .22), [X, Z] = frame(A); stem(id + '-s', c, A);
      const ring = (L, n, t0, w, reach, high, curl, d) => { for (let i = 0; i < n; i++) petal(id + '-' + L, b, A, R * S(.95, 1.05), t0 + i / n * TAU + S(-.08, .08), w, reach, high, curl, .045, (u, v, e, ph) => { const vein = .5 + .5 * sin(u * 15 + ph + sin(v * 5)); return tone(tone(inn, body, ss(.02, .62 + d, v) + .10 * vein), lip, e * .9 + .22 * ss(.35, .9, v) * vein); }); };
      ring('a', 6, .2, .74, .98, .26, .12, 0); ring('a', 5, .75, .70, .80, .42, .10, .05);
      ring('b', 6, .1, .66, .58, .56, .06, .12); ring('c', 5, .5, .68, .36, .58, .02, .2);
      for (let i = 0; i < 46; i++) { const q = i * 2.39996, d = .19 * R * sqrt(i / 46), h = R * (.42 + .16 * (1 - i / 46) + S(-.03, .03)); dot(id + '-c', [0, 1, 2].map(k => b[k] + X[k] * cos(q) * d + Z[k] * sin(q) * d + A[k] * h), S(.013, .022), tone(C.gold, C.pale, S(0, .8))); }
      
    };
    // hydrangea: a ball of small four-petalled florets
    const hydra = (id, c, ax, R, ca, cb) => {
      stem(id + '-s', c, norm(ax)); const n = 92;
      for (let i = 0; i < n; i++) {
        const y = 1 - 2 * (i + .5) / n, q = i * 2.39996, m = sqrt(1 - y * y), A = norm([cos(q) * m + S(-.12, .12), y + S(-.12, .12), sin(q) * m + S(-.12, .12)]); if (A[2] < -.35) continue;
        const [X, Z] = frame(A), RR = R * S(.90, 1.06), t0 = S(0, 2), k = S(0, 1), L = 'abc'[(i * 7) % 3], w = R * S(.21, .26), base = tone(ca, cb, k), bt = [0, 1, 2].map(j => c[j] + A[j] * RR * (j === 1 ? .9 : 1));
        for (let p = 0; p < 4; p++) { const a = t0 + p * PI / 2; add(id + '-' + L, 7, 7, (u, v) => { const l = w * v, s = w * .52 * u * sin(PI * (.12 + .74 * v)) ** .6, h = w * (.16 * v - .22 * v * v * u * u + .10 * (1 - v)); return [0, 1, 2].map(j => bt[j] + X[j] * (cos(a) * l - sin(a) * s) + Z[j] * (sin(a) * l + cos(a) * s) + A[j] * h); }, (u, v) => tone(tone(base, ca, .35 * (1 - v)), C.white, .10 + .42 * ss(.55, 1, v) + .1 * abs(u)), .45); }
        dot(id + '-' + L, [0, 1, 2].map(j => bt[j] + A[j] * w * .2), w * .10, tone(C.pale, ca, .2));
      }
      
    };
    const leafAt = (g, a, d, len, wd, up, c1, c2) => {   // a leaf blade from a, along d, arching
      const D = norm(d), N0 = norm(cross(D, up)), U = cross(N0, D), ph = S(0, 6);
      add(g, 13, 26, (u, v) => { const w = wd * sin(PI * min(1, .04 + v * .96)) ** .8, l = len * v, h = -len * .30 * v * v + abs(u) * w * .35 + .012 * sin(v * 16 + u * 3 + ph) * abs(u); return [0, 1, 2].map(i => a[i] + D[i] * l + N0[i] * u * w + U[i] * h); }, (u, v) => tone(tone(c1, c2, .25 + .5 * v + .12 * sin(v * 34 - abs(u) * 7)), C.pale, .34 * exp(-abs(u) * 16) + .10 * ss(.85, 1, abs(u))), .3);
    };
    const euca = (g, a, b, bend, n, sz) => { tube(g, a, b, bend, .014, tone(C.leaf, C.sage, .5)); const at = v => { const m = [mix(a[0], b[0], .45) + bend[0], mix(a[1], b[1], .55) + bend[1], mix(a[2], b[2], .45) + bend[2]]; return [0, 1, 2].map(i => (1 - v) ** 2 * a[i] + 2 * v * (1 - v) * m[i] + v * v * b[i]); };
      for (let i = 0; i < n; i++) { const v = .42 + .58 * i / (n - 1), p = at(v), q = at(min(1, v + .02)), d = norm([q[0] - p[0] + 1e-4, q[1] - p[1] + 1e-3, q[2] - p[2]]), s = i % 2 ? 1 : -1; leafAt(g, p, [d[0] * .5 + s * .9, d[1] * .6 + S(-.1, .3), d[2] * .5 + S(.1, .6)], sz * S(.85, 1.15) * (1.15 - .4 * v), sz * .36, [0, .5, 1], tone(C.leaf, C.sage, .45), C.sage); } };
    const lav = (g, a, b, bend, cA, cB) => { tube(g, a, b, bend, .012, tone(C.leaf, C.stem, .5)); const m = [mix(a[0], b[0], .45) + bend[0], mix(a[1], b[1], .55) + bend[1], mix(a[2], b[2], .45) + bend[2]]; for (let i = 0; i < 84; i++) { const v = .76 + .27 * (i / 84), q = i * 2.39996, w = .052 * sin(PI * min(1, .15 + (i / 84) * .8)) + .006, p = [0, 1, 2].map(k => (1 - v) ** 2 * a[k] + 2 * v * (1 - v) * m[k] + v * v * b[k]); dot(g, [p[0] + cos(q) * w, p[1] + S(-.012, .012), p[2] + sin(q) * w], S(.013, .025), tone(cA, cB, S(0, 1))); } };


    // ดอกกลม เช่น หงอนไก่ เบญจมาศกลม: ตุ่มเล็กๆ เต็มลูก
    const pompom = (id, c, ax, R, inn, body, lip) => { stem(id + '-s', c, norm(ax)); for (let i = 0; i < 900; i++) { const y = 1 - 2 * (i + .5) / 900, q = i * 2.39996, m = sqrt(1 - y * y), A = [cos(q) * m, y, sin(q) * m]; if (A[2] < -.3) continue; const k = R * S(.84, 1.02), b = .5 + .5 * sin(A[0] * 7 + sin(A[1] * 8)); dot(id + '-' + 'abc'[i % 3], [c[0] + A[0] * k, c[1] + A[1] * k * .88, c[2] + A[2] * k], R * S(.040, .075), tone(tone(inn, body, .35 + .5 * b + S(-.1, .2)), lip, S(0, .45) * S(0, 1))); } };
    // ดอกกลีบเรียว เช่น เดซี่ เยอบีร่า ทานตะวัน
    const daisy = (id, c, ax, R, inn, body, lip, heart) => {
      const A = norm(ax), b = [0, 1, 2].map(i => c[i] - A[i] * R * .1), [X, Z] = frame(A); stem(id + '-s', c, A);
      const ring = (l, n, t0, reach, high) => { for (let i = 0; i < n; i++) petal(id + '-' + l, b, A, R * S(.93, 1.04), t0 + i / n * TAU + S(-.05, .05), 2.1 / n, reach, high, .05, .012, (u, v, e, ph) => tone(tone(inn, body, ss(0, .45, v) + .12 * sin(u * 9 + ph)), lip, .7 * e)); };
      ring('a', 17, 0, .96, .10); ring('b', 15, .2, .80, .20);
      for (let i = 0; i < 150; i++) { const q = i * 2.39996, d = .30 * R * sqrt(i / 150); dot(id + '-c', [0, 1, 2].map(k => b[k] + X[k] * cos(q) * d + Z[k] * sin(q) * d + A[k] * R * (.20 - .5 * (d / R) ** 2)), R * S(.028, .042), tone(heart, C.gold, S(0, .5))); }
    };
    // ลิลลี่: กลีบแหลมใหญ่ 6 กลีบ
    const lily = (id, c, ax, R, inn, body, lip) => {
      const A = norm(ax), b = [0, 1, 2].map(i => c[i] - A[i] * R * .3), [X, Z] = frame(A); stem(id + '-s', c, A);
      for (let i = 0; i < 6; i++) { const a0 = i / 6 * TAU + .3, o = i % 2, ph = S(0, 6), RR = R * 1.12;
        add(id + '-' + (o ? 'b' : 'a'), 15, 20, (u, v) => { const half = (o ? .50 : .42) * sin(PI * min(1, .10 + .90 * v)) ** .75, rad = RR * (.06 + .94 * sin(v * PI / 2) ** 1.1), a = a0 + u * half * .9, y = RR * (.62 * v ** .8 - .42 * v ** 4 - .10 * u * u + .03 * sin(u * 5 + ph) * v * v); return [0, 1, 2].map(k => b[k] + X[k] * cos(a) * rad + Z[k] * sin(a) * rad + A[k] * y); }, (u, v) => tone(tone(inn, body, ss(0, .4, v)), lip, .55 * ss(.4, 1, abs(u)) + .5 * exp(-abs(u) * 9) * (1 - v))); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, d = R * .2, e = [0, 1, 2].map(k => b[k] + X[k] * cos(a) * d + Z[k] * sin(a) * d + A[k] * R * .72); tube(id + '-c', b, e, [0, 0, 0], .008, C.pale); for (let q = 0; q < 5; q++) dot(id + '-c', [e[0] + S(-.012, .012), e[1] + S(-.012, .012), e[2] + S(0, .01)], .017, rgb('#a8521f')); }
    };
    const tulip = (id, c, ax, R, inn, body, lip) => {
      const A = norm([ax[0] * .7, ax[1] + .9, ax[2] * .55]), b = [0, 1, 2].map(i => c[i] - A[i] * R * .95), [X, Z] = frame(A); stem(id + '-s', c, A);
      for (let p = 0; p < 6; p++) { const o = p % 2, a0 = p / 6 * TAU + S(-.06, .06), w = S(0, 6);
        add(id + '-' + (o ? 'c' : p % 4 ? 'b' : 'a'), 18, 20, (u, s) => { const pr = .1 + .62 * sin(PI * min(1, s * .6 + .02)) ** .72 - .26 * s ** 3.2, half = 1.02 * sin(PI * (.10 + .90 * s ** 1.05)) ** .5, a = a0 + u * half, rad = R * (pr * (o ? 1.1 : .92) + .05 * (1 - u * u)), y = R * 2 * s * (1 - .15 * u * u * s); return [0, 1, 2].map(k => b[k] + X[k] * cos(a) * rad + Z[k] * sin(a) * rad + A[k] * y); }, (u, v) => tone(tone(tone(inn, body, ss(.05, .8, v) + .15 * sin(u * 16 + w)), lip, .5 * ss(.6, 1, abs(u)) + .5 * ss(.8, 1, v)), C.pale, .7 * (1 - ss(0, .16, v)))); }
    };

    // ตำแหน่งในรูป -> ตำแหน่งในช่อ แล้วดันดอกที่ซ้อนกันออกจากกัน
    // round bouquets: flowers sit lower and closer together, as a dome just above the paper edge
    const low = y => W(y, 1.14 + (y - .86) * .42, 1.1 + (y - .86) * .52), TOP = W(2.45, 1.78, 1.98), MID = W(1.62, 1.36, 1.45);
    const fl = rec.flowers.map((f, i) => { const y = low(min(2.42, max(.86, 2.62 - 3.45 * f.y))); return { ...f, id: 'f' + i, x: (f.x - .5) * 2.2, y, R: min(.46, max(.19, f.size * 1.16)) }; });
    const room = fl.reduce((a, f) => a + PI * f.R * f.R, 0), k = min(1.35, max(.72, sqrt(2.9 / room))); for (const f of fl) f.R = min(.46, max(.17, f.R * k));
    // กันล้น: ทั้งดอก (รวมขอบกลีบ) ต้องอยู่ในแนวปากกระดาษที่ความสูงนั้น
    const inside = f => { const g = { pompom: 1.06, hydrangea: 1.14, daisy: 1.08, lily: 1.14, peony: 1.05 }[f.type] || 1, low = f.y - f.R * .55; return max(0, RAD(max(.1, low)) - f.R * g * (.88 + .17 * c01((1.45 - f.y) / .5))); };
    for (let t = 0; t < 160; t++) {
      for (const a of fl) for (const b of fl) if (a !== b) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, want = (a.R + b.R) * .80; if (d < want) { const p = (want - d) * .22 / d; a.x -= dx * p; a.y -= dy * p; b.x += dx * p; b.y += dy * p; } }
      for (const f of fl) { f.y = min(TOP, max(.62 + f.R * .6, f.y)); const lim = inside(f); f.x = min(lim, max(-lim, f.x)); f.y += (MID - f.y) * .003; }
    }
    const heads = [];
    // ชดเชยเงา: เร่งความสดและความสว่างของกลีบเล็กน้อย
    const vivid = c => { const m = max(...c), l = .3 * c[0] + .59 * c[1] + .11 * c[2], g = m < .02 ? 1 : min(1.5, max(1, .92 / m) ** .6); return c.map(v => min(1, max(0, (l + (v - l) * 1.22) * g))); };
    for (const f of fl) {
      const z = max(.12, mix(.84, .14, c01((f.y - .85) / 1.6)) * (1 - .38 * f.x * f.x)), c = [f.x, f.y, z], ax = [f.x * .62, (f.y - 1.25) * .42, .92], base = vivid(rgb(f.color)), heart = vivid(rgb(f.center));
      const lum = .3 * base[0] + .59 * base[1] + .11 * base[2], inn = lum > .55 ? tone(heart, base, .35) : tone(tone(base, heart, .35), [0, 0, 0], .14), lip = tone(base, W1, lum > .55 ? .55 : .34);
      if (f.type === 'hydrangea') hydra(f.id, c, ax, f.R, base, tone(base, heart, .5)); else ({ rose, peony: open, pompom, daisy, lily, tulip }[f.type] || rose)(f.id, c, ax, f.R, inn, base, lip, heart);
      heads.push({ id: f.id, c, R: f.R });
    }
    // Make the paper wide enough for these flowers: no petal may poke through the wrapping.
    for (const h of heads) { const y = max(.1, h.c[1] - h.R * .35), below = h.c[1] - h.R * .8 < RIM(Math.atan2(h.c[0], h.c[2])), need = (Math.hypot(h.c[0], h.c[2] * (below ? 1 : .55)) + h.R * .9 - .19) / max(.05, RAD0(y) - .19); PS = max(PS, min(1.35, need)); /* depth only counts for flowers that reach below the paper edge in front of them */ }
    // ใบไม้รอบช่อ
    const spots = [[-.52, 1.6, .1, -.8, .8], [.52, 1.6, .1, .8, .8], [-.2, 2.1, 0, -.4, 1], [.2, 2.1, 0, .4, 1], [-.36, 1.2, .4, -.5, .9], [.36, 1.2, .4, .5, .9], [0, 2.2, -.05, .05, 1], [-.45, 1.9, 0, -.75, .8], [.45, 1.9, 0, .75, .8]];
    spots.forEach((s, i) => leafAt('g' + (s[0] < -.1 ? 0 : s[0] > .1 ? 1 : 2), [s[0], low(s[1]), s[2]], [s[3] + S(-.12, .12), s[4], .22], (i === 4 || i === 5 ? .34 : 1) * S(.62, .80) * W(1, .5, .6), (i === 4 || i === 5 ? .75 : 1) * S(.11, .15), [0, .35, 1], C.leaf, C.stem));
for (const q of [-1, 1]) if (!heads.some(h => Math.hypot(h.c[0] - q * .3, h.c[1] - .76) < h.R * 1.05)) leafAt('n0', [q * .13, .80, .68], [q * .58, -.13, .75], .44, .12, [0, 1, .5], C.leaf, C.stem);
    const has = t => rec.fillers.some(f => f.type === t);
    if (has('eucalyptus') || rec.fillers.length < 2) { euca('g3', [0, .1, 0], [-.92, W(2.36, 1.8, 2.08), .05], [-.12, .1, 0], 10, .24); euca('g4', [0, .1, 0], [.94, W(2.32, 1.76, 2.04), .05], [.14, .1, 0], 10, .24); }
    // ดอกแซม: วางในช่องว่างใกล้ตำแหน่งในรูป
    const late = new Set(), early = new Set(['g0', 'g1', 'g2', 'g3', 'g4']);
    rec.fillers.forEach((f, i) => {
      let x = (f.x - .5) * 2.2, y = low(min(2.6, max(.85, 2.62 - 3.45 * f.y))); /* same height mapping as the flowers */ const ca = rgb(f.color), cb = tone(ca, W1, .4), g = 'e' + i;
      if (f.type === 'eucalyptus') return;
      if (f.type === 'lavender') { early.add(g); const n = 2; for (let q = 0; q < n; q++) lav(g, [0, .1, 0], [x + (q - .5) * .28, W(2.66, 1.95, 2.15) + S(0, .3) * W(1, .4, .67), 0], [x * .15, .1, 0], tone(ca, [0, 0, 0], .3), cb); return; }
      for (let t = 0; t < 40; t++) for (const h of heads) { const dx = x - h.c[0], dy = y - h.c[1], d = Math.hypot(dx, dy) || .01; if (d < h.R * 1.02) { x += dx / d * .02; y += dy / d * .02; } }
      y = min(y, TOP - .05); // pushed out of the way by flowers, but never floating above the bouquet
      const lim = max(.05, RAD(y - .12) - .20); x = min(lim, max(-lim, x)); const z = max(.1, mix(.78, .12, c01((y - .85) / 1.6)) * (1 - .38 * x * x)) + .04;
      if (f.type === 'greenery') { const G = z > .55 ? 'l' + i : g; (z > .55 ? late : early).add(G); for (let q = 0; q < 420; q++) { const a = S(0, TAU), b = sqrt(r()), h = S(-.14, .17); dot(G, [x + cos(a) * b * .19 * (1 - abs(h)), y + h, z - .05 + sin(a) * b * .12], S(.008, .019), tone(tone(ca, [0, 0, 0], .6), ca, r() * 1.2)); } return; }
      late.add('l' + i); const tiny = f.type === 'tiny'; for (let q = 0; q < (tiny ? 34 : 15); q++) dot('l' + i, [x + S(-.13, .13), y + S(-.12, .12), z + S(-.03, .06)], tiny ? S(.013, .024) : S(.024, .042), tone(ca, cb, r()));
    });
    // Small decoration bows (recipe.bows, 0..12): half tied on the paper edge, half tucked between
    // flowers, alternating recipe.bowColor and white. Each is its own layer, so they pop in last.
    const nb = min(12, max(0, floor(+rec.bows || 0)));
    if (nb) {
      const bc = rgb(/^#[0-9a-f]{6}$/i.test(rec.bowColor) ? rec.bowColor : rec.ribbon);
      const miniBow = (g, c, N, sc, col, tilt) => {
        const Y0 = [sin(tilt), cos(tilt), 0], X = norm(cross(Y0, N)), Y = cross(N, X);
        const at = l => [0, 1, 2].map(i => c[i] + (X[i] * l[0] + Y[i] * l[1] + N[i] * l[2]) * sc);
        const dk = tone(col, [0, 0, 0], .14), lt = tone(col, W1, .28), sh = (u, s) => tone(dk, lt, .40 + .45 * s + .2 * abs(u) ** 6);
        for (const s of [-1, 1]) {
          add(g, 7, 30, (u, v) => { const f = v * TAU, k = (1 - cos(f)) / 2, w = .115 * (.35 + .65 * k ** .5); return at([s * (.04 + .52 * k ** .9), .17 * sin(f) * (.45 + .55 * k) + .13 * k - .05 * k * k + u * w * .72, .03 + .12 * k * (1 - k) - u * w * .7 + .03 * sin(f)]); }, (u, v) => sh(u, .5 + .5 * cos(v * 11)), 0);
          add(g, 6, 22, (u, v) => { const w = .085 * (.55 + .45 * ss(0, .3, v)); return at([s * (.03 + .32 * v ** 1.1 + .03 * sin(v * 7)) + u * w, -.03 - (s > 0 ? .55 : .62) * v, .02 + .06 * ss(0, .55, v) + .03 * sin(v * 9 + s) + u * .03]); }, (u, v) => sh(u, .5 + .5 * sin(v * 9 + s + 1)), 0);
        }
        add(g, 12, 8, (u, v) => { const a = u * PI, b = (v - .5) * PI; return at([.085 * cos(b) * sin(a), .095 * sin(b), .03 + .06 * cos(b) * cos(a)]); }, () => sh(0, .4), 0);
      };
      for (let i = 0; i < nb; i++) {
        const g = 'm' + i, col = i % 2 ? tone(W1, bc, .08) : bc;
        late.add(g);
        if (i % 2 === 0 || !heads.length) { // on the paper edge, left and right of the front (not on the handle)
          const k = i >> 1, m = Math.ceil(nb / 2), side = k % 2 ? 1 : -1, j = k >> 1, mm = Math.ceil(m / 2);
          const a = side * (.45 + .85 * (j + .5) / mm) + S(-.06, .06), y = RIM(a) * mix(.86, .92, RND) - .05;
          const R = RAD(y) + .03, c = [sin(a) * R, y, cos(a) * R];
          miniBow(g, c, norm([sin(a), .12, cos(a) + .5]), S(.40, .48), col, S(-.35, .35));
        } else { // tucked between flowers, at the edge of a front flower
          const h = heads[(i * 5) % heads.length], q = S(0, TAU), c = [h.c[0] + cos(q) * h.R * .85, h.c[1] + sin(q) * h.R * .7, h.c[2] + h.R * .45];
          miniBow(g, c, norm([c[0] * .4, .15, 1]), S(.32, .38), col, S(-.5, .5));
        }
      }
    }
    // Pearls scattered over the flowers (recipe.pearls)
    if (rec.pearls) { late.add('pl'); for (let i = 0; i < 46; i++) { const h = heads[i % max(1, heads.length)]; if (!h) break; const q = S(0, TAU), d = h.R * S(.75, 1.05); dot('pl', [h.c[0] + cos(q) * d, h.c[1] + sin(q) * d * .8, h.c[2] + h.R * S(.2, .5)], S(.016, .026), tone(rgb('#fffaf2'), rgb('#f3e3d6'), S(0, .6))); } }

    // โบว์
    const sat = (u, s) => tone(C.rose, C.blush, .40 + .45 * s + .2 * abs(u) ** 6), fr = .32;
    add('bow', 80, 8, (u, v) => { const a = u * PI, y = (v - .5) * .17, R = .235 + .012 * sin(v * PI); return [sin(a) * R, y + .012 * sin(a * 3), cos(a) * R]; }, (u, v) => sat(v * 2 - 1, .1), 0);
    for (const s of [-1, 1]) {
      add('bow', 11, 80, (u, v) => { const f = v * TAU, k = (1 - cos(f)) / 2, w = .115 * (.35 + .65 * k ** .5); return [s * (.04 + .52 * k ** .9), .17 * sin(f) * (.45 + .55 * k) + .13 * k - .05 * k * k + u * w * .72, fr + .03 + .12 * k * (1 - k) + u * w * -.7 + .03 * sin(f)]; }, (u, v) => sat(u, .5 + .5 * cos(v * 11)), 0);
      add('bow', 11, 60, (u, v) => { const w = .085 * (.55 + .45 * ss(0, .3, v)), e = v > .9 ? abs(u) * .09 * (v - .9) * 10 : 0; return [s * (.03 + .40 * v ** 1.1 + .035 * sin(v * 7)) + u * w, -.03 - (s > 0 ? .94 : 1.04) * v - e, fr + .02 + .2 * ss(0, .55, v) + .045 * sin(v * 9 + s) + u * .035]; }, (u, v) => sat(u, .5 + .5 * sin(v * 9 + s + 1)), 0);
    }
    add('bow', 30, 20, (u, v) => { const a = u * PI, b = (v - .5) * PI; return [.085 * cos(b) * sin(a), .095 * sin(b), fr + .03 + .06 * cos(b) * cos(a)]; }, (u, v) => sat(0, .4), 0);

    // กระดาษห่อ: สองแผ่นพันเป็นกรวย และแผ่นหลังอีกสี
    const PU = 80, PV = 48;
    [[-.42, PI + .3, 0], [PI - .1, TAU + .3, 1], [.72, TAU - .72, 2]].forEach(([a0, a1, n]) => {
      const rr = rngOf(5 + n), base = n === 2 ? paper2 : paperC, dark = tone(base, [0, 0, 0], .5), lite = tone(base, W1, .5);
      add(n === 2 ? 'back' : 'paper', PU, PV, (u, v) => {
        const a = mix(a0, a1, (u + 1) / 2), near = a > PI ? a - TAU : a, y0 = n === 2 ? .35 : -.86 - .02 * cos(a * 7), y = mix(y0, RIM(near) + (n === 2 ? (.20 + .05 * sin(a * 3 + 1)) * (1 - .5 * RND) : 0) + .035 * sin(a * 5 + n), v);
        const ruck = ((.030 * exp(-abs(y) * 2.6) + .017 * ss(-.1, -.8, y)) * sin(a * 13 + n * 2 + y * 1.4) + .010 * sin(a * 6 + y * 5)) * (1 + .8 * RND) + .02 * RND * sin(a * 21 + y * 9) * ss(.3, 1.2, y);
        const R = RAD(y) * (1 - .05 * exp(-y * y * 18)) + ruck + (n === 2 ? .05 + .06 * v : n ? .022 : 0) + .05 * (1 - .6 * RND) * ss(.82, 1, v) * ss(.3, 1.4, abs(near));
        return [sin(a) * R, y, cos(a) * R];
      }, (u, v) => { const d = .14 * (rr() - .5) + .05 * sin(u * 40 + v * 20) * rr(), e = v > .97 ? .25 : 0; return tone(base, d + e > 0 ? lite : dark, min(.5, abs(d) * .6 + e)); }, .16);
    });
    return { heads, early: [...early], late: [...late] };
  }

  // ---------- วาดหนึ่งชั้น ----------
  function render(show, caster, front) {
    zb.fill(0); sm.fill(-1e9); bx0 = NX; by0 = NY; bx1 = by1 = -1;
    for (const p of pieces) {
      vis = show(p.g); cast = caster(p.g); if (!vis && !cast) continue; const h = p.home, n = p.nu * p.nv * 3;
      for (let i = 0; i < n; i += 3) { wp[i] = h[i] * CY + h[i + 2] * SY; wp[i + 1] = h[i + 1]; wp[i + 2] = -h[i] * SY + h[i + 2] * CY; }
      drawGrid(p.nu, p.nv, p.cl, p.trans);
    }
    for (const d of dots) {
      if (!show(d.g)) continue; const x = d.at[0] * CY + d.at[2] * SY, z = -d.at[0] * SY + d.at[2] * CY, w = 1 / (DIST - z), R = d.r * F * w, qx = NX / 2 + x * F * w / CW, qy = NY / 2 - (d.at[1] - cy0) * F * w / CH;
      for (let y = max(0, floor(qy - R / CH)); y <= min(NY - 1, qy + R / CH); y++) for (let X = max(0, floor(qx - R / CW)); X <= min(NX - 1, qx + R / CW); X++) {
        const a = (X + .5 - qx) * CW / R, b = -(y + .5 - qy) * CH / R, m = 1 - a * a - b * b; if (m < 0) continue; const i = y * NX + X, c = sqrt(m), iw = 1 / (DIST - z - c * d.r); if (iw <= zb[i]) continue;
        zb[i] = iw; gx[i] = a; gy[i] = b; gz[i] = c; ar[i] = d.c[0]; ag[i] = d.c[1]; ab[i] = d.c[2]; tr[i] = .4; if (X < bx0) bx0 = X; if (X > bx1) bx1 = X; if (y < by0) by0 = y; if (y > by1) by1 = y;
      }
    }
    if (bx1 < 0) return null;
    const w0 = bx1 - bx0 + 1, h0 = by1 - by0 + 1, out = new Uint8ClampedArray(w0 * h0 * 4);
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
      const i = y * NX + x, o = ((y - by0) * w0 + x - bx0) * 4, w = zb[i]; if (!w || (front && DIST - 1 / w < .02)) continue;
      const d = 1 / w, vx = (x + .5 - NX / 2) * CW * d / F, vy = -(y + .5 - NY / 2) * CH * d / F + cy0, vz = DIST - d;
      let nx = gx[i], ny = gy[i], nz = gz[i]; const l = 1 / (sqrt(nx * nx + ny * ny + nz * nz) + 1e-9) * (nz < 0 ? -1 : 1); nx *= l; ny *= l; nz *= l;
      const T = tr[i], nl = nx * L[0] + ny * L[1] + nz * L[2], u = SM / 2 + (vx * LU[0] + (vy - 1) * LU[1] + vz * LU[2]) * LS, v = SM / 2 + (vx * LV[0] + (vy - 1) * LV[1] + vz * LV[2]) * LS, dl = vx * L[0] + (vy - 1) * L[1] + vz * L[2] + .02 + (T < .2 && T > .1 ? .15 : .05) * (1.4 - max(0, nl));
      let lit = 0; for (let k = 0; k < 4; k++) { const a = floor(u + (k & 1 ? .9 : -.9)), b = floor(v + (k & 2 ? .9 : -.9)); if (a < 0 || b < 0 || a >= SM || b >= SM || sm[b * SM + a] <= dl) lit += .25; }
      let occ = 0; for (let k = 0; k < 20; k++) { const an = k * 2.39996, R = 3 + k * 1.3, X = x + (cos(an) * R | 0), Y = y + (sin(an) * R | 0); if (X < 0 || Y < 0 || X >= NX || Y >= NY) continue; const zz = zb[Y * NX + X]; if (!zz) continue; const g = d - 1 / zz; if (g > .012) occ += (g < .7 ? min(1, g * 12) : .35) * .42; }
      const ao = 1 / (1 + occ * .34), dif = max(0, nl * (1 - T * .35) + T * .35) * (T ? mix(lit, 1, T * .22) : lit), rim = (1 - nz) ** 2.4 * max(0, nx * .75 + ny * .5 + .25);
      const hz = max(0, nx * L[0] * .55 + ny * L[1] * .55 + nz * .82), sp = hz ** 22 * .16 * lit * (T > .3 ? 1 : .5), fill = (T > .3 ? .52 : .32) + .12 * ny + .11 * nz, kr = dif * 1.85, e = ao * 1.1;
      const R = (ar[i] * (kr * 1.04 + fill * 1.05 + rim * 1.2) + sp + rim * .05) * e, G = (ag[i] * (kr * .95 + fill * .92 + rim * .8) + sp * .92 + rim * .022) * e, B = (ab[i] * (kr * .80 + fill * 1.05 + rim * .85) + sp * .82 + rim * .028) * e;
      out[o] = 255 * (R / (1 + R * .28)) ** .4545; out[o + 1] = 255 * (G / (1 + G * .28)) ** .4545; out[o + 2] = 255 * (B / (1 + B * .28)) ** .4545; out[o + 3] = 255;
    }
    return { x: bx0, y: by0, w: w0, h: h0, data: out };
  }

  // สร้างทั้งช่อ: คืนชั้นภาพ + ลำดับวาง + จุดกลางดอก (พิกัดบนพื้นที่ 900 x 1400)
  self.arrange = (rec, tick = () => {}) => {
    const { heads, early, late } = build(rec), all = new Set([...pieces.map(p => p.g), ...dots.map(d => d.g)]), layers = [];
    const px = c => { const X = c[0] * CY + c[2] * SY, Z = -c[0] * SY + c[2] * CY, w = F / (DIST - Z); return [Math.round(450 + X * w * 900 / 1080), Math.round(800 - (c[1] - cy0) * w * 1600 / 1920) - 145]; };
    heads.sort((a, b) => a.c[2] - b.c[2]); const far = heads.filter(h => h.c[2] < .56), near = heads.filter(h => h.c[2] >= .56);
    const order = ['back', 'paper', ...early.filter(g => all.has(g)), ...heads.map(h => h.id + '-s'), ...far.map(h => '*' + h.id), 'front', 'lapel', ...(all.has('n0') ? ['n0'] : []), ...near.map(h => '*' + h.id), ...late.filter(g => all.has(g)), 'bow', 'full'];
    const jobs = [...all].map(g => [g, q => q === g, q => q.split('-')[0] === g.split('-')[0]]); jobs.push(['front', q => q === 'paper', q => q === 'paper', true], ['lapel', q => q === 'back', q => q === 'back', true], ['full', () => true, () => true]);
    jobs.forEach(([name, a, b, f], i) => { const l = render(a, b, f); if (l) layers.push({ name, ...l }); tick((i + 1) / jobs.length); });
    return { layers, order, early: early.filter(g => all.has(g)), late: late.filter(g => all.has(g)), heads: heads.map(h => [h.id, ...px(h.c), h.c[2] >= .56 ? 1 : 0, +h.R.toFixed(3)]) };
  };
  if (typeof WorkerGlobalScope !== 'undefined') self.onmessage = e => { try { const o = self.arrange(e.data, p => postMessage({ p })); postMessage({ o }, o.layers.map(l => l.data.buffer)); } catch (x) { postMessage({ err: String(x && x.message || x) }); } };
}
