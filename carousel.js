import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MODELS } from "./models.js";

const ORANGE = 0xff5a00;
const DEFAULT_SIZE = { objeto: 4, cenario: 10 };
const TYPE_LABEL = { objeto: "Objeto", cenario: "Cenário" };
const isPaused = () => document.documentElement.classList.contains("a11y-pause"); // vem do painel de acessibilidade

const $ = (id) => document.getElementById(id);
const carouselEl = $("carousel");
const canvas = $("stage-canvas");
const stage = canvas.parentElement;
const loadingEl = $("stage-loading");
const fillEl = $("stage-fill");

/* ---------- Renderer único, compartilhado por todos os modelos ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0d0d);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);

scene.add(new THREE.HemisphereLight(0xffffff, 0x000000, 0.4));
const key = new THREE.DirectionalLight(0xffffff, 2);
key.position.set(5, 8, 6);
scene.add(key);
const rim = new THREE.DirectionalLight(ORANGE, 4);
rim.position.set(-6, 3, -8);
scene.add(rim);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.enablePan = false;

controls.enableZoom = false; // <-- DESATIVA o zoom nativo que está estourando os limites

controls.addEventListener("start", () => (controls.autoRotate = false)); // para de girar quando a pessoa pega o modelo

canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    if (e.deltaY === 0) return;

    // Limita o deltaY para que um giro rápido não multiplique o zoom
    const direcao = Math.sign(e.deltaY); // +1 (afastar) ou -1 (aproximar)
    const fator = direcao > 0 ? 1.07 : 0.93; // 7% por pulso (ajuste entre 1.03 e 1.12 conforme preferir)

    const offset = camera.position.clone().sub(controls.target);
    const novaDist = THREE.MathUtils.clamp(
      offset.length() * fator,
      controls.minDistance,
      controls.maxDistance
    );

    offset.setLength(novaDist);
    camera.position.copy(controls.target).add(offset);
  },
  { passive: false }
);

/* ---------- Carregamento e enquadramento ---------- */
const draco = new DRACOLoader();
draco.setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/");
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(draco);

function loadGLB(url) {
  return new Promise((resolve) => {
    gltfLoader.load(
      url,
      (gltf) => resolve(gltf.scene),
      (e) => { if (e.total) fillEl.style.width = `${(e.loaded / e.total) * 100}%`; },
      () => resolve(null) // arquivo não existe: usa o modelo de exemplo
    );
  });
}

function placeholder(type) {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 });
  const line = new THREE.LineBasicMaterial({ color: ORANGE });

  if (type === "objeto") {
    const geo = new THREE.TorusKnotGeometry(1, 0.32, 120, 16);
    g.add(new THREE.Mesh(geo, dark));
    g.add(new THREE.LineSegments(new THREE.WireframeGeometry(geo),
      new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.35 })));
    return g;
  }

  g.add(new THREE.GridHelper(30, 30, ORANGE, 0x2a2a2a));
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 20; i++) {
    const h = 0.6 + rand() * 4;
    const geo = new THREE.BoxGeometry(0.8 + rand(), h, 0.8 + rand());
    const mesh = new THREE.Mesh(geo, dark);
    mesh.position.set((rand() - 0.5) * 14, h / 2, (rand() - 0.5) * 14);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), line));
    g.add(mesh);
  }
  return g;
}

const cache = new Map(); // modelos já carregados: trocar de slide fica instantâneo

