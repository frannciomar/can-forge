// Sombra de contato do tapete giratório: silhueta por altura vista de cima, borrada e projetada no disco.
// Só redesenha quando algo muda no tapete, por isso serve também à qualidade baixa. Gira junto com o disco.
import * as THREE from 'three';

const REACH = 3.4; // cm acima do tapete que ainda escurecem
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export function createContactShadow(app, table, disc, radius) {
  const { renderer } = app, half = radius;
  let size = 256, last = NaN, wait = 0;
  const target = () => new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: false });
  let a = target(), b = target();
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 80); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
  const local = new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 60, 0), inv = new THREE.Matrix4();
  // quanto mais perto do tapete, mais escuro; mistura por máximo, então a ordem das peças não importa
  const height = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { toTable: { value: inv }, y0: { value: 0 } },
    vertexShader: 'uniform mat4 toTable; uniform float y0; varying float vH; void main(){ vec4 w=modelMatrix*vec4(position,1.); vH=(toTable*w).y-y0; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying float vH; void main(){ float k=1.-clamp(vH/${REACH.toFixed(1)},0.,1.); gl_FragColor=vec4(vec3(k*k),1.); }` });
  const stage = new THREE.Scene(); stage.overrideMaterial = height; stage.matrixWorldAutoUpdate = false;
  const blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { map: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: VERT,
    fragmentShader: 'varying vec2 vUv; uniform sampler2D map; uniform vec2 d; void main(){ float s=0.,w=0.; for(int i=-7;i<=7;i++){ float f=float(i),g=exp(-f*f/18.); s+=texture2D(map,vUv+d*f).r*g; w+=g; } gl_FragColor=vec4(vec3(s/w),1.); }' });
  const quadScene = new THREE.Scene(), quadCam = new THREE.Camera(); quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur)); quadScene.children[0].frustumCulled = false;

  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { map: { value: a.texture } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 vUv; uniform sampler2D map; void main(){ float k=texture2D(map,vUv).r, r=length(vUv*2.-1.); float o=(1.-exp(-k*3.2))*.74*smoothstep(1.,.93,r); if(o<.004) discard; gl_FragColor=vec4(.012,.02,.016,o); }' });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2).rotateX(-Math.PI / 2), mat); plane.name = 'contact'; plane.renderOrder = 1; plane.raycast = () => {}; plane.visible = false; plane.userData.noPick = true;
  const y0 = disc.position.y; plane.position.y = y0 + 0.012; height.uniforms.y0.value = y0; table.add(plane);

  const groups = [];
  function signature() { // muda quando uma peça entra, sai ou se move
    let s = 0, k = 1; groups.length = 0;
    const add = (o) => { const p = o.position, q = o.quaternion; s += (k = (k * 1.37) % 97) * (p.x + p.y * 3.1 + p.z * 7.3 + q.x * 5 + q.y * 11 + q.z * 17 + o.scale.x * 2 + (o.visible ? 1 : 0) + o.children.length * 13); };
    for (const o of table.children) if (o.isGroup && o.visible) { groups.push(o); add(o); for (const c of o.children) { add(c); for (const d of c.children) if (d.userData.api) add(d); } }
    return s + groups.length * 1e4;
  }
  function draw() {
    table.updateWorldMatrix(true, true); cam.matrixWorld.multiplyMatrices(table.matrixWorld, local); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); inv.copy(table.matrixWorld).invert();
    const old = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate, col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha();
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; renderer.setClearColor(0x000000, 1);
    stage.children = groups; // empréstimo: não troca o pai das peças
    renderer.setRenderTarget(a); renderer.clear(); renderer.render(stage, cam); stage.children = [];
    const step = 1.5 / 7 / (half * 2); // borrão de ~1,5 cm
    for (const [src, dst, x, y] of [[a, b, step, 0], [b, a, 0, step]]) { blur.uniforms.map.value = src.texture; blur.uniforms.d.value.set(x, y); renderer.setRenderTarget(dst); renderer.render(quadScene, quadCam); }
    renderer.setRenderTarget(old); renderer.setClearColor(col, al); renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = need;
  }
  return {
    setSize(n) { if (n === size) return; size = n; a.dispose(); b.dispose(); a = target(); b = target(); mat.uniforms.map.value = a.texture; last = NaN; },
    invalidate() { last = NaN; },
    update(dt) {
      if ((wait -= dt) > 0) return;
      const s = signature(); if (s === last) { wait = 0.12; return; }
      last = s; wait = size > 128 ? 0.03 : 0.1; plane.visible = groups.length > 0; if (plane.visible) draw();
    },
  };
}
