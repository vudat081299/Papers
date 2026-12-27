// A tennis court seen by the camera of synth.py, with one 3D person walking the known path.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const at = (x, y, z = 0) => new THREE.Vector3(y, z, -x) // court metres: x along, y across, z up
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setSize(1920, 1080)
renderer.shadowMap.enabled = true
renderer.outputColorSpace = THREE.SRGBColorSpace
document.body.append(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color(0xa9c4dc)
const camera = new THREE.PerspectiveCamera(2 * Math.atan(540 / 1000) * 180 / Math.PI, 1920 / 1080, 0.1, 200)
camera.position.copy(at(-6, 5.485, 3))
camera.rotation.x = -9 * Math.PI / 180

scene.add(new THREE.HemisphereLight(0xffffff, 0x777766, 1.6))
const sun = new THREE.DirectionalLight(0xffffff, 2.4)
sun.position.set(-6, 14, 8)
sun.target.position.copy(at(3, 5.5))
sun.castShadow = true
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 50 })
sun.shadow.mapSize.set(2048, 2048)
scene.add(sun, sun.target)

function box(x0, x1, y0, y1, z0, z1, color, opacity = 1) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(y1 - y0, z1 - z0, x1 - x0),
    new THREE.MeshStandardMaterial({ color, roughness: 0.95, transparent: opacity < 1, opacity }))
  mesh.position.copy(at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
  mesh.receiveShadow = true
  scene.add(mesh)
}
const L = 23.77, W = 10.97, S = 1.372, V = 6.4, N = L / 2, w = 0.05
box(-9, L + 7, -5, W + 5, -0.2, -0.02, 0x4f7a55)
box(0, L, 0, W, -0.02, 0, 0x3a5f8f)
const line = (x0, x1, y0, y1) => box(x0, x1, y0, y1, 0, 0.004, 0xffffff)
for (const y of [0, S, W - S, W]) line(0, L, y - w / 2, y + w / 2)
for (const x of [0, L]) line(x - w, x + w, 0, W)
for (const x of [N - V, N + V]) line(x - w / 2, x + w / 2, S, W - S)
line(N - V, N + V, W / 2 - w / 2, W / 2 + w / 2)
box(N - 0.02, N + 0.02, -0.9, W + 0.9, 0.05, 0.9, 0x222222, 0.55)
box(N - 0.03, N + 0.03, -0.9, W + 0.9, 0.9, 0.98, 0xffffff)
box(L + 6.6, L + 6.7, -5, W + 5, 0, 3.2, 0x2f4f3a)

const gltf = await new GLTFLoader().loadAsync('/person.glb')
const person = gltf.scene
person.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false } })
const size = new THREE.Box3().setFromObject(person).getSize(new THREE.Vector3())
person.scale.multiplyScalar(1.78 / size.y)
scene.add(person)
const mixer = new THREE.AnimationMixer(person)
const clip = name => gltf.animations.find(a => a.name.toLowerCase() === name)
const actions = { idle: mixer.clipAction(clip('idle')), run: mixer.clipAction(clip('run')) }
for (const a of Object.values(actions)) a.play()
let heading = Math.PI

/** One frame: the person at court (x, y), moving at (vx, vy) m/s, `t` seconds after the start. */
window.draw = (t, x, y, vx, vy) => {
  const run = Math.min(1, Math.hypot(vx, vy) / 2.5)
  actions.run.setEffectiveWeight(run)
  actions.idle.setEffectiveWeight(1 - run)
  mixer.setTime(t)
  const goal = run > 0.2 ? Math.atan2(vy, -vx) : Math.PI
  heading += Math.atan2(Math.sin(goal - heading), Math.cos(goal - heading)) * 0.35
  person.rotation.y = heading + Math.PI // Soldier.glb looks the other way
  person.position.copy(at(x, y))
  renderer.render(scene, camera)
  return renderer.domElement.toDataURL('image/jpeg', 0.9)
}
window.ready = true
