/**
 * instancies.js — Pila d'instàncies amb creixement i reciclatge d'índexs.
 * -----------------------------------------------------------------------
 * El mapa té 2.304 caselles i canvia a trossos (un Butoni cava una casella,
 * una sala canvia de propietari…). Per a no refer mai el mapa sencer, cada
 * tipus de tros (una textura de terreny, un sòl de sala…) té la seua
 * `InstancedMesh` i ací es gestiona:
 *
 *   - `afegir()`   → un índex lliure (recicla els que s'han deixat).
 *   - `posar()`    → matriu de transformació d'eixe índex.
 *   - `color()`    → tint per instància (`instanceColor`).
 *   - `alliberar()`→ deixa l'índex lliure i l'amaga (escala 0).
 *   - creixement automàtic (x2) sense perdre les instàncies ja col·locades.
 *
 * Tot el que s'escriu queda marcat com a brut i s'envia a la GPU una sola
 * volta al final del fotograma (`marcar()`).
 */

import * as THREE from 'three';

const _matriu = new THREE.Matrix4();
const _esfera = new THREE.Sphere();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _escala = new THREE.Vector3();
const _eixY = new THREE.Vector3(0, 1, 0);
const _color = new THREE.Color();

export class PilaInstancies {
  /**
   * @param {object} opcions
   * @param {THREE.BufferGeometry} opcions.geometria
   * @param {THREE.Material} opcions.material
   * @param {number} [opcions.capacitat] instàncies reservades de primeres
   * @param {THREE.Object3D} [opcions.pare] on es penja la malla
   * @param {boolean} [opcions.colors] si es fa servir color per instància
   * @param {boolean} [opcions.retall] descarta grups estàtics fora de càmera
   * @param {string} [opcions.nom]
   */
  constructor({ geometria, material, capacitat = 64, pare = null, colors = true, retall = false, nom = 'pila' }) {
    this.geometria = geometria;
    this.material = material;
    this.pare = pare;
    this.colors = colors;
    this.nom = nom;
    this.retall = retall;
    this.capacitat = Math.max(8, capacitat);
    /** Índexs lliures per a reutilitzar (pila) i el seu conjunt, per a mirar-ho ràpid. */
    this.lliures = [];
    this.esLliure = new Set();
    /** Primer índex mai usat (alta marca). */
    this.maxim = 0;
    this.brut = false;
    this._crear(this.capacitat, true);
  }

  /**
   * Crea la InstancedMesh (o la substituïx en créixer).
   * @param {number} capacitat
   * @param {boolean} primera
   * @private
   */
  _crear(capacitat, primera = false) {
    const vella = this.malla ?? null;
    const malla = new THREE.InstancedMesh(this.geometria, this.material, capacitat);
    malla.name = this.nom;
    malla.frustumCulled = this.retall;
    malla.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    malla.count = 0;

    const colors = new Float32Array(capacitat * 3).fill(1);
    const attrColors = new THREE.InstancedBufferAttribute(colors, 3);
    attrColors.setUsage(THREE.DynamicDrawUsage);
    malla.instanceColor = this.colors ? attrColors : null;

    if (!primera && vella) {
      malla.instanceMatrix.array.set(vella.instanceMatrix.array.subarray(0, Math.min(vella.instanceMatrix.array.length, malla.instanceMatrix.array.length)));
      if (vella.instanceColor && malla.instanceColor) {
        malla.instanceColor.array.set(vella.instanceColor.array.subarray(0, Math.min(vella.instanceColor.array.length, malla.instanceColor.array.length)));
      }
      malla.instanceMatrix.needsUpdate = true;
      if (malla.instanceColor) malla.instanceColor.needsUpdate = true;
      malla.count = vella.count;
      malla.castShadow = vella.castShadow;
      malla.receiveShadow = vella.receiveShadow;
      if (this.pare) this.pare.remove(vella);
      // La geometria i el material són compartits: no es destruïxen.
      vella.dispose();
    }

    if (this.pare) this.pare.add(malla);
    this.malla = malla;
    this.capacitat = capacitat;
  }

  /**
   * Demana un índex nou (reciclat o creixent).
   * @returns {number}
   * @private
   */
  _reservar() {
    const reciclat = this.lliures.pop();
    if (reciclat !== undefined) this.esLliure.delete(reciclat);
    const idx = reciclat ?? this.maxim++;
    if (idx >= this.capacitat) this._crear(this.capacitat * 2);
    if (idx >= this.malla.count) this.malla.count = idx + 1;
    return idx;
  }