async function getModel(i) {
  if (cache.has(i)) return cache.get(i);
  const m = MODELS[i];

  let obj = await loadGLB(m.file);
  if (!obj) {
    console.warn(`"${m.file}" não encontrado. Mostrando modelo de exemplo.`);
    obj = placeholder(m.type);
  }

  // escala e centraliza no tamanho definido para o tipo
  const size = m.size ?? DEFAULT_SIZE[m.type] ?? 6;
  const box = new THREE.Box3().setFromObject(obj);
  const dim = box.getSize(new THREE.Vector3());
  obj.scale.multiplyScalar(size / Math.max(dim.x, dim.y, dim.z));
  const fitted = new THREE.Box3().setFromObject(obj);
  obj.position.sub(fitted.getCenter(new THREE.Vector3()));

  const holder = new THREE.Group();
  holder.add(obj);

  if (m.type === "objeto") { // anel laranja no chão, só para objetos
    const h = fitted.getSize(new THREE.Vector3()).y;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(size * 0.55, size * 0.565, 96),
      new THREE.MeshBasicMaterial({ color: ORANGE, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -h / 2 - 0.01;
    holder.add(ring);
  }

  holder.userData.size = size;
  cache.set(i, holder);
  return holder;
}

function frameCamera(m, holder) {
  const size = holder.userData.size;
  const dist = m.type === "cenario" ? size * 1.15 : size * 1.6;
  camera.position.set(0.6, 0.4, 0.7).setLength(dist);
  controls.target.set(0, 0, 0);

  controls.minDistance = size * 0.35;
  controls.maxDistance = size * 3.5;
  /* ---------- Eu tentando mudar zoom da camera ---------- */
  controls.minZoom = 0.2;
  controls.maxZoom = 5;
  controls.zoomSpeed = 0.1;
  /* ---------- Eu tentando mudar zoom da camera ---------- */
  controls.autoRotateSpeed = m.type === "cenario" ? 0.4 : 1.2;
  controls.autoRotate = !isPaused();
  controls.update();
}



/* ---------- Interface: textos, abas e navegação ---------- */
const tabsEl = $("tabs");
MODELS.forEach((m, i) => {
  const b = document.createElement("button");
  b.className = "tab";
  b.type = "button";
  b.role = "tab";
  b.innerHTML = `<span></span><small></small>`;
  b.firstChild.textContent = m.title;
  b.lastChild.textContent = TYPE_LABEL[m.type] ?? "Modelo";
  b.addEventListener("click", () => show(i));
  tabsEl.appendChild(b);
});

function updateUI() {
  const m = MODELS[index];
  $("info-type").textContent = TYPE_LABEL[m.type] ?? "Modelo";
  $("info-title").textContent = m.title;
  $("info-desc").textContent = m.description;
  $("info-count").textContent = `${index + 1} de ${MODELS.length}`;

  const tools = $("info-tools");
  tools.replaceChildren(...(m.tools ?? []).map((t) => {
    const li = document.createElement("li");
    li.textContent = t;
    return li;
  }));

  [...tabsEl.children].forEach((b, i) => b.setAttribute("aria-selected", String(i === index)));
}

let index = 0;
let current = null;
let token = 0;

async function show(i) {
  index = (i + MODELS.length) % MODELS.length;
  const mine = ++token;
  updateUI();

  if (current) scene.remove(current);
  current = null;

  if (!cache.has(index)) {
    fillEl.style.width = "0";
    loadingEl.classList.add("is-on");
  }
  const holder = await getModel(index);
  if (mine !== token) return; // a pessoa já trocou de slide enquanto carregava

  loadingEl.classList.remove("is-on");
  current = holder;
  scene.add(holder);
  frameCamera(MODELS[index], holder);
}

$("prev").addEventListener("click", () => show(index - 1));
$("next").addEventListener("click", () => show(index + 1));
carouselEl.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") show(index - 1);
  if (e.key === "ArrowRight") show(index + 1);
});

/* ---------- Loop (pausa quando fora da tela) ---------- */
let visible = false;
new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(stage);

new ResizeObserver(() => {
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  camera.aspect = stage.clientWidth / stage.clientHeight;
  camera.updateProjectionMatrix();
}).observe(stage);

(function animate() {
  requestAnimationFrame(animate);
  if (!visible) return;
  controls.update();
  renderer.render(scene, camera);
})();

document.addEventListener("a11y:pause", (e) => { controls.autoRotate = !e.detail.paused; });

show(0);