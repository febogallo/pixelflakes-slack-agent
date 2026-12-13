// Capa 3D del escenario: render, cámara, proyección y primitivas "impresas".
import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js';
export { THREE };

export const COLOR = {
  paper: '#F2EFE9', paper2: '#E7E2D8', ink: '#0F0F0F', ink2: '#4A4A4A', grey: '#6E6A63', rule: '#D8D2C6',
  yellow: '#F5C451', green: '#4ADE80',
};

// Caras: [tapa, frente, lateral]. El lateral algo más oscuro: sombreado plano, sin luces.
const PALETA = {
  neutro:   ['#F7F5F0', '#E7E2D8', '#D3CCBF'],
  tinta:    ['#3A3A3A', '#0F0F0F', '#262626'],
  duele:    ['#F8D27A', '#F5C451', '#D9A63A'],
  resuelto: ['#7BE8A1', '#4ADE80', '#33B866'],
  gris:     ['#8C877F', '#6E6A63', '#5C5852'],
  suave:    ['#ECE8E0', '#D8D2C6', '#C4BCAE'],
};
export function tonoCaras(tono) { return PALETA[tono] || PALETA.neutro; }

export const FOV = 24;
export const ASPECT = 16 / 9;

export class Escena3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ok = false;
    this.camara = new THREE.PerspectiveCamera(FOV, ASPECT, 0.5, 200);
    this.base = { pos: new THREE.Vector3(0, 2.4, 21), mira: new THREE.Vector3(0, 0, 0) };
    this.ponerCamara(this.base);
    this.escena = new THREE.Scene();
    this.escena.background = new THREE.Color(COLOR.paper);
    this.escena.fog = new THREE.Fog(COLOR.paper, 22, 46);
    this.grupo = null;
    this.w = 16; this.h = 9;
    try {
      const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: false })
        || canvas.getContext('webgl', { antialias: true, alpha: false });
      if (gl) {
        this.renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setClearColor(COLOR.paper, 1);
        this.ok = true;
      }
    } catch (e) { this.ok = false; }
  }
  tam(w, h) {
    this.w = w; this.h = h;
    this.camara.aspect = w / h; this.camara.updateProjectionMatrix();
    if (this.ok) this.renderer.setSize(w, h, false);
  }
  ponerCamara({ pos, mira }) {
    this.camara.position.copy(pos);
    this.camara.lookAt(mira);
    this.camara.updateMatrixWorld();
  }
  // Fija la cámara base de la escena (para ubicar objetos en coordenadas de pantalla).
  fijarBase(pos, mira) {
    this.base = { pos: new THREE.Vector3(...pos), mira: new THREE.Vector3(...mira) };
    this.camara.aspect = ASPECT; this.camara.updateProjectionMatrix();
    this.ponerCamara(this.base);
  }
  // Deriva lenta: función pura del tiempo local
  deriva(tl, amp = 1) {
    const p = this.base.pos.clone();
    p.x += Math.sin(tl * 0.11) * 0.55 * amp;
    p.y += Math.sin(tl * 0.07 + 1.3) * 0.28 * amp;
    p.z += Math.sin(tl * 0.05) * 0.4 * amp;
    this.camara.aspect = this.w / this.h; this.camara.updateProjectionMatrix();
    this.ponerCamara({ pos: p, mira: this.base.mira });
  }
  // (u,v) en [0,1] del escenario → punto del mundo sobre un plano (con la cámara base)
  enPlano(u, v, plano) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(u * 2 - 1, -(v * 2 - 1)), this.camara);
    const p = new THREE.Vector3();
    ray.ray.intersectPlane(plano, p);
    return p;
  }
  planoZ(z = 0) { return new THREE.Plane(new THREE.Vector3(0, 0, 1), -z); }
  planoY(y = 0) { return new THREE.Plane(new THREE.Vector3(0, 1, 0), -y); }
  // mundo → píxeles CSS del escenario
  proyectar(v3) {
    const p = v3.clone().project(this.camara);
    return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, z: p.z };
  }
  montar(grupo) {
    this.liberar();
    this.grupo = grupo;
    if (grupo) this.escena.add(grupo);
  }
  liberar() {
    if (!this.grupo) return;
    this.escena.remove(this.grupo);
    this.grupo.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      const m = o.material;
      if (Array.isArray(m)) m.forEach(x => x.dispose()); else if (m) m.dispose();
    });
    this.grupo = null;
  }
  render() { if (this.ok) this.renderer.render(this.escena, this.camara); }
}

/* ───────── Primitivas ───────── */

const matCache = () => new Map();
function basico(color, extra = {}) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(color), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...extra }); }
export function lineaMat(color = COLOR.ink, opacity = 1) {
  return new THREE.LineBasicMaterial({ color: new THREE.Color(color), transparent: opacity < 1, opacity });
}

