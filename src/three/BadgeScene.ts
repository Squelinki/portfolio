import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { media } from 'virtual:media';
import { site } from '../content';
import { ART, LAYOUT, drawBack, drawFront, drawHoloText, drawStrap, loadArtFonts } from './badgeArt';
import { subscribeScroll } from '../lib/scroll';

/**
 * The hero's 3D event badge, hanging from its lanyard.
 *
 * Physics: home-made Verlet integration (no engine). The lanyard is a chain of particles
 * held by distance constraints; the badge is a rigid set of 5 particles (4 corners + the clip
 * point). Gravity, a light breeze, a "face the visitor" torque and the visitor's hand
 * (drag, throw, click to flip) do the rest. Rendering: Three.js, laminated card with an
 * iridescent "ALL ACCESS" band, metal clip, printed strap and a soft shadow on the page.
 */

import { BADGE_H as H, BADGE_W as W, BadgePhysics, C, CLIP_LEN, ROPE_N, STEP, type Vec3 } from './badgePhysics';

const T = 0.035;
const CORNER = 0.13;
const PX = W / ART.width;
const SLOT_Y = H / 2 - LAYOUT.slotY * PX;
const SLOT_W = LAYOUT.slotW * PX;
const SLOT_H = LAYOUT.slotH * PX;
const STRAP_W = 0.27;
const STRAP_REPEAT = STRAP_W * (2048 / 256); // keeps the printed text in proportion

export interface BadgeOptions {
  /** First drag or click on the badge. */
  onInteract?: () => void;
  /** The badge was flipped (true = the back faces the visitor). */
  onFlip?: (back: boolean) => void;
  /** The WebGL context was lost: the page should fall back to the static badge. */
  onLost?: () => void;
}

export interface BadgeController {
  flip(): void;
  dispose(): void;
}

function roundedRect(path: THREE.Path, x: number, y: number, w: number, h: number, r: number) {
  path.moveTo(x - w / 2 + r, y - h / 2);
  path.lineTo(x + w / 2 - r, y - h / 2);
  path.quadraticCurveTo(x + w / 2, y - h / 2, x + w / 2, y - h / 2 + r);
  path.lineTo(x + w / 2, y + h / 2 - r);
  path.quadraticCurveTo(x + w / 2, y + h / 2, x + w / 2 - r, y + h / 2);
  path.lineTo(x - w / 2 + r, y + h / 2);
  path.quadraticCurveTo(x - w / 2, y + h / 2, x - w / 2, y + h / 2 - r);
  path.lineTo(x - w / 2, y - h / 2 + r);
  path.quadraticCurveTo(x - w / 2, y - h / 2, x - w / 2 + r, y - h / 2);
}

function badgeShape() {
  const shape = new THREE.Shape();
  roundedRect(shape, 0, 0, W, H, CORNER);
  const hole = new THREE.Path();
  roundedRect(hole, 0, SLOT_Y, SLOT_W, SLOT_H, SLOT_H / 2 - 0.001);
  shape.holes.push(hole);
  return shape;
}

/** ShapeGeometry with UVs spanning the given box (0..1), so a canvas maps onto it exactly. */
function planeFromShape(shape: THREE.Shape, w: number, h: number, cx = 0, cy = 0) {
  const geometry = new THREE.ShapeGeometry(shape, 12);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (position.getX(i) - cx) / w + 0.5, (position.getY(i) - cy) / h + 0.5);
  }
  uv.needsUpdate = true;
  return geometry;
}

function canvasTexture(canvas: HTMLCanvasElement, renderer: THREE.WebGLRenderer, srgb = true) {
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('portrait failed to load'));
    img.src = src;
  });
}

const HOLO_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = mv.xyz;
    vNormalV = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mv;
  }
