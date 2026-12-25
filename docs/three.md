# Three.js on a web page

Use the `three` bundle to let a shopper turn a product, a reader inspect a diagram, or a customer try finishes in a configurator. Give the 3D view a place in the page alongside ordinary HTML. Keep descriptions, prices, links and form controls available while the view loads and on devices without WebGL 2.

Start with the [product preview](#product-preview). If photos already show everything a visitor needs, consider the [product carousel](product-carousel.md).

| Page | Recipes |
| --- | --- |
| Product configurator | [Materials](#materials), [lighting](#lighting), [textures](#textures) and [orbit controls](#orbit-controls) |
| Design portfolio | [Geometry](#geometry) and [animation](#animation) |
| Assembly instructions | [Camera](#camera) and [selecting a part](#object-selection) |
| Article or report | [Particle systems](#particle-systems) and [3D data visualization](#3d-data-visualization) |
| Dedicated interactive experience | [Full-canvas apps and games](#full-canvas-apps-and-games) |

## Register the bundle before the page script

Use `ttrek-web-components` 0.1.20 or later for this example. Declare `three` in the owning app or mounted package's `assetBundles`. The two files under `cdn.files` are the app's own stylesheet and page module. Merge these lists into the existing `app.json` on runtimes with CDN file registration.

```json
{
  "assetBundles": ["three"],
  "cdn": {"files": ["public/table.css", "public/table.js"]}
}
```

Call `asset use three` only on pages that need 3D. Register the page module after it and include `{% include "page-assets.jinja" %}` once in the layout head. This preserves execution order so `globalThis.ttrekThree` is available when the page module runs.

```tcl
proc ::app::table {request params user} {
    asset add table-style /table.css
    asset use three
    asset add table-preview /table.js module
    return [render table.jinja {}]
}
```

A native Tcl mount can install the component routes with `::ttrek::web::core::install_component_routes $router` and use `set fields [::ttrek::web::core::page_bundle $fields three]` before adding the page module.

### What the single file includes

Use `const THREE = globalThis.ttrekThree` in the page module. The bundle contains the WebGL renderer, scenes, cameras, lights, geometries, materials, animation, math, raycasting and [OrbitControls](#orbit-controls). The browser loads this one library file with the page. Defer creating the WebGL context and scene until the preview comes into view.

When updating a 0.1.19 page, remove the module URL from the handler and canvas. Replace the dynamic import with the namespace above. Build models from geometry and [reuse an image already on the page](#use-an-existing-html-image) or generate [textures](#textures) in memory. Do not inject scripts or load workers, decoders or extra add-ons.

The bundle excludes all 13 loader classes from the pinned Three.js release.

| Purpose | Excluded classes |
| --- | --- |
| Files and images | `Loader`, `FileLoader`, `ImageLoader`, `ImageBitmapLoader` |
| Textures | `TextureLoader`, `CubeTextureLoader`, `CompressedTextureLoader`, `DataTextureLoader` |
| Scene content | `ObjectLoader`, `MaterialLoader`, `BufferGeometryLoader`, `AnimationLoader`, `AudioLoader` |

## Product preview

This side table fits in a product detail page. A customer can switch the finish and turn the table to inspect the shelf. The model uses simple geometry, so the example needs no image or model files.

### Markup

Place this fragment in `templates/table.jinja`. The drawing fills the frame until the first successful render. The description conveys the shape, and the finish field can also belong to a purchase form.

```html
<article data-table-preview>
  <div class="table-view" aria-hidden="true">
    <svg data-poster viewBox="0 0 400 300">
      <path fill="#293735" d="M92 101h10v125H92z M298 101h10v125h-10z
                              M132 71h10v121h-10z M338 71h10v121h-10z"/>
      <path fill="currentColor" d="M92 183l40-30h216l-40 30v10H92z"/>
      <path fill="currentColor" d="M72 104l56-42h236v13l-56 42H72z"/>
      <path fill="#000" opacity=".18" d="M72 104h236l56-42v13l-56 42H72z"/>
    </svg>
    <canvas></canvas>
  </div>
  <div>
    <h2>Harbor side table</h2>
    <p>Two rectangular wood shelves on four charcoal steel legs. 65 cm wide,
       40 cm deep and 45 cm tall.</p>
    <label>Finish
      <select name="finish">
        <option value="oak">Honey oak</option>
        <option value="walnut">Dark walnut</option>
      </select>
    </label>
    <label data-turn hidden>Rotate table (degrees)
      <input type="range" min="-180" max="180" step="5" value="0">
    </label>
  </div>
</article>
```

### Responsive layout

Put these rules in `public/table.css`. The grid stacks when the available space narrows. The frame reserves space before the download and keeps its proportions when a surrounding [resizable panel](ui-blocks.md#resizable-panels) changes width.

```css
[data-table-preview] {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
  align-items: center;
  gap: 1.5rem;
  line-height: 1.5;
  accent-color: #935328;
}
[data-table-preview] select { font: inherit; padding: .3rem .6rem; }
.table-view {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  border-radius: 1rem;
  background: radial-gradient(ellipse 42% 12% at 50% 77%, #4439252e, transparent),
              linear-gradient(#f6f4ee, #e9e5d9);
  color: #ce9157;
}
[data-table-preview]:has(option[value="walnut"]:checked) .table-view { color: #805038; }
.table-view > * { position: absolute; inset: 0; width: 100%; height: 100%; }
[data-table-preview]:not([data-ready]) canvas,
[data-table-preview][data-ready] [data-poster] { visibility: hidden; }
[data-turn]:not([hidden]) { display: grid; gap: .5rem; margin-top: 1rem; }
[data-turn] input { width: 100%; margin: 0; }
```

### Scene and interactive controls

Save this module as `public/table.js`. On a touch screen a vertical swipe over the image scrolls the page. Drag the slider or use the arrow keys to rotate the table. The scene stays still until the visitor acts, including when reduced motion is enabled.

```js
function watchTable(root) {
  const canvas = root.querySelector("canvas");
  const finish = root.querySelector('[name="finish"]');
  const turn = root.querySelector("[data-turn]");
  const angle = turn.querySelector("input");
  const events = new AbortController();
  const { signal } = events;
  const resources = [];
  function own(resource) {
    resources.push(resource);
    return resource;
  }

  const visible = new IntersectionObserver(entries => {
    if (signal.aborted || !entries.some(entry => entry.isIntersecting)) return;
    visible.disconnect();
    try {
      start();
    } catch (error) {
      stop();
      console.warn("Table preview unavailable", error);
    }
  });
  visible.observe(canvas);

  function stop() {
    if (signal.aborted) return;
    events.abort();
    visible.disconnect();
    for (const resource of resources.reverse()) resource.dispose();
    root.removeAttribute("data-ready");
    turn.hidden = true;
  }

  function start() {
    const THREE = globalThis.ttrekThree;
    if (!THREE) return;
    const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
    if (!context) return;
    const renderer = own(new THREE.WebGLRenderer({ canvas, context, alpha: true }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    canvas.addEventListener("webglcontextlost", stop, { signal });

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
    camera.position.set(3, 2.1, 4);
    camera.lookAt(0, 0, 0);
    const key = new THREE.DirectionalLight(0xfff3dd, 2.2);
    key.position.set(4, 6, 3);
    scene.add(key, new THREE.HemisphereLight(0xffffff, 0xc6b499, 1.7));

    const model = new THREE.Group();
    scene.add(model);
    const wood = own(new THREE.MeshStandardMaterial({ roughness: 0.65 }));
    const steel = own(new THREE.MeshStandardMaterial({ color: 0x293735 }));
    const box = own(new THREE.BoxGeometry());
    function part(name, material, size, position) {
      const mesh = new THREE.Mesh(box, material);
      mesh.name = name;
      mesh.scale.set(...size);
      mesh.position.set(...position);
      model.add(mesh);
    }
    part("Top", wood, [2.6, 0.16, 1.6], [0, 0.82, 0]);
    part("Shelf", wood, [2.24, 0.12, 1.28], [0, -0.48, 0]);
    for (const x of [-1.12, 1.12]) {
      for (const z of [-0.64, 0.64]) {
        part("Leg", steel, [0.12, 1.64, 0.12], [x, -0.08, z]);
      }
    }

    function draw() {
      renderer.render(scene, camera);
    }
    function update() {
      wood.color.set(finish.value === "walnut" ? 0x805038 : 0xce9157);
      model.rotation.y = THREE.MathUtils.degToRad(angle.valueAsNumber);
      draw();
    }
    function resize() {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      update();
      root.setAttribute("data-ready", "");
      turn.hidden = false;
    }
    const size = new ResizeObserver(resize);
    signal.addEventListener("abort", () => size.disconnect());
    size.observe(canvas);
    finish.addEventListener("change", update, { signal });
    angle.addEventListener("input", update, { signal });
    resize();
  }

  return stop;
}

const stopPreview = watchTable(document.querySelector("[data-table-preview]"));
```

### Resizing and cleanup

`renderer.setSize(width, height, false)` leaves CSS in control of the layout. Watching the canvas also handles a tab opening or a column getting wider. The pixel ratio cap limits the cost on high-density screens. For long lists, show posters and open a single preview for the selected item.

Before removing or replacing the preview, call `stopPreview()`. For a newly inserted view, call `watchTable(newRoot)` and keep its own stop function. Stop animation loops, disconnect observers and remove listeners before disposing of the renderer.

Removing a mesh from a scene leaves its GPU resources allocated. Call `dispose()` on geometries, materials and textures that the view owns. Disposing of a material leaves its textures intact, so track them separately. The `own` helper tracks each resource once, including the single box geometry shared by all six parts. Release resources shared across views only after their last user closes.

## Adapting the preview

The following recipes use variables from `start()` in the example. Unless a section gives a replacement, insert its JavaScript just after the initial `resize()` call inside that function. Each recipe works independently.

### Geometry

Use boxes for furniture or buildings, cylinders for posts, and spheres for knobs. For a ceramics portfolio, replace the six `part` calls and their loops with a turned vase. Each point gives a radius and a height. The profile rotates around the vertical axis.

```js
const profile = [[0, -1], [0.5, -1], [0.8, -0.3], [0.7, 0.2], [0.3, 0.7], [0.35, 1]];
const shape = own(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 48));
wood.side = THREE.DoubleSide;
model.add(new THREE.Mesh(shape, wood));
```

Update the drawing, finish labels and description to match the piece. To show a round tabletop, use `new THREE.CylinderGeometry(1, 1, 0.16, 48)`. A ball of radius 0.1 uses `new THREE.SphereGeometry(0.1, 24, 16)`.

### Materials

Change a shared material to update every part using it. To preview a translucent finish on the top alone, clone the material first.

```js
const top = model.getObjectByName("Top");
top.material = own(wood.clone());
top.material.transparent = true;
top.material.opacity = 0.55;
top.material.roughness = 0.2;
draw();
```

The finish selector now affects the shelf. If both surfaces should change color, also copy `wood.color` into `top.material.color` inside `update()`.

### Lighting

The hemisphere light provides fill from above and below. The directional light makes the surfaces facing it brighter. For a studio with uniform ambient fill, replace the line that adds the lights.

```js
scene.add(key, new THREE.AmbientLight(0xffffff, 1.2));
```

### Camera

The perspective camera makes nearby parts appear larger. For a dimensioned illustration, keep parallel edges parallel with an orthographic camera. Change the camera declaration and replace `camera.aspect = width / height` in `resize()` with the second block. Keep `camera.updateProjectionMatrix()`.

```js
const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 50);
```

```js
const halfWidth = 2 * width / height;
camera.left = -halfWidth;
camera.right = halfWidth;
```

### Orbit controls

For a closer look from different sides, let visitors drag horizontally to orbit the camera. Keep the slider for keyboard access. Leave wheel scrolling, touch scrolling and pinch zoom to the page. Set `touchAction` after constructing the controls because they set it during initialization.

```js
const controls = own(new THREE.OrbitControls(camera, canvas));
controls.enableZoom = false;
controls.enablePan = false;
controls.minPolarAngle = controls.maxPolarAngle = controls.getPolarAngle();
canvas.style.touchAction = "pan-y pinch-zoom";
controls.addEventListener("change", draw);
signal.addEventListener("abort", () => controls.removeEventListener("change", draw));
```

The controls orbit around `controls.target`, which starts at the origin. After positioning the camera or changing the target in code, call `controls.update()`. The `change` listener redraws the scene as the camera moves. Leave damping and automatic rotation off for this on-demand preview. Both require repeated calls to `controls.update()` during animation. In a dedicated viewer you can enable zoom and set `controls.minDistance` and `controls.maxDistance` to limit travel.

### Object selection

For an assembly guide, put `<output data-part></output>` next to the controls. Click a part to highlight it and show its name. Keep the parts list in HTML so keyboard and screen reader users can find the same information. Calculate coordinates relative to the canvas, even when the page has scrolled.

```js
const ray = new THREE.Raycaster();
const output = root.querySelector("[data-part]");
const highlight = own(new THREE.MeshBasicMaterial({ color: 0x087d82 }));
let selected;
let original;
canvas.addEventListener("click", event => {
  const rect = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(
    2 * (event.clientX - rect.left) / rect.width - 1,
    1 - 2 * (event.clientY - rect.top) / rect.height
  ), camera);
  const [hit] = ray.intersectObjects(model.children);
  if (selected) selected.material = original;
  selected = hit?.object;
  if (selected) {
    original = selected.material;
    selected.material = highlight;
  }
  output.value = selected?.name ?? "";
  draw();
}, { signal });
```

### Textures

#### Use an existing HTML image

If the product page already shows a wood grain sample, give that `<img>` the ID `wood-grain`. Keep its existing `src` and `alt` attributes. Pass the element itself to `THREE.Texture`. The browser handles the image request, and Three.js reuses the decoded pixels without requesting the file again.

Add this code after the first `resize()` in `start()`. The table keeps its plain finish while the image decodes or if the image is unavailable.

```js
async function applyGrain(image) {
  try {
    await image.decode();
  } catch {
    return;
  }
  if (signal.aborted) return;
  const texture = own(new THREE.Texture(image));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  wood.map = texture;
  wood.needsUpdate = true;
  draw();
}

const image = document.querySelector("#wood-grain");
if (image) applyGrain(image);
```

Use a same-origin image or serve it with CORS enabled. For an image on another origin, put `crossorigin="anonymous"` on the original `<img>` before it loads and configure the image server to allow the page's origin. An image that displays in HTML can still be unavailable to WebGL. For offline use, include the image in the app's local assets.

#### Generate a texture in memory

For wood grain, draw fine lines on a separate canvas and use it as a `CanvasTexture`. A grayscale pattern lets the finish selector tint the grain. The canvas stays in memory and needs no image file.

```js
const grain = document.createElement("canvas");
grain.width = 512;
grain.height = 256;
const pen = grain.getContext("2d");
pen.fillStyle = "#fff";
pen.fillRect(0, 0, grain.width, grain.height);
pen.strokeStyle = "rgba(0, 0, 0, 0.12)";
for (let y = 0; y < grain.height; y += 3) {
  const bend = 12 * Math.sin(y / 19);
  pen.beginPath();
  pen.moveTo(0, y);
  pen.bezierCurveTo(160, y + bend, 340, y - bend, grain.width, y);
  pen.stroke();
}
wood.map = own(new THREE.CanvasTexture(grain));
wood.map.colorSpace = THREE.SRGBColorSpace;
wood.needsUpdate = true;
draw();
```

For a tiled finish, use this alternative. A `DataTexture` takes red, green, blue and alpha bytes for each pixel. This two-by-two checkerboard repeats across each face. Set `needsUpdate` on the texture after writing pixel data and on the material when adding its first map.

```js
const pixels = new Uint8Array([
  255, 255, 255, 255, 210, 210, 210, 255,
  210, 210, 210, 255, 255, 255, 255, 255
]);
const tile = own(new THREE.DataTexture(pixels, 2, 2));
tile.colorSpace = THREE.SRGBColorSpace;
tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
tile.repeat.set(8, 5);
tile.needsUpdate = true;
wood.map = tile;
wood.needsUpdate = true;
draw();
```

### Animation

For a portfolio piece, offer a single turn on request. Put `<button type="button" data-spin hidden>Turn once</button>` beside the slider. Skip automatic movement when the visitor prefers reduced motion. The slider remains usable. Stop the loop after one turn or when the view closes.

```js
const spin = root.querySelector("[data-spin]");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let frame;
function reset() {
  cancelAnimationFrame(frame);
  spin.hidden = motion.matches;
  spin.disabled = false;
  update();
}
spin.addEventListener("click", () => {
  spin.disabled = true;
  const startTime = performance.now();
  const initial = model.rotation.y;
  function rotate(now) {
    const progress = Math.max(0, (now - startTime) / 3000);
    if (progress >= 1) return reset();
    model.rotation.y = initial + 2 * Math.PI * progress;
    draw();
    frame = requestAnimationFrame(rotate);
  }
  frame = requestAnimationFrame(rotate);
}, { signal });
motion.addEventListener("change", reset, { signal });
angle.addEventListener("input", reset, { signal });
signal.addEventListener("abort", () => {
  cancelAnimationFrame(frame);
  spin.hidden = true;
});
reset();
```

### Particle systems

For a star map beside an article, replace the model construction from `const wood` through the leg loops with a single cloud of points. Remove the finish field and its references in JavaScript. Keep the rotation control for exploring the cloud, or use the [animation](#animation) recipe to turn it.

```js
const positions = new Float32Array(600 * 3);
for (let i = 0; i < positions.length; i++) positions[i] = Math.random() * 2 - 1;
const cloud = own(new THREE.BufferGeometry());
cloud.setAttribute("position", new THREE.BufferAttribute(positions, 3));
const dots = own(new THREE.PointsMaterial({ size: 0.025, color: 0x235378 }));
model.add(new THREE.Points(cloud, dots));
```

### 3D data visualization

For a warehouse capacity diagram, show three stacks in their physical locations. Replace the table's `part` calls and loops with these bars. Supply the same values in an HTML table. For ordinary comparisons where the positions have no meaning, use a [Chart.js bar chart](chart-js.md#vertical-bars).

```js
const stacks = [["A", -0.9, 0.4, 12], ["B", 0, -0.4, 18], ["C", 0.9, 0.4, 7]];
for (const [name, x, z, count] of stacks) {
  const height = count / 10;
  part(name, wood, [0.55, height, 0.55], [x, -0.9 + height / 2, z]);
}
```

## Full-canvas apps and games

The same module works for a dedicated scene editor or game. Let its container fill the available viewport, resize the camera to the canvas, and keep pause and exit controls in HTML. Scope input to the focused game. For continuous play, start a loop when the player presses Play and stop it on pause, exit or a hidden page. In the example below, add buttons with `data-play` and `data-pause` inside the root element.

```js
let last;
function pause() {
  renderer.setAnimationLoop(null);
  last = undefined;
}
root.querySelector("[data-play]").addEventListener("click", () => {
  renderer.setAnimationLoop(now => {
    const seconds = last === undefined ? 0 : Math.min((now - last) / 1000, 0.05);
    last = now;
    model.rotation.y += seconds;
    draw();
  });
}, { signal });
root.querySelector("[data-pause]").addEventListener("click", pause, { signal });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
}, { signal });
signal.addEventListener("abort", pause);
```

For an embedded preview, call `renderer.render(scene, camera)` once after a change to the model, camera, textures or canvas size. If several events fire together, schedule a single draw with `requestAnimationFrame` and clear the pending frame ID at the start of the callback. This leaves the GPU idle while the visitor reads the page.
