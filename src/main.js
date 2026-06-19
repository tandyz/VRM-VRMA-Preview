import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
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
const fbxInput = document.querySelector("#fbxInput");
const modelName = document.querySelector("#modelName");
const motionName = document.querySelector("#motionName");
const statusText = document.querySelector("#statusText");
const playPause = document.querySelector("#playPause");
const fitCamera = document.querySelector("#fitCamera");
const resetPose = document.querySelector("#resetPose");
const exportVrma = document.querySelector("#exportVrma");
const speed = document.querySelector("#speed");
const speedValue = document.querySelector("#speedValue");
const light = document.querySelector("#light");
const lightValue = document.querySelector("#lightValue");
const hipOffset = document.querySelector("#hipOffset");
const hipOffsetDown = document.querySelector("#hipOffsetDown");
const hipOffsetUp = document.querySelector("#hipOffsetUp");
const hipOffsetValue = document.querySelector("#hipOffsetValue");
const autoGround = document.querySelector("#autoGround");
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
let currentVrmRoot = null;
let mixer = null;
let action = null;
let animationClip = null;
let isPlaying = false;
let lastVrmUrl = null;
let lastVrmaUrl = null;
let lastFbxUrl = null;
let lastFbx = null;
let lastFbxClip = null;
let lastFbxFileName = "";
let autoGroundOffset = 0;
let canExportCurrentClip = false;
const restPose = new Map();

const clock = new THREE.Clock();

const mixamoRigMap = {
  Hips: "hips",
  Spine: "spine",
  Spine1: "chest",
  Spine2: "upperChest",
  Neck: "neck",
  Head: "head",
  LeftShoulder: "leftShoulder",
  LeftArm: "leftUpperArm",
  LeftForeArm: "leftLowerArm",
  LeftHand: "leftHand",
  LeftHandThumb1: "leftThumbMetacarpal",
  LeftHandThumb2: "leftThumbProximal",
  LeftHandThumb3: "leftThumbDistal",
  LeftHandIndex1: "leftIndexProximal",
  LeftHandIndex2: "leftIndexIntermediate",
  LeftHandIndex3: "leftIndexDistal",
  LeftHandMiddle1: "leftMiddleProximal",
  LeftHandMiddle2: "leftMiddleIntermediate",
  LeftHandMiddle3: "leftMiddleDistal",
  LeftHandRing1: "leftRingProximal",
  LeftHandRing2: "leftRingIntermediate",
  LeftHandRing3: "leftRingDistal",
  LeftHandPinky1: "leftLittleProximal",
  LeftHandPinky2: "leftLittleIntermediate",
  LeftHandPinky3: "leftLittleDistal",
  RightShoulder: "rightShoulder",
  RightArm: "rightUpperArm",
  RightForeArm: "rightLowerArm",
  RightHand: "rightHand",
  RightHandThumb1: "rightThumbMetacarpal",
  RightHandThumb2: "rightThumbProximal",
  RightHandThumb3: "rightThumbDistal",
  RightHandIndex1: "rightIndexProximal",
  RightHandIndex2: "rightIndexIntermediate",
  RightHandIndex3: "rightIndexDistal",
  RightHandMiddle1: "rightMiddleProximal",
  RightHandMiddle2: "rightMiddleIntermediate",
  RightHandMiddle3: "rightMiddleDistal",
  RightHandRing1: "rightRingProximal",
  RightHandRing2: "rightRingIntermediate",
  RightHandRing3: "rightRingDistal",
  RightHandPinky1: "rightLittleProximal",
  RightHandPinky2: "rightLittleIntermediate",
  RightHandPinky3: "rightLittleDistal",
  LeftUpLeg: "leftUpperLeg",
  LeftLeg: "leftLowerLeg",
  LeftFoot: "leftFoot",
  LeftToeBase: "leftToes",
  RightUpLeg: "rightUpperLeg",
  RightLeg: "rightLowerLeg",
  RightFoot: "rightFoot",
  RightToeBase: "rightToes",
};

