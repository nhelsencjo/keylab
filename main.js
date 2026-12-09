import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// Put your downloaded model at models/keyboard.glb. If it's missing, a placeholder is used.
const MODEL_URL = "models/keyboard.glb";

const container = document.getElementById("viewer");
const statusEl = document.getElementById("status");

// 1. The three things every Three.js app needs.
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100); // fov, aspect, near, far
const HOME = { pos: new THREE.Vector3(0, 7, 9), target: new THREE.Vector3(0, 0, 0) };
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
container.appendChild(renderer.domElement);

// 2. LIGHTING  RoomEnvironment is a built-in fake "studio" that gives metals and plastics nice reflections.
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(4, 8, 5);
scene.add(sun);

// 3. CONTROLS – OrbitControls gives drag-to-rotate and scroll-to-zoom for free.
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;      // smooth, inertial movement
controls.enablePan = false;
controls.minDistance = 5;
controls.maxDistance = 20;
controls.maxPolarAngle = Math.PI * 0.85;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.2;

// 4. COLOR SLOTS – each customizable part has a material. Changing material.color recolors every mesh using it.
const mats = {
  case:   new THREE.MeshStandardMaterial({ color: "#2b3036", metalness: 0.6, roughness: 0.35 }),
  keys:   new THREE.MeshStandardMaterial({ color: "#e9e9e6", roughness: 0.55 }),
  accent: new THREE.MeshStandardMaterial({ color: "#2f6fed", roughness: 0.55 }),
};

// 5. PLACEHOLDER KEYBOARD – built from boxes (a Mesh = Geometry + Material).
function buildPlaceholder() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(15, 0.8, 5.6), mats.case);
  group.add(body);
  const keyGeo = new THREE.BoxGeometry(0.9, 0.5, 0.9);
  const rows = [14, 14, 13, 13];
  rows.forEach((count, r) => {
    for (let c = 0; c < count; c++) {
      const edge = c === 0 || c === count - 1;
      const key = new THREE.Mesh(keyGeo, edge ? mats.accent : mats.keys);
      key.position.set((c - (count - 1) / 2) * 1.02, 0.65, (r - 1.5) * 1.02 - 0.45);
      group.add(key);
    }
  });
  const space = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.5, 0.9), mats.keys);
  space.position.set(-1, 0.65, 1.6 + 0.0);
  group.add(space);
  [4.0, 5.1, 6.2].forEach(x => {
    const k = new THREE.Mesh(keyGeo, mats.accent);
    k.position.set(x - 1, 0.65, 1.6);
    group.add(k);
  });
  group.rotation.x = 0.0;
  return group;
}

// 6. For a real model
let model;
function useModel(obj, isGltf) {
  model = obj;
  if (isGltf) {
    // this is to re-center and rescale so any model fits our camera.
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    obj.scale.multiplyScalar(15 / Math.max(size.x, size.z));
    box.setFromObject(obj);
    obj.position.sub(box.getCenter(new THREE.Vector3()));
    // Map the model's own materials to our slots by name .
    const found = new Set();
    obj.traverse(m => {
      if (!m.isMesh) return;
      const name = (m.material.name || "").toLowerCase();
      const slot = /key|cap/.test(name) ? "keys" : /accent|esc/.test(name) ? "accent" : /case|base|body|housing/.test(name) ? "case" : null;
      if (slot) { mats[slot] = m.material; found.add(slot); }
      console.log("mesh:", m.name, "| material:", m.material.name);
    });
    window.modelSlots = found;
    if (found.size === 0) {
      // Model has unnamed materials: recolor everything with the chosen swatch
      obj.traverse(m => { if (m.isMesh) m.material = m.material.clone(); });
      const all = [];
      obj.traverse(m => { if (m.isMesh) all.push(m.material); });
      mats.case = mats.keys = mats.accent = { color: { set: hex => all.forEach(x => x.color.set(hex)) } };
    }
  }
  scene.add(obj);
  statusEl.remove();
}
new GLTFLoader().load(
  MODEL_URL,
  gltf => useModel(gltf.scene, true),
  undefined,
  () => { console.info("No GLB found, using placeholder."); useModel(buildPlaceholder(), false); }
);

// 7. UI – swatches change the color of the selected slot.
const palette = ["#2b3036", "#e9e9e6", "#2f6fed", "#d94f4f", "#3f9d6b", "#f0b429", "#8a6bd6"];
let target = "case";
const swatchBox = document.getElementById("swatches");
palette.forEach(hex => {
  const b = document.createElement("button");
  b.className = "swatch"; b.style.background = hex; b.title = hex; b.setAttribute("aria-label", "Color " + hex);
  b.onclick = () => {
    mats[target].color.set(hex);
    swatchBox.querySelectorAll(".swatch").forEach(s => s.classList.toggle("active", s === b));
  };
  swatchBox.appendChild(b);
});
document.querySelectorAll("#targets .chip").forEach(chip => {
  chip.onclick = () => {
    target = chip.dataset.target;
    document.querySelectorAll("#targets .chip").forEach(c => {
      c.classList.toggle("active", c === chip);
      c.setAttribute("aria-checked", c === chip);
    });
  };
});
const spinBtn = document.getElementById("spin");
spinBtn.onclick = () => {
  controls.autoRotate = !controls.autoRotate;
  spinBtn.textContent = controls.autoRotate ? "Pause rotation" : "Resume rotation";
};
document.getElementById("reset").onclick = () => {
  camera.position.copy(HOME.pos); controls.target.copy(HOME.target);
};
// Stop auto-rotate while the user is dragging.
renderer.domElement.addEventListener("pointerdown", () => { controls.autoRotate = false; spinBtn.textContent = "Resume rotation"; });

// 8. Resizing and looping
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.position.z = Math.max(camera.position.z, 0); // keep camera valid
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
camera.position.copy(HOME.pos);
resize();

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduceMotion) controls.autoRotate = false;

renderer.setAnimationLoop(() => {   // runs ~60 times per second
  controls.update();
  renderer.render(scene, camera);
});