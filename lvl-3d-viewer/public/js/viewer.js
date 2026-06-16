/* ─────────────────────────────────────────────
   LVL 3D Viewer — viewer.js
   lalivingston.com
───────────────────────────────────────────── */

const canvas   = document.getElementById('three-canvas');
const viewport = document.getElementById('viewport');

// ── Renderer ──────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
renderer.outputEncoding    = THREE.sRGBEncoding;
renderer.toneMapping       = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.physicallyCorrectLights = true;

// ── Scene ─────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050505);

// ── Camera ────────────────────────────────────
const camera = new THREE.PerspectiveCamera(45, 1, 0.001, 10000);
camera.position.set(0, 1.5, 4);

// ── Controls ──────────────────────────────────
const controls = new THREE.OrbitControls(camera, canvas);
controls.enableDamping  = true;
controls.dampingFactor  = 0.07;
controls.minDistance    = 0.01;
controls.maxDistance    = 1000;

// ── Lights ────────────────────────────────────
const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
dirLight.position.set(5, 8, 5);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.left = dirLight.shadow.camera.bottom = -20;
dirLight.shadow.camera.right = dirLight.shadow.camera.top  =  20;
dirLight.shadow.camera.near  = 0.1;
dirLight.shadow.camera.far   = 200;
dirLight.shadow.bias = -0.001;
scene.add(dirLight);

const fillLight = new THREE.DirectionalLight(0xC8A97E, 0.3);
fillLight.position.set(-5, 2, -3);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffeedd, 0.2);
rimLight.position.set(0, 5, -5);
scene.add(rimLight);

// ── Grid & Shadow plane ───────────────────────
const gridHelper = new THREE.GridHelper(20, 40, 0x222218, 0x1a1a16);
scene.add(gridHelper);

const shadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.ShadowMaterial({ opacity: 0.3 })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

// ── State ─────────────────────────────────────
let currentModel = null;
let allMeshes    = [];
let viewMode     = 'solid';
const originalMaterials = new Map();

// ── Resize ────────────────────────────────────
function resize() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewport);
resize();

// ── Render loop ───────────────────────────────
(function loop() {
  requestAnimationFrame(loop);
  controls.update();
  renderer.render(scene, camera);
})();

// ── Loading UI ────────────────────────────────
function showLoading(text) {
  document.getElementById('loading').classList.add('show');
  document.getElementById('loading-text').textContent = text || 'Loading…';
}
function hideLoading() {
  document.getElementById('loading').classList.remove('show');
}

// ── Load model (FileReader — no XHR) ──────────
function loadModel(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  showLoading('Reading ' + file.name + ' …');
  clearModel();

  const onErr = (err) => {
    hideLoading();
    showToast('Error: ' + (err && err.message ? err.message : err));
    console.error(err);
  };

  if (ext === 'obj') {
    const r = new FileReader();
    r.onload = (e) => {
      try {
        const obj = new THREE.OBJLoader().parse(e.target.result);
        obj.traverse(child => {
          if (!child.isMesh) return;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          child.material = mats.map(m => new THREE.MeshStandardMaterial({
            color: (m && m.color) ? m.color : new THREE.Color(0xcccccc),
            metalness: 0, roughness: 0.5
          }));
          if (child.material.length === 1) child.material = child.material[0];
        });
        addToScene(obj, file.name);
      } catch (err) { onErr(err); }
    };
    r.onerror = () => onErr({ message: 'Could not read file' });
    r.readAsText(file);

  } else if (ext === 'stl') {
    const r = new FileReader();
    r.onload = (e) => {
      try {
        const geo = new THREE.STLLoader().parse(e.target.result);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.1, roughness: 0.5 }));
        mesh.name = file.name.replace(/\.stl$/i, '');
        const g = new THREE.Group(); g.add(mesh);
        addToScene(g, file.name);
      } catch (err) { onErr(err); }
    };
    r.onerror = () => onErr({ message: 'Could not read file' });
    r.readAsArrayBuffer(file);

  } else if (ext === 'glb' || ext === 'gltf') {
    const r = new FileReader();
    r.onload = (e) => {
      try {
        new THREE.GLTFLoader().parse(e.target.result, '', gltf => addToScene(gltf.scene, file.name), onErr);
      } catch (err) { onErr(err); }
    };
    r.onerror = () => onErr({ message: 'Could not read file' });
    r.readAsArrayBuffer(file);

  } else {
    hideLoading();
    showToast('Unsupported format. Use GLB, GLTF, OBJ or STL.');
  }
}