const humanoidParents = {
  spine: "hips",
  chest: "spine",
  upperChest: "chest",
  neck: "upperChest",
  head: "neck",
  leftShoulder: "upperChest",
  leftUpperArm: "leftShoulder",
  leftLowerArm: "leftUpperArm",
  leftHand: "leftLowerArm",
  leftThumbMetacarpal: "leftHand",
  leftThumbProximal: "leftThumbMetacarpal",
  leftThumbDistal: "leftThumbProximal",
  leftIndexProximal: "leftHand",
  leftIndexIntermediate: "leftIndexProximal",
  leftIndexDistal: "leftIndexIntermediate",
  leftMiddleProximal: "leftHand",
  leftMiddleIntermediate: "leftMiddleProximal",
  leftMiddleDistal: "leftMiddleIntermediate",
  leftRingProximal: "leftHand",
  leftRingIntermediate: "leftRingProximal",
  leftRingDistal: "leftRingIntermediate",
  leftLittleProximal: "leftHand",
  leftLittleIntermediate: "leftLittleProximal",
  leftLittleDistal: "leftLittleIntermediate",
  rightShoulder: "upperChest",
  rightUpperArm: "rightShoulder",
  rightLowerArm: "rightUpperArm",
  rightHand: "rightLowerArm",
  rightThumbMetacarpal: "rightHand",
  rightThumbProximal: "rightThumbMetacarpal",
  rightThumbDistal: "rightThumbProximal",
  rightIndexProximal: "rightHand",
  rightIndexIntermediate: "rightIndexProximal",
  rightIndexDistal: "rightIndexIntermediate",
  rightMiddleProximal: "rightHand",
  rightMiddleIntermediate: "rightMiddleProximal",
  rightMiddleDistal: "rightMiddleIntermediate",
  rightRingProximal: "rightHand",
  rightRingIntermediate: "rightRingProximal",
  rightRingDistal: "rightRingIntermediate",
  rightLittleProximal: "rightHand",
  rightLittleIntermediate: "rightLittleProximal",
  rightLittleDistal: "rightLittleIntermediate",
  leftUpperLeg: "hips",
  leftLowerLeg: "leftUpperLeg",
  leftFoot: "leftLowerLeg",
  leftToes: "leftFoot",
  rightUpperLeg: "hips",
  rightLowerLeg: "rightUpperLeg",
  rightFoot: "rightLowerLeg",
  rightToes: "rightFoot",
};

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.style.color = isError ? "var(--danger)" : "";
}

function getMixamoBoneName(trackName) {
  const nodeName = trackName.split(".")[0] ?? "";
  const withoutNamespace = nodeName.split(":").pop();

  return withoutNamespace.replace(/^mixamorig/i, "");
}

function getVrmBoneNode(boneName) {
  const humanoid = currentVrm?.humanoid;

  return (
    humanoid?.getNormalizedBoneNode?.(boneName) ??
    humanoid?.getRawBoneNode?.(boneName) ??
    humanoid?.getBoneNode?.(boneName) ??
    humanoid?.humanBones?.[boneName]?.node ??
    null
  );
}

function findMixamoRig(root, mixamoBoneName) {
  let found = null;

  root.traverse((object) => {
    if (found) {
      return;
    }

    if (getMixamoBoneName(object.name) === mixamoBoneName) {
      found = object;
    }
  });

  return found;
}

function getWorldY(object) {
  return object.getWorldPosition(new THREE.Vector3()).y;
}

function captureRestPose() {
  restPose.clear();

  const boneNames = new Set(Object.values(mixamoRigMap));

  boneNames.forEach((boneName) => {
    const node = getVrmBoneNode(boneName);

    if (node) {
      restPose.set(node.uuid, {
        position: node.position.clone(),
        quaternion: node.quaternion.clone(),
        scale: node.scale.clone(),
      });
    }
  });
}

function resetVrmToRestPose() {
  if (!currentVrm) {
    return;
  }

  currentVrm.humanoid?.resetNormalizedPose?.();

  restPose.forEach((transform, uuid) => {
    const node = currentVrm.scene.getObjectByProperty("uuid", uuid);

    if (node) {
      node.position.copy(transform.position);
      node.quaternion.copy(transform.quaternion);
      node.scale.copy(transform.scale);
    }
  });

  currentVrm.scene.updateMatrixWorld(true);
}

