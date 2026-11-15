import { CanvasTexture, Clock, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, TextureLoader, Vector2, WebGLRenderer } from 'three';

const vertexShader = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }`;

// Помпон из PNG с прозрачным фоном: помпон медленно вращается и поворачивается за курсором,
// «дышит», мех колышется от ветерка; по клику помпон уменьшается и исчезает.
const fragmentShader = /* glsl */`
uniform sampler2D uMap; uniform float uTime; uniform float uHover; uniform vec2 uPointer; uniform float uAngle; uniform sampler2D uShadow;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main() {
  vec2 c = vUv - 0.5;
  float h = uHover * uHover * (3.0 - 2.0 * uHover);
  // Помпон медленно вращается сам и поворачивается следом за курсором (угол считается в JS).
  float angle = uAngle;
  vec2 rc = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * c;
  // Глубокое дыхание: на выдохе чуть сжимается (~95%), на вдохе заметно раздувается (~110%).
  // Вдох плавный и длиннее, выдох чуть быстрее — цикл около 4,5 секунды.
  float phase = fract(uTime / 4.5);
  float breath = phase < 0.58 ? smoothstep(0.0, 0.58, phase) : 1.0 - smoothstep(0.58, 1.0, phase);
  float scale = mix(0.95, 1.1, breath) * max(1.0 - 0.9 * h, 0.05);
  vec2 uv = rc * 1.22 / scale;
  float r = length(uv);
  float edge = smoothstep(0.1, 0.38, r);
  // Ветерок дует слева, его направление и сила понемногу меняются.
  // Вектор поворачиваем вместе с помпоном, чтобы ветер оставался «снаружи», а не крутился с ним.
  mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  vec2 wind = rot * normalize(vec2(1.0, 0.35 * sin(uTime * 0.21)));
  float gust = 0.65 + 0.35 * sin(uTime * 0.7) * sin(uTime * 0.31 + 1.3);
  float tips = 0.55 + 0.45 * edge;
  // 1) Волны ветра бегут по всей шерсти.
  float wave = sin(dot(uv, wind) * 34.0 - uTime * 3.0 + fbm(uv * 10.0 + uTime * 0.2) * 6.0);
  uv -= wind * (0.004 + 0.007 * edge) * (0.55 + 0.45 * wave) * gust;
  // 2) Мелкая дрожь каждой пряди — везде, а не в одном месте.
  vec2 jitter = vec2(noise(uv * 46.0 + uTime * 3.6), noise(uv * 46.0 - uTime * 3.2 + 7.3)) - 0.5;
  uv += jitter * 0.0045 * tips;
  // 3) Медленное покачивание крупных прядей.
  vec2 sway = vec2(fbm(uv * 6.0 + uTime * 0.35), fbm(uv * 6.0 - uTime * 0.3 + 5.2)) - 0.5;
  // На вдохе шерсть немного распушается.
  uv += sway * (0.012 + 0.01 * breath) * gust * tips;
  // Шерсть чуть отклоняется от курсора.
  vec2 away = normalize(c - uPointer * 0.5 + 1e-4);
  uv -= away * 0.01 * edge * (1.0 - h);
  vec2 st = uv + 0.5;
  // Текстура загружена с premultiplied alpha — при фильтрации на границе не подмешивается чужой цвет.
  vec4 tex = texture2D(uMap, st);
  float alpha = clamp(tex.a * 1.08, 0.0, 1.0);
  if (st.x < 0.0 || st.y < 0.0 || st.x > 1.0 || st.y > 1.0) alpha = 0.0;
  vec3 fur = tex.rgb / max(tex.a, 0.004);
  // Тонкие кончики окрашиваем в цвет самого помпона: никаких светлых точек по краю при движении.
  // Тонкие кончики уходят в тёмно-синий — край фигуры темнее, а не светлее.
  vec3 tint = vec3(0.16, 0.27, 0.50);
  float thin = 1.0 - smoothstep(0.3, 0.95, tex.a);
  fur = mix(fur, tint, thin * 0.85);
  // Тёмный ореол по контуру: заранее размытая маска шерсти (uShadow), чуть шире самой фигуры.
  // Маска нарисована с запасом по краям (помпон занимает 55% её ширины), поэтому тень не обрезается.
  vec2 sst = (st - 0.5) * 0.55 + 0.5;
  float ring = texture2D(uShadow, sst).a;
  ring = smoothstep(0.0, 0.62, ring);
  // В конце уменьшения помпон и ореол тают.
  float fade = 1.0 - smoothstep(0.55, 0.95, h);
  alpha *= fade;
  float halo = ring * 0.45 * fade;
  // Ореол — тёмный, поэтому лежит под шерстью и даёт только альфу без цвета.
  gl_FragColor = vec4(fur * alpha, alpha + halo * (1.0 - alpha));
}`;

export function createFluffScene(canvas, { reducedMotion = false, src } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = { uMap: { value: null }, uTime: { value: 0 }, uHover: { value: 0 }, uPointer: { value: new Vector2(0, 0) }, uAngle: { value: 0 }, uShadow: { value: null } };
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, premultipliedAlpha: true });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  scene.add(mesh);

  const clock = new Clock();
  const pointerTarget = new Vector2(0, 0);
  let hoverTarget = 0;
  let frame = 0;
  let running = false;
  let elapsed = 0;
  // Поворот за курсором: копим изменение угла курсора вокруг центра и плавно догоняем его.
  let spin = 0;
  let spinTarget = 0;
  let lastPointerAngle = null;

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
  };
  const render = () => {
    const delta = Math.min(clock.getDelta(), 0.05);
    elapsed += delta;
    uniforms.uTime.value = elapsed;
    // Уменьшается за ~0,55 с; обратно вырастает чуть медленнее.
    const p = uniforms.uHover.value;
    uniforms.uHover.value = hoverTarget > p ? Math.min(p + delta / 0.55, 1) : Math.max(p - delta / 0.8, 0);
    uniforms.uPointer.value.lerp(pointerTarget, Math.min(delta * 3, 1));
    spin += (spinTarget - spin) * Math.min(delta * 5, 1);
    uniforms.uAngle.value = elapsed * 0.12 + spin;
    if (uniforms.uShadow.value) renderer.render(scene, camera);
  };
  const loop = () => {
    render();
    frame = running ? requestAnimationFrame(loop) : 0;
  };

  let shadowTexture = null;
  const texture = new TextureLoader().load(src, ({ image }) => {
    // Маска тени: силуэт помпона без полупрозрачного шума фона, размытый один раз при загрузке.
    const size = 512;
    const mask = document.createElement('canvas');
    mask.width = size; mask.height = size;
    const mctx = mask.getContext('2d', { willReadFrequently: true });
    const inner = size * 0.55;
    mctx.drawImage(image, (size - inner) / 2, (size - inner) / 2, inner, inner);
    const data = mctx.getImageData(0, 0, size, size);
    for (let i = 3; i < data.data.length; i += 4) data.data[i] = data.data[i] > 90 ? 255 : 0;
    mctx.putImageData(data, 0, 0);
    const blurred = document.createElement('canvas');
    blurred.width = size; blurred.height = size;
    const bctx = blurred.getContext('2d');
    bctx.filter = 'blur(31px)';
    bctx.drawImage(mask, 0, 0);
    shadowTexture = new CanvasTexture(blurred);
    uniforms.uShadow.value = shadowTexture;
    resize(); render();
  });
  texture.premultiplyAlpha = true;
  uniforms.uMap.value = texture;
  resize();

  return {
    start() {
      if (reducedMotion || running) return;
      running = true;
      clock.getDelta();
      frame = requestAnimationFrame(loop);
    },
    stop() { running = false; cancelAnimationFrame(frame); frame = 0; },
    setHover(value) {
      hoverTarget = value ? 1 : 0;
      if (reducedMotion) { uniforms.uHover.value = hoverTarget; render(); }
    },
    setPointer(x, y) {
      pointerTarget.set(x, y);
      // Курсор у самого центра не крутит помпон — там угол прыгает.
      if (Math.hypot(x, y) < 0.08) { lastPointerAngle = null; return; }
      const pointerAngle = Math.atan2(y, x);
      if (lastPointerAngle !== null) {
        let change = pointerAngle - lastPointerAngle;
        if (change > Math.PI) change -= Math.PI * 2;
        if (change < -Math.PI) change += Math.PI * 2;
        spinTarget += change;
      }
      lastPointerAngle = pointerAngle;
    },
    releasePointer() { lastPointerAngle = null; pointerTarget.set(0, 0); },
    resize() { resize(); render(); },
    dispose() {
      this.stop();
      texture.dispose();
      shadowTexture?.dispose();
      mesh.geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
