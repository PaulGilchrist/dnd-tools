// three.js scene for the DiceRoller: a transparent full-viewport overlay. The
// die is thrown from the tray corner, tumbles across the window with a bounce,
// and settles face-up with its engraved number square to the camera. A
// projected hit-box element follows the die so clicking it dismisses, and the
// result badge is anchored under the settled die.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { computeTargetQuaternion, faceMappingUrl, modelUrl, rollDie } from './diceUtils';

const FOV = 40;
const DIE_SCREEN_FRACTION = 0.085;  // die radius as a fraction of viewport height
const ROLL_MS = 1600;
const REDUCED_MS = 300;
const TUMBLE_END = 0.72;            // flight ends, settle slerp begins
const SETTLE_END = 0.92;            // slerp ends, micro-hop settles
const LANDING_MARGIN = 2.4;         // keep the settled die clear of window edges

function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}

function easeOutQuad(t) {
    return 1 - (1 - t) * (1 - t);
}

function randomQuaternion() {
    return new THREE.Quaternion().setFromEuler(new THREE.Euler(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
    ));
}

export class DiceScene {
    constructor(canvas, hitEl, badgeEl) {
        this.hitEl = hitEl;
        this.badgeEl = badgeEl;
        this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
        // Kept modest: hotter lights washed the saturated die bodies to pastels.
        this.scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 0.85));
        const sun = new THREE.DirectionalLight(0xffffff, 1.9);
        sun.position.set(2, 3, 6);
        this.scene.add(sun);
        this.die = null;
        this.models = new Map();
        this.mappingPromise = null;
        this.anim = null;
        // Debug trace for the orientation QA (value + target per roll/settle).
        // Keep until the roll-orientation bug is confirmed fixed, then remove.
        this._debug = [];
        this.reducedMotion = window.matchMedia
            ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
            : false;
        this._onResize = () => {
            this._layout();
            if (this.die && !this.anim) {
                this._placeOverlay();
                this._placeBadge();
            }
        };
        window.addEventListener('resize', this._onResize);
        this._layout();
        this._tick = this._tick.bind(this);
        this._raf = requestAnimationFrame(this._tick);
    }

    // Fit the view so a radius-1 die covers DIE_SCREEN_FRACTION of the height.
    _layout() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        this.renderer.setSize(w, h, false);
        const tanHalf = Math.tan((FOV * Math.PI) / 360);
        this.dist = 0.5 / (DIE_SCREEN_FRACTION * tanHalf);
        this.halfH = this.dist * tanHalf;
        this.halfW = this.halfH * (w / Math.max(h, 1));
        this.rPx = DIE_SCREEN_FRACTION * h;
        this.camera.aspect = w / Math.max(h, 1);
        this.camera.position.set(0, 0, this.dist);
        this.camera.updateProjectionMatrix();
    }

    // Whole mapping file once; rejected loads are dropped so a retry can work.
    _mapping() {
        if (!this.mappingPromise) {
            const promise = fetch(faceMappingUrl()).then((res) => {
                if (!res.ok) {
                    throw new Error(`dice face mapping failed (${res.status})`);
                }
                return res.json();
            });
            promise.catch(() => { this.mappingPromise = null; });
            this.mappingPromise = promise;
        }
        return this.mappingPromise;
    }

    _model(dieType) {
        if (!this.models.has(dieType)) {
            const promise = new GLTFLoader().loadAsync(modelUrl(dieType)).then((gltf) => {
                // Recentre so the die spins about its own middle regardless of
                // where Blender parked the object when exporting.
                const box = new THREE.Box3().setFromObject(gltf.scene);
                gltf.scene.position.sub(box.getCenter(new THREE.Vector3()));
                return gltf.scene;
            });
            promise.catch(() => { this.models.delete(dieType); });
            this.models.set(dieType, promise);
        }
        return this.models.get(dieType);
    }

    async roll(dieType, callbacks = {}) {
        try {
            const [mapping, model] = await Promise.all([this._mapping(), this._model(dieType)]);
            const face = rollDie(mapping[dieType].faces);
            if (this.die) {
                this.scene.remove(this.die);
            }
            this.die = model;
            this.scene.add(this.die);
            const duration = this.reducedMotion ? REDUCED_MS : ROLL_MS;
            this._debug.push({ event: 'roll', value: face.value, t: performance.now() });
            this.anim = {
                start: performance.now(),
                duration,
                q0: randomQuaternion(),
                qTarget: computeTargetQuaternion(face.normal, face.up),
                axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
                spin: (Math.PI * (2 + Math.random() * 3)) * (Math.random() < 0.5 ? -1 : 1),
                face,
                callbacks,
                done: false,
                phaseQ: null,
                p0: new THREE.Vector3(-this.halfW - 0.6, -this.halfH - 0.6, 0),
                p1: new THREE.Vector3(
                    (Math.random() * 2 - 1) * (this.halfW - LANDING_MARGIN),
                    (Math.random() * 2 - 1) * (this.halfH - LANDING_MARGIN) + 0.4,
                    0,
                ),
                arcH: 2.2 + Math.random() * 1.4,
            };
        } catch (err) {
            callbacks.onError?.(err);
        }
    }

    // Flight path: arc from the tray corner to the landing spot, one bounce,
    // then a micro-hop into place.
    _positionAt(anim, s, out) {
        if (s < TUMBLE_END) {
            const u = s / TUMBLE_END;
            out.lerpVectors(anim.p0, anim.p1, u);
            out.y += anim.arcH * 4 * u * (1 - u);
        } else {
            out.copy(anim.p1);
            if (s < SETTLE_END) {
                const u = (s - TUMBLE_END) / (SETTLE_END - TUMBLE_END);
                out.y += anim.arcH * 0.16 * 4 * u * (1 - u);
            } else if (s < 1) {
                const u = (s - SETTLE_END) / (1 - SETTLE_END);
                out.y += anim.arcH * 0.04 * 4 * u * (1 - u);
            }
        }
        return out;
    }

    // Screen-space position of the die, for the dismiss hit-box and badge.
    _screenCenter(out) {
        const v = this.die.position.clone().project(this.camera);
        out.x = ((v.x + 1) / 2) * window.innerWidth;
        out.y = ((1 - v.y) / 2) * window.innerHeight;
        return out;
    }

    _placeOverlay() {
        if (!this.hitEl || !this.die) {
            return;
        }
        const c = this._screenCenter({});
        this.hitEl.style.left = `${c.x - this.rPx}px`;
        this.hitEl.style.top = `${c.y - this.rPx}px`;
        this.hitEl.style.width = `${this.rPx * 2}px`;
        this.hitEl.style.height = `${this.rPx * 2}px`;
    }

    _placeBadge() {
        if (!this.badgeEl || !this.die) {
            return;
        }
        const c = this._screenCenter({});
        this.badgeEl.style.left = `${c.x}px`;
        this.badgeEl.style.top = `${c.y + this.rPx + 10}px`;
    }

    _tick(now) {
        this._raf = requestAnimationFrame(this._tick);
        const anim = this.anim;
        if (anim && this.die) {
            const s = Math.min(1, (now - anim.start) / anim.duration);
            if (this.reducedMotion) {
                this.die.position.copy(anim.p1);
                this.die.quaternion.copy(anim.q0).slerp(anim.qTarget, easeOutCubic(s));
            } else {
                this._positionAt(anim, s, this.die.position);
                if (s < TUMBLE_END) {
                    const u = s / TUMBLE_END;
                    this.die.quaternion.copy(anim.q0)
                        .multiply(new THREE.Quaternion().setFromAxisAngle(anim.axis, anim.spin * easeOutQuad(u)));
                } else {
                    if (!anim.phaseQ) {
                        anim.phaseQ = this.die.quaternion.clone();
                    }
                    const u = easeOutCubic((s - TUMBLE_END) / (SETTLE_END - TUMBLE_END));
                    this.die.quaternion.copy(anim.phaseQ).slerp(anim.qTarget, u);
                }
            }
            this._placeOverlay();
            if (s >= 1 && !anim.done) {
                anim.done = true;
                const wn = new THREE.Vector3(anim.face.normal[0], anim.face.normal[1], anim.face.normal[2])
                    .normalize().applyQuaternion(anim.qTarget).toArray().map((v) => +v.toFixed(3));
                this._debug.push({ event: 'settle', value: anim.face.value, wn, t: performance.now() });
                this.die.quaternion.copy(anim.qTarget);
                this.die.position.copy(anim.p1);
                this.anim = null;
                this._placeOverlay();
                this._placeBadge();
                anim.callbacks.onResult?.(anim.face.value);
            }
        } else if (this.die) {
            this._placeOverlay();
        }
        this.renderer.render(this.scene, this.camera);
    }

    dispose() {
        cancelAnimationFrame(this._raf);
        window.removeEventListener('resize', this._onResize);
        this.anim = null;
        this.renderer.dispose();
    }
}