function getDisplayYOffset() {
  return autoGroundOffset + Number(hipOffset.value);
}

function applyVrmRootOffset() {
  if (!currentVrmRoot) {
    return;
  }

  currentVrmRoot.position.y = getDisplayYOffset();
  currentVrmRoot.updateMatrixWorld(true);
}

function createRetargetedMixamoClip(fbx, sourceClip) {
  const tracks = [];
  const hipsScale = getMixamoToVrmScale(fbx);

  currentVrm.scene.updateMatrixWorld(true);
  fbx.updateMatrixWorld(true);

  for (const track of sourceClip.tracks) {
    const mixamoBoneName = getMixamoBoneName(track.name);
    const vrmBoneName = mixamoRigMap[mixamoBoneName];
    const vrmBoneNode = vrmBoneName ? getVrmBoneNode(vrmBoneName) : null;
    const mixamoRig = findMixamoRig(fbx, mixamoBoneName);

    if (!vrmBoneNode || !mixamoRig) {
      continue;
    }

    if (track instanceof THREE.QuaternionKeyframeTrack) {
      const values = new Float32Array(track.values.length);
      const restRotationInverse = mixamoRig.getWorldQuaternion(new THREE.Quaternion()).invert();
      const parentRestWorldRotation = mixamoRig.parent
        ? mixamoRig.parent.getWorldQuaternion(new THREE.Quaternion())
        : new THREE.Quaternion();
      const rotation = new THREE.Quaternion();

      for (let i = 0; i < track.values.length; i += 4) {
        rotation.fromArray(track.values, i);
        rotation.premultiply(parentRestWorldRotation).multiply(restRotationInverse);
        rotation.toArray(values, i);
      }

      tracks.push(
        new THREE.QuaternionKeyframeTrack(`${vrmBoneNode.uuid}.quaternion`, track.times, values),
      );
    }

    if (mixamoBoneName === "Hips" && track instanceof THREE.VectorKeyframeTrack) {
      const values = new Float32Array(track.values.length);
      const baseX = track.values[0] ?? 0;
      const baseY = track.values[1] ?? 0;
      const baseZ = track.values[2] ?? 0;
      const restTransform = restPose.get(vrmBoneNode.uuid);
      const restPosition = restTransform?.position ?? vrmBoneNode.position;

      for (let i = 0; i < track.values.length; i += 3) {
        values[i] = (track.values[i] - baseX) * hipsScale + restPosition.x;
        values[i + 1] = (track.values[i + 1] - baseY) * hipsScale + restPosition.y;
        values[i + 2] = (track.values[i + 2] - baseZ) * hipsScale + restPosition.z;
      }

      tracks.push(new THREE.VectorKeyframeTrack(`${vrmBoneNode.uuid}.position`, track.times, values));
    }
  }

  if (!tracks.length) {
    throw new Error("No Mixamo tracks could be retargeted to this VRM.");
  }

  return new THREE.AnimationClip(`${sourceClip.name || "mixamo"}_retargeted`, sourceClip.duration, tracks);
}

function getGroundProbeBones() {
  return [
    "leftFoot",
    "rightFoot",
    "leftToes",
    "rightToes",
  ]
    .map((boneName) => getVrmBoneNode(boneName))
    .filter(Boolean);
}

function getLowestBoneY(bones) {
  return bones.reduce((lowest, bone) => Math.min(lowest, getWorldY(bone)), Infinity);
}

function getRestSoleOffset(groundBones) {
  resetVrmToRestPose();
  if (currentVrmRoot) {
    currentVrmRoot.position.y = 0;
    currentVrmRoot.updateMatrixWorld(true);
  }
  currentVrm.scene.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(currentVrm.scene);
  const lowestBoneY = getLowestBoneY(groundBones);

  if (!Number.isFinite(box.min.y) || !Number.isFinite(lowestBoneY)) {
    return 0;
  }

  return box.min.y - lowestBoneY;
}