  /**
   * Col·loca una instància nova.
   * @returns {number} índex de la instància
   */
  afegir() {
    const idx = this._reservar();
    this._escriureMatriu(idx, 0, 0, 0, 1);
    this.brut = true;
    return idx;
  }

  /**
   * Escriu la transformació d'una instància.
   * @param {number} idx
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} [escala]
   * @param {number} [gir] radians al voltant de Y
   */
  posar(idx, x, y, z, escala = 1, gir = 0) {
    this._escriureMatriu(idx, x, y, z, escala, gir);
    this.brut = true;
  }

  /**
   * @private
   */
  _escriureMatriu(idx, x, y, z, escala, gir = 0) {
    if (idx < 0 || idx >= this.capacitat) return;
    _pos.set(x, y, z);
    _quat.setFromAxisAngle(_eixY, gir);
    _escala.set(escala, escala, escala);
    _matriu.compose(_pos, _quat, _escala);
    this.malla.setMatrixAt(idx, _matriu);
  }

  /**
   * Pinta una instància (multiplica el color del material i la textura).
   * @param {number} idx
   * @param {THREE.Color|number} color
   */
  color(idx, color) {
    if (!this.colors || !this.malla.instanceColor) return;
    if (typeof color === 'number') _color.setHex(color);
    else _color.copy(color);
    const arr = this.malla.instanceColor.array;
    arr[idx * 3] = _color.r;
    arr[idx * 3 + 1] = _color.g;
    arr[idx * 3 + 2] = _color.b;
    this.brut = true;
  }

  /**
   * Amaga (escala 0) i recicla una instància.
   * @param {number} idx
   */
  alliberar(idx) {
    if (idx == null || idx < 0 || idx >= this.maxim) return;
    if (this.esLliure.has(idx)) return;
    this._escriureMatriu(idx, 0, -1000, 0, 0);
    this.lliures.push(idx);
    this.esLliure.add(idx);
    while (this.malla.count && this.esLliure.has(this.malla.count - 1)) this.malla.count--;
    this.brut = true;
  }

  /** Buidar-ho tot (per a refer un tros de món). */
  netejar() {
    this.lliures.length = 0;
    this.esLliure.clear();
    this.maxim = 0;
    this.malla.count = 0;
    this.malla.instanceMatrix.array.fill(0);
    if (this.malla.instanceColor) this.malla.instanceColor.array.fill(1);
    this.brut = true;
  }

  /** Nombre d'instàncies visibles (per a les estadístiques de depuració). */
  comptar() {
    return this.maxim - this.lliures.length;
  }

  /** Envia a la GPU els canvis acumulats. */
  marcar() {
    if (!this.brut) return;
    if (this.retall) {
      // Les baixes amagades a y = -1000 falsejarien l'esfera automàtica de Three.
      const limits = this.malla.boundingSphere ??= new THREE.Sphere();
      limits.makeEmpty();
      if (!this.geometria.boundingSphere) this.geometria.computeBoundingSphere();
      for (let i = 0; i < this.malla.count; i++) {
        if (this.esLliure.has(i)) continue;
        this.malla.getMatrixAt(i, _matriu);
        limits.union(_esfera.copy(this.geometria.boundingSphere).applyMatrix4(_matriu));
      }
      if (!limits.isEmpty()) limits.radius += 0.2; // marge per a les ondulacions
    }
    this.malla.instanceMatrix.needsUpdate = true;
    if (this.malla.instanceColor) this.malla.instanceColor.needsUpdate = true;
    this.brut = false;
  }

  /**
   * Trau la malla de l'escena i allibera els seus recursos propis.
   * @param {boolean} [destruirRecursos] si també s'han de destruir geometria i material
   */
  destruir(destruirRecursos = false) {
    if (this.pare && this.malla) this.pare.remove(this.malla);
    this.malla?.dispose();
    if (destruirRecursos) {
      this.geometria?.dispose?.();
      this.material?.dispose?.();
      this.material?.map?.dispose?.();
    }
    this.malla = null;
    this.lliures.length = 0;
    this.esLliure.clear();
    this.maxim = 0;
  }
}

export default PilaInstancies;
