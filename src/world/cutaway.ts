import * as THREE from 'three';
/** Posicao do jogador para o corte. */
export const eye = { value: new THREE.Vector3() };
/** Copa e telhado entre a camera e o jogador ficam vazados. */
export function cutaway<T extends THREE.Material>(m: T, r0 = 1.1, r1 = 2) {
  m.onBeforeCompile = s => { s.uniforms.uEye = eye; s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'uniform vec3 uEye; varying vec3 vWp;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
    { vec3 e=uEye+vec3(0.,1.,0.), d=normalize(cameraPosition-e), v=vWp-e; float t=dot(v,d), q=length(v-d*t); if(t>.45 && fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))>smoothstep(${r0.toFixed(2)},${r1.toFixed(2)},q)) discard; }`); }; m.customProgramCacheKey = () => 'cut' + r0 + r1; return m;
}
