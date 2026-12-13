/* Nillu landing — 3D parking world (Three.js r149). Scroll drives the story:
   arrive → circle the block → discover a free bay → book → drive in and park. */
(function () {
  var canvas = document.getElementById('scene');
  var section = document.getElementById('world');
  if (!canvas || !window.THREE) return;
  var T = THREE;

  var renderer;
  try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true }); }
  catch (e) { canvas.style.display = 'none'; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputEncoding = T.sRGBEncoding;

  var PAPER = 0xF3F1EC;
  var scene = new T.Scene();
  scene.background = new T.Color(PAPER);
  scene.fog = new T.Fog(PAPER, 170, 430);

  var camera = new T.PerspectiveCamera(32, 1, 1, 1200);

  // light
  scene.add(new T.HemisphereLight(0xffffff, 0xd8d3c8, 0.85));
  var sun = new T.DirectionalLight(0xfff1dc, 0.95);
  sun.position.set(-70, 140, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  var sc = sun.shadow.camera; sc.left = -170; sc.right = 170; sc.top = 170; sc.bottom = -170; sc.near = 10; sc.far = 400;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // deterministic random
  var seed = 7;
  function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

  var mats = {};
  function mat(hex, rough) { var k = hex + '_' + (rough || 0.9); if (!mats[k]) mats[k] = new T.MeshStandardMaterial({ color: hex, roughness: rough || 0.9, metalness: 0 }); return mats[k]; }
  function box(w, h, d, hex, x, y, z, cast) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(hex));
    m.position.set(x, y, z); m.castShadow = !!cast; m.receiveShadow = true; scene.add(m); return m;
  }

  // ground + roads
  var ground = new T.Mesh(new T.PlaneGeometry(900, 900), mat(0x55534D));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // lane dashes along road centre lines (x or z = 20 + 40k)
  var dashGeo = new T.BoxGeometry(2.4, 0.05, 0.35), dashMat = mat(0xEDEAE3);
  for (var r = -4; r <= 3; r++) {
    var c = 20 + 40 * r;
    for (var s = -160; s <= 160; s += 6) {
      if (Math.abs(((s - 20) % 40 + 40) % 40 - 20) < 6) continue; // skip junctions
      var d1 = new T.Mesh(dashGeo, dashMat); d1.position.set(s, 0.03, c); scene.add(d1);
      var d2 = new T.Mesh(dashGeo, dashMat); d2.rotation.y = Math.PI / 2; d2.position.set(c, 0.03, s); scene.add(d2);
    }
  }

  var LOT = { i: 1, j: 1 }, PARK = { i: -2, j: 1 };
  for (var i = -4; i <= 4; i++) for (var j = -4; j <= 4; j++) {
    var cx = 40 * i, cz = 40 * j;
    var isLot = i === LOT.i && j === LOT.j, isPark = i === PARK.i && j === PARK.j;
    box(30, 0.5, 30, isLot ? 0x8C8A83 : isPark ? 0xD7DDCF : 0xEDEAE3, cx, 0.25, cz, false);
    if (isLot) continue;
    if (isPark) {
      for (var t = 0; t < 26; t++) {
        var tr = new T.Mesh(new T.SphereGeometry(1.6 + rnd() * 1.6, 12, 10), mat(0x7E9A76));
        tr.position.set(cx - 12 + rnd() * 24, 3 + rnd() * 1.5, cz - 12 + rnd() * 24); tr.castShadow = true; scene.add(tr);
      }
      continue;
    }
    var dist = Math.hypot(i, j);
    var nx = 2 + (rnd() > 0.5 ? 1 : 0), nz = 2;
    var cw = 26 / nx, cd = 26 / nz;
    for (var a = 0; a < nx; a++) for (var b = 0; b < nz; b++) {
      if (rnd() < 0.12) continue;
      var hgt = 4 + rnd() * (dist < 2 ? 26 : 14);
      var tone = [0xFBFAF7, 0xF4F2ED, 0xE9E6DF, 0xFFFFFF][Math.floor(rnd() * 4)];
      var w = cw - 1.6 - rnd() * 2, dd = cd - 1.6 - rnd() * 2;
      box(w, hgt, dd, tone, cx - 13 + cw * (a + 0.5), 0.5 + hgt / 2, cz - 13 + cd * (b + 0.5), true);
    }
  }

  // ---- parking lot (block 40,40) ----
  var lotX = 40, lotZ = 40, bayW = 3, rows = [31.5, 48.5];
  var lineMat = mat(0xFFFFFF);
  rows.forEach(function (rz) {
    for (var k = 0; k <= 9; k++) {
      var ln = new T.Mesh(new T.BoxGeometry(0.16, 0.06, 5), lineMat);
      ln.position.set(27 + k * bayW, 0.53, rz); scene.add(ln);
    }
  });
  var FREE = { x: 27 + 6 * bayW + bayW / 2, z: 48.5 }; // 46.5, 48.5

  function makeCar(hex) {
    var g = new T.Group();
    var body = new T.Mesh(new T.BoxGeometry(2, 1, 4.2), mat(hex, 0.6)); body.position.y = 0.9; body.castShadow = true; g.add(body);
    var cab = new T.Mesh(new T.BoxGeometry(1.8, 0.8, 2.2), mat(0x1B1B18, 0.4)); cab.position.set(0, 1.75, -0.2); cab.castShadow = true; g.add(cab);
    var wg = new T.BoxGeometry(0.3, 0.7, 0.8), wm = mat(0x111111);
    [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]].forEach(function (p) { var wh = new T.Mesh(wg, wm); wh.position.set(p[0], 0.45, p[1]); g.add(wh); });
    scene.add(g); return g;
  }
  var tones = [0x1B1B18, 0xFBFAF7, 0x8C8A83, 0x3A3935, 0xC9C6BE];
  rows.forEach(function (rz) {
    for (var k = 0; k < 9; k++) {
      var x = 27 + k * bayW + bayW / 2;
      if (rz === FREE.z && Math.abs(x - FREE.x) < 0.1) continue;
      var pc = makeCar(tones[Math.floor(rnd() * tones.length)]);
      pc.scale.setScalar(0.72); pc.position.set(x, 0.5, rz); if (rz < 40) pc.rotation.y = Math.PI;
    }
  });

  // free bay glow
  var glow = new T.Mesh(new T.PlaneGeometry(2.7, 4.8), new T.MeshBasicMaterial({ color: 0xFFD60A, transparent: true, opacity: 0 }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(FREE.x, 0.56, FREE.z); scene.add(glow);

  // gate
  box(0.8, 3, 0.8, 0x1B1B18, 25.4, 1.5, 35.5, true);
  var boomPivot = new T.Group(); boomPivot.position.set(25.4, 2.7, 35.5); scene.add(boomPivot);
  for (var q = 0; q < 4; q++) {
    var bseg = new T.Mesh(new T.BoxGeometry(0.35, 0.35, 2.2), mat(q % 2 ? 0xFBFAF7 : 0xFFD60A, 0.5));
    bseg.position.z = 1.1 + q * 2.2; bseg.castShadow = true; boomPivot.add(bseg);
  }

  // pin over free bay
  var pin = new T.Group(); pin.position.set(FREE.x, 0, FREE.z); scene.add(pin);
  var head = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 0.8, 32), mat(0xFFD60A, 0.4)); head.rotation.x = Math.PI / 2; head.position.y = 11; head.castShadow = true; pin.add(head);
  var stem = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 9, 8), mat(0x1B1B18)); stem.position.y = 5.5; pin.add(stem);
  var pc2 = document.createElement('canvas'); pc2.width = pc2.height = 128; var cx2 = pc2.getContext('2d');
  cx2.fillStyle = '#0E0E0C'; cx2.font = '700 92px Inter Tight, Helvetica, sans-serif'; cx2.textAlign = 'center'; cx2.textBaseline = 'middle'; cx2.fillText('P', 64, 70);
  var pTex = new T.CanvasTexture(pc2); pTex.encoding = T.sRGBEncoding;
  var pFace = new T.Mesh(new T.PlaneGeometry(3, 3), new T.MeshBasicMaterial({ map: pTex, transparent: true }));
  pFace.position.set(0, 11, 0.42); pin.add(pFace);
  var pBack = pFace.clone(); pBack.rotation.y = Math.PI; pBack.position.z = -0.42; pin.add(pBack);
  var ring = new T.Mesh(new T.RingGeometry(2.4, 2.8, 48), new T.MeshBasicMaterial({ color: 0xFFD60A, transparent: true, opacity: 0.9, side: T.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.6; pin.add(ring);
  pin.scale.setScalar(0.0001);

  // ---- paths ----
  function poly(pts) {
    var segs = [], total = 0;
    for (var k = 0; k < pts.length - 1; k++) { var a = pts[k], b = pts[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a: a, b: b, L: L, s: total }); total += L; }
    return { at: function (u) { var d = Math.max(0, Math.min(1, u)) * total; for (var k = 0; k < segs.length; k++) { var g = segs[k]; if (d <= g.s + g.L || k === segs.length - 1) { var f = g.L ? (d - g.s) / g.L : 0; return [g.a[0] + (g.b[0] - g.a[0]) * f, g.a[1] + (g.b[1] - g.a[1]) * f]; } } }, total: total };
  }
  var loop = poly([[-20, 18], [-20, -22], [-62, -22], [-62, 18], [-20, 18]]);
  var route = poly([[-20, 18], [-6, 18], [18, 18], [22, 22], [22, 38], [26, 40], [40, 40], [FREE.x, 41], [FREE.x, FREE.z]]);

  // route dots
  var dots = [], dotGeo = new T.CylinderGeometry(0.42, 0.42, 0.08, 12), dotMat = new T.MeshBasicMaterial({ color: 0xFFD60A });
  for (var k = 0; k < 46; k++) { var p = route.at(k / 45); var dm = new T.Mesh(dotGeo, dotMat); dm.position.set(p[0], 0.6, p[1]); dm.visible = false; scene.add(dm); dots.push(dm); }

  // hero car + traffic
  var hero = makeCar(0xFFD60A); hero.scale.setScalar(0.9);
  var traffic = [];
  var loops = [
    poly([[-100, -102], [100, -102], [100, -58], [-100, -58], [-100, -102]]),
    poly([[58, -98], [58, 98], [102, 98], [102, -98], [58, -98]]),
    poly([[-138, 62], [62, 62], [62, 98], [-138, 98], [-138, 62]]),
    poly([[-18, -140], [-18, 140]]),
    poly([[-140, 22], [140, 22]]),
    poly([[-60, -60], [-60, 60], [-102, 60], [-102, -60], [-60, -60]])
  ];
  for (var n = 0; n < 14; n++) {
    var tc = makeCar(tones[n % tones.length]); tc.scale.setScalar(0.8);
    traffic.push({ car: tc, path: loops[n % loops.length], off: rnd(), speed: 0.012 + rnd() * 0.02 });
  }

  function place(obj, path, u, ahead) {
    var p = path.at(u), q = path.at(Math.min(1, u + (ahead || 0.004)));
    obj.position.set(p[0], 0.5, p[1]);
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.01) obj.lookAt(q[0], 0.5, q[1]);
  }

  // ---- camera shots keyed by scroll progress ----
  var shots = [
    { p: 0.00, pos: [120, 120, 150], at: [0, 0, 10] },
    { p: 0.14, pos: [40, 90, 120], at: [-30, 0, 0] },
    { p: 0.40, pos: [-2, 48, 62], at: [-42, 0, -2] },
    { p: 0.52, pos: [44, 112, 132], at: [14, 0, 30] },
    { p: 0.64, pos: [48, 100, 124], at: [18, 0, 32] },
    { p: 0.80, pos: [66, 34, 86], at: [34, 0, 38] },
    { p: 1.00, pos: [70, 26, 72], at: [44, 0, 46] }
  ];
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function shot(p) {
    for (var k = 0; k < shots.length - 1; k++) {
      var a = shots[k], b = shots[k + 1];
      if (p <= b.p) { var t = ease((p - a.p) / (b.p - a.p)); return { pos: a.pos.map(function (v, i) { return v + (b.pos[i] - v) * t; }), at: a.at.map(function (v, i) { return v + (b.at[i] - v) * t; }) }; }
    }
    return shots[shots.length - 1];
  }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }

  // ---- DOM story hooks ----
  var caps = Array.prototype.slice.call(document.querySelectorAll('.cap'));
  var chs = Array.prototype.slice.call(document.querySelectorAll('.chapters div'));
  var heroCopy = document.getElementById('heroCopy'), search = document.getElementById('search');
  var lastStage = -1;
  function story(p) {
    var stage = p < 0.1 ? 0 : p < 0.48 ? 1 : p < 0.64 ? 2 : p < 0.86 ? 3 : 4;
    if (stage === lastStage) return; lastStage = stage;
    heroCopy.classList.toggle('gone', stage > 0); search.classList.toggle('gone', stage > 0);
    caps.forEach(function (c) { c.classList.toggle('on', +c.getAttribute('data-c') === stage); });
    chs.forEach(function (c) { c.classList.toggle('on', +c.getAttribute('data-ch') === stage); });
  }

  // ---- loop ----
  var progress = 0, smooth = 0, visible = true, t0 = performance.now();
  function readScroll() {
    var r = section.getBoundingClientRect(), total = section.offsetHeight - innerHeight;
    progress = clamp(-r.top / total, 0, 1); visible = r.bottom > 0 && r.top < innerHeight;
  }
  function resize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w < 700 ? 46 : 32; camera.updateProjectionMatrix();
  }
  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('resize', function () { resize(); readScroll(); });
  resize(); readScroll();

  var tmpAt = new T.Vector3();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    var time = (now - t0) / 1000;
    smooth += (progress - smooth) * (window.nillu && nillu.reduce ? 1 : 0.08);
    var p = smooth;
    story(progress);

    // hero car: 3 scroll-driven laps, then the route into the lot
    if (p < 0.64) {
      var u = p < 0.1 ? (time * 0.05) % 1 : ((seg(p, 0.1, 0.64) * 3) % 1);
      if (p >= 0.1 && seg(p, 0.1, 0.64) >= 0.999) u = 0;
      place(hero, loop, u);
    } else {
      place(hero, route, ease(seg(p, 0.66, 0.92)));
    }

    // discover: pin + route dots
    var disc = seg(p, 0.48, 0.6);
    var s = disc < 1 ? 1 - Math.pow(1 - disc, 3) : 1;
    pin.scale.setScalar(Math.max(0.0001, s));
    pin.position.y = Math.sin(time * 2) * 0.4 * s;
    pin.rotation.y = Math.atan2(camera.position.x - pin.position.x, camera.position.z - pin.position.z);
    var rs = 1 + (time * 0.9 % 1) * 1.8; ring.scale.set(rs, rs, rs); ring.material.opacity = 0.9 * (1 - (time * 0.9 % 1));
    glow.material.opacity = 0.65 * disc * (0.7 + 0.3 * Math.sin(time * 3));
    var shown = Math.floor(seg(p, 0.5, 0.64) * dots.length);
    var driven = Math.floor(ease(seg(p, 0.66, 0.92)) * dots.length);
    dots.forEach(function (d, k) { d.visible = k < shown && k >= driven; });

    // gate opens as the car approaches, closes once it is in
    var open = seg(p, 0.72, 0.78) * (1 - seg(p, 0.86, 0.92));
    boomPivot.rotation.x = -open * 1.35;

    // ambient traffic keeps the city alive
    traffic.forEach(function (c) { place(c.car, c.path, (c.off + time * c.speed) % 1); });

    // camera
    var sh = shot(p), sway = Math.sin(time * 0.15) * 4;
    camera.position.set(sh.pos[0] + sway, sh.pos[1], sh.pos[2] - sway * 0.5);
    tmpAt.set(sh.at[0], sh.at[1], sh.at[2]); camera.lookAt(tmpAt);

    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
})();
