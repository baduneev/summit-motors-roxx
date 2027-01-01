import * as T from "three";

// Latitude-longitude high dynamic range cyclorama. The brightest panels
// are narrow so a sharp clearcoat lobe stays distinct from the base coat.
export function softboxes(renderer: T.WebGLRenderer) {
  const w = 512,
    h = 256;
  const pixels = new Uint16Array(w * h * 4);
  const panels = [
    // azimuth, elevation, width, height, radiance
    [0.28, 0.97, 1.7, 0.28, 6],
    [1.6, 0.58, 1.57, 0.16, 11],
    [2.16, 0.31, 1.3, 0.045, 4],
    [2.32, -0.16, 0.96, 0.026, 2],
    // Low silver bounce and a narrow rear rim light for the fenders.
    [2.63, -0.37, 1.17, 0.089, 1.18],
    [3.79, 0.31, 0.074, 0.7, 7.2],
    [5.13, 0.075, 1.35, 0.046, 6],
    [5.06, 0.154, 1.15, 0.015, 3],
    [4.53, 0.91, 1.7, 0.36, 5],
    [2.55, 0.13, 0.09, 0.56, 15],
    [2.69, 0.13, 0.05, 0.56, 7],
    [3.33, 0.72, 1.4, 0.55, 4],
    [4.62, 0.35, 1.2, 0.24, 8],
    [5.8, 0.21, 0.13, 0.7, 6],
    [5.66, 0.21, 0.045, 0.7, 9],
    [6, 0.47, 0.75, 0.08, 8],
  ];
  for (let y = 0; y < h; y++) {
    const elevation = Math.PI * (y / h - 0.5);
    for (let x = 0; x < w; x++) {
      const azimuth = (x * 2 * Math.PI) / w;
      let v =
        elevation > 0
          ? 0.035 + elevation * 0.1
          : 0.021 + 0.055 * Math.cos(elevation);
      // High feathered silk above the windscreen, with a thin strip on
      // the opposite wall to pick up the side glass as the camera moves.
      const diagonal = azimuth + elevation * 0.36;
      v +=
        3.58 *
        Math.exp(
          -(
            ((diagonal - 5.906) / 0.097) ** 2 +
            ((elevation - 0.711) / 0.183) ** 2
          ),
        );
      v +=
        1.36 *
        Math.exp(
          -(
            ((azimuth - 2.082) / 0.116) ** 2 +
            ((elevation - 0.12) / 0.337) ** 2
          ),
        );
      for (const [a, e, s, t, k] of panels) {
        const d = Math.abs(azimuth - a);
        if (
          Math.min(d, 2 * Math.PI - d) < s / 2 &&
          Math.abs(elevation - e) < t / 2
        )
          v += k;
      }
      const i = (y * w + x) * 4;
      pixels[i] = T.DataUtils.toHalfFloat(
        v * (0.87 + 0.16 * Math.cos(azimuth)),
      );
      pixels[i + 1] = T.DataUtils.toHalfFloat(v);
      pixels[i + 2] = T.DataUtils.toHalfFloat(
        v * (1.09 - 0.16 * Math.cos(azimuth)),
      );
      pixels[i + 3] = T.DataUtils.toHalfFloat(1);
    }
  }
  const texture = new T.DataTexture(
    pixels,
    w,
    h,
    T.RGBAFormat,
    T.HalfFloatType,
  );
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(texture);
  texture.dispose();
  pmrem.dispose();
  return env;
}

// A contact layer at wheel level. The reflected view is sampled further
// apart with distance from the body, simulating a satin concrete floor.
export function contact(texture: T.Texture) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      mirror: { value: texture },
      reflection: { value: 0 },
      headlights: { value: 1 },
      sun: { value: 0 },
      opacity: { value: 1 },
    },
    vertexShader: `
      varying vec4 clip;
      varying vec2 local;
      void main() {
        local=position.xy;
        clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=clip;
      }`,
    fragmentShader: `
      uniform sampler2D mirror;
      uniform float reflection, headlights, sun, opacity;
      varying vec4 clip;
      varying vec2 local;
      float fall(vec2 d){return exp(-dot(d,d));}
      void main(){
        vec2 p=local*vec2(1.,-1.);
        vec2 wheel=abs(p)-vec2(.806,1.425);
        float rubber=fall(wheel*vec2(6.,4.4))+.67*fall(wheel*vec2(2.3,2.1));
        vec2 box=max(abs(p)-vec2(.61,1.63),0.);
        float shadow=.61*fall(box*vec2(2.2,2.1))+.38*fall(box*vec2(.86,.95));
        shadow+=sun*.56*fall(max(abs(p+vec2(-.54,-.23))-vec2(.74,1.65),0.)*2.1);
        float alpha=clamp(min(shadow,mix(.926,.723,sun))+rubber,0.,1.);
        float lamp=fall((vec2(abs(p.x),p.y)-vec2(.73,3.68))*vec2(2.,1.12))*headlights;
        vec3 radiance=vec3(.62,.79,1.)*lamp*.265;
        alpha+=lamp*.27;
        if(reflection>.001){
          vec2 uv=clip.xy/clip.w*vec2(.5,-.5)+.5;
          float spread=.002+.014*length(box);
          vec4 light=texture2D(mirror,uv)*.25;
          for(int i=0;i<6;i++){
            float a=float(i)*1.0472;
            light+=.125*texture2D(mirror,uv+spread*vec2(.28*cos(a),sin(a)));
          }
          float m=reflection*fall(box*.66)*.51;
          alpha+=light.a*m;
          radiance+=m*sqrt(max(vec3(0.),light.rgb))*light.a;
        }
        gl_FragColor=vec4(radiance/max(alpha,.001),clamp(alpha,0.,1.)*opacity);
      }`,
  });
  const ground = new T.Mesh(new T.PlaneGeometry(14, 15), material);
  ground.rotation.x = -Math.PI / 2;
  ground.renderOrder = -5;
  return ground;
}

export function flare() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, a] of [
    [0, 1],
    [0.04, 0.86],
    [0.13, 0.36],
    [0.32, 0.135],
    [0.65, 0.03],
    [1, 0],
  ])
    g.addColorStop(r, "rgba(190,222,255," + a + ")");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function particles() {
  const geo = new T.BufferGeometry();
  const positions = new Float32Array(3 * 120);
  // Repeatable scatter so reversal follows the same trail.
  for (let i = 0; i < positions.length; i++) {
    const n = Math.sin(379.19 * i + 71) * 42701;
    positions[i] = n - Math.floor(n);
  }
  geo.setAttribute("position", new T.BufferAttribute(positions, 3));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      travel: { value: 0 },
      density: { value: 0 },
      sky: { value: 0 },
      scale: { value: 1 },
    },
    vertexShader: `
      uniform float travel, density, sky, scale;
      varying float a;
      void main(){
        float t=fract(position.z+travel*.24);
        vec3 dust=vec3((position.x-.5)*2.*(.92+t),.12+.85*t*position.y,-1.45-t*2.2);
        vec3 air=vec3(position.x*9.-4.5,t*3.,(position.y-.5)*6.);
        vec4 eye=modelViewMatrix*vec4(mix(air,dust,sky),1.);
        a=density*sin(t*3.14);
        gl_PointSize=clamp(scale*(2.+sky*t*72.)/max(.1,-eye.z),1.,90.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      uniform float sky;
      varying float a;
      void main(){
        float v=max(0.,1.-2.*distance(gl_PointCoord,vec2(.5)));
        gl_FragColor=vec4(mix(vec3(.78,.84,1.),vec3(.81,.68,.54),sky),v*v*a);
      }`,
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}
