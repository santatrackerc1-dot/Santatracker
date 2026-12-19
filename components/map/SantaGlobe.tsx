"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import type { Schedule, TrackingState } from "@/lib/tracking/types";
import type { CityData } from "@/lib/data/cityTimes";
import { NORTH_POLE } from "@/lib/data/destinations";
import { haversineKm, samplePath } from "@/lib/geo/geo";
import { unwrapCountries } from "@/lib/geo/countries";
import type { MapFocus } from "./SantaMap";

export const SLEIGH_MODEL_URL = "/models/sleigh.glb";
/** If your model faces a different way, change this (radians). */
const MODEL_YAW = 0;

interface Props {
  schedule: Schedule; state: TrackingState; follow: boolean; focus?: MapFocus | null; cityData?: CityData | null;
  onUserInteract?: () => void; onModelStatus?: (loaded: boolean) => void; onError?: (msg: string) => void;
}

const toVec = (lat: number, lon: number, r = 1) => {
  const la = (Math.max(-90, Math.min(90, lat)) * Math.PI) / 180, lo = (lon * Math.PI) / 180;
  return new THREE.Vector3(r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo));
};

async function makeEarthTexture(): Promise<THREE.CanvasTexture> {
  const W = 4096, H = 2048;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#071026"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#0d1c3d"; g.lineWidth = 1;
  for (let lon = -180; lon <= 180; lon += 30) { const x = ((lon + 180) / 360) * W; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let lat = -90; lat <= 90; lat += 30) { const y = ((90 - lat) / 180) * H; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  try {
    const res = await fetch("/data/countries-110m.json");
    if (!res.ok) throw new Error(String(res.status));
    const topo = (await res.json()) as Topology;
    const fc = unwrapCountries(feature(topo, topo.objects.countries as never) as unknown as GeoJSON.FeatureCollection);
    g.fillStyle = "#16305c"; g.strokeStyle = "#2f4f86"; g.lineWidth = 1.2;
    const draw = (rings: number[][][]) => {
      for (const dx of [-W, 0, W]) {
        g.beginPath();
        for (const ring of rings) ring.forEach(([lon, lat], i) => { const x = ((lon + 180) / 360) * W + dx, y = ((90 - lat) / 180) * H; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); });
        g.fill("evenodd"); g.stroke();
      }
    };
    for (const f of fc.features) {
      if (f.geometry.type === "Polygon") draw(f.geometry.coordinates);
      else if (f.geometry.type === "MultiPolygon") f.geometry.coordinates.forEach(draw);
    }
  } catch { /* ocean-only globe; tracking still works */ }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

function fallbackSleigh(): THREE.Group {
  const g = new THREE.Group();
  const mat = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.28, 0.34), mat(0xc8102e)); body.position.set(0, 0.2, -0.45); g.add(body);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.34), mat(0xc8102e)); back.position.set(0, 0.32, -0.78); g.add(back);
  for (const x of [-0.17, 0.17]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.9), mat(0xd4af37)); r.position.set(x, 0.04, -0.45); g.add(r); }
  for (const x of [-0.14, 0.14]) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.42), mat(0x7a4a24)); d.position.set(x, 0.2, 0.3); g.add(d); const h = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.14), mat(0x7a4a24)); h.position.set(x, 0.34, 0.55); g.add(h); }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2030 })); nose.position.set(0.14, 0.34, 0.64); g.add(nose);
  return g;
}

