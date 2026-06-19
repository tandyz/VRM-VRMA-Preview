import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import {
  VRMAnimationLoaderPlugin,
  createVRMAnimationClip,
} from "@pixiv/three-vrm-animation";

const canvas = document.querySelector("#previewCanvas");
const dropZone = document.querySelector("#dropZone");
const vrmInput = document.querySelector("#vrmInput");
const vrmaInput = document.querySelector("#vrmaInput");
const modelName = document.querySelector("#modelName");
const motionName = document.querySelector("#motionName");
const statusText = document.querySelector("#statusText");
const playPause = document.querySelector("#playPause");
const fitCamera = document.querySelector("#fitCamera");
const resetPose = document.querySelector("#resetPose");
const speed = document.querySelector("#speed");
const speedValue = document.querySelector("#speedValue");
const light = document.querySelector("#light");
const lightValue = document.querySelector("#lightValue");
const loop = document.querySelector("#loop");
const viewportHint = document.querySelector("#viewportHint");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf4f8f5);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
camera.position.set(0, 1.35, 3.2);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.25, 0);
controls.enableDamping = true;
controls.screenSpacePanning = true;

const hemiLight = new THREE.HemisphereLight(0xffffff, 0xb7cabc, 1.2);
const keyLight = new THREE.DirectionalLight(0xffffff, Number(light.value));
keyLight.position.set(2.5, 4.5, 3);
scene.add(hemiLight, keyLight);

const floorGrid = new THREE.GridHelper(4, 20, 0xaac4b5, 0xd7e5dc);
floorGrid.position.y = 0;
scene.add(floorGrid);

const vrmLoader = new GLTFLoader();
vrmLoader.register((parser) => new VRMLoaderPlugin(parser));

const vrmaLoader = new GLTFLoader();
vrmaLoader.register((parser) => new VRMAnimationLoaderPlugin(parser));

let currentVrm = null;
let mixer = null;
let action = null;
let animationClip = null;
let isPlaying = false;
let lastVrmUrl = null;
let lastVrmaUrl = null;

const clock = new THREE.Clock();

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.style.color = isError ? "var(--danger)" : "";
}

function resizeRenderer() {
  const { clientWidth, clientHeight } = canvas;
  const width = Math.max(1, clientWidth);
  const height = Math.max(1, clientHeight);

  if (canvas.width !== width || canvas.height !== height) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
}

function disposeObject(root) {
  root.traverse((object) => {
    if (object.geometry) {
      object.geometry.dispose();
    }

    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];

    materials.filter(Boolean).forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value?.isTexture) {
          value.dispose();
        }
      });
      material.dispose();
    });
  });
}

function clearAnimation() {
  if (action) {
    action.stop();
  }

  if (mixer) {
    mixer.stopAllAction();
    mixer.uncacheRoot(currentVrm?.scene ?? scene);
  }

  mixer = null;
  action = null;
  animationClip = null;
  isPlaying = false;
  playPause.textContent = "Play";
  playPause.disabled = true;
}

function clearVrm() {
  clearAnimation();

  if (currentVrm) {
    scene.remove(currentVrm.scene);
    disposeObject(currentVrm.scene);
    currentVrm = null;
  }

  modelName.textContent = "None";
  motionName.textContent = "None";
  fitCamera.disabled = true;
  resetPose.disabled = true;
  viewportHint.classList.remove("is-hidden");
}

