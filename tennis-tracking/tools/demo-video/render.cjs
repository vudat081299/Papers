// Renders video.mov for a synthetic session folder: node render.cjs <session folder> <person.glb> <node_modules with three>
// Every frame time comes from frames.tfrm and every place from truth.json, so the app can be checked against known answers.
const fs = require('fs'), path = require('path'), http = require('http'), { spawn } = require('child_process')
const { chromium } = require('playwright')

const [folder, person, modules, still] = process.argv.slice(2)
const truth = JSON.parse(fs.readFileSync(path.join(folder, 'truth.json')))
const FPS = truth.video_fps, POSE = 10 // the person is drawn anew ten times a second

const files = { '/scene.js': [path.join(__dirname, 'scene.js'), 'text/javascript'], '/person.glb': [person, 'model/gltf-binary'] }
const page = `<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module" src="/scene.js"></script>`
const server = http.createServer((req, res) => {
  if (req.url === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(page)
  const hit = files[req.url] ?? (req.url.startsWith('/node_modules/') && [path.join(modules, path.normalize(req.url).slice(14)), 'text/javascript'])
  if (!hit || !fs.existsSync(hit[0])) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': hit[1] }).end(fs.readFileSync(hit[0]))
})

const place = t => {
  const p = truth.path
  let i = p.findIndex(q => q[0] >= t)
  if (i <= 0) i = i < 0 ? p.length - 1 : 1
  const [a, b] = [p[i - 1], p[i]], f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])))
  return [a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])]
}

;(async () => {
  await new Promise(done => server.listen(0, done))
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  tab.on('pageerror', e => { console.error(e); process.exit(1) })
  await tab.goto(`http://localhost:${server.address().port}/`)
  await tab.waitForFunction(() => window.ready, null, { timeout: 60000 })
  const draw = async t => {
    const at = truth.frames_start + t, [x, y] = place(at), [x1, y1] = place(at + 0.1), [x0, y0] = place(at - 0.1)
    const url = await tab.evaluate(a => window.draw(...a), [t, x, y, (x1 - x0) / 0.2, (y1 - y0) / 0.2])
    return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
  }
  if (still) {
    await draw(+still - 0.1)
    fs.writeFileSync('still.jpg', await draw(+still))
  } else {
    const out = path.join(folder, 'video.mov')
    const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-',
      '-i', path.join(folder, 'audio.wav'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-g', String(FPS), '-c:a', 'aac', '-ar', '48000', out],
      { stdio: ['pipe', 'inherit', 'inherit'] })
    let shown
    for (let i = 0; i < truth.frame_count; i++) {
      if (i % (FPS / POSE) === 0) shown = await draw(i / FPS)
      if (!ffmpeg.stdin.write(shown)) await new Promise(done => ffmpeg.stdin.once('drain', done))
    }
    ffmpeg.stdin.end()
    const code = await new Promise(done => ffmpeg.on('close', done))
    if (code) process.exit(code)
    console.log(out, fs.statSync(out).size)
  }
  await browser.close()
  server.close()
})()