function clearModel() {
  if (currentModel) { scene.remove(currentModel); currentModel = null; }
  allMeshes = [];
  originalMaterials.clear();
}

function addToScene(obj, name) {
  currentModel = obj;

  obj.traverse(child => {
    if (!child.isMesh) return;
    child.castShadow    = true;
    child.receiveShadow = true;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => { if (m) originalMaterials.set(child.uuid + (m.uuid || ''), m.clone()); });
  });

  // Center & scale to 2.5 units
  const box    = new THREE.Box3().setFromObject(obj);
  const center = box.getCenter(new THREE.Vector3());
  const size   = box.getSize(new THREE.Vector3());
  const scale  = 2.5 / (Math.max(size.x, size.y, size.z) || 1);
  obj.scale.setScalar(scale);
  obj.position.sub(center.multiplyScalar(scale));
  const box2 = new THREE.Box3().setFromObject(obj);
  obj.position.y -= box2.min.y; // sit on floor

  scene.add(obj);
  reapplyAllMaps();
  collectMeshes(obj);
  frameModel();
  hideLoading();

  document.getElementById('drop-zone').classList.add('hidden');
  document.getElementById('hud').style.display     = 'flex';
  document.getElementById('env-picker').style.display = 'flex';
  document.getElementById('hud-name').textContent  = name;

  const s3 = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
  document.getElementById('inf-size').textContent =
    'X:' + s3.x.toFixed(2) + '  Y:' + s3.y.toFixed(2) + '  Z:' + s3.z.toFixed(2);

  showToast('Loaded — ' + allMeshes.length + ' mesh(es)');
}

function collectMeshes(obj) {
  allMeshes = [];
  let tris = 0, verts = 0;
  const ms = new Set();

  obj.traverse(child => {
    if (!child.isMesh) return;
    allMeshes.push(child);
    const geo = child.geometry;
    if (geo) {
      if (geo.index)                    tris  += geo.index.count / 3;
      else if (geo.attributes.position) tris  += geo.attributes.position.count / 3;
      if (geo.attributes.position)      verts += geo.attributes.position.count;
    }
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => m && ms.add(m.uuid));
  });

  document.getElementById('inf-tri').textContent  = fmt(Math.round(tris));
  document.getElementById('inf-vert').textContent = fmt(Math.round(verts));
  document.getElementById('inf-mesh').textContent = allMeshes.length;
  document.getElementById('inf-mat').textContent  = ms.size;
  document.getElementById('hud-polys').textContent = fmt(Math.round(tris));
  buildMeshList();
}

function buildMeshList() {
  const list = document.getElementById('mesh-list');
  if (!allMeshes.length) {
    list.innerHTML = '<div style="font-size:10px;color:var(--text3);text-align:center;padding:14px;letter-spacing:.08em">NO MESHES</div>';
    return;
  }
  list.innerHTML = allMeshes.map((m, i) => `
    <div class="mesh-item" onclick="selectMesh(${i})">
      <div class="mesh-icon">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3">
          <polygon points="8,2 14,5.5 14,10.5 8,14 2,10.5 2,5.5"/>
        </svg>
      </div>
      <span class="mesh-name" title="${m.name || 'Mesh ' + i}">${m.name || 'Mesh ' + i}</span>
      <span class="mesh-vis" onclick="event.stopPropagation(); toggleVis(${i}, this)">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3">
          <path d="M1 8C2.5 4.5 5 3 8 3s5.5 1.5 7 5c-1.5 3.5-4 5-7 5s-5.5-1.5-7-5z"/>
          <circle cx="8" cy="8" r="2"/>
        </svg>
      </span>
    </div>`).join('');
}

function selectMesh(i) {
  document.querySelectorAll('.mesh-item').forEach((el, j) => el.classList.toggle('selected', j === i));
}
function toggleVis(i, btn) {
  allMeshes[i].visible = !allMeshes[i].visible;
  btn.style.opacity = allMeshes[i].visible ? '1' : '0.3';
}

