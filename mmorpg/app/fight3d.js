/* 🎮 Soyalar Dunyosi — Ov uchun 3D renderer (Three.js r128)
   Jang mantig'i fight.js da qoladi; bu fayl faqat holatni 3D sahnaga aylantiradi.
   2D koordinata (x: 0..W, y: piksel, yer = G) → 3D (X = (x - W/2)/S, Y = (G - y)/S, Z = 0) */
(function () {
  const BIOME = {
    orman: { ground: ['#1d3a22', '#2a5030', '#132a18'], fog: 0x0b1a14, sky: 0x0d1f1a, props: ['tree', 'tree', 'pine', 'rock', 'bush'], hemi: [0x9fd0ff, 0x1a2a10], sun: 0xbfd8ff },
    tog: { ground: ['#cbd9e8', '#e8f1f8', '#a9bccd'], fog: 0x9cb8d4, sky: 0x8fb0cf, props: ['pine', 'pine', 'rock', 'crystal'], hemi: [0xdfefff, 0x6a7f96], sun: 0xffffff, snow: 1 },
    chol: { ground: ['#b3683a', '#c98a52', '#8e4f28'], fog: 0x6a2a14, sky: 0x8a3a1e, props: ['cactus', 'rock', 'pillar', 'rock'], hemi: [0xffc890, 0x5a2410], sun: 0xffb070 },
    botqoq: { ground: ['#2b3d22', '#3a5228', '#1c2a14'], fog: 0x1f3318, sky: 0x1a2a14, props: ['dead', 'dead', 'bush', 'mush', 'rock'], hemi: [0xb8e080, 0x1a2a10], sun: 0xc8f090 },
    vulqon: { ground: ['#2a1612', '#3a201a', '#1a0c08'], fog: 0x2a0806, sky: 0x2a0604, props: ['rock', 'rock', 'spike', 'lava'], hemi: [0xff8a50, 0x200404], sun: 0xff7040, ember: 1 },
    soyalar: { ground: ['#1c1236', '#271a46', '#120a24'], fog: 0x120828, sky: 0x0e0620, props: ['crystal', 'pillar', 'spike', 'crystal'], hemi: [0xb080ff, 0x100420], sun: 0xc8a0ff },
  };
  const ok = () => { try { const c = document.createElement('canvas'); return !!(window.THREE && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { return false; } };

  function create(stage, o) {
    const T = window.THREE;
    const B = BIOME[o.loc] || BIOME.orman;
    const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    const cvs = renderer.domElement; cvs.className = 'f3d';
    stage.insertBefore(cvs, stage.firstChild);
    const scene = new T.Scene();
    scene.background = new T.Color(B.sky);
    scene.fog = new T.Fog(B.fog, 14, 46);
    const camera = new T.PerspectiveCamera(46, 1, 0.1, 200);
    let W = 1, H = 1, S = 1;

    // ---------- yorug'lik ----------
    scene.add(new T.HemisphereLight(B.hemi[0], B.hemi[1], 0.75));
    const sun = new T.DirectionalLight(B.sun, 1.05);
    sun.position.set(-8, 14, 9); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 10, bottom: -6, near: 1, far: 40 });
    scene.add(sun);
    const rimLight = new T.DirectionalLight(B.hemi[0], 0.65); rimLight.position.set(6, 8, -10); scene.add(rimLight);
    const heroLight = new T.PointLight(o.color, 1.2, 6, 2); scene.add(heroLight);
    const fxLights = [0, 1, 2].map(() => { const l = new T.PointLight(0xffaa55, 0, 7, 2); scene.add(l); return l; });

    // ---------- yer ----------
    function noiseTex(cols, n = 512) {
      const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
      g.fillStyle = cols[0]; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 1600; i++) { g.globalAlpha = 0.12 + Math.random() * 0.25; g.fillStyle = cols[1 + (i % 2)]; g.beginPath(); g.ellipse(Math.random() * n, Math.random() * n, 4 + Math.random() * 26, 3 + Math.random() * 14, Math.random() * 3, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(10, 8); t.encoding = T.sRGBEncoding; return t;
    }
    const ground = new T.Mesh(new T.PlaneGeometry(120, 80), (() => { const tx = noiseTex(B.ground); return new T.MeshStandardMaterial({ map: tx, bumpMap: tx, bumpScale: 0.12, roughness: 0.88, metalness: 0.05 }); })());
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    // jang yo'lagi (sal ochroq)
    const path = new T.Mesh(new T.PlaneGeometry(40, 3.2), new T.MeshStandardMaterial({ color: new T.Color(B.ground[1]).multiplyScalar(1.15), roughness: 1, transparent: true, opacity: 0.55 }));
    path.rotation.x = -Math.PI / 2; path.position.y = 0.01; path.receiveShadow = true; scene.add(path);
    // uzoq fon — joyning rasmi
    if (o.bg) new T.TextureLoader().load(o.bg, tx => {
      tx.encoding = T.sRGBEncoding;
      const bd = new T.Mesh(new T.PlaneGeometry(110, 62), new T.MeshBasicMaterial({ map: tx, fog: false, color: 0xb8b8b8 }));
      bd.position.set(0, 14, -40); scene.add(bd);
    });

    // ---------- bezaklar (low-poly) ----------
    const mat = (c, e) => new T.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.85, emissive: e || 0x000000, emissiveIntensity: e ? 0.9 : 0 });
    const M = {
      trunk: mat(0x4a2e18), leaf: [mat(0x1f4d28), mat(0x2b6a34), mat(0x3d8a42)], pine: mat(0x1d4a34), snow: mat(0xf4fbff),
      rock: mat(B.snow ? 0x8fa3b8 : o.loc === 'vulqon' ? 0x2a1a16 : o.loc === 'chol' ? 0x8a4a2a : 0x5a5f6a), cactus: mat(0x3f6a2a),
      pillar: mat(o.loc === 'soyalar' ? 0x2a1a4a : 0x9a6a4a), dead: mat(0x1e1810), mush: mat(0x9de05a, 0x4a8a20),
      crystal: mat(B.snow ? 0x9fe3ff : 0xb66bff, B.snow ? 0x2a6a8a : 0x5a1aa0), lava: new T.MeshBasicMaterial({ color: 0xff6a1a }), spike: mat(o.loc === 'vulqon' ? 0x1a0a06 : 0x1a1030),
    };
    const G = {
      cone: new T.ConeGeometry(1, 1, 7), cyl: new T.CylinderGeometry(1, 1, 1, 6), ico: new T.IcosahedronGeometry(1, 0),
      dode: new T.DodecahedronGeometry(1, 0), oct: new T.OctahedronGeometry(1, 0), box: new T.BoxGeometry(1, 1, 1),
    };
    function mesh(g, m, sx, sy, sz, x, y, z) { const me = new T.Mesh(g, m); me.scale.set(sx, sy, sz); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; return me; }
    function prop(type, x, z, s) {
      const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = Math.random() * 6;
      if (type === 'tree') { g.add(mesh(G.cyl, M.trunk, 0.14, 1.4, 0.14, 0, 0.7, 0)); [[0, 1.9, 0.9], [-0.4, 1.6, 0.6], [0.45, 1.65, 0.6], [0.05, 2.4, 0.6]].forEach(([a, b, r], i) => g.add(mesh(G.ico, M.leaf[i % 3], r, r, r, a, b, 0))); }
      else if (type === 'pine') { g.add(mesh(G.cyl, M.trunk, 0.1, 0.6, 0.1, 0, 0.3, 0)); [[0.9, 1.0, 0.9], [0.7, 0.9, 1.5], [0.5, 0.8, 2.0]].forEach(([r, h, y]) => { g.add(mesh(G.cone, M.pine, r, h, r, 0, y, 0)); if (B.snow) g.add(mesh(G.cone, M.snow, r * 0.45, h * 0.35, r * 0.45, 0, y + h * 0.33, 0)); }); }
      else if (type === 'rock') g.add(mesh(G.dode, M.rock, 0.7, 0.5, 0.6, 0, 0.3, 0));
      else if (type === 'bush') [[0, 0.3, 0.45], [0.35, 0.25, 0.35], [-0.3, 0.25, 0.35]].forEach(([a, b, r], i) => g.add(mesh(G.ico, M.leaf[i % 3], r, r * 0.8, r, a, b, 0)));
      else if (type === 'cactus') { g.add(mesh(G.cyl, M.cactus, 0.16, 1.6, 0.16, 0, 0.8, 0)); g.add(mesh(G.cyl, M.cactus, 0.1, 0.6, 0.1, 0.32, 1.0, 0)); g.add(mesh(G.cyl, M.cactus, 0.1, 0.5, 0.1, -0.3, 0.8, 0)); }
      else if (type === 'pillar') { g.add(mesh(G.box, M.pillar, 0.5, 2.6, 0.5, 0, 1.3, 0)); g.add(mesh(G.box, M.pillar, 0.8, 0.2, 0.8, 0, 2.65, 0)); }
      else if (type === 'dead') { g.add(mesh(G.cyl, M.dead, 0.1, 2.2, 0.1, 0, 1.1, 0)); const b1 = mesh(G.cyl, M.dead, 0.06, 0.9, 0.06, 0.25, 1.8, 0); b1.rotation.z = -0.8; g.add(b1); const b2 = mesh(G.cyl, M.dead, 0.05, 0.7, 0.05, -0.2, 1.5, 0); b2.rotation.z = 0.9; g.add(b2); }
      else if (type === 'mush') { g.add(mesh(G.cyl, mat(0xe8dcc8), 0.05, 0.25, 0.05, 0, 0.12, 0)); g.add(mesh(G.ico, M.mush, 0.18, 0.1, 0.18, 0, 0.27, 0)); }
      else if (type === 'crystal') [[0, 0.8, 0.28, 1.6], [0.3, 0.5, 0.18, 1.0], [-0.28, 0.45, 0.16, 0.9]].forEach(([a, b, r, h]) => { const c = mesh(G.oct, M.crystal, r, h * 0.6, r, a, b, 0); c.rotation.z = a * 0.6; g.add(c); });
      else if (type === 'spike') [[0, 0.7, 1.4], [0.35, 0.45, 0.9], [-0.3, 0.4, 0.8]].forEach(([a, b, h]) => g.add(mesh(G.cone, M.spike, 0.25, h, 0.25, a, b, 0)));
      else if (type === 'lava') { const l = new T.Mesh(new T.CircleGeometry(1, 16), M.lava); l.rotation.x = -Math.PI / 2; l.position.y = 0.02; l.scale.set(1.4, 0.8, 1); g.add(l); }
      scene.add(g); return g;
    }
    for (let i = 0; i < 46; i++) { const z = -4 - Math.random() * 24, x = (Math.random() - 0.5) * (30 + -z * 1.6); prop(B.props[i % B.props.length], x, z, 0.8 + Math.random() * 0.9); }
    for (let i = 0; i < 6; i++) { const side = i % 2 ? 1 : -1; prop(B.props[i % B.props.length], side * (7.5 + Math.random() * 4), 2.6 + Math.random() * 2, 0.9 + Math.random() * 0.5); }

    // ---------- qahramon (3D) ----------
    const col = new T.Color(o.color);
    const hero = new T.Group(); scene.add(hero);
    const HS = 1.3; // qahramon o'lchami
    const cloakM = new T.MeshStandardMaterial({ color: col, flatShading: true, roughness: 0.7, emissive: 0x000000 });
    const darkM = new T.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.45), flatShading: true, roughness: 0.8 });
    const skinM = new T.MeshStandardMaterial({ color: 0xe8c4a0, roughness: 0.6 });
    const legM = new T.MeshStandardMaterial({ color: 0x1b1530, roughness: 0.9 });
    const goldM = new T.MeshStandardMaterial({ color: 0xffcf5a, metalness: 0.8, roughness: 0.3 });
    const steelM = new T.MeshStandardMaterial({ color: 0xe9eef5, metalness: 0.9, roughness: 0.25, emissive: col, emissiveIntensity: 0.15 });
    const legs = [-0.12, 0.12].map(x => { const p = new T.Group(); p.position.set(x, 0.5, 0); const l = mesh(G.box, legM, 0.13, 0.5, 0.14, 0, -0.25, 0); p.add(l); hero.add(p); return p; });
    const body = mesh(G.cone, cloakM, 0.42, 1.05, 0.38, 0, 0.92, 0); body.rotation.y = Math.PI / 7; hero.add(body);
    hero.add(mesh(G.cyl, goldM, 0.24, 0.05, 0.22, 0, 0.95, 0));
    const head = mesh(new T.SphereGeometry(1, 14, 10), skinM, 0.16, 0.17, 0.16, 0, 1.52, 0); hero.add(head);
    const hood = mesh(new T.SphereGeometry(1, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), darkM, 0.22, 0.25, 0.22, -0.02, 1.54, 0); hero.add(hood);
    const cape = mesh(G.box, darkM, 0.08, 0.9, 0.46, -0.24, 1.0, 0); cape.rotation.z = 0.18; hero.add(cape);
    const eyeM = new T.MeshBasicMaterial({ color: col }); [0.06, -0.06].forEach(z => hero.add(mesh(new T.SphereGeometry(1, 6, 6), eyeM, 0.022, 0.022, 0.022, 0.14, 1.54, z)));
    const arm = new T.Group(); arm.position.set(0.16, 1.18, 0); hero.add(arm);
    const sword = new T.Group(); arm.add(sword);
    sword.add(mesh(G.box, steelM, 0.06, 0.95, 0.02, 0, 0.55, 0));
    sword.add(mesh(G.box, goldM, 0.24, 0.05, 0.06, 0, 0.06, 0));
    sword.add(mesh(G.cyl, legM, 0.025, 0.18, 0.025, 0, -0.05, 0));
    const ring = new T.Mesh(new T.RingGeometry(0.42, 0.5, 32), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; scene.add(ring);
    const trail = [];

    // ---------- maxluqlar (3D muhitdagi sprite) ----------
    const blobG = new T.CircleGeometry(1, 20), blobM = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false });
    const mons = new Map();
    function monObj(e) {
      let m = mons.get(e);
      if (m) return m;
      // har bir maxluqqa alohida tekstura (o'ng/chapga burilishi uchun); rasm brauzer keshidan olinadi
      let map = null;
      if (e.img) { map = new T.TextureLoader().load(e.img); map.encoding = T.sRGBEncoding; map.wrapS = T.RepeatWrapping; }
      const sp = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, color: 0xffffff, depthWrite: false, alphaTest: 0.05 }));
      sp.center.set(0.5, 0.06);
      const blob = new T.Mesh(blobG, blobM); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.015;
      const aura = e.boss ? new T.PointLight(0xff3b4e, 1.6, 7, 2) : null;
      scene.add(sp); scene.add(blob); if (aura) scene.add(aura);
      const warn = new T.Mesh(new T.RingGeometry(0.6, 0.9, 32), new T.MeshBasicMaterial({ color: 0xff3048, transparent: true, opacity: 0, depthWrite: false })); warn.rotation.x = -Math.PI / 2; warn.position.y = 0.03; scene.add(warn);
      m = { sp, blob, aura, warn, flip: 1 }; mons.set(e, m); return m;
    }

    // ---------- effektlar ----------
    const MAXP = 500, pGeo = new T.BufferGeometry(), pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3);
    pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new T.BufferAttribute(pCol, 3));
    const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c); })();
    const points = new T.Points(pGeo, new T.PointsMaterial({ size: 0.22, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    scene.add(points);
    // atmosfera zarralari (qor / uchqun / yaltiroq qo'ng'iz)
    const AMB = 160, aGeo = new T.BufferGeometry(), aPos = new Float32Array(AMB * 3);
    for (let i = 0; i < AMB; i++) { aPos[i * 3] = (Math.random() - 0.5) * 30; aPos[i * 3 + 1] = Math.random() * 10; aPos[i * 3 + 2] = -14 + Math.random() * 18; }
    aGeo.setAttribute('position', new T.BufferAttribute(aPos, 3));
    const amb = new T.Points(aGeo, new T.PointsMaterial({ size: B.snow ? 0.12 : 0.1, map: dot, color: B.snow ? 0xffffff : B.ember ? 0xff8a3a : o.loc === 'soyalar' ? 0xc8a0ff : 0xd6ff6a, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending }));
    scene.add(amb);
    const projPool = [], zonePool = [], arcPool = [], boltPool = [];
    const sphereG = new T.SphereGeometry(1, 12, 10);
    function pooled(pool, i, make) { if (!pool[i]) { pool[i] = make(); scene.add(pool[i]); } pool[i].visible = true; return pool[i]; }
    const arcG = new T.TorusGeometry(1, 0.05, 6, 28, Math.PI * 1.1);

    // ---------- koordinatalar ----------
    const X = x => (x - W / 2) / S, Y = (y, gr) => (gr - y) / S;
    const v3 = new T.Vector3();
    let camX = 0, groundY = 0;
    function toScreen(x, y) { v3.set(X(x), Y(y, groundY), 0).project(camera); return { x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H }; }
    function resize(w, h) {
      W = w; H = h; S = W / 11;
      renderer.setSize(W, H, false); cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
      camera.aspect = W / H; camera.updateProjectionMatrix();
    }

    // ---------- kadr ----------
    
    function render(st) {
      const { hero: h, enemies, proj, parts, zones, slashes, bolts, elapsed, shake, G: gr, u } = st;
      groundY = gr;
      const t = elapsed;
      // kamera
      const aspect = W / H, fovT = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      const dist = T.MathUtils.clamp(12 / (2 * fovT * aspect), 7.5, 22);
      camX += (X(h.x) * 0.35 - camX) * 0.08;
      const sx = shake ? (Math.random() - 0.5) * shake / S * 1.5 : 0, sy = shake ? (Math.random() - 0.5) * shake / S * 1.5 : 0;
      camera.position.set(camX + sx, dist * 0.2 + 1.3 + sy, dist);
      camera.lookAt(camX, 1.9, -2);
      // qahramon
      const hx = X(h.x);
      hero.position.set(hx, 0, 0); hero.scale.setScalar(HS);
      hero.rotation.y = h.face > 0 ? 0 : Math.PI;
      const run = h.st === 'run' ? Math.sin(h.run) : 0;
      legs[0].rotation.z = run * 0.6; legs[1].rotation.z = -run * 0.6;
      hero.position.y = h.st === 'idle' ? Math.sin(t * 3) * 0.02 : Math.abs(run) * 0.05;
      let ang = -0.5;
      if (h.st === 'atk') { const k = Math.min(1, h.t / (h.combo === 3 ? 0.2 : 0.13)); ang = h.combo === 2 ? 1.6 - k * 3.0 : 2.4 - k * 3.3; }
      if (h.st === 'dash') ang = -1.4;
      arm.rotation.z = -ang;
      hero.rotation.z = h.st === 'dead' ? (h.face > 0 ? 1.4 : -1.4) : 0;
      hero.visible = !(h.inv > 0 && h.st !== 'dash' && Math.floor(t * 20) % 2);
      cloakM.emissive.setRGB(h.hurt > 0 ? h.hurt * 3 : 0, 0, 0);
      steelM.emissiveIntensity = h.critNext ? 0.8 + Math.sin(t * 12) * 0.3 : 0.15;
      ring.position.x = hx; ring.material.opacity = 0.35 + Math.sin(t * 4) * 0.15;
      heroLight.position.set(hx + h.face * 0.3, 1.3, 0.6); heroLight.intensity = 0.9 + Math.sin(t * 6) * 0.2;
      // dash izi
      if (h.st === 'dash' && Math.random() < 0.7) { const g = hero.clone(); g.traverse(c => { if (c.isMesh) { c.material = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35 }); c.castShadow = false; } }); scene.add(g); trail.push({ g, a: 0.35 }); }
      for (let i = trail.length - 1; i >= 0; i--) { const tr = trail[i]; tr.a -= 0.03; tr.g.traverse(c => { if (c.material) c.material.opacity = tr.a; }); if (tr.a <= 0) { scene.remove(tr.g); trail.splice(i, 1); } }
      // maxluqlar
      for (const e of enemies) {
        const m = monObj(e);
        const vis = e.alpha > 0;
        m.sp.visible = m.blob.visible = vis; if (m.aura) m.aura.visible = vis && !e.dead;
        if (!vis) { m.warn.visible = false; continue; }
        const size = e.size / S * 2.15;
        let sx2 = 1, sy2 = 1, oy = 0, ox = 0;
        if (e.st === 'walk') oy = Math.abs(Math.sin(e.bob * 9)) * 0.12;
        else oy = Math.sin(e.bob * 2.5) * 0.04;
        if (e.st === 'windup') { const k = 1 - e.t / e.tw; sx2 = 1 - k * 0.1; sy2 = 1 + k * 0.1; ox = -e.face * k * 0.25; if (e.move === 'slam') oy += k * 1.2; }
        if (e.st === 'strike') { sx2 = 1.15; sy2 = 0.9; ox = e.face * 0.25; }
        if (e.st === 'dying') { sy2 = e.alpha; }
        const ex = X(e.x) + ox;
        m.sp.position.set(ex, oy, 0.05);
        m.sp.scale.set(size * sx2, size * sy2, 1);
        const want = e.face > 0 ? -1 : 1;
        if (m.sp.material.map && m.flip !== want) { m.flip = want; m.sp.material.map.repeat.x = want; m.sp.material.map.offset.x = want < 0 ? 1 : 0; }
        const c = m.sp.material.color;
        if (e.flash > 0) c.setRGB(3, 3, 3);
        else if (e.st === 'windup') { const k = 1 - e.t / e.tw; c.setRGB(1 + k * 0.8, 1 - k * 0.4, 1 - k * 0.4); }
        else if (e.slow > 0) c.setRGB(0.7, 0.9, 1.4);
        else if (e.stun > 0) c.setRGB(1.1, 1.1, 0.8);
        else c.setRGB(1, 1, 1);
        m.sp.material.opacity = e.alpha;
        m.blob.position.set(ex, 0.015, 0); m.blob.scale.set(size * 0.22, size * 0.09, 1); m.blob.material.opacity = 0.45 * e.alpha;
        if (m.aura) { m.aura.position.set(ex, 1.2, 0.8); m.aura.intensity = (e.rage ? 2.6 : 1.4) + Math.sin(t * 5) * 0.4; }
        m.warn.visible = e.st === 'windup' && !e.dead;
        if (m.warn.visible) { const k = 1 - e.t / e.tw; m.warn.position.set(ex, 0.03, 0); m.warn.scale.setScalar(size * 0.25 * (0.6 + k * 0.6)); m.warn.material.opacity = 0.35 + k * 0.5; }
      }
      // snaryadlar
      let li = 0;
      projPool.forEach(p => p.visible = false); fxLights.forEach(l => l.intensity = 0);
      proj.forEach((p, i) => {
        const me = pooled(projPool, i, () => new T.Mesh(sphereG, new T.MeshBasicMaterial({ color: 0xffffff })));
        me.material.color.set(p.color); me.position.set(X(p.x), Y(p.y, gr), 0.2); me.scale.setScalar(p.r / S * 1.3);
        if (li < fxLights.length) { const l = fxLights[li++]; l.color.set(p.color); l.intensity = 2.2; l.position.copy(me.position); }
      });
      // zarralar
      const n = Math.min(MAXP, parts.length), tc = new T.Color();
      for (let i = 0; i < n; i++) {
        const p = parts[i]; if (p.z3 === undefined) p.z3 = (Math.random() - 0.5) * 1.2;
        pPos[i * 3] = X(p.x); pPos[i * 3 + 1] = Y(p.y, gr); pPos[i * 3 + 2] = p.z3;
        tc.set(p.color); const a = 1 - p.t / p.life; pCol[i * 3] = tc.r * a; pCol[i * 3 + 1] = tc.g * a; pCol[i * 3 + 2] = tc.b * a;
      }
      pGeo.setDrawRange(0, n); pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
      points.material.size = 0.18 * (u || 1);
      // atmosfera
      for (let i = 0; i < AMB; i++) {
        if (B.snow) { aPos[i * 3 + 1] -= 0.02; aPos[i * 3] += Math.sin(t + i) * 0.004; }
        else if (B.ember) aPos[i * 3 + 1] += 0.015;
        else { aPos[i * 3 + 1] += Math.sin(t * 0.8 + i) * 0.004; aPos[i * 3] += Math.cos(t * 0.6 + i) * 0.004; }
        if (aPos[i * 3 + 1] < 0) aPos[i * 3 + 1] = 10; if (aPos[i * 3 + 1] > 10) aPos[i * 3 + 1] = 0;
      }
      aGeo.attributes.position.needsUpdate = true;
      // yerdagi zonalar (boss zarbasi)
      zonePool.forEach(z => z.visible = false);
      zones.forEach((z, i) => {
        const me = pooled(zonePool, i, () => { const r = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ color: 0xff2a3a, transparent: true, depthWrite: false })); r.rotation.x = -Math.PI / 2; return r; });
        const k = 1 - z.t / z.tw; me.position.set(X(z.x), 0.025, 0); me.scale.setScalar(z.r / S * (0.4 + k * 0.6)); me.material.opacity = 0.2 + k * 0.4;
      });
      // zarba yoylari va to'lqin
      arcPool.forEach(a => a.visible = false);
      slashes.forEach((s, i) => {
        const k = s.t / s.len;
        const me = pooled(arcPool, i, () => new T.Mesh(arcG, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })));
        if (s.type === 'arc') { me.geometry = arcG; me.material.color.set(0xffffff); me.position.set(X(s.x), 1.15, 0.15); me.rotation.set(0, s.dir > 0 ? 0 : Math.PI, -1.25 + k * 0.5); me.scale.setScalar((s.big ? 1.6 : 1.25) * (0.9 + k * 0.2)); me.material.opacity = 1 - k; }
        else { me.material.color.set(0x9be0ff); me.position.set(X(s.x) + s.dir * 2.5 * Math.min(1, k * 1.6), 0.6, 0); me.rotation.set(0, Math.PI / 2, 0); me.scale.setScalar(1.2 + k * 2); me.material.opacity = 0.9 * (1 - k); }
      });
      boltPool.forEach(b => b.visible = false);
      bolts.forEach((b, i) => {
        const me = pooled(boltPool, i, () => new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xf4ff9a, transparent: true })));
        const pts = []; let x = X(b.x); for (let y = 9; y > 0; y -= 0.7) pts.push(new T.Vector3(x + (Math.random() - 0.5) * 0.5, y, 0.2));
        pts.push(new T.Vector3(X(b.x), 0.1, 0.2)); me.geometry.setFromPoints(pts); me.material.opacity = 1 - b.t / 0.3;
        if (li < fxLights.length) { const l = fxLights[li++]; l.color.set(0xeaff9a); l.intensity = 4 * (1 - b.t / 0.3); l.position.set(X(b.x), 2, 1); }
      });
      renderer.render(scene, camera);
    }
    function dispose() {
      renderer.dispose(); cvs.remove();
      scene.traverse(o2 => { if (o2.geometry) o2.geometry.dispose(); if (o2.material) [].concat(o2.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
    }
    return { render, resize, toScreen, dispose };
  }
  window.Fight3D = { ok, create };
})();