function fitCameraToVrm() {
  if (!currentVrm) {
    return;
  }

  const box = new THREE.Box3().setFromObject(currentVrm.scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxSize = Math.max(size.x, size.y, size.z, 1);
  const distance = maxSize / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

  controls.target.copy(center);
  controls.target.y = Math.max(center.y, size.y * 0.55);
  camera.position.set(center.x, controls.target.y, center.z + distance * 1.45);
  camera.near = Math.max(0.01, distance / 100);
  camera.far = Math.max(100, distance * 100);
  camera.updateProjectionMatrix();
  controls.update();
}

function setPlayback(nextPlaying) {
  if (!action) {
    return;
  }

  isPlaying = nextPlaying;
  action.paused = !isPlaying;

  if (isPlaying) {
    action.play();
  }

  playPause.textContent = isPlaying ? "Pause" : "Play";
}

async function loadVrm(file) {
  if (!file) {
    return;
  }

  clearVrm();
  setStatus("Loading VRM...");

  if (lastVrmUrl) {
    URL.revokeObjectURL(lastVrmUrl);
  }

  lastVrmUrl = URL.createObjectURL(file);

  try {
    const gltf = await vrmLoader.loadAsync(lastVrmUrl);
    const vrm = gltf.userData.vrm;

    if (!vrm) {
      throw new Error("This file did not contain a VRM avatar.");
    }

    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    VRMUtils.removeUnnecessaryJoints(gltf.scene);
    VRMUtils.rotateVRM0(vrm);

    currentVrm = vrm;
    scene.add(vrm.scene);
    modelName.textContent = file.name;
    viewportHint.classList.add("is-hidden");
    fitCamera.disabled = false;
    resetPose.disabled = false;
    fitCameraToVrm();
    setStatus("VRM loaded");
  } catch (error) {
    clearVrm();
    setStatus(error.message || "Failed to load VRM", true);
  }
}

async function loadVrma(file) {
  if (!file) {
    return;
  }

  if (!currentVrm) {
    setStatus("Load a VRM before loading VRMA.", true);
    return;
  }

  clearAnimation();
  setStatus("Loading VRMA...");

  if (lastVrmaUrl) {
    URL.revokeObjectURL(lastVrmaUrl);
  }

  lastVrmaUrl = URL.createObjectURL(file);

  try {
    const gltf = await vrmaLoader.loadAsync(lastVrmaUrl);
    const vrmAnimations = gltf.userData.vrmAnimations;

    if (!vrmAnimations?.length) {
      throw new Error("This file did not contain a VRMA animation.");
    }

    animationClip = createVRMAnimationClip(vrmAnimations[0], currentVrm);
    mixer = new THREE.AnimationMixer(currentVrm.scene);
    action = mixer.clipAction(animationClip);
    action.setLoop(loop.checked ? THREE.LoopRepeat : THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.timeScale = Number(speed.value);
    motionName.textContent = file.name;
    playPause.disabled = false;
    setPlayback(true);
    setStatus("VRMA playing");
  } catch (error) {
    clearAnimation();
    motionName.textContent = "None";
    setStatus(error.message || "Failed to load VRMA", true);
  }
}

function handleFiles(files) {
  [...files].forEach((file) => {
    const name = file.name.toLowerCase();

    if (name.endsWith(".vrm")) {
      void loadVrm(file);
    } else if (name.endsWith(".vrma")) {
      void loadVrma(file);
    }
  });
}

vrmInput.addEventListener("change", () => loadVrm(vrmInput.files[0]));
vrmaInput.addEventListener("change", () => loadVrma(vrmaInput.files[0]));

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("is-dragging");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("is-dragging");
});

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("is-dragging");
  handleFiles(event.dataTransfer.files);
});

window.addEventListener("dragover", (event) => event.preventDefault());
window.addEventListener("drop", (event) => {
  event.preventDefault();
  handleFiles(event.dataTransfer.files);
});

playPause.addEventListener("click", () => setPlayback(!isPlaying));
fitCamera.addEventListener("click", fitCameraToVrm);

resetPose.addEventListener("click", () => {
  currentVrm?.humanoid?.resetNormalizedPose?.();
  mixer?.setTime(0);
  setStatus("Pose reset");
});

speed.addEventListener("input", () => {
  const value = Number(speed.value);
  speedValue.textContent = `${value.toFixed(1)}x`;

  if (action) {
    action.timeScale = value;
  }
});

light.addEventListener("input", () => {
  const value = Number(light.value);
  lightValue.textContent = value.toFixed(1);
  keyLight.intensity = value;
});

loop.addEventListener("change", () => {
  if (action) {
    action.setLoop(loop.checked ? THREE.LoopRepeat : THREE.LoopOnce);
  }
});

function render() {
  requestAnimationFrame(render);
  const delta = clock.getDelta();

  resizeRenderer();
  controls.update();

  if (mixer && isPlaying) {
    mixer.update(delta);
  }

  currentVrm?.update(delta);
  renderer.render(scene, camera);
}

render();