// ── Demo scene ────────────────────────────────
function loadDemo() {
  showLoading('Building demo scene…');
  clearModel();
  document.getElementById('drop-zone').classList.add('hidden');
  setTimeout(() => {
    const g = new THREE.Group();
    [
      [new THREE.SphereGeometry(0.5, 64, 64),          0xC8A97E, -0.9, 0.5,  0,   'Sphere',   0.6, 0.2],
      [new THREE.BoxGeometry(0.8, 0.8, 0.8),            0xF0EDE8,  0.9, 0.4,  0,   'Box',      0.05, 0.7],
      [new THREE.TorusGeometry(0.38, 0.14, 32, 64),     0x888880,  0,   0.4, -0.9, 'Torus',    0.9, 0.1],
      [new THREE.CylinderGeometry(0.28, 0.36, 0.8, 32), 0xA8895E,  0,   0.4,  0.9, 'Cylinder', 0.4, 0.4],
    ].forEach(([geo, col, x, y, z, nm, metal, rough]) => {
      const mat  = new THREE.MeshStandardMaterial({ color: col, metalness: metal, roughness: rough });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = nm; mesh.position.set(x, y, z); mesh.castShadow = true;
      g.add(mesh);
    });
    addToScene(g, 'LVL Demo Scene');
  }, 80);
}

// ── View modes ────────────────────────────────
function setViewMode(mode, btn) {
  viewMode = mode;
  document.querySelectorAll('.vt-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  if (!currentModel) return;

  currentModel.traverse(child => {
    if (!child.isMesh) return;
    if (mode === 'wireframe') {
      child.material = new THREE.MeshBasicMaterial({ color: 0xC8A97E, wireframe: true });
    } else if (mode === 'normals') {
      child.material = new THREE.MeshNormalMaterial();
    } else {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      child.material = mats.map(m => {
        const k = child.uuid + (m && m.uuid ? m.uuid : '');
        const o = originalMaterials.get(k);
        return o ? o.clone() : new THREE.MeshStandardMaterial({ color: 0xcccccc });
      });
      if (child.material.length === 1) child.material = child.material[0];
      Object.keys(loadedTextures).forEach(k => applyMapToMeshes(k, loadedTextures[k]));
    }
  });
}

// ── Camera helpers ────────────────────────────
function resetCamera() {
  camera.position.set(0, 1.5, 4);
  controls.target.set(0, 0, 0);
  controls.update();
}

function frameModel() {
  if (!currentModel) return;
  const box    = new THREE.Box3().setFromObject(currentModel);
  const center = box.getCenter(new THREE.Vector3());
  const size   = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const dist   = maxDim / (2 * Math.tan(camera.fov * Math.PI / 360)) * 1.6;
  camera.position.set(center.x + dist * 0.4, center.y + dist * 0.5, center.z + dist);
  controls.target.copy(center);
  camera.near = dist * 0.001;
  camera.far  = dist * 100;
  camera.updateProjectionMatrix();
  controls.update();
}

function setCameraPreset(p) {
  if (!currentModel) { showToast('Load a model first'); return; }
  const box = new THREE.Box3().setFromObject(currentModel);
  const c   = box.getCenter(new THREE.Vector3());
  const s   = box.getSize(new THREE.Vector3());
  const d   = Math.max(s.x, s.y, s.z) * 2.5;
  camera.position.set(c.x, p === 'top' ? c.y + d : c.y, p === 'front' ? c.z + d : c.z + 0.001);
  controls.target.copy(c);
  controls.update();
}

function zoomStep(dir) {
  const v = camera.position.clone().sub(controls.target);
  v.multiplyScalar(1 - dir * 0.15);
  camera.position.copy(controls.target.clone().add(v));
  controls.update();
}

// ── Material controls ─────────────────────────
function setMatProp(prop, el) {
  const val = parseFloat(el.value);
  document.getElementById(prop === 'metalness' ? 'vl-metal' : 'vl-rough').textContent = val.toFixed(2);
  if (!currentModel) return;
  currentModel.traverse(child => {
    if (!child.isMesh || viewMode !== 'solid') return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => { if (m && m[prop] !== undefined) m[prop] = val; });
  });
}

function setMatColor(v) {
  if (!currentModel) return;
  const c = new THREE.Color(v);
  currentModel.traverse(child => {
    if (!child.isMesh || viewMode !== 'solid') return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => { if (m && m.color) m.color.set(c); });
  });
}

function setEmissiveColor(v) {
  if (!currentModel) return;
  const c = new THREE.Color(v);
  currentModel.traverse(child => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => { if (m && m.emissive) m.emissive.set(c); });
  });
}