export default function SantaGlobe({ schedule, state, follow, focus, cityData, onUserInteract, onModelStatus, onError }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state); stateRef.current = state;
  const followRef = useRef(follow); followRef.current = follow;
  const cityRef = useRef(cityData); cityRef.current = cityData;
  const cbRef = useRef({ onUserInteract, onModelStatus, onError }); cbRef.current = { onUserInteract, onModelStatus, onError };
  const focusReq = useRef<{ dir: THREE.Vector3; dist: number } | null>(null);

  useEffect(() => {
    const el = host.current; if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); }
    catch { cbRef.current.onError?.("3D view needs WebGL, which isn't available here."); return; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setClearColor(0x050b1a);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 100);
    camera.position.copy(toVec(30, 0, 2.1));
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.minDistance = 1.12; controls.maxDistance = 7; controls.rotateSpeed = 0.5; controls.zoomSpeed = 0.7;
    renderer.domElement.addEventListener("pointerdown", () => { focusReq.current = null; cbRef.current.onUserInteract?.(); });

    scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 2, 4); scene.add(sun);

    // Earth + atmosphere + stars
    const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshBasicMaterial({ color: 0x0b1a38 }));
    scene.add(earth);
    makeEarthTexture().then((tex) => { (earth.material as THREE.MeshBasicMaterial).map = tex; (earth.material as THREE.MeshBasicMaterial).color.set(0xffffff); (earth.material as THREE.MeshBasicMaterial).needsUpdate = true; });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.04, 64, 48), new THREE.MeshBasicMaterial({ color: 0x2a5cff, transparent: true, opacity: 0.1, side: THREE.BackSide })));
    const starPos = new Float32Array(1800 * 3);
    for (let i = 0; i < 1800; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(25 + Math.random() * 10); starPos.set([v.x, v.y, v.z], i * 3); }
    const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xaab8dd, size: 0.05, sizeAttenuation: true })));

    // Route: one LineSegments geometry; flown/upcoming are draw ranges of it
    const pts = [NORTH_POLE, ...schedule.stops.map((s) => s.dest), NORTH_POLE];
    const verts: number[] = []; const legEnd: number[] = [0];
    for (let i = 0; i < pts.length - 1; i++) {
      const km = haversineKm(pts[i], pts[i + 1]);
      const seg = samplePath(pts[i], pts[i + 1], Math.max(2, Math.min(40, Math.ceil(km / 400))));
      for (let k = 0; k < seg.length - 1; k++) { const a = toVec(seg[k][1], seg[k][0], 1.003), b = toVec(seg[k + 1][1], seg[k + 1][0], 1.003); verts.push(a.x, a.y, a.z, b.x, b.y, b.z); }
      legEnd.push(verts.length / 3);
    }
    const routeGeo = new THREE.BufferGeometry(); routeGeo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    const todo = new THREE.LineSegments(routeGeo, new THREE.LineBasicMaterial({ color: 0x8fa0c4, transparent: true, opacity: 0.3 }));
    const done = new THREE.LineSegments(routeGeo, new THREE.LineBasicMaterial({ color: 0xd4af37 }));
    scene.add(todo, done);
    let lastVisited = -1;
    const doneGeo = routeGeo.clone(); done.geometry = doneGeo;
    const applyRoute = (visited: number) => {
      const v = Math.max(0, Math.min(visited, legEnd.length - 1)), cut = legEnd[v], total = legEnd[legEnd.length - 1];
      doneGeo.setDrawRange(0, cut); routeGeo.setDrawRange(cut, total - cut);
    };

    // Hub / featured stop markers
    const hubs = schedule.stops.filter((s) => s.dest.hub || s.dest.featured);
    const hubPos = new Float32Array(hubs.length * 3), hubCol = new Float32Array(hubs.length * 3);
    hubs.forEach((s, i) => { const v = toVec(s.dest.lat, s.dest.lon, 1.006); hubPos.set([v.x, v.y, v.z], i * 3); });
    const hubGeo = new THREE.BufferGeometry(); hubGeo.setAttribute("position", new THREE.BufferAttribute(hubPos, 3)); hubGeo.setAttribute("color", new THREE.BufferAttribute(hubCol, 3));
    scene.add(new THREE.Points(hubGeo, new THREE.PointsMaterial({ size: 7, vertexColors: true, sizeAttenuation: false })));
    const RED = new THREE.Color(0xc8102e), GREEN = new THREE.Color(0x1f8a4c), CGRAY = new THREE.Color(0x8fa0c4), CGREEN = new THREE.Color(0x34c27a);
    const paintHubs = (visited: number) => { hubs.forEach((s, i) => { const c = s.index < visited ? GREEN : RED; hubCol.set([c.r, c.g, c.b], i * 3); }); hubGeo.attributes.color.needsUpdate = true; };

    // Cities (created when data arrives)
    let cityPts: THREE.Points | null = null; let cityCol: Float32Array | null = null; let cityBucket = -1; let cityFor: CityData | null = null;
    const ensureCities = (d: CityData) => {
      if (cityFor === d) return; cityFor = d;
      if (cityPts) { scene.remove(cityPts); cityPts.geometry.dispose(); }
      const n = d.rows.length, pos = new Float32Array(n * 3); cityCol = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const v = toVec(d.rows[i][2], d.rows[i][3], 1.002); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(cityCol, 3));
      cityPts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.2, vertexColors: true, sizeAttenuation: false, transparent: true, opacity: 0.9 }));
      scene.add(cityPts); cityBucket = -1;
    };

    // Sleigh
    const sleigh = new THREE.Group(); const wrapper = new THREE.Group(); wrapper.rotation.y = MODEL_YAW; sleigh.add(wrapper);
    wrapper.add(fallbackSleigh()); scene.add(sleigh);
    let mixer: THREE.AnimationMixer | null = null;
    new GLTFLoader().load(SLEIGH_MODEL_URL, (gltf) => {
      const model = gltf.scene; const box = new THREE.Box3().setFromObject(model); const size = box.getSize(new THREE.Vector3()); const ctr = box.getCenter(new THREE.Vector3());
      const k = 1.6 / Math.max(size.x, size.y, size.z, 1e-6); model.scale.setScalar(k); model.position.sub(ctr.multiplyScalar(k));
      wrapper.clear(); wrapper.add(model);
      if (gltf.animations.length) { mixer = new THREE.AnimationMixer(model); mixer.clipAction(gltf.animations[0]).play(); }
      cbRef.current.onModelStatus?.(true);
    }, undefined, () => cbRef.current.onModelStatus?.(false));
    const gc = document.createElement("canvas"); gc.width = gc.height = 64; const gg = gc.getContext("2d")!;
    const grad = gg.createRadialGradient(32, 32, 0, 32, 32, 32); grad.addColorStop(0, "rgba(255,215,90,0.9)"); grad.addColorStop(0.4, "rgba(255,190,60,0.25)"); grad.addColorStop(1, "rgba(255,190,60,0)");
    gg.fillStyle = grad; gg.fillRect(0, 0, 64, 64);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sleigh.add(glow);
    sleigh.position.copy(toVec(90, 0, 1.02));

    const resize = () => { const w = el.clientWidth || 1, h = el.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    const ro = new ResizeObserver(resize); ro.observe(el); resize();

    let lastT = performance.now(); const tmp = new THREE.Vector3();
    const north = new THREE.Vector3(), east = new THREE.Vector3(), fwd = new THREE.Vector3(), up = new THREE.Vector3(), xAxis = new THREE.Vector3();
    const basis = new THREE.Matrix4(), targetQ = new THREE.Quaternion();
    renderer.setAnimationLoop(() => {
      const nowT = performance.now(); const dt = Math.min(0.1, (nowT - lastT) / 1000); lastT = nowT; const st = stateRef.current;
      if (st.visited !== lastVisited) { lastVisited = st.visited; applyRoute(st.visited); paintHubs(st.visited); }
      const cd = cityRef.current; if (cd) { ensureCities(cd); const b = Math.floor(st.nowMs / 3000); if (b !== cityBucket && cityCol && cityPts) { cityBucket = b; for (let i = 0; i < cd.times.length; i++) { const c = cd.times[i] <= st.nowMs ? CGREEN : CGRAY; cityCol[i * 3] = c.r; cityCol[i * 3 + 1] = c.g; cityCol[i * 3 + 2] = c.b; } cityPts.geometry.attributes.color.needsUpdate = true; } }

      // sleigh pose
      const camDist = camera.position.length();
      const target = toVec(st.position.lat, st.position.lon, 1.02);
      sleigh.position.lerp(target, Math.min(1, dt * 8));
      up.copy(sleigh.position).normalize();
      const la = (Math.max(-89.9, Math.min(89.9, st.position.lat)) * Math.PI) / 180, lo = (st.position.lon * Math.PI) / 180, br = (st.bearing * Math.PI) / 180;
      north.set(-Math.sin(la) * Math.cos(lo), Math.cos(la), Math.sin(la) * Math.sin(lo)); east.set(-Math.sin(lo), 0, -Math.cos(lo));
      fwd.copy(north).multiplyScalar(Math.cos(br)).addScaledVector(east, Math.sin(br)).normalize();
      xAxis.crossVectors(up, fwd).normalize(); basis.makeBasis(xAxis, up, fwd); targetQ.setFromRotationMatrix(basis);
      sleigh.quaternion.slerp(targetQ, Math.min(1, dt * 6));
      sleigh.scale.setScalar(Math.max(0.03, camDist * 0.03)); glow.scale.setScalar(Math.max(0.12, camDist * 0.1));
      mixer?.update(dt);

      // camera
      if (focusReq.current) {
        const f = focusReq.current; tmp.copy(camera.position); const d0 = tmp.length(); const dir = tmp.normalize().lerp(f.dir, Math.min(1, dt * 3)).normalize();
        camera.position.copy(dir.multiplyScalar(d0 + (f.dist - d0) * Math.min(1, dt * 3)));
        if (dir.angleTo(f.dir) < 0.01 && Math.abs(d0 - f.dist) < 0.02) focusReq.current = null;
      } else if (followRef.current) {
        tmp.copy(camera.position); const d0 = tmp.length(); tmp.normalize().lerp(up, Math.min(1, dt * 2.5)).normalize(); camera.position.copy(tmp.multiplyScalar(d0));
      }
      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null); ro.disconnect(); controls.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose()); });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [schedule]);

  useEffect(() => {
    if (!focus) return;
    focusReq.current = { dir: toVec(focus.lat, focus.lon, 1).normalize(), dist: 1.7 };
  }, [focus]);

  return <div ref={host} className="absolute inset-0" aria-label="Interactive 3D globe" />;
}
