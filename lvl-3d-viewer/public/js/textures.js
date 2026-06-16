/* ─────────────────────────────────────────────
   LVL 3D Viewer — textures.js
   Texture map loading, UV tiling, map adjustments
───────────────────────────────────────────── */

const MAP_DEFS = [
  { key: 'map',            label: 'Albedo',      badge: 'ALB', encoding: true  },
  { key: 'normalMap',      label: 'Normal',      badge: 'NRM', encoding: false },
  { key: 'roughnessMap',   label: 'Roughness',   badge: 'RGH', encoding: false },
  { key: 'metalnessMap',   label: 'Metallic',    badge: 'MTL', encoding: false },
  { key: 'aoMap',          label: 'AO',          badge: 'AO',  encoding: false },
  { key: 'emissiveMap',    label: 'Emissive',    badge: 'EMI', encoding: true  },
  { key: 'displacementMap',label: 'Displace',    badge: 'DSP', encoding: false },
  { key: 'alphaMap',       label: 'Alpha',       badge: 'ALP', encoding: false },
];

const loadedTextures = {};

// ── Build slot grid ───────────────────────────
function buildMapGrid() {
  const grid = document.getElementById('map-grid');
  grid.innerHTML = '';

  MAP_DEFS.forEach(def => {
    const slot = document.createElement('div');
    slot.className = 'map-slot';
    slot.id = 'slot-' + def.key;
    slot.innerHTML = `
      <div class="map-preview" id="prev-${def.key}">
        <img id="img-${def.key}" alt="">
        <div class="map-preview-icon">
          <svg viewBox="0 0 20 20" fill="none" stroke-width="1.3">
            <rect x="2" y="2" width="16" height="16" rx="1"/>
            <path d="M2 13l4-4 3 3 3-4 4 5"/>
            <circle cx="6.5" cy="6.5" r="1.5"/>
          </svg>
        </div>
        <span class="map-badge">${def.badge}</span>
      </div>
      <div class="map-footer">
        <span class="map-name">${def.label}</span>
        <button class="map-clear" onclick="clearMap('${def.key}', event)">
          <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5">
            <line x1="2" y1="2" x2="8" y2="8"/><line x1="8" y1="2" x2="2" y2="8"/>
          </svg>
        </button>
      </div>`;

    const fi = document.createElement('input');
    fi.type   = 'file';
    fi.accept = 'image/png,image/jpeg,image/webp';
    fi.style.cssText = 'position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%';
    fi.addEventListener('change', e => {
      if (e.target.files[0]) loadMapFile(def.key, e.target.files[0]);
      e.target.value = '';
    });
    slot.appendChild(fi);
    grid.appendChild(slot);
  });
}

// ── Load texture from file (FileReader) ───────
function loadMapFile(key, file) {
  const reader = new FileReader();
  reader.onload = function (e) {
    const def = MAP_DEFS.find(d => d.key === key);
    const img = new Image();
    img.onload = function () {
      // Update preview
      const imgEl = document.getElementById('img-' + key);
      imgEl.src = e.target.result;
      imgEl.classList.add('loaded');
      document.getElementById('prev-' + key).classList.add('has-map');
      document.getElementById('slot-' + key).classList.add('has-map');

      // Build THREE texture
      const tex = new THREE.Texture(img);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding  = def.encoding ? THREE.sRGBEncoding : THREE.LinearEncoding;
      tex.needsUpdate = true;

      // Apply current UV tiling
      const rx = parseFloat(document.getElementById('uv-rx').value) || 1;
      const ry = parseFloat(document.getElementById('uv-ry').value) || 1;
      const ox = parseFloat(document.getElementById('uv-ox').value) || 0;
      const oy = parseFloat(document.getElementById('uv-oy').value) || 0;
      tex.repeat.set(rx, ry);
      tex.offset.set(ox, oy);

      if (loadedTextures[key]) loadedTextures[key].dispose();
      loadedTextures[key] = tex;
      applyMapToMeshes(key, tex);
      showToast(def.label + ' map loaded');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// ── Apply map to all meshes ───────────────────
function applyMapToMeshes(key, tex) {
  if (!currentModel) return;
  currentModel.traverse(child => {
    if (!child.isMesh) return;
    // aoMap needs uv2
    if (key === 'aoMap' && child.geometry && child.geometry.attributes.uv && !child.geometry.attributes.uv2) {
      child.geometry.setAttribute('uv2', child.geometry.attributes.uv);
    }
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => {
      if (m && m.isMaterial) { m[key] = tex; m.needsUpdate = true; }
    });
  });
}

// ── Clear a single map slot ───────────────────
function clearMap(key, event) {
  if (event) event.stopPropagation();
  const imgEl = document.getElementById('img-' + key);
  imgEl.src = ''; imgEl.classList.remove('loaded');
  document.getElementById('prev-' + key).classList.remove('has-map');
  document.getElementById('slot-' + key).classList.remove('has-map');

  if (loadedTextures[key]) { loadedTextures[key].dispose(); delete loadedTextures[key]; }

  if (!currentModel) return;
  currentModel.traverse(child => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => { if (m && m.isMaterial) { m[key] = null; m.needsUpdate = true; } });
  });
}

function clearAllMaps() {
  MAP_DEFS.forEach(d => clearMap(d.key, null));
  showToast('All maps cleared');
}

// ── Re-apply all maps after model reload ──────
function reapplyAllMaps() {
  Object.keys(loadedTextures).forEach(k => applyMapToMeshes(k, loadedTextures[k]));
}

// ── UV Tiling ─────────────────────────────────
function applyUVTiling() {
  const rx = parseFloat(document.getElementById('uv-rx').value) || 1;
  const ry = parseFloat(document.getElementById('uv-ry').value) || 1;
  const ox = parseFloat(document.getElementById('uv-ox').value) || 0;
  const oy = parseFloat(document.getElementById('uv-oy').value) || 0;
  Object.values(loadedTextures).forEach(tex => {
    tex.repeat.set(rx, ry);
    tex.offset.set(ox, oy);
    tex.needsUpdate = true;
  });
}

// ── Map adjustments ───────────────────────────
function setNormalScale(el) {
  const v = parseFloat(el.value);
  document.getElementById('vl-normal').textContent = v.toFixed(2);
  if (!currentModel) return;
  currentModel.traverse(child => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => { if (m && m.normalScale) m.normalScale.set(v, v); });
  });
}

function setAOIntensity(el) {
  const v = parseFloat(el.value);
  document.getElementById('vl-ao').textContent = v.toFixed(2);
  if (!currentModel) return;
  currentModel.traverse(child => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => { if (m) m.aoMapIntensity = v; });
  });
}

function setDispScale(el) {
  const v = parseFloat(el.value);
  document.getElementById('vl-disp').textContent = v.toFixed(2);
  if (!currentModel) return;
  currentModel.traverse(child => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => { if (m) m.displacementScale = v; });
  });
}

// ── Init ──────────────────────────────────────
buildMapGrid();
