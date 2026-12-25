import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import * as core from "three";
import * as THREE from "../assets/three/index.js";

test("the three bundle exposes OrbitControls and the core API without loaders", () => {
  const allowed = Object.keys(core).filter(name => !name.endsWith("Loader"));
  assert.deepEqual(Object.keys(THREE), [...allowed, "OrbitControls"].sort());
  for (const name of allowed) assert.equal(THREE[name], core[name], name);
});

test("orbit controls use the exported Three.js core and attach only to the chosen canvas", () => {
  const { document } = new JSDOM("<canvas></canvas><canvas></canvas>").window;
  const [preview, other] = document.querySelectorAll("canvas");
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 0, 5);
  const controls = new THREE.OrbitControls(camera, preview);
  assert.ok(controls instanceof THREE.Controls);
  assert.ok(controls.target instanceof THREE.Vector3);
  assert.equal(controls.getDistance(), 5);
  assert.equal(preview.style.touchAction, "none");
  assert.notEqual(other.style.touchAction, "none");
  controls.dispose();
  assert.notEqual(preview.style.touchAction, "none");
});