// Caja con origen en la base (crece hacia +y con scale.y). Filetes de tinta.
export function caja(w, h, d, tono = 'neutro', { filete = COLOR.ink } = {}) {
  const [tapa, frente, lado] = tonoCaras(tono);
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(0, h / 2, 0);
  // orden de grupos BoxGeometry: +x, -x, +y, -y, +z, -z
  const mats = [basico(lado), basico(lado), basico(tapa), basico(lado), basico(frente), basico(lado)];
  const m = new THREE.Mesh(geo, mats);
  const g = new THREE.Group();
  g.add(m);
  if (filete) {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), lineaMat(filete));
    g.add(e);
  }
  return g;
}

export function cilindro(r, h, tono = 'neutro', seg = 40) {
  const [tapa, frente, lado] = tonoCaras(tono);
  const geo = new THREE.CylinderGeometry(r, r, h, seg, 1);
  geo.translate(0, h / 2, 0);
  const m = new THREE.Mesh(geo, [basico(frente), basico(tapa), basico(lado)]);
  const g = new THREE.Group(); g.add(m);
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), lineaMat(COLOR.ink)));
  return g;
}

// Retícula de suelo en y, con filetes finos
export function reticula(y, tam = 48, div = 24, color = COLOR.rule) {
  tam = 48; div = 24;
  const g = new THREE.GridHelper(tam, div, new THREE.Color(color), new THREE.Color(color));
  g.position.y = y;
  g.material.transparent = true; g.material.opacity = 0.75;
  return g;
}

export function linea(puntos, color = COLOR.ink, opacity = 1) {
  const geo = new THREE.BufferGeometry().setFromPoints(puntos);
  return new THREE.Line(geo, lineaMat(color, opacity));
}
export function segmentos(pares, color = COLOR.rule, opacity = 1) {
  const geo = new THREE.BufferGeometry().setFromPoints(pares);
  return new THREE.LineSegments(geo, lineaMat(color, opacity));
}

// Tubo a lo largo de una polilínea; se dibuja por tramos con drawRange
export function tubo(puntos, radio, color, radial = 8) {
  const path = new THREE.CurvePath();
  for (let k = 0; k < puntos.length - 1; k++) path.add(new THREE.LineCurve3(puntos[k], puntos[k + 1]));
  const tramos = (puntos.length - 1) * 6;
  const geo = new THREE.TubeGeometry(path, tramos, radio, radial, false);
  const m = new THREE.Mesh(geo, basico(color));
  m.userData.porTramo = radial * 6; m.userData.tramos = tramos;
  return m;
}
export function avanceTubo(m, q) {
  const n = Math.max(0, Math.round(m.userData.tramos * q)) * m.userData.porTramo;
  m.geometry.setDrawRange(0, n);
  m.visible = n > 0;
}

// Cinta (área bajo la curva), ordenada por tramos para poder revelarla
export function cinta(puntos, y0, color, opacity = 0.18) {
  const pos = [];
  for (let k = 0; k < puntos.length - 1; k++) {
    const a = puntos[k], b = puntos[k + 1];
    pos.push(a.x, y0, a.z, b.x, y0, b.z, b.x, b.y, b.z, a.x, y0, a.z, b.x, b.y, b.z, a.x, a.y, a.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Mesh(geo, basico(color, { transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
  m.userData.porTramo = 6; m.userData.tramos = puntos.length - 1;
  return m;
}
export function avanceCinta(m, q) {
  const n = Math.floor(m.userData.tramos * q + 1e-6) * 6;
  m.geometry.setDrawRange(0, n);
  m.visible = n > 0;
}

// Sector de anillo extruido (para el reparto)
export function sector(r0, r1, a0, a1, prof, tono) {
  const s = new THREE.Shape();
  const seg = Math.max(4, Math.ceil((a1 - a0) / (Math.PI / 48)));
  for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg; const p = [Math.cos(a) * r1, Math.sin(a) * r1]; k ? s.lineTo(...p) : s.moveTo(...p); }
  for (let k = seg; k >= 0; k--) { const a = a0 + (a1 - a0) * k / seg; s.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: false, curveSegments: 4 });
  const [tapa, frente, lado] = tonoCaras(tono);
  const m = new THREE.Mesh(geo, [basico(tapa), basico(lado)]);
  const g = new THREE.Group(); g.add(m);
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), lineaMat(COLOR.ink)));
  return g;
}

export function cono(r, h, color) {
  const geo = new THREE.ConeGeometry(r, h, 4);
  const m = new THREE.Mesh(geo, basico(color));
  const g = new THREE.Group(); g.add(m);
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), lineaMat(COLOR.ink)));
  return g;
}

// Aleatorio determinista
export function semilla(str) {
  let h = 2166136261;
  for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
}
