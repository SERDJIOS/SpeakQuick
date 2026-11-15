import {
  Clock, IcosahedronGeometry, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Vector2, WebGLRenderer,
} from 'three';

// Трёхмерный шум Ashima/Stefan Gustavson (MIT) — смещает вершины сферы, превращая её в живую кляксу.
const NOISE = /* glsl */`
vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x,289.0);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+2.0*C.xxx;vec3 x3=x0-1.0+3.0*C.xxx;
  i=mod(i,289.0);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=1.0/7.0;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const vertexShader = /* glsl */`
uniform float uTime; uniform float uHover; uniform vec2 uPointer;
varying vec3 vNormal; varying vec3 vView; varying float vNoise;
${NOISE}
float field(vec3 p){
  float slow = snoise(p * 0.9 + vec3(0.0, uTime * 0.18, uTime * 0.11));
  float lobes = snoise(p * 1.9 - vec3(uTime * 0.23, 0.0, uTime * 0.07)) * 0.45;
  return slow + lobes;
}
vec3 displaced(vec3 p){
    float amount = 0.22;
  vec3 dir = normalize(p);
  float pull = 0.0;
  return p + dir * (field(p) * amount + pull);
}
void main(){
  vec3 p = displaced(position);
  // Нормаль считаем по двум соседним точкам — так освещение следует за деформацией.
  vec3 t = normalize(cross(normal, abs(normal.y) < 0.99 ? vec3(0.0,1.0,0.0) : vec3(1.0,0.0,0.0)));
  vec3 b = normalize(cross(normal, t));
  float e = 0.012;
  vec3 pt = displaced(position + t * e);
  vec3 pb = displaced(position + b * e);
  vec3 n = normalize(cross(pt - p, pb - p));
  vNormal = normalize(normalMatrix * n);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vView = normalize(-mv.xyz);
  vNoise = field(position);
  gl_Position = projectionMatrix * mv;
}`;

// Перламутр в цветах сайта: молочный белый, фирменный зелёный #0FD680 и холодный аква-лиловый перелив.
const fragmentShader = /* glsl */`
uniform float uTime; uniform float uHover;
varying vec3 vNormal; varying vec3 vView; varying float vNoise;
void main(){
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  float facing = clamp(dot(n, vView), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, 2.2);
  vec3 pearl = vec3(0.955, 0.962, 0.958);
  vec3 green = vec3(0.059, 0.839, 0.502);
  vec3 aqua = vec3(0.56, 0.90, 0.98);
  vec3 lilac = vec3(0.80, 0.76, 1.0);
  // Тонкоплёночный перелив: оттенок зависит от угла взгляда и рельефа.
  float phase = fresnel * 2.4 + vNoise * 0.55 + uTime * 0.05;
  vec3 film = mix(green, aqua, 0.5 + 0.5 * sin(phase * 3.1));
  film = mix(film, lilac, 0.5 + 0.5 * sin(phase * 2.3 + 2.1) * 0.6);
  vec3 color = mix(pearl, film, clamp(fresnel * 1.35 + 0.16 + vNoise * 0.08 + uHover * 0.12, 0.0, 1.0));
  // Мягкий свет сверху-слева и узкий блик.
  vec3 light = normalize(vec3(-0.45, 0.75, 0.6));
  float diffuse = 0.86 + 0.16 * max(dot(n, light), 0.0);
  float spec = pow(max(dot(reflect(-light, n), vView), 0.0), 36.0);
  color = color * diffuse + vec3(spec * 0.55);
  // Тень в углублениях — графитовый оттенок, чтобы форма читалась на светлом фоне.
  color = mix(color, vec3(0.07), smoothstep(0.15, -0.9, vNoise) * 0.08);
  // При наведении клякса растворяется, уступая место словам.
  float alpha = 1.0 - smoothstep(0.05, 0.85, uHover);
  gl_FragColor = vec4(color * alpha, alpha);
}`;

export function createBlobScene(canvas, { reducedMotion = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 20);
  camera.position.set(0, 0, 5.2);
  const uniforms = { uTime: { value: 0 }, uHover: { value: 0 }, uPointer: { value: new Vector2(0, 0) } };
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, premultipliedAlpha: true });
  const mesh = new Mesh(new IcosahedronGeometry(1, 64), material);
  scene.add(mesh);

  const clock = new Clock();
  let hoverTarget = 0;
  const pointerTarget = new Vector2(0, 0);
  let frame = 0;
  let running = false;
  let elapsed = 0;

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // В вертикальной рамке отодвигаем камеру, чтобы клякса целиком помещалась по ширине.
    camera.position.z = 5.2 / Math.min(camera.aspect, 1);
    camera.updateProjectionMatrix();
  };
  // Без «лопания»: пузырь плавно уменьшается и тает.
  const ease = x => x * x * (3 - 2 * x);
  const render = () => {
    const delta = Math.min(clock.getDelta(), 0.05);
    elapsed += delta;
    uniforms.uTime.value = elapsed;
    const p = uniforms.uHover.value;
    uniforms.uHover.value = hoverTarget > p ? Math.min(p + delta / 0.6, 1) : Math.max(p - delta / 0.8, 0);
    mesh.rotation.y = elapsed * 0.12;
    mesh.rotation.x = Math.sin(elapsed * 0.2) * 0.15;
    // Пузырь чуть меньше рамки, чтобы вокруг оставался воздух.
    mesh.scale.setScalar(0.8 * (1 - 0.35 * ease(uniforms.uHover.value)));
    renderer.render(scene, camera);
  };
  const loop = () => {
    render();
    frame = running ? requestAnimationFrame(loop) : 0;
  };

  resize();
  render();

  return {
    start() {
      if (reducedMotion || running) return;
      running = true;
      clock.getDelta();
      frame = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      cancelAnimationFrame(frame);
      frame = 0;
    },
    setHover(value) {
      hoverTarget = value ? 1 : 0;
      if (reducedMotion) { uniforms.uHover.value = hoverTarget; render(); }
    },
    setPointer(x, y) { pointerTarget.set(x, y); },
    resize() { resize(); render(); },
    dispose() {
      this.stop();
      mesh.geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
