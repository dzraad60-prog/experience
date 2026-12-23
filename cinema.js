import * as THREE from 'three';
import { createArabicTextPanel } from './interactions.js?v=9';

// لكل مشهد: لون الجمر، كثافته، سطوع الشمس، التعريض، الوتر (هرتز)، جملة الفيلم
const MOODS = {
  1: [0x6f8fc0, .25, 0,   .92, [110, 130.8, 164.8], 'كانت ليلةً طويلة…\nوظننتَ أنها لن تنتهي.'],
  2: [0xc98a5a, .35, 0,   .98, [87.3, 130.8, 174.6], 'كلُّ مرةٍ سقطتَ فيها\nكان فيك شيءٌ يريد أن ينهض.'],
  3: [0xffc27a, .55, .2,  1.08, [130.8, 164.8, 196], 'هناك من لم يُطفئ النور\nفي انتظارك.'],
  4: [0xffd48a, .75, .5,  1.14, [98, 146.8, 196], 'لستَ ما حدث لك.\nأنت من قرّر أن يمشي.'],
  5: [0xffe6b0, 1,   1,   1.22, [130.8, 196, 261.6], 'طلع الفجر.\nوأنت هنا… وهذا يكفي لتبدأ.'],
  calm: [0x9fd8e8, .3, 0, 1,    [110, 164.8, 220], null],
};

export function createCinema(scene, renderer) {
  const N = 2600, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = .7 + Math.pow(Math.random(), .7) * 7;
    pos.set([Math.cos(a) * r, Math.random() * 6, Math.sin(a) * r], i * 3);
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const u = { t: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Color() } };
  const embers = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float t,k; attribute float seed; varying float a;
      void main(){ vec3 p=position;
        p.y=mod(p.y+t*(.08+seed*.22),6.);
        p.x+=sin(t*.4+seed*40.)*.25; p.z+=cos(t*.3+seed*31.)*.25;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        a=step(seed,k)*smoothstep(0.,.8,p.y)*smoothstep(6.,4.,p.y)*(.55+.45*sin(t*2.+seed*90.));
        gl_PointSize=(10.+seed*26.)/max(.6,-mv.z);
        gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 c; varying float a;
      void main(){ float d=length(gl_PointCoord-.5)*2.;
        float g=exp(-d*d*5.)*smoothstep(1.,.6,d);
        gl_FragColor=vec4(c*(1.+g),g*a); }`,
  }));
  embers.frustumCulled = false; embers.renderOrder = 25; scene.add(embers);

  // شمس الفجر وأشعتها
  const su = { t: u.t, p: { value: 0 } };
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.ShaderMaterial({
    uniforms: su, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float t,p; varying vec2 v;
      void main(){ float d=length(v), an=atan(v.y,v.x);
        float rays=pow(.5+.5*sin(an*13.+t*.12)*sin(an*7.-t*.09),3.);
        float glow=exp(-d*d*60.)*1.3+exp(-d*5.)*.55+rays*exp(-d*3.)*.45;
        gl_FragColor=vec4(mix(vec3(1.,.45,.16),vec3(1.,.9,.66),exp(-d*6.)), glow*p*smoothstep(1.,.5,d)); }`,
  }));
  sun.position.set(0, .6, -17); sun.renderOrder = -5; scene.add(sun);

  // موسيقى تصويرية مولّدة: وسادة وترية + نغمات بيانو متباعدة
  let ac, master, pads = [], nextNote = 0;
  const startAudio = () => {
    if (!ac) {
      ac = new AudioContext();
      master = ac.createGain(); master.gain.value = 0;
      const lp = ac.createBiquadFilter(); lp.frequency.value = 900;
      lp.connect(master); master.connect(ac.destination);
      pads = [0, 1, 2, 0, 1, 2].map((n, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sawtooth'; o.detune.value = i < 3 ? -6 : 7; g.gain.value = .022;
        o.connect(g); g.connect(lp); o.start();
        return { o, n };
      });
    }
    ac.resume();
  };
  addEventListener('pointerdown', startAudio);
  renderer.xr.addEventListener('sessionstart', startAudio);

  const note = f => {
    const o = ac.createOscillator(), g = ac.createGain(), now = ac.currentTime;
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(.16, now + .03);
    g.gain.exponentialRampToValueAtTime(.001, now + 3.5);
    o.connect(g); g.connect(master); o.start(); o.stop(now + 3.6);
  };

  let id = null, age = 0, line = null;
  const col = new THREE.Color();
  return {
    update(dt, sceneId, headPos) {
      const m = MOODS[sceneId] || MOODS[1];
      if (sceneId !== id) {
        id = sceneId; age = 0;
        if (line) { scene.remove(line.mesh); line.dispose(); line = null; }
        if (m[5]) {
          line = createArabicTextPanel(m[5], { width: 1.7, fontSize: 48 });
          line.mesh.position.set(0, 2.3, -2.2); line.mesh.renderOrder = 40;
          line.setOpacity(0); scene.add(line.mesh);
        }
        pads.length && pads.forEach(p => p.o.frequency.setTargetAtTime(m[4][p.n], ac.currentTime, 1.5));
      }
      age += dt; u.t.value += dt;
      const ease = 1 - Math.exp(-dt * .5);
      u.c.value.lerp(col.set(m[0]), ease);
      u.k.value += (m[1] - u.k.value) * ease;
      su.p.value += (m[2] - su.p.value) * ease * .5;
      sun.position.y += ((.3 + m[2] * 2.6) - sun.position.y) * ease * .3;
      // ظهور من العتمة مع كل مشهد
      renderer.toneMappingExposure = m[3] * THREE.MathUtils.smoothstep(age, 0, 3.5) * .85 + m[3] * .15;
      if (line) {
        line.setOpacity(THREE.MathUtils.smoothstep(age, 3, 5.5) * (1 - THREE.MathUtils.smoothstep(age, 11, 13.5)));
        line.lookAtFlat(headPos);
      }
      if (ac) {
        pads.forEach(p => { if (age < dt * 2) p.o.frequency.value = m[4][p.n]; });
        master.gain.setTargetAtTime(sceneId === 'calm' ? .2 : .45, ac.currentTime, 2);
        nextNote -= dt;
        if (nextNote <= 0) {
          note(m[4][Math.floor(Math.random() * 3)] * (Math.random() < .5 ? 2 : 4));
          nextNote = sceneId === 5 ? 1.1 : 2.4;
        }
      }
    },
  };
}