`;

const HOLO_FRAGMENT = /* glsl */ `
  uniform sampler2D uText;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  vec3 palette(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 n = normalize(vNormalV);
    vec3 v = normalize(-vViewPos);
    float facing = clamp(dot(n, v), 0.0, 1.0);
    float t = vUv.x * 0.9 - vUv.y * 0.35 + (1.0 - facing) * 2.4 + n.x * 0.9 + n.y * 0.4 + uTime * 0.035;
    vec3 holo = mix(vec3(0.94), palette(t), 0.5);
    float streak = smoothstep(0.36, 0.5, abs(fract(vUv.x * 2.6 - vUv.y * 0.7 + n.x * 1.6 + uTime * 0.02) - 0.5));
    holo += 0.16 * streak;
    holo += pow(1.0 - facing, 3.0) * 0.3;
    float sparkle = step(0.986, hash(floor(vUv * vec2(170.0, 22.0)) + floor(n.x * 6.0)));
    holo += sparkle * 0.3;
    float text = texture2D(uText, vUv).a;
    vec3 color = mix(holo, vec3(0.07), text * 0.94);
    gl_FragColor = vec4(color, 1.0);
  }
`;

export async function createBadgeScene(canvas: HTMLCanvasElement, options: BadgeOptions = {}): Promise<BadgeController> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // No tone mapping: the colours of the artwork (the CV navy, blue and coral) stay true.
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  // Artwork (fonts and photo must be ready before drawing).
  const [photo] = await Promise.all([loadImage(media(site.portrait)), loadArtFonts()]);
  const frontCanvas = document.createElement('canvas');
  const backCanvas = document.createElement('canvas');
  const strapCanvas = document.createElement('canvas');
  const holoCanvas = document.createElement('canvas');
  drawFront(frontCanvas, photo);
  drawBack(backCanvas);
  drawStrap(strapCanvas);
  drawHoloText(holoCanvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envMap = pmrem.fromScene(room, 0.04).texture;
  scene.environment = envMap;
  room.dispose();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  const ambient = new THREE.AmbientLight(0xffffff, 0.4);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 40;
  key.shadow.camera.left = -7;
  key.shadow.camera.right = 7;
  key.shadow.camera.top = 7;
  key.shadow.camera.bottom = -7;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 3;
  scene.add(ambient, key, key.target);

  // Shadow catcher: an invisible wall behind the badge that only shows the shadow on the page.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: 0x01050f, opacity: 0.3 }));
  wall.position.z = -1.1;
  wall.receiveShadow = true;
  scene.add(wall);

  // —— Badge meshes ——
  const textures: THREE.Texture[] = [];
  const frontTex = canvasTexture(frontCanvas, renderer);
  const backTex = canvasTexture(backCanvas, renderer);
  const strapTex = canvasTexture(strapCanvas, renderer);
  strapTex.wrapS = THREE.ClampToEdgeWrapping;
  strapTex.wrapT = THREE.RepeatWrapping;
  const holoTex = canvasTexture(holoCanvas, renderer, false);
  textures.push(frontTex, backTex, strapTex, holoTex);

  const shape = badgeShape();
  const badge = new THREE.Group();
  badge.matrixAutoUpdate = false;
  scene.add(badge);

  const laminate = { roughness: 0.34, specularIntensity: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.12, envMapIntensity: 0.2 };
  const frontMat = new THREE.MeshPhysicalMaterial({ map: frontTex, ...laminate });
  const backMat = new THREE.MeshPhysicalMaterial({ map: backTex, ...laminate });
  const edgeMat = new THREE.MeshPhysicalMaterial({ color: 0xf2f5fb, roughness: 0.45, envMapIntensity: 0.6 });
  const hiddenMat = new THREE.MeshBasicMaterial({ visible: false });

  const front = new THREE.Mesh(planeFromShape(shape, W, H), frontMat);
  front.position.z = T / 2 + 0.0006;
  const back = new THREE.Mesh(planeFromShape(shape, W, H), backMat);
  back.rotation.y = Math.PI;
  back.position.z = -T / 2 - 0.0006;
  const edgeGeometry = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 12 });
  edgeGeometry.translate(0, 0, -T / 2);
  const edge = new THREE.Mesh(edgeGeometry, [hiddenMat, edgeMat]);

  // Iridescent "ALL ACCESS" band.
  const bandW = (ART.width - LAYOUT.bandInset * 2) * PX;
  const bandH = LAYOUT.bandH * PX;
  const bandY = H / 2 - (LAYOUT.bandY + LAYOUT.bandH / 2) * PX;
  const bandShape = new THREE.Shape();
  roundedRect(bandShape, 0, bandY, bandW, bandH, 18 * PX);
  const holoMat = new THREE.ShaderMaterial({
    uniforms: { uText: { value: holoTex }, uTime: { value: 0 } },
    vertexShader: HOLO_VERTEX,
    fragmentShader: HOLO_FRAGMENT,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const band = new THREE.Mesh(planeFromShape(bandShape, bandW, bandH, 0, bandY), holoMat);
  band.position.z = T / 2 + 0.0016;

  const metal = new THREE.MeshStandardMaterial({ color: 0xdedfe4, metalness: 1, roughness: 0.26, envMapIntensity: 1.1 });
  const ringGeometry = new THREE.TorusGeometry(0.085, 0.017, 14, 40);
  const ring = new THREE.Mesh(ringGeometry, metal);
  ring.rotation.y = Math.PI / 2;
  ring.position.y = (H / 2 + SLOT_Y + SLOT_H / 2) / 2;

  for (const mesh of [front, back, edge, band, ring]) {
    mesh.castShadow = true;
    badge.add(mesh);
  }
  const pickables: THREE.Object3D[] = [front, back, edge, band];

  // Clip between the ring and the strap.
  const clip = new THREE.Group();
  clip.matrixAutoUpdate = false;
  const clasp = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, CLIP_LEN - 0.1, 6, 14), metal);
  clasp.position.y = CLIP_LEN / 2 - 0.01;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, STRAP_W + 0.07, 14), metal);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = CLIP_LEN;
  clasp.castShadow = true;
  bar.castShadow = true;
  clip.add(clasp, bar);
  scene.add(clip);

  // Strap: a ribbon rebuilt every frame along the rope.
  const SAMPLES = 96;
  const strapPositions = new Float32Array(SAMPLES * 2 * 3);
  const strapNormals = new Float32Array(SAMPLES * 2 * 3);
  const strapUvs = new Float32Array(SAMPLES * 2 * 2);
  const strapIndex: number[] = [];
  for (let j = 0; j < SAMPLES - 1; j++) {
    const a = j * 2;
    strapIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const strapGeometry = new THREE.BufferGeometry();
  strapGeometry.setAttribute('position', new THREE.BufferAttribute(strapPositions, 3).setUsage(THREE.DynamicDrawUsage));
  strapGeometry.setAttribute('normal', new THREE.BufferAttribute(strapNormals, 3).setUsage(THREE.DynamicDrawUsage));
  strapGeometry.setAttribute('uv', new THREE.BufferAttribute(strapUvs, 2).setUsage(THREE.DynamicDrawUsage));
  strapGeometry.setIndex(strapIndex);
  const strapMat = new THREE.MeshStandardMaterial({ map: strapTex, roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.2 });
  const strap = new THREE.Mesh(strapGeometry, strapMat);
  strap.castShadow = true;
  strap.frustumCulled = false;
  scene.add(strap);

  const physics = new BadgePhysics();

  // —— Layout ——
  let viewW = 1;
  let viewH = 1;
  let camZ = 12;
  let halfH = 3;
  let dropT = 0;
  physics.dropOffset = 7;

  function computeLayout() {
    const aspect = viewW / viewH;
    const tan = Math.tan(THREE.MathUtils.degToRad(15));
    // Below 1024 px the hero is stacked: the canvas is the top part, the text sits underneath.
    const stacked = window.innerWidth < 1024;
    camera.fov = 30;
    camera.aspect = aspect;
    let anchorX: number;
    let restY: number;
    if (stacked) {
      halfH = Math.max(H / (2 * 0.62), W / (2 * 0.58) / aspect);
      camZ = halfH / tan;
      anchorX = 0;
      restY = -halfH * 0.05;
    } else {
      camZ = 10.8;
      halfH = camZ * tan;
      anchorX = halfH * aspect * 0.44;
      restY = -halfH * 0.04;
    }
    camera.updateProjectionMatrix();
    physics.setLayout(anchorX, halfH + 1.1, restY);
    key.position.set(anchorX - 4.5, restY + 6.5, 9);
    key.target.position.set(anchorX, restY, 0);
  }

  // —— Interaction ——
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hitPoint = new THREE.Vector3();
  let dragging = false;
  let dragId = -1;
  let downX = 0;
  let downY = 0;
  let downTime = 0;
  let interacted = false;
  let hoverDirty = false;
  let hoverClientX = 0;
  let hoverClientY = 0;

  const origin = new THREE.Vector3();
  const xAxis = new THREE.Vector3();
  const yAxis = new THREE.Vector3();
  const zAxis = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const badgeMatrix = new THREE.Matrix4();
  const scratch: Vec3 = [0, 0, 0];
  const get = (i: number, out: THREE.Vector3) => out.fromArray(physics.point(i, scratch));

  function badgeFrame() {
    physics.computeFrame();
    origin.fromArray(physics.origin);
    xAxis.fromArray(physics.xAxis);
    yAxis.fromArray(physics.yAxis);
    zAxis.fromArray(physics.zAxis);
  }

  function setPointer(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
  }

  function hitBadge(clientX: number, clientY: number) {
    setPointer(clientX, clientY);
    const hits = raycaster.intersectObjects(pickables, false);
    return hits.length ? hits[0] : null;
  }

  function startDrag(event: PointerEvent) {
    const hit = hitBadge(event.clientX, event.clientY);
    if (!hit) return false;
    badgeFrame();
    tmp.copy(hit.point).sub(origin);
    physics.grabS = THREE.MathUtils.clamp(tmp.dot(xAxis) / W + 0.5, 0, 1);
    physics.grabT = THREE.MathUtils.clamp(tmp.dot(yAxis) / H + 0.5, 0, 1);
    dragPlane.set(new THREE.Vector3(0, 0, 1), -hit.point.z);
    physics.dragTarget[0] = hit.point.x;
    physics.dragTarget[1] = hit.point.y;
    physics.dragTarget[2] = hit.point.z;
    dragging = true;
    physics.dragging = true;
    dragId = event.pointerId;
    downX = event.clientX;
    downY = event.clientY;
    downTime = performance.now();
    canvas.setPointerCapture?.(event.pointerId);
    canvas.style.cursor = 'grabbing';
    if (!interacted) {
      interacted = true;
      options.onInteract?.();
    }
    return true;
  }

  function moveDrag(event: PointerEvent) {
    setPointer(event.clientX, event.clientY);
    if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
      const depth = camZ - hitPoint.z;
      const hh = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const hw = hh * camera.aspect;
      physics.dragTarget[0] = THREE.MathUtils.clamp(hitPoint.x, -hw + 0.7, hw - 0.7);
      physics.dragTarget[1] = THREE.MathUtils.clamp(hitPoint.y, -hh + 1.0, hh - 0.25);
      physics.dragTarget[2] = hitPoint.z;
    }
  }

  function endDrag(event: PointerEvent) {
    if (!dragging || event.pointerId !== dragId) return;
    dragging = false;
    physics.dragging = false;
    dragId = -1;
    canvas.releasePointerCapture?.(event.pointerId);
    canvas.style.cursor = '';
    const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
    if (moved < 7 && performance.now() - downTime < 380) flip();
  }

  function flip() {
    physics.targetYaw = physics.targetYaw === 0 ? Math.PI : 0;
    // A small kick so the turn starts with some energy.
    physics.spin(physics.targetYaw === 0 ? -0.035 : 0.035);
    options.onFlip?.(physics.targetYaw !== 0);
    if (!interacted) {
      interacted = true;
      options.onInteract?.();
    }
  }

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (startDrag(event)) event.preventDefault();
  };
  const onPointerMove = (event: PointerEvent) => {
    if (dragging && event.pointerId === dragId) {
      moveDrag(event);
      return;
    }
    if (event.pointerType === 'mouse') {
      hoverDirty = true;
      hoverClientX = event.clientX;
      hoverClientY = event.clientY;
    }
  };
  // On touch screens, only a touch that lands on the badge stops the page from scrolling.
  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    if (touch && hitBadge(touch.clientX, touch.clientY)) event.preventDefault();
  };
  const onLost = (event: Event) => {
    event.preventDefault();
    stop();
    options.onLost?.();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('webglcontextlost', onLost);

  // Scrolling gives the badge a little nudge, as if the page carried it along.
  const unsubscribeScroll = subscribeScroll(({ velocity }) => {
    physics.scrollPush = THREE.MathUtils.clamp(velocity * 0.0035, -7, 7);
  });

  // Gentle parallax with the mouse.
  let mouseX = 0;
  let mouseY = 0;
  let camX = 0;
  let camY = 0;
  const onMouse = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    mouseX = (event.clientX / window.innerWidth) * 2 - 1;
    mouseY = (event.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener('pointermove', onMouse, { passive: true });

  // —— Rendering helpers ——
  const ropePoint = (i: number, out: THREE.Vector3) => get(Math.max(0, Math.min(ROPE_N - 1, i)), out);
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const p3 = new THREE.Vector3();
  const centers: THREE.Vector3[] = Array.from({ length: SAMPLES }, () => new THREE.Vector3());
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const lastSide = new THREE.Vector3();
  const toCam = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const clipDir = new THREE.Vector3();
  const clipX = new THREE.Vector3();
  const clipZ = new THREE.Vector3();
  const ropeEnd = new THREE.Vector3();
  const clipPoint = new THREE.Vector3();

  function catmull(a: number, b: number, c: number, d: number, t: number) {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  }

  function updateStrap() {
    for (let j = 0; j < SAMPLES; j++) {
      const f = (j / (SAMPLES - 1)) * (ROPE_N - 1);
      const i = Math.min(ROPE_N - 2, Math.floor(f));
      const t = f - i;
      ropePoint(i - 1, p0);
      ropePoint(i, p1);
      ropePoint(i + 1, p2);
      ropePoint(i + 2, p3);
      centers[j].set(catmull(p0.x, p1.x, p2.x, p3.x, t), catmull(p0.y, p1.y, p2.y, p3.y, t), catmull(p0.z, p1.z, p2.z, p3.z, t));
    }
    let length = 0;
    for (let j = 0; j < SAMPLES; j++) {
      const c = centers[j];
      if (j < SAMPLES - 1) tangent.subVectors(centers[j + 1], c);
      else tangent.subVectors(c, centers[j - 1]);
      tangent.normalize();
      toCam.subVectors(camera.position, c).normalize();
      side.crossVectors(tangent, toCam).normalize();
      // Near the clip, the strap turns with the badge.
      const blend = THREE.MathUtils.smoothstep(j / (SAMPLES - 1), 0.72, 1);
      if (blend > 0) {
        const sign = side.dot(xAxis) >= 0 ? 1 : -1;
        side.lerp(tmp.copy(xAxis).multiplyScalar(sign), blend).normalize();
      }
      if (j > 0 && side.dot(lastSide) < 0) side.negate();
      lastSide.copy(side);
      normal.crossVectors(side, tangent).normalize();
      if (j > 0) length += c.distanceTo(centers[j - 1]);
      const k = j * 6;
      strapPositions[k] = c.x - side.x * (STRAP_W / 2);
      strapPositions[k + 1] = c.y - side.y * (STRAP_W / 2);
      strapPositions[k + 2] = c.z - side.z * (STRAP_W / 2);
      strapPositions[k + 3] = c.x + side.x * (STRAP_W / 2);
      strapPositions[k + 4] = c.y + side.y * (STRAP_W / 2);
      strapPositions[k + 5] = c.z + side.z * (STRAP_W / 2);
      strapNormals.set([normal.x, normal.y, normal.z, normal.x, normal.y, normal.z], k);
      const v = length / STRAP_REPEAT;
      strapUvs.set([0, v, 1, v], j * 4);
    }
    strapGeometry.attributes.position.needsUpdate = true;
    strapGeometry.attributes.normal.needsUpdate = true;
    strapGeometry.attributes.uv.needsUpdate = true;
  }

  function updateMeshes() {
    badgeFrame();
    badgeMatrix.makeBasis(xAxis, yAxis, zAxis).setPosition(origin);
    badge.matrix.copy(badgeMatrix);
    badge.matrixWorldNeedsUpdate = true;

    get(ROPE_N - 1, ropeEnd);
    get(C, clipPoint);
    clipDir.subVectors(ropeEnd, clipPoint).normalize();
    clipX.copy(xAxis).addScaledVector(clipDir, -xAxis.dot(clipDir)).normalize();
    clipZ.crossVectors(clipX, clipDir);
    clip.matrix.makeBasis(clipX, clipDir, clipZ).setPosition(clipPoint);
    clip.matrixWorldNeedsUpdate = true;

    updateStrap();
  }

  // —— Loop ——
  let time = 0;
  let raf = 0;
  let running = false;
  let visible = true;
  let last = 0;
  let accumulator = 0;
  let disposed = false;

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    time += dt;

    // Intro: the lanyard is lowered from above the screen.
    if (physics.dropOffset > 0) {
      dropT = Math.min(1, dropT + dt / 1.25);
      physics.dropOffset = 7 * Math.pow(1 - dropT, 3);
    }
    physics.scrollPush *= Math.pow(0.02, dt);

    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP && steps < 10) {
      physics.step(STEP);
      accumulator -= STEP;
      steps++;
    }
    if (steps === 10) accumulator = 0;

    if (hoverDirty && !dragging) {
      hoverDirty = false;
      canvas.style.cursor = hitBadge(hoverClientX, hoverClientY) ? 'grab' : '';
    }

    camX += (mouseX * 0.35 - camX) * 0.05;
    camY += (-mouseY * 0.2 - camY) * 0.05;
    camera.position.set(camX, camY, camZ);
    camera.lookAt(0, 0, 0);

    holoMat.uniforms.uTime.value = time;
    updateMeshes();
    renderer.render(scene, camera);
  }

  function start() {
    if (running || disposed) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    viewW = Math.max(1, Math.round(rect.width));
    viewH = Math.max(1, Math.round(rect.height));
    renderer.setSize(viewW, viewH, false);
    computeLayout();
  }

  resize();
  physics.placeAtRest(physics.dropOffset);
  // A slight twist on the way in, so the badge "turns to face you" as it lands.
  physics.spin(-0.03);
  updateMeshes();

  const resizeObserver = new ResizeObserver(() => {
    resize();
    if (!running) renderer.render(scene, camera);
  });
  resizeObserver.observe(canvas);

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !document.hidden) start();
    else stop();
  });
  io.observe(canvas);
  const onVisibility = () => {
    if (document.hidden) stop();
    else if (visible) start();
  };
  document.addEventListener('visibilitychange', onVisibility);

  start();

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    io.disconnect();
    resizeObserver.disconnect();
    unsubscribeScroll();
    document.removeEventListener('visibilitychange', onVisibility);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointermove', onMouse);
    window.removeEventListener('pointerup', endDrag);
    window.removeEventListener('pointercancel', endDrag);
    canvas.removeEventListener('touchstart', onTouchStart);
    canvas.removeEventListener('webglcontextlost', onLost);
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material?.dispose();
    });
    textures.forEach((texture) => texture.dispose());
    envMap.dispose();
    pmrem.dispose();
    renderer.dispose();
  }

  return { flip, dispose };
}