function sampleLowestFootContactY(clip) {
  const groundBones = getGroundProbeBones();

  if (!groundBones.length) {
    return 0;
  }

  const restSoleOffset = getRestSoleOffset(groundBones);
  if (currentVrmRoot) {
    currentVrmRoot.position.y = 0;
    currentVrmRoot.updateMatrixWorld(true);
  }
  const sampleMixer = new THREE.AnimationMixer(currentVrm.scene);
  const sampleAction = sampleMixer.clipAction(clip);
  const sampleCount = Math.min(Math.max(Math.ceil(clip.duration * 30), 12), 180);
  let minY = Infinity;

  sampleAction.play();

  for (let i = 0; i <= sampleCount; i += 1) {
    const time = (clip.duration * i) / sampleCount;
    sampleMixer.setTime(time);
    currentVrm.update(0);
    currentVrm.scene.updateMatrixWorld(true);
    minY = Math.min(minY, getLowestBoneY(groundBones) + restSoleOffset);
  }

  sampleAction.stop();
  sampleMixer.stopAllAction();
  sampleMixer.uncacheRoot(currentVrm.scene);
  resetVrmToRestPose();
  applyVrmRootOffset();

  return Number.isFinite(minY) ? minY : 0;
}

function createGroundedMixamoClip(fbx, sourceClip) {
  autoGroundOffset = 0;
  resetVrmToRestPose();
  if (currentVrmRoot) {
    currentVrmRoot.position.y = 0;
    currentVrmRoot.updateMatrixWorld(true);
  }

  const clip = createRetargetedMixamoClip(fbx, sourceClip);

  if (autoGround.checked) {
    const lowestY = sampleLowestFootContactY(clip);
    autoGroundOffset = -lowestY;
  }

  return clip;
}

function padTo4(bytes) {
  return (4 - (bytes % 4)) % 4;
}

function getComponentCount(type) {
  return {
    SCALAR: 1,
    VEC2: 2,
    VEC3: 3,
    VEC4: 4,
    MAT4: 16,
  }[type];
}

function getAccessorMinMax(array, type) {
  const componentCount = getComponentCount(type);
  const min = Array(componentCount).fill(Infinity);
  const max = Array(componentCount).fill(-Infinity);

  for (let i = 0; i < array.length; i += componentCount) {
    for (let component = 0; component < componentCount; component += 1) {
      min[component] = Math.min(min[component], array[i + component]);
      max[component] = Math.max(max[component], array[i + component]);
    }
  }

  return { min, max };
}

function addFloatAccessor(gltf, binaryParts, array, type) {
  const typedArray = array instanceof Float32Array ? array : new Float32Array(array);
  const byteOffset = binaryParts.byteLength;
  const bytes = new Uint8Array(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
  const padding = padTo4(bytes.byteLength);

  binaryParts.parts.push(bytes);

  if (padding) {
    binaryParts.parts.push(new Uint8Array(padding));
  }

  binaryParts.byteLength += bytes.byteLength + padding;

  const bufferViewIndex = gltf.bufferViews.push({
    buffer: 0,
    byteOffset,
    byteLength: bytes.byteLength,
  }) - 1;
  const { min, max } = getAccessorMinMax(typedArray, type);

  return gltf.accessors.push({
    bufferView: bufferViewIndex,
    componentType: 5126,
    count: typedArray.length / getComponentCount(type),
    type,
    min,
    max,
  }) - 1;
}

function makeVrmaBoneList() {
  const boneNames = [...new Set(Object.values(mixamoRigMap))];

  return boneNames.filter((boneName) => getVrmBoneNode(boneName));
}

function getBoneNameByUuid() {
  const map = new Map();

  makeVrmaBoneList().forEach((boneName) => {
    const node = getVrmBoneNode(boneName);

    if (node) {
      map.set(node.uuid, boneName);
    }
  });

  return map;
}

function getAvailableParentBoneName(boneName, nodeIndexByBoneName) {
  let parentName = humanoidParents[boneName];

  while (parentName) {
    if (nodeIndexByBoneName.has(parentName)) {
      return parentName;
    }

    parentName = humanoidParents[parentName];
  }

  return null;
}

function getSafeFileBaseName(fileName) {
  return (fileName || "retargeted-motion")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9_-]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    || "retargeted-motion";
}

