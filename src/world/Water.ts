import * as THREE from 'three';
import { heightAt } from './height';
import { WORLD } from './bounds';
import { sea } from './sea';
import { weather } from './weather';
/** Agua estilizada: cor pela profundidade, espuma na costa, ondas e brilho. Sem simulacao de fluido. */
export class Water {
  private mesh: THREE.Mesh; private u: Record<string, THREE.IUniform>;
  constructor(scene: THREE.Scene) {
    const n = 256, k = 416, W = WORLD, d = new Uint16Array(n * k * 4);
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const h = heightAt(W.x0 + (i + .5) * W.w / n, W.z0 + (j + .5) * W.d / k); d[(j * n + i) * 4] = THREE.DataUtils.toHalfFloat(h); d[(j * n + i) * 4 + 3] = 15360; }
    const t = new THREE.DataTexture(d, n, k, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.u = { uT: { value: 0 }, uD: { value: t }, uP: { value: new THREE.Vector3() }, uS: { value: new THREE.Vector4() }, uDir: { value: new THREE.Vector2(0, 1) }, uFog: { value: 0 }, uW: { value: 1 }, uFC: { value: new THREE.Color('#a9dcee') } };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `uniform float uT; uniform vec4 uS; uniform vec2 uDir; uniform float uW; varying vec3 w; varying float cr; void main(){ vec4 p=modelMatrix*vec4(position,1.); p.y+=sin(p.x*.22+uT*(1.1+uW*.12))*.05*uW+cos(p.z*.27-uT*.9)*.05*uW; float s=dot(p.xz,uDir)-uS.z; cr=uS.w*exp(-s*s/9.); p.y+=uS.x+uS.y*(1.-smoothstep(-2.,2.,s))+cr; w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `uniform float uT; uniform sampler2D uD; uniform vec3 uP; uniform vec3 uFC; uniform float uFog; varying vec3 w; varying float cr;
      float n(vec2 p){ return sin(p.x+sin(p.y*1.3+uT*.5))*cos(p.y-sin(p.x*.9-uT*.35)); }
      void main(){ vec2 uv=(w.xz-vec2(-80.,-182.))/vec2(160.,262.); float h=-6.; if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) h=texture2D(uD,uv).r;
        float dp=max(0.,w.y-h), a=n(w.xz*.55), b=n(w.zx*1.15+3.);
        vec3 c=mix(vec3(.36,.90,.84),vec3(.05,.64,.76),smoothstep(0.,1.9,dp)); c=mix(c,vec3(.015,.36,.60),smoothstep(1.6,5.8,dp));
        c+=.035*a; float caus=smoothstep(.78,.95,1.-abs(a*.6+b*.5)); c+=caus*vec3(.10,.15,.14)*(1.-smoothstep(.5,5.,dp)*.75);
        float sh=dp+.10*a+.05*b, wave=fract(dp*1.15+uT*.16+a*.06);
        float foam=1.-smoothstep(.10,.20,sh); foam=max(foam,smoothstep(.86,.93,wave)*(1.-smoothstep(.93,1.,wave))*(1.-smoothstep(.5,1.5,dp))*.85);
        float sp=smoothstep(.93,.99,a*.5+b*.5+.12); foam=max(foam,sp*.5);
        float pd=distance(w.xz,uP.xy); if(uP.z>0.) foam=max(foam,uP.z*(1.-smoothstep(.04,.10,abs(pd-.55-.16*sin(uT*5.)))));
        foam=max(foam,smoothstep(.45,1.3,cr+a*.25+b*.2)); c=mix(c,vec3(1.),foam); float fg=uFog*smoothstep(38.,105.,distance(cameraPosition,w)); c=mix(c,uFC,fg); gl_FragColor=vec4(c,max(foam*.95,mix(.42,.97,max(smoothstep(0.,2.6,dp),fg))));
        #include <colorspace_fragment>
      }` });
    const g = new THREE.PlaneGeometry(260, 260, 170, 170); g.rotateX(-Math.PI / 2); const q = new THREE.Mesh(g, m); q.frustumCulled = false; scene.add(q); this.mesh = q;
  }
  setFog(on: boolean) { this.u.uFog.value = on ? 1 : 0; }
  setSky(c: THREE.Color) { (this.u.uFC.value as THREE.Color).copy(c); }
  update(dt: number, x: number, z: number, swim: boolean) { this.mesh.position.set(Math.round(x / 12) * 12, 0, Math.round(z / 12) * 12); this.u.uT.value += dt; this.u.uW.value = weather.wave; (this.u.uS.value as THREE.Vector4).set(sea.level, sea.flood, sea.front, sea.crest); (this.u.uDir.value as THREE.Vector2).set(sea.dx, sea.dz); const p = this.u.uP.value as THREE.Vector3; p.set(x, z, THREE.MathUtils.damp(p.z, swim ? 1 : 0, 10, dt)); }
}
