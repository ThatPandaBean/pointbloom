// The whole artwork in one self-contained function, so "Save as HTML" can copy it with toString().
export function piece(canvas) {
  const TAU = 2 * Math.PI;
  let seed = 1;
  const rand = () => {                                   // mulberry32
    seed = (seed + 0x6D2B79F5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), seed | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const rnd = (lo, hi) => lo + (hi - lo) * rand();
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const toward = (c, d, t) => c.map((v, i) => v + (d[i] - v) * t);

  const gl = canvas.getContext('webgl', { alpha: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('This browser cannot draw WebGL.');
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, `
      attribute vec3 position, colour; attribute vec2 motion;
      uniform vec2 tilt, shift, centre; uniform float time, halfHeight, aspect, pointSize, opacity, nudge, turn, grow, bias, loop, graded, sat, warm, bright;
      varying vec4 tint;
      float fr(float a) { return loop > 0.5 ? max(1.0, floor(a / 1.0472 + 0.5)) * 1.0472 : a; }   // loop: whole swings per 6 s, so a GIF joins up
      void main() {
        float tc = cos(turn), ts = sin(turn);
        vec2 q = position.xy * grow;
        vec3 p = vec3(tc * q.x - ts * q.y, ts * q.x + tc * q.y, position.z) + vec3(shift, 0.0);
        p.xy += 0.006 * sin(vec2(fr(0.6), fr(0.5)) * time + p.yx * 2.0);
        p += 0.0013 * sin(vec3(fr(2.2), fr(2.7), fr(1.8)) * time + motion.x * vec3(1.0, 2.0, 3.0));
        p += 0.35 * motion.y * sin(vec3(fr(1.9), fr(1.6), fr(1.2)) * time + motion.x);
        float c = cos(tilt.x), s = sin(tilt.x);
        p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x);
        c = cos(tilt.y); s = sin(tilt.y);
        p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z);
        float near = 6.0 / (6.0 - p.z);
        gl_Position = vec4((p.x * near - centre.x) / (halfHeight * aspect), (p.y * near - centre.y) / halfHeight, -p.z / 6.0 - nudge - bias, 1.0);
        gl_PointSize = pointSize * near;
        vec3 shade = colour;
        if (graded > 0.5) {                                  // photos only: brightness, saturation and warmth
          shade *= bright;
          shade = mix(vec3(dot(shade, vec3(0.299, 0.587, 0.114))), shade, sat) + warm * vec3(0.1, 0.02, -0.1);
        }
        tint = vec4(clamp(shade, 0.0, 1.0), opacity * (motion.y > 0.0 ? 0.55 : 1.0));
      }`],
    [gl.FRAGMENT_SHADER, 'precision mediump float; varying vec4 tint; void main() { gl_FragColor = tint; }'],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program); gl.useProgram(program);
  const U = n => gl.getUniformLocation(program, n);
  const attributes = [['position', 3, 0], ['colour', 3, 12], ['motion', 2, 24]]
    .map(([n, size, offset]) => ({ at: gl.getAttribLocation(program, n), size, offset }));

  // a shape = solid dots plus hair strands; vertex = x y z, r g b, phase, sway
  const shape = () => {
    const dots = [], hairs = [];
    return {
      dots, hairs,
      dot: (p, c) => dots.push(p[0], p[1], p[2], c[0], c[1], c[2], rand() * TAU, 0),
      hair(p, v, c, tip) {
        const phase = rand() * TAU;
        hairs.push(p[0], p[1], p[2], c[0], c[1], c[2], phase, 0);
        hairs.push(p[0] + v[0], p[1] + v[1], p[2] + v[2], tip[0], tip[1], tip[2], phase, Math.hypot(...v));
      },
    };
  };
  const upload = list => {
    const id = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, id);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
    return { id, count: list.length / 8 };
  };
  const bake = s => ({ dots: upload(s.dots), hairs: upload(s.hairs) });
  const free = m => { if (m) { gl.deleteBuffer(m.dots.id); gl.deleteBuffer(m.hairs.id); } };

  let picture = null, layout = null, extras = [], texts = [], size = [2.4, 3], background = [0, 0, 0];
  const setBackground = h => { background = hex(h); };

  // rgb: photo pixels. info: red = depth, green = subject mask. Both ImageData of equal size.
  // round: the whole scene in a soft ragged oval. Otherwise only the subject is kept.
  // reach (cut-out only): also treat pixels with depth > 255 - reach as subject.
  function build(rgb, info, { round = true, fuzz, reach = 0, density = 1 }) {
    seed = 7;
    const { width: w, height: h } = rgb, unit = 3 / Math.max(w, h), out = shape();
    // blue = brush edits: 1 keeps the pixel, 2 removes it, 0 leaves it to the AI mask and reach
    const subject = (i, j) => {
      if (i < 0 || j < 0 || i >= w || j >= h) return false;
      const k = (j * w + i) * 4, edit = info.data[k + 2];
      return edit === 1 || (edit !== 2 && (info.data[k + 1] > 127 || (!round && info.data[k] > 255 - reach)));
    };
    const jitter = round ? 0.5 : 0.25, grain = round ? 0.07 : 0.03;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4, fg = subject(i, j);
      seed = Math.imul(k, 0x9E3779B1) ^ 7;                // every pixel draws its own random numbers, so a brush stroke does not reshuffle the others
      if (!fg && !round) continue;
      if (density < 1 && rand() > density) continue;       // thinner: fewer points
      const oval = Math.hypot((i / w - 0.5) / 0.53, (j / h - 0.5) / 0.52);
      const fade = round ? 1 - smooth(0.84, 1.04, oval + rnd(-0.05, 0.05)) : 1;
      if (rand() > fade) continue;
      const raw = [0, 1, 2].map(q => rgb.data[k + q] / 255);
      const depth = info.data[k] / 255, lum = (raw[0] + raw[1] + raw[2]) / 3;
      // round keeps one continuous surface, so no black gaps open between subject and surroundings
      const z = round ? -0.2 + 0.5 * depth + 0.04 * lum : -0.25 + 0.7 * depth;
      const p = [(i - w / 2 + rnd(-jitter, jitter)) * unit, (h / 2 - j + rnd(-jitter, jitter)) * unit, z];
      const dim = (fg ? (round ? 0.97 : 1.05) : 0.76 * (0.4 + 0.6 * fade)) * rnd(1 - grain, 1 + grain);
      const c = raw.map(v => Math.min(1, v * dim));
      out.dot(p, c);
      const edge = fg && !(subject(i - 3, j) && subject(i + 3, j) && subject(i, j - 3) && subject(i, j + 3));
      const rim = round && oval > 0.8 && fade > 0.2;
      // chance per pixel, scaled so the amount of fuzz does not depend on the photo resolution
      const chance = (rim ? 0.04 : edge ? (round ? 0.1 : 0.22) : fg ? 0.008 : 0.003) * fuzz;
      if (rand() < chance) {
        const len = edge || rim ? rnd(0.03, 0.08) : rnd(0.02, 0.045), a = rnd(0, TAU);
        out.hair(p, [Math.cos(a) * len, Math.sin(a) * len, len * 0.5], c, toward(c, [1, 0.97, 0.93], edge ? 0.5 : 0.3));
      }
    }
    const mesh = bake(out);
    mesh.dot = round ? 0.0125 : 1.7 * 3 / 960;          // bigger overlapping dots give the soft felt look
    return { mesh, size: [w * unit, h * unit], layout: { w, h, info, unit, round } };
  }
  function setPicture(rgb, info, options) {
    const built = build(rgb, info, options);
    free(picture); picture = built.mesh; size = built.size; layout = built.layout;
  }
  // extra photos, always cut out. list: [{rgb, info, reach, x, y, scale, angle}]; a photo is rebuilt only when its own look changed
  function setLayers(list, { fuzz = 1, density = 1 } = {}) {
    const old = new Map(extras.map(l => [l.at, l]));
    extras = list.map(at => {
      const had = old.get(at), key = [fuzz, density, at.reach].join();
      old.delete(at);
      if (had && had.key === key) return had;
      free(had?.mesh);
      const built = build(at.rgb, at.info, { round: false, fuzz, reach: at.reach, density });
      return { at, key, mesh: built.mesh, size: built.size, unit: built.layout.unit };
    });
    old.forEach(l => free(l.mesh));
  }

  function buildText(t) {
    seed = 11;
    const px = 110, family = t.font ? `"${t.font}", ` : '', font = `${px}px ${family}"Segoe Script", "Snell Roundhand", "STXingkai", "Xingkai SC", "KaiTi", cursive`;
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    g.font = font;
    c.width = Math.ceil(g.measureText(t.text || ' ').width) + px; c.height = px * 2;
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t.text, c.width / 2, px);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const on = (i, j) => d[(j * c.width + i) * 4 + 3] > 128;
    const unit = t.size / px, colour = hex(t.colour), pale = toward(colour, [1, 1, 1], 0.45), out = shape();
    for (let j = 3; j < c.height - 3; j++) for (let i = 3; i < c.width - 3; i++) {
      if (!on(i, j)) continue;
      const p = [(i - c.width / 2 + rnd(-0.5, 0.5)) * unit, (px - j + rnd(-0.5, 0.5)) * unit, 0.5];
      const edge = !(on(i - 3, j) && on(i + 3, j) && on(i, j - 3) && on(i, j + 3));
      const k = rnd(0.88, 1.12);
      out.dot(p, (edge ? pale : colour).map(v => Math.min(1, v * k)));
      if (edge && rand() < 0.05) {
        const len = t.size * rnd(0.07, 0.18), a = rnd(0, TAU);
        out.hair(p, [Math.cos(a) * len, Math.sin(a) * len, 0], colour, pale);
      }
    }
    return { mesh: bake(out), half: [(c.width - px) * unit / 2, t.size * 0.65] };
  }
  // list: [{text, x, y, size, colour}]. Only boxes whose look changed are rebuilt.
  function setTexts(list) {
    const old = new Map(texts.map(t => [t.key, t]));
    texts = list.map(t => {
      const key = JSON.stringify([t.text, t.size, t.colour, t.font]);
      const built = old.get(key) || buildText(t);
      old.delete(key);
      return Object.assign(built, { key, at: t });
    });
    old.forEach(t => free(t.mesh));
  }

  // still = no turning or panning (while dragging text); whole = ignore zoom (while saving);
  // paint = one finger belongs to the brush, not to panning; calm = no motion (starts from the device's reduced-motion setting)
  const look = { points: 1, sat: 1, warm: 0, bright: 1 };   // point size factor and color grading of the photos
  const state = { still: false, whole: false, paint: false, loop: false, calm: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) };
  const cam = { zoom: 1, x: 0, y: 0 };
  const reset = () => { Object.assign(cam, { zoom: 1, x: 0, y: 0 }); };
  const view = () => {
    const aspect = canvas.width / canvas.height, at = state.whole ? { zoom: 1, x: 0, y: 0 } : cam;
    const halfHeight = Math.max(size[1] / 2 + 0.55, (size[0] / 2 + 0.2) / aspect) / at.zoom;
    return { aspect, halfHeight, x: at.x, y: at.y };
  };
  // screen position -> -1..1 across the canvas, y up
  const screen = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    return [(clientX - r.left) / r.width * 2 - 1, 1 - (clientY - r.top) / r.height * 2];
  };
  // screen position -> artwork coordinates on the text layer
  function locate(clientX, clientY) {
    const [u, v] = screen(clientX, clientY), { aspect, halfHeight, x, y } = view(), near = 6 / 5.5;
    return [(u * halfHeight * aspect + x) / near, (v * halfHeight + y) / near];
  }
  const radians = t => -(t.angle || 0) * Math.PI / 180;     // positive angle = clockwise on screen
  const textAt = (x, y) => texts.findLast(t => {
    const a = radians(t.at), dx = x - t.at.x, dy = y - t.at.y;   // turn the point into the box's own frame
    return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) < t.half[0] + 0.05 && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < t.half[1];
  })?.at;

  // extra photos sit a little in front of the main picture; this is the perspective factor of that plane
  const LAYER_NEAR = 6 / 5.9;
  function locateLayer(clientX, clientY) {
    const [u, v] = screen(clientX, clientY), { aspect, halfHeight, x, y } = view();
    return [(u * halfHeight * aspect + x) / LAYER_NEAR, (v * halfHeight + y) / LAYER_NEAR];
  }
  // the extra photo under a screen position (only where its subject is, unless it is `loose`, which counts as a whole box)
  function layerAt(clientX, clientY, loose) {
    const [x, y] = locateLayer(clientX, clientY);
    return extras.findLast(l => {
      const a = radians(l.at), dx = x - l.at.x, dy = y - l.at.y, s = l.at.scale;
      const lx = (dx * Math.cos(a) + dy * Math.sin(a)) / s, ly = (dy * Math.cos(a) - dx * Math.sin(a)) / s;
      if (Math.abs(lx) > l.size[0] / 2 || Math.abs(ly) > l.size[1] / 2) return false;
      if (l.at === loose) return true;
      const { info, reach } = l.at, i = Math.floor(lx / l.unit + info.width / 2), j = Math.floor(info.height / 2 - ly / l.unit), k = (j * info.width + i) * 4;
      return info.data[k + 1] > 127 || info.data[k] > 255 - reach;
    })?.at;
  }
  // frames of a text box or photo for drawing handles: client coordinates of the four corners, the middle, the bottom-right corner and the top-middle
  const toScreen = (ax, ay, near) => {
    const r = canvas.getBoundingClientRect(), { aspect, halfHeight, x, y } = view();
    return [r.left + ((ax * near - x) / (halfHeight * aspect) + 1) / 2 * r.width, r.top + (1 - (ay * near - y) / halfHeight) / 2 * r.height];
  };
  function boxOf(at, hx, hy, near) {
    const a = radians(at), c = Math.cos(a), s = Math.sin(a), pt = (lx, ly) => toScreen(at.x + lx * c - ly * s, at.y + lx * s + ly * c, near);
    return { corners: [pt(-hx, hy), pt(hx, hy), pt(hx, -hy), pt(-hx, -hy)], centre: pt(0, 0), corner: pt(hx, -hy), top: pt(0, hy) };
  }
  const textBox = at => { const t = texts.find(b => b.at === at); return t && boxOf(at, t.half[0] + 0.05, t.half[1], 6 / 5.5); };
  const layerBox = at => { const l = extras.find(b => b.at === at); return l && boxOf(at, l.size[0] / 2 * at.scale, l.size[1] / 2 * at.scale, LAYER_NEAR); };

  const draw = (mesh, mode, opacity, nudge) => {
    if (!mesh.count) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.id);
    for (const { at, size: n, offset } of attributes) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, n, gl.FLOAT, false, 32, offset);
    }
    gl.uniform1f(U('opacity'), opacity);
    gl.uniform1f(U('nudge'), nudge);
    gl.drawArrays(mode, 0, mesh.count);
  };

  // zoom by `factor`, keeping the spot under `from` and moving it to `to` (client coordinates)
  function move(from, to, factor) {
    const [u, v] = screen(...from), [s, t] = screen(...to), before = view();
    const px = u * before.halfHeight * before.aspect + before.x, py = v * before.halfHeight + before.y;
    cam.zoom = Math.max(0.5, Math.min(8, cam.zoom * factor));
    const { aspect, halfHeight } = view();
    cam.x = Math.max(-size[0] / 2, Math.min(size[0] / 2, px - s * halfHeight * aspect));
    cam.y = Math.max(-size[1] / 2, Math.min(size[1] / 2, py - t * halfHeight));
  }
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const at = [e.clientX, e.clientY], pixels = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    move(at, at, Math.exp(-pixels * (e.ctrlKey ? 0.01 : 0.0015)));   // ctrlKey = trackpad pinch
  }, { passive: false });
  const held = new Map();                               // pointers pressed on the canvas: one drags, two pinch
  canvas.addEventListener('pointerdown', e => {
    if (e.button) return;
    held.set(e.pointerId, [e.clientX, e.clientY]);
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    const from = held.get(e.pointerId);
    if (!from) return;
    const to = [e.clientX, e.clientY], other = [...held].find(([id]) => id !== e.pointerId)?.[1];
    held.set(e.pointerId, to);
    if (state.still) return;                            // a text box is being dragged instead
    if (!other) { if (!state.paint) move(from, to, 1); return; }
    const middle = a => [(a[0] + other[0]) / 2, (a[1] + other[1]) / 2];
    const apart = a => Math.hypot(a[0] - other[0], a[1] - other[1]) || 1;
    move(middle(from), middle(to), apart(to) / apart(from));
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, e => held.delete(e.pointerId));
  canvas.addEventListener('dblclick', e => { if (!state.paint && !textAt(...locate(e.clientX, e.clientY)) && !layerAt(e.clientX, e.clientY)) reset(); });

  const pointer = [0, 0], eased = [0, 0];
  canvas.addEventListener('pointermove', e => {
    if (held.size) return;                              // no tilting while dragging, it fights the move
    const r = canvas.getBoundingClientRect();
    pointer[0] = (e.clientX - r.left) / r.width - 0.5; pointer[1] = (e.clientY - r.top) / r.height - 0.5;
  });
  canvas.addEventListener('pointerleave', () => pointer.fill(0));

  // scale > 1 draws bigger than the screen, for saving a large picture
  function frame(now, scale = 1) {
    const ratio = Math.min(devicePixelRatio || 1, 2) * scale;
    const width = Math.round(canvas.clientWidth * ratio), height = Math.round(canvas.clientHeight * ratio);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const time = state.calm ? 0 : now / 1000, { aspect, halfHeight, x, y } = view();
    const steady = state.still || state.paint || state.calm;   // no turning while dragging text, brushing, or in reduced motion
    if (state.loop) eased.fill(0);                       // a looping GIF must not depend on where the mouse is
    for (const i of [0, 1]) eased[i] += ((steady || state.loop ? 0 : pointer[i]) - eased[i]) * 0.08;
    gl.viewport(0, 0, width, height);
    gl.depthMask(true);
    gl.clearColor(...background, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.uniform1f(U('time'), time);
    gl.uniform1f(U('loop'), state.loop ? 1 : 0);
    gl.uniform1f(U('sat'), look.sat); gl.uniform1f(U('warm'), look.warm); gl.uniform1f(U('bright'), look.bright);
    gl.uniform1f(U('aspect'), aspect);
    gl.uniform1f(U('halfHeight'), halfHeight);
    gl.uniform2f(U('centre'), x, y);
    const perUnit = height / (2 * halfHeight);
    const swing = steady ? 0 : 0.09 * Math.sin(time * TAU / 6);   // 6 s cycle, so videos loop
    const tilt = [eased[0] * 0.6 + swing, eased[1] * 0.35];
    // bias pulls a layer toward the viewer in the depth test only: extra photos in front of the picture, text in front of everything
    const layers = [
      picture && { mesh: picture, shift: [0, 0], turn: 0, grow: 1, bias: 0, photo: true },
      ...extras.map((l, i) => ({ mesh: l.mesh, shift: [l.at.x, l.at.y], turn: radians(l.at), grow: l.at.scale, bias: 0.15 * (i + 1), photo: true })),
      ...texts.map(t => ({ mesh: t.mesh, shift: [t.at.x, t.at.y], turn: radians(t.at), grow: 1, bias: 0.5, photo: false })),
    ].filter(Boolean);
    for (const pass of ['dots', 'hairs']) {
      if (pass === 'dots') gl.disable(gl.BLEND);
      else { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
      for (const layer of layers) {
        gl.uniform2f(U('tilt'), tilt[0], tilt[1]);
        gl.uniform2f(U('shift'), layer.shift[0], layer.shift[1]);
        gl.uniform1f(U('turn'), layer.turn);
        gl.uniform1f(U('grow'), layer.grow); gl.uniform1f(U('bias'), layer.bias); gl.uniform1f(U('graded'), layer.photo ? 1 : 0);
        gl.uniform1f(U('pointSize'), Math.max(1.5 * scale, (layer.mesh.dot || 1.7 * 3 / 960) * perUnit * (layer.photo ? look.points * layer.grow : 1)));
        draw(layer.mesh[pass], pass === 'dots' ? gl.POINTS : gl.LINES, pass === 'dots' ? 1 : 0.7, pass === 'dots' ? 0 : 0.002);
      }
    }
  }
  // biggest scale (up to 4) this device can draw: viewport limit, and at most about 36 million pixels
  function maxScale() {
    const [mw, mh] = gl.getParameter(gl.MAX_VIEWPORT_DIMS), r = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth * r, h = canvas.clientHeight * r;
    return Math.max(1, Math.min(4, Math.floor(Math.min(mw / w, mh / h, Math.sqrt(36e6 / (w * h))))));
  }
  // picture pixel [column, row] under a screen position (may lie outside the picture), or null before a picture exists.
  // Each pixel sits at its own depth, which scales it a little, so settle on the answer in a few passes.
  function pick(clientX, clientY) {
    if (!layout) return null;
    const { w, h, info, unit, round } = layout, [u, v] = screen(clientX, clientY), { aspect, halfHeight, x, y } = view();
    let near = 1, i = 0, j = 0;
    for (let n = 0; n < 3; n++) {
      i = Math.round((u * halfHeight * aspect + x) / near / unit + w / 2);
      j = Math.round(h / 2 - (v * halfHeight + y) / near / unit);
      const depth = info.data[(Math.max(0, Math.min(h - 1, j)) * w + Math.max(0, Math.min(w - 1, i))) * 4] / 255;
      near = 6 / (6 - (round ? -0.2 + 0.5 * depth : -0.25 + 0.7 * depth));
    }
    return [i, j];
  }
  // CSS pixels on screen taken by one picture pixel
  const pixelScale = () => layout ? layout.unit * canvas.clientHeight / (2 * view().halfHeight) : 1;
  const centre = () => { const r = canvas.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const zoom = factor => { const c = centre(); move(c, c, factor); };
  const pan = (dx, dy) => { const c = centre(); move(c, [c[0] + dx, c[1] + dy], 1); };   // moves the picture by dx, dy screen pixels
  requestAnimationFrame(function tick(now) { requestAnimationFrame(tick); frame(now); });

  return { setPicture, setTexts, setLayers, locate, textAt, locateLayer, layerAt, textBox, layerBox, look, pick, pixelScale, state, cam, reset, frame, zoom, pan, maxScale, setBackground, size: () => size };
}