function createVrmaGlb(clip) {
  const boneNames = makeVrmaBoneList();
  const boneNameByUuid = getBoneNameByUuid();
  const nodeIndexByBoneName = new Map();
  const gltf = {
    asset: {
      version: "2.0",
      generator: "VRM VRMA Preview",
    },
    extensionsUsed: ["VRMC_vrm_animation"],
    extensions: {
      VRMC_vrm_animation: {
        specVersion: "1.0",
        humanoid: {
          humanBones: {},
        },
      },
    },
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    animations: [{ name: clip.name || "retargeted", samplers: [], channels: [] }],
    buffers: [{ byteLength: 0 }],
    bufferViews: [],
    accessors: [],
  };
  const binaryParts = { parts: [], byteLength: 0 };

  boneNames.forEach((boneName) => {
    const node = getVrmBoneNode(boneName);
    const restTransform = node ? restPose.get(node.uuid) : null;
    const nodeIndex = gltf.nodes.push({
      name: boneName,
      translation: restTransform?.position.toArray() ?? [0, 0, 0],
      rotation: restTransform?.quaternion.toArray() ?? [0, 0, 0, 1],
      scale: restTransform?.scale.toArray() ?? [1, 1, 1],
    }) - 1;

    nodeIndexByBoneName.set(boneName, nodeIndex);
    gltf.extensions.VRMC_vrm_animation.humanoid.humanBones[boneName] = { node: nodeIndex };
  });

  boneNames.forEach((boneName) => {
    const nodeIndex = nodeIndexByBoneName.get(boneName);
    const parentName = getAvailableParentBoneName(boneName, nodeIndexByBoneName);
    const parentIndex = nodeIndexByBoneName.get(parentName);

    if (parentIndex === undefined) {
      gltf.scenes[0].nodes.push(nodeIndex);
      return;
    }

    gltf.nodes[parentIndex].children ??= [];
    gltf.nodes[parentIndex].children.push(nodeIndex);
  });

  clip.tracks.forEach((track) => {
    const [targetUuid, propertyName] = track.name.split(".");
    const boneName = boneNameByUuid.get(targetUuid);
    const nodeIndex = nodeIndexByBoneName.get(boneName);

    if (nodeIndex === undefined) {
      return;
    }

    const isRotation = propertyName === "quaternion" && track instanceof THREE.QuaternionKeyframeTrack;
    const isTranslation = propertyName === "position" && track instanceof THREE.VectorKeyframeTrack;

    if (!isRotation && !isTranslation) {
      return;
    }

    const values = new Float32Array(track.values);

    if (isTranslation && boneName === "hips") {
      const displayYOffset = getDisplayYOffset();

      for (let i = 1; i < values.length; i += 3) {
        values[i] += displayYOffset;
      }
    }

    const inputAccessor = addFloatAccessor(gltf, binaryParts, track.times, "SCALAR");
    const outputAccessor = addFloatAccessor(gltf, binaryParts, values, isRotation ? "VEC4" : "VEC3");
    const samplerIndex = gltf.animations[0].samplers.push({
      input: inputAccessor,
      output: outputAccessor,
      interpolation: "LINEAR",
    }) - 1;

    gltf.animations[0].channels.push({
      sampler: samplerIndex,
      target: {
        node: nodeIndex,
        path: isRotation ? "rotation" : "translation",
      },
    });
  });

  if (!gltf.animations[0].channels.length) {
    throw new Error("There is no exportable humanoid animation clip.");
  }

  const binChunk = new Uint8Array(binaryParts.byteLength);
  let binOffset = 0;

  binaryParts.parts.forEach((part) => {
    binChunk.set(part, binOffset);
    binOffset += part.byteLength;
  });

  gltf.buffers[0].byteLength = binChunk.byteLength;

  const jsonBytes = new TextEncoder().encode(JSON.stringify(gltf));
  const jsonPadding = padTo4(jsonBytes.byteLength);
  const jsonChunkLength = jsonBytes.byteLength + jsonPadding;
  const binPadding = padTo4(binChunk.byteLength);
  const binChunkLength = binChunk.byteLength + binPadding;
  const glbLength = 12 + 8 + jsonChunkLength + 8 + binChunkLength;
  const glb = new ArrayBuffer(glbLength);
  const view = new DataView(glb);
  const output = new Uint8Array(glb);
  let offset = 0;

  view.setUint32(offset, 0x46546c67, true);
  offset += 4;
  view.setUint32(offset, 2, true);
  offset += 4;
  view.setUint32(offset, glbLength, true);
  offset += 4;
  view.setUint32(offset, jsonChunkLength, true);
  offset += 4;
  view.setUint32(offset, 0x4e4f534a, true);
  offset += 4;
  output.set(jsonBytes, offset);
  output.fill(0x20, offset + jsonBytes.byteLength, offset + jsonChunkLength);
  offset += jsonChunkLength;
  view.setUint32(offset, binChunkLength, true);
  offset += 4;
  view.setUint32(offset, 0x004e4942, true);
  offset += 4;
  output.set(binChunk, offset);

  return glb;
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function exportCurrentVrma() {
  if (!animationClip || !canExportCurrentClip) {
    setStatus("Load and retarget a Mixamo FBX before exporting.", true);
    return;
  }

  try {
    const glb = createVrmaGlb(animationClip);
    const fileName = `${getSafeFileBaseName(lastFbxFileName)}.vrma`;

    downloadBlob(new Blob([glb], { type: "model/gltf-binary" }), fileName);
    setStatus(`Exported ${fileName}`);
  } catch (error) {
    setStatus(error.message || "Failed to export VRMA", true);
  }
}

function getMixamoToVrmScale(fbx) {
  const sourceHips = findMixamoRig(fbx, "Hips");
  const sourceLeftFoot = findMixamoRig(fbx, "LeftFoot");
  const vrmHips = getVrmBoneNode("hips");
  const vrmLeftFoot = getVrmBoneNode("leftFoot");

  if (!sourceHips || !sourceLeftFoot || !vrmHips || !vrmLeftFoot) {
    return 0.01;
  }

  fbx.updateMatrixWorld(true);
  currentVrm.scene.updateMatrixWorld(true);

  const sourceLegHeight = Math.abs(getWorldY(sourceHips) - getWorldY(sourceLeftFoot));
  const vrmLegHeight = Math.abs(getWorldY(vrmHips) - getWorldY(vrmLeftFoot));

  if (sourceLegHeight < 0.001 || vrmLegHeight < 0.001) {
    return 0.01;
  }

  return vrmLegHeight / sourceLegHeight;
}

function playClip(clip, label, status, options = {}) {
  clearAnimation();
  animationClip = clip;
  mixer = new THREE.AnimationMixer(currentVrm.scene);
  action = mixer.clipAction(animationClip);
  action.setLoop(loop.checked ? THREE.LoopRepeat : THREE.LoopOnce);
  action.clampWhenFinished = true;
  action.timeScale = Number(speed.value);
  motionName.textContent = label;
  playPause.disabled = false;
  canExportCurrentClip = Boolean(options.exportable);
  exportVrma.disabled = !canExportCurrentClip;
  applyVrmRootOffset();
  setPlayback(true);
  setStatus(status);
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
  canExportCurrentClip = false;
  playPause.textContent = "Play";
  playPause.disabled = true;
  exportVrma.disabled = true;
  resetVrmToRestPose();
  applyVrmRootOffset();
}

function clearVrm() {
  clearAnimation();

  if (currentVrm) {
    scene.remove(currentVrmRoot ?? currentVrm.scene);
    disposeObject(currentVrm.scene);
    currentVrm = null;
    currentVrmRoot = null;
  }

  restPose.clear();
  autoGroundOffset = 0;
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

  const box = new THREE.Box3().setFromObject(currentVrmRoot ?? currentVrm.scene);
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
    currentVrmRoot = new THREE.Group();
    currentVrmRoot.name = "VRM Preview Root";
    currentVrmRoot.add(vrm.scene);
    scene.add(currentVrmRoot);
    currentVrm.scene.updateMatrixWorld(true);
    captureRestPose();
    applyVrmRootOffset();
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

    playClip(createVRMAnimationClip(vrmAnimations[0], currentVrm), file.name, "VRMA playing");
  } catch (error) {
    clearAnimation();
    motionName.textContent = "None";
    setStatus(error.message || "Failed to load VRMA", true);
  }
}