function setEmissiveIntensity(el) {
  const v = parseFloat(el.value);
  document.getElementById('vl-emi').textContent = v.toFixed(1);
  if (!currentModel) return;
  currentModel.traverse(child => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => { if (m && m.emissiveIntensity !== undefined) m.emissiveIntensity = v; });
  });
}

function toggleDoubleSide(btn) {
  btn.classList.toggle('on');
  const side = btn.classList.contains('on') ? THREE.DoubleSide : THREE.FrontSide;
  if (!currentModel) return;
  currentModel.traverse(child => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => { if (m) m.side = side; });
  });
}

function toggleFlatShading(btn) {
  btn.classList.toggle('on');
  const flat = btn.classList.contains('on');
  if (!currentModel) return;
  currentModel.traverse(child => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => { if (m) { m.flatShading = flat; m.needsUpdate = true; } });
  });
}

// ── Environment presets ───────────────────────
const envPresets = {
  studio:  { amb: 0.8,  dir: 1.5, fill: 0.3 },
  sunset:  { amb: 0.5,  dir: 2.0, fill: 0.2 },
  forest:  { amb: 1.0,  dir: 0.8, fill: 0.5 },
  neutral: { amb: 1.2,  dir: 0.8, fill: 0.7 },
};

function setEnv(name, el) {
  document.querySelectorAll('.env-dot').forEach(d => d.classList.remove('active'));
  el.classList.add('active');
  const p = envPresets[name];
  ambientLight.intensity = p.amb;
  dirLight.intensity     = p.dir;
  fillLight.intensity    = p.fill;
  document.getElementById('sl-amb').value  = p.amb;
  document.getElementById('sl-dir').value  = p.dir;
  document.getElementById('sl-fill').value = p.fill;
  document.getElementById('vl-amb').textContent  = p.amb.toFixed(2);
  document.getElementById('vl-dir').textContent  = p.dir.toFixed(2);
  document.getElementById('vl-fill').textContent = p.fill.toFixed(2);
}

// ── Scene toggles ─────────────────────────────
function toggleSection(id)      { document.getElementById(id).classList.toggle('collapsed'); }
function toggleGrid(btn)        { btn.classList.toggle('on'); gridHelper.visible = btn.classList.contains('on'); }
function toggleShadows(btn)     { btn.classList.toggle('on'); renderer.shadowMap.enabled = shadowPlane.visible = btn.classList.contains('on'); }
function toggleAutoRotate(btn)  { btn.classList.toggle('on'); controls.autoRotate = btn.classList.contains('on'); }

function setTool(tool, btn) {
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  if (tool === 'orbit') {
    controls.enableRotate = true; controls.enablePan = false;
    controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  }
  if (tool === 'pan') {
    controls.enableRotate = false; controls.enablePan = true;
    controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  }
}

function switchTab(name, btn) {
  document.querySelectorAll('.panel-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
  document.getElementById('tab-' + name).classList.add('active');
}

// ── Screenshot ────────────────────────────────
function takeScreenshot() {
  renderer.render(scene, camera);
  canvas.toBlob(blob => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'lvl_render.png';
    a.click();
    showToast('Screenshot saved');
  });
}

function toggleFullscreen() {
  if (!document.fullscreenElement) viewport.requestFullscreen?.();
  else document.exitFullscreen?.();
}

// ── File input & drag/drop ────────────────────
document.getElementById('file-input').addEventListener('change', e => {
  if (e.target.files[0]) loadModel(e.target.files[0]);
  e.target.value = '';
});

const dz = document.getElementById('drop-zone');
viewport.addEventListener('dragover',  e => { e.preventDefault(); dz.classList.add('dragging'); });
viewport.addEventListener('dragleave', ()  => dz.classList.remove('dragging'));
viewport.addEventListener('drop', e => {
  e.preventDefault();
  dz.classList.remove('dragging');
  if (e.dataTransfer.files[0]) loadModel(e.dataTransfer.files[0]);
});

// ── Toast ─────────────────────────────────────
let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

// ── Utils ─────────────────────────────────────
function fmt(n) { return n.toLocaleString('en'); }

// ── Keyboard shortcuts ────────────────────────
document.addEventListener('keydown', e => {
  if (document.activeElement.tagName === 'INPUT') return;
  if (e.key === 'f' || e.key === 'F') frameModel();
  if (e.key === 'r' || e.key === 'R') resetCamera();
  if (e.key === 's' || e.key === 'S') takeScreenshot();
});
