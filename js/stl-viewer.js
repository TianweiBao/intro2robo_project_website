/* Interactive STL viewer for the printable parts (three.js from a CDN, loaded only when the section scrolls into view). */
import * as THREE from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const stage = document.getElementById("stl-stage");
const fallback = document.getElementById("stl-fallback");
const status = document.getElementById("stl-status");
window.__stlReady = true;

let renderer, scene, camera, controls, mesh, visible = false, started = false;
const cache = new Map();
const loader = new STLLoader();

function loadGeometry(url) {
  if (!cache.has(url)) {
    cache.set(url, loader.loadAsync(url).then((g) => {
      g.rotateX(-Math.PI / 2);               // STL is Z-up, three.js is Y-up
      g.computeBoundingBox();
      const c = new THREE.Vector3();
      g.boundingBox.getCenter(c);
      g.translate(-c.x, -g.boundingBox.min.y, -c.z);  // stand it on the ground, centered
      g.computeBoundingSphere();
      const n = g.getAttribute("normal");
      if (!n || n.count === 0 || (n.getX(0) === 0 && n.getY(0) === 0 && n.getZ(0) === 0)) g.computeVertexNormals();
      return g;
    }));
  }
  return cache.get(url);
}

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function setup() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  stage.prepend(renderer.domElement);
  renderer.domElement.setAttribute("aria-label", "3D view of the selected part; drag to rotate, scroll to zoom");
  renderer.domElement.setAttribute("role", "img");

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 0.1, 5000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc8bd, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(120, 260, 160);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -200, right: 200, top: 200, bottom: -200, near: 1, far: 1000 });
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.7);
  rim.position.set(-200, 120, -160);
  scene.add(rim);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.ShadowMaterial({ opacity: 0.12 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.autoRotateSpeed = 1.4;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.addEventListener("start", () => { controls.autoRotate = false; });

  new ResizeObserver(resize).observe(stage);
  resize();
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    controls.update();
    renderer.render(scene, camera);
  });
}

async function show(part) {
  status.textContent = `Loading ${part.name.toLowerCase()}…`;
  try {
    const g = await loadGeometry(part.url);
    if (mesh) scene.remove(mesh);
    mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: part.color, roughness: 0.6, metalness: 0.0 }));
    mesh.castShadow = true;
    scene.add(mesh);
    const r = g.boundingSphere.radius, h = g.boundingBox.max.y;
    const dist = (r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.05;
    controls.target.set(0, h * 0.45, 0);
    camera.position.set(dist * 0.62, h * 0.45 + dist * 0.45, dist * 0.64);
    camera.near = dist / 100;
    camera.far = dist * 20;
    camera.updateProjectionMatrix();
    controls.update();
    fallback.classList.add("hidden");
    status.textContent = "Drag to rotate · scroll or pinch to zoom";
  } catch (err) {
    console.error(err);
    fallback.classList.remove("hidden");
    status.textContent = "Couldn't load the 3D model; showing a rendered view.";
  }
}

function current() {
  const p = window.__parts;
  return p.PARTS[p.current()];
}

document.addEventListener("partchange", (e) => { if (started) show(e.detail); });

new IntersectionObserver((entries) => {
  visible = entries[0].isIntersecting;
  if (visible && !started) {
    started = true;
    try {
      setup();
      show(current());
    } catch (err) {
      console.error(err);
      status.textContent = "3D viewer unavailable here; showing a rendered view.";
    }
  }
}, { rootMargin: "200px" }).observe(stage);