async function loadFbx(file) {
  if (!file) {
    return;
  }

  if (!currentVrm) {
    setStatus("Load a VRM before loading Mixamo FBX.", true);
    return;
  }

  clearAnimation();
  setStatus("Loading Mixamo FBX...");

  if (lastFbxUrl) {
    URL.revokeObjectURL(lastFbxUrl);
  }

  lastFbxUrl = URL.createObjectURL(file);

  try {
    const fbx = await new FBXLoader().loadAsync(lastFbxUrl);
    const sourceClip = fbx.animations?.[0];

    if (!sourceClip) {
      throw new Error("This FBX did not contain an animation clip.");
    }

    lastFbx = fbx;
    lastFbxClip = sourceClip;
    lastFbxFileName = file.name;
    const retargetedClip = createGroundedMixamoClip(fbx, sourceClip);
    playClip(
      retargetedClip,
      `${file.name} (retargeted)`,
      `Mixamo FBX retargeted, auto ground ${autoGroundOffset.toFixed(3)}`,
      { exportable: true },
    );
  } catch (error) {
    clearAnimation();
    motionName.textContent = "None";
    setStatus(error.message || "Failed to retarget FBX", true);
  }
}

function replayRetargetedFbx() {
  if (!lastFbx || !lastFbxClip || !currentVrm) {
    return;
  }

  try {
    clearAnimation();
    const retargetedClip = createGroundedMixamoClip(lastFbx, lastFbxClip);
    playClip(
      retargetedClip,
      `${lastFbxFileName} (retargeted)`,
      `Hip Y applied, auto ground ${autoGroundOffset.toFixed(3)}`,
      { exportable: true },
    );
  } catch (error) {
    setStatus(error.message || "Failed to apply hip offset", true);
  }
}

