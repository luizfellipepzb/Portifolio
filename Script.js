import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

/* ---------- Configuração (mexa aqui) ---------- */
const CONFIG = {
  modelUrl: "models/cenario.glb",   // coloque seu .glb exportado do Blender nesta pasta
  orange: 0xff5a00,
  sceneSize: 12,                    // o cenário é redimensionado para caber nesta medida
  cameraStart: new THREE.Vector3(0, 3, 16),   // câmera no topo da página
  cameraEnd: new THREE.Vector3(6, 1.5, 3),    // câmera no fim do scroll do hero
  lookStart: new THREE.Vector3(0, 0, 0),
  lookEnd: new THREE.Vector3(-1, 0.5, -2),
  mouseStrength: 0.8,               // intensidade do movimento com o mouse
};

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Cena, câmera, renderer ---------- */
const canvas = document.getElementById("scene");
const hero = document.querySelector(".hero");
const container = canvas.parentElement;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.Fog(0x000000, 14, 40);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
camera.position.copy(CONFIG.cameraStart);

/* ---------- Luzes: branca de frente, laranja de contorno ---------- */
scene.add(new THREE.HemisphereLight(0xffffff, 0x000000, 0.3));

const key = new THREE.DirectionalLight(0xffffff, 2);
key.position.set(5, 8, 6);
scene.add(key);

const rimBack = new THREE.DirectionalLight(CONFIG.orange, 4);
rimBack.position.set(-6, 3, -8);
scene.add(rimBack);

const rimSide = new THREE.PointLight(CONFIG.orange, 250, 0, 2);
rimSide.position.set(8, 2, -2);
scene.add(rimSide);

/* ---------- Cenário: seu modelo, ou um placeholder se não existir ---------- */
const world = new THREE.Group();
scene.add(world);

function fitToScene(object) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const scale = CONFIG.sceneSize / Math.max(size.x, size.y, size.z);
  object.scale.multiplyScalar(scale);

  const fitted = new THREE.Box3().setFromObject(object);
  object.position.sub(fitted.getCenter(new THREE.Vector3()));
}

function buildPlaceholder() {
  const group = new THREE.Group();
  group.add(new THREE.GridHelper(30, 30, CONFIG.orange, 0x2a2a2a));

  const mat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 });
  const edge = new THREE.LineBasicMaterial({ color: CONFIG.orange });
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  for (let i = 0; i < 24; i++) {
    const h = 0.6 + rand() * 4;
    const geo = new THREE.BoxGeometry(0.8 + rand() * 1.2, h, 0.8 + rand() * 1.2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((rand() - 0.5) * 14, h / 2, (rand() - 0.5) * 14);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge));
    group.add(mesh);
  }
  return group;
}

const loaderEl = document.getElementById("loader");
const loaderFill = document.getElementById("loader-fill");
const hideLoader = () => loaderEl.classList.add("is-done");

const draco = new DRACOLoader();
draco.setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/");
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(draco); // permite .glb exportado com compressão Draco

gltfLoader.load(
  CONFIG.modelUrl,
  (gltf) => {
    fitToScene(gltf.scene);
    world.add(gltf.scene);
    hideLoader();
  },
  (e) => {
    if (e.total) loaderFill.style.width = `${(e.loaded / e.total) * 100}%`;
  },
  () => {
    console.warn(`Modelo "${CONFIG.modelUrl}" não encontrado. Mostrando cenário de exemplo.`);
    world.add(buildPlaceholder());
    hideLoader();
  }
);

/* ---------- Interação: scroll move a câmera, mouse dá profundidade ---------- */
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
window.addEventListener("pointermove", (e) => {
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
});

let scrollTarget = 0;
let scrollSmooth = 0;
const progressEl = document.querySelector(".hero__progress");

function readScroll() {
  const range = hero.offsetHeight - window.innerHeight;
  scrollTarget = THREE.MathUtils.clamp(-hero.getBoundingClientRect().top / range, 0, 1);
}
window.addEventListener("scroll", readScroll, { passive: true });

const ease = (t) => t * t * (3 - 2 * t);
const look = new THREE.Vector3();

function updateCamera() {
  const damp = reduceMotion ? 1 : 0.06;
  scrollSmooth += (scrollTarget - scrollSmooth) * damp;
  mouse.sx += (mouse.x - mouse.sx) * damp;
  mouse.sy += (mouse.y - mouse.sy) * damp;

  const t = ease(scrollSmooth);
  camera.position.lerpVectors(CONFIG.cameraStart, CONFIG.cameraEnd, t);
  if (!reduceMotion) {
    camera.position.x += mouse.sx * CONFIG.mouseStrength;
    camera.position.y -= mouse.sy * CONFIG.mouseStrength * 0.5;
  }
  look.lerpVectors(CONFIG.lookStart, CONFIG.lookEnd, t);
  camera.lookAt(look);

  progressEl.style.setProperty("--p", scrollSmooth.toFixed(3));
}

/* ---------- Loop (pausa quando o hero sai da tela) ---------- */
let visible = true;
new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(hero);

function resize() {
  const w = container.clientWidth;
  const h = container.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);

function animate() {
  requestAnimationFrame(animate);
  if (!visible) return;
  updateCamera();
  renderer.render(scene, camera);
}

resize();
readScroll();
animate();