function handleFiles(files) {
  [...files].forEach((file) => {
    const name = file.name.toLowerCase();

    if (name.endsWith(".vrm")) {
      void loadVrm(file);
    } else if (name.endsWith(".vrma")) {
      void loadVrma(file);
    } else if (name.endsWith(".fbx")) {
      void loadFbx(file);
    }
  });
}

vrmInput.addEventListener("change", () => loadVrm(vrmInput.files[0]));
vrmaInput.addEventListener("change", () => loadVrma(vrmaInput.files[0]));
fbxInput.addEventListener("change", () => loadFbx(fbxInput.files[0]));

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
exportVrma.addEventListener("click", exportCurrentVrma);

resetPose.addEventListener("click", () => {
  resetVrmToRestPose();
  applyVrmRootOffset();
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

hipOffset.addEventListener("input", () => {
  hipOffsetValue.textContent = Number(hipOffset.value).toFixed(2);
  applyVrmRootOffset();
});

hipOffset.addEventListener("change", () => {
  applyVrmRootOffset();
  setStatus(`Display Y ${getDisplayYOffset().toFixed(3)}, auto ground ${autoGroundOffset.toFixed(3)}`);
});

function stepHipOffset(delta) {
  const min = Number(hipOffset.min);
  const max = Number(hipOffset.max);
  const nextValue = THREE.MathUtils.clamp(Number(hipOffset.value) + delta, min, max);

  hipOffset.value = nextValue.toFixed(2);
  hipOffsetValue.textContent = Number(hipOffset.value).toFixed(2);
  applyVrmRootOffset();
  setStatus(`Display Y ${getDisplayYOffset().toFixed(3)}, auto ground ${autoGroundOffset.toFixed(3)}`);
}

hipOffsetDown.addEventListener("click", () => stepHipOffset(-0.01));
hipOffsetUp.addEventListener("click", () => stepHipOffset(0.01));
autoGround.addEventListener("change", replayRetargetedFbx);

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
