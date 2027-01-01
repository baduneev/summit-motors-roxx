import * as T from "three";
import { ease, lerp } from "./lens";
import { batchVehicle } from "./batches";
import { dashboardAtlas } from "./displays";
import { flare } from "./studio";

export function disposeTree(root: T.Object3D) {
  const resources = new Set<T.Material | T.BufferGeometry | T.Texture>();
  root.traverse((obj) => {
    const mesh = obj as T.Mesh;
    if (mesh instanceof T.InstancedMesh) mesh.dispose();
    if (mesh.geometry) resources.add(mesh.geometry);
    if (mesh.material) {
      for (const mat of Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]) {
        resources.add(mat);
        if (mat.userData.atlas) resources.add(mat.userData.atlas);
        if ("map" in mat && mat.map instanceof T.Texture)
          resources.add(mat.map);
      }
    }
  });
  for (const item of resources) item.dispose();
}

export function prepare(model: T.Group) {
  const spin = batchVehicle(model);
  const rotation = { value: new T.Vector2(1, 0) };
  const offset = { value: 0 };
  const daylight = { value: 0 };
  const paints = new Map<string, T.MeshPhysicalMaterial>();
  const lamps = new Set<T.MeshStandardMaterial>();
  const glass = new Set<T.MeshStandardMaterial>();
  const front = ["DoorFL", "DoorFR"].map((name) => model.getObjectByName(name));
  const wheels = ["FL", "FR", "RL", "RR"].map((name) =>
    model.getObjectByName("Wheel" + name),
  );
  const sport: T.Object3D[] = [],
    trail: T.Object3D[] = [],
    detail: T.Object3D[] = [];
  function finish(mat: T.MeshStandardMaterial) {
    const name = mat.name;
    if (/^Paint/i.test(name)) {
      if (!paints.has(name)) {
        const coat = new T.MeshPhysicalMaterial({
          name,
          color: mat.color,
          metalness: 0.39,
          roughness: 0.247,
          clearcoat: 0.91,
          clearcoatRoughness: 0.075,
          vertexColors: mat.vertexColors,
          side: mat.side,
        });
        paints.set(name, coat);
        mat.dispose();
      }
      return paints.get(name)!;
    }
    if (/^(LED|Beam)/i.test(name)) {
      mat.emissive.set(0xcdeaff);
      lamps.add(mat);
    } else if (/^(Glass|Tint)/i.test(name)) {
      // Tinted glass still lets the cabin and far-side window show through
      // without an extra screen-space refraction pass on mobile GPUs.
      mat.transparent = true;
      mat.depthWrite = false;
      mat.roughness = 0.063;
      mat.metalness = 0.29;
      mat.envMapIntensity = 0.43;
      mat.side = T.DoubleSide;
      mat.forceSinglePass = true;
      glass.add(mat);
    } else if (/Rubber/i.test(name)) {
      mat.color.set(0x191918);
      mat.roughness = 0.642;
      mat.metalness = 0;
    } else if (/Alloy/i.test(name)) {
      mat.roughness = 0.196;
      mat.metalness = 0.864;
    }
    return mat;
  }
  const prepared = new Set<T.Material>();
  model.traverse((obj) => {
    if (obj.name.startsWith("Sport")) sport.push(obj);
    if (obj.name.startsWith("Trail")) trail.push(obj);
    if (/^Detail|^Gauge|^Button|^Stitch/.test(obj.name)) detail.push(obj);
    if (obj instanceof T.Mesh) {
      obj.material = Array.isArray(obj.material)
        ? obj.material.map(finish)
        : finish(obj.material);
      obj.frustumCulled = true;
      // Local occlusion around tyres, wheel wells and rockers, plus a
      // feathered side-panel strip light. Geometry moves through the light.
      for (const m of Array.isArray(obj.material)
        ? obj.material
        : [obj.material]) {
        if (prepared.has(m)) continue;
        prepared.add(m);
        if (m.name === "Screen") {
          m.defines = { ...m.defines, DASH_DISPLAY: 1 };
          m.userData.atlas = dashboardAtlas();
        }
        if (m.name === "Interior" || m.name === "Leather")
          m.defines = {
            ...m.defines,
            UPHOLSTERY: 1,
            ...(m.name === "Leather" ? { HIDE: 1 } : {}),
          };
        if (m.name === "Emboss") m.defines = { ...m.defines, RELIEF: 1 };
        if (m.name === "Paint") m.defines = { ...m.defines, BODY_PANEL: 1 };
        if (m.name === "Glass" || m.name === "Tint")
          m.defines = { ...m.defines, CABIN_GLASS: 1 };
        if (/^(Rubber|Sidewall|Emboss)/.test(m.name))
          m.defines = { ...m.defines, TYRE: 1 };
        if (m.name === "Beam" || m.name === "Lens" || m.name === "LED")
          m.defines = { ...m.defines, OPTICS: 1 };
        if (m.name === "Trim" || m.name === "Black" || m.name === "RimDark")
          m.defines = { ...m.defines, TRIM: 1 };
        m.onBeforeCompile = (shader: T.WebGLProgramParametersWithUniforms) => {
          if (m.userData.atlas)
            shader.uniforms.instruments = { value: m.userData.atlas };
          shader.uniforms.wheelRotation = rotation;
          shader.uniforms.offsetZ = offset;
          shader.uniforms.daylight = daylight;
          shader.vertexShader =
            "varying vec3 vCar; uniform float offsetZ;\n" +
            shader.vertexShader.replace(
              "#include <project_vertex>",
              `#include <project_vertex>
               vec4 localPoint = vec4(transformed,1.);
               #ifdef USE_INSTANCING
                 localPoint=instanceMatrix*localPoint;
               #endif
               vCar=(modelMatrix*localPoint).xyz-vec3(0.,0.,offsetZ);`,
            );
          shader.fragmentShader =
            "varying vec3 vCar; uniform float daylight; uniform sampler2D instruments; uniform vec2 wheelRotation;\n" +
            shader.fragmentShader.replace(
              "#include <opaque_fragment>",
              `
            float h=vCar.y;
            vec3 pos=abs(vCar);
            float under=1.-smoothstep(.68,.938,pos.x);
            float wheelWell=(1.-smoothstep(.416,.541,distance(pos.yz,vec2(.402,1.425))))*under;
            float ao=(.18+.82*smoothstep(-.06,.334,h))*(1.-.938*wheelWell);
            ao*=1.-.8*under*(1.-smoothstep(.356,.65,h))*(1.-smoothstep(1.8,2.07,pos.z));
            outgoingLight*=ao;
            #if defined(BODY_PANEL) || defined(CABIN_GLASS) || defined(OPTICS)
              vec3 reflected=transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
              float grazing=1.-abs(dot(normalize(vViewPosition),normal));
              float fresnel=grazing*grazing*grazing;
              float studio=1.-daylight;
            #endif
            #ifdef BODY_PANEL
              // Reflected strip lights shift with panel curvature and viewing angle.
              float side=smoothstep(.70,.86,pos.x);
              float z=vCar.z;
              float handle=min(abs(z-.034),abs(z+.894));
              float recess=length(vec2(max(handle-.068,0.),h-1.067));
              float shade=(1.-smoothstep(.033,.067,recess))*(1.-smoothstep(.89,.912,pos.x));
              outgoingLight*=1.-side*.62*shade;
              float belt=h+.019*z+.023*z*z;
              float roll=reflected.y+.46*(belt-1.04);
              float soft=1.-smoothstep(.022,.22,abs(roll-.205));
              float line=1.-smoothstep(.002,.021,abs(roll-.31));
              float sweep=1.-smoothstep(.04,.56,abs(z+.44+reflected.z*1.7));
              float flank=side*(1.-smoothstep(1.29,1.39,h));
              float rim=1.-smoothstep(.001,.024,abs(belt-1.192));
              float bounce=smoothstep(.4,1.21,h);
              float arch=1.-smoothstep(.435,.612,length(vec2(pos.z-1.425,h-.402)));
              float gain=mix(.48,1.04,bounce)*(.69+.31*smoothstep(-1.9,1.14,z));
              // Shape the reflected softbox along the shoulder and the lower door crease.
              float sweepEdge = roll-.085+.048*z+.052*z*z;
              float reflectedCard = 1.-smoothstep(.012,.115,abs(sweepEdge));
              float reveal = .45+.55*smoothstep(-1.8,.58,z);
              gain*=1.-.19*flank*(1.-smoothstep(.025,.18,abs(belt-.91)));
              outgoingLight*=mix(1.,gain,studio)*(1.-.46*arch*side);
              vec3 silk=vec3(.76,.86,1.)*(.026+.20*fresnel+.031*sweep);
              outgoingLight+=studio*flank*(silk*(soft+line*.94+rim*.85)+.017*sweep+vec3(.065,.074,.084)*reflectedCard*reveal)*ao;
              outgoingLight+=vec3(1.,.76,.49)*daylight*.12*fresnel;
            #endif
            #ifdef CABIN_GLASS
              // Slightly curved laminated panes, reflected roof trusses and dark ceramic edges.
              float windshield=smoothstep(.52,.68,vCar.z)*(1.-smoothstep(.77,.82,pos.x));
              float u=mix(vCar.z*.31,vCar.x,windshield);
              float strip=reflected.z+.31*reflected.y+.072*u+.024*u*u;
              float perimeter=min(.784-pos.x,min(h-1.283,1.795-h));
              float frit=windshield*(1.-smoothstep(.008,.038,perimeter));
              float sheen=1.-smoothstep(.009,.085,abs(strip-.623));
              float silk=1.-smoothstep(.012,.112,abs(strip-.555));
              float keyline=1.-smoothstep(.001,.006,abs(strip-.586));
              float roof=smoothstep(1.26,1.86,h);
              float edge=smoothstep(.0,.036,min(h-1.268,1.804-h));
              float band=abs(h-1.64+.19*u+.16*reflected.x);
              float ceiling=(1.-smoothstep(.004,.018,band))+.44*(1.-smoothstep(.001,.008,abs(band-.055)));
              vec3 sky=mix(vec3(.029,.046,.066),vec3(.114,.164,.21),roof);
              outgoingLight*=.26+.35*roof;
              outgoingLight+=studio*(sky*(.26+fresnel*1.8)+vec3(.69,.84,1.)*
               ((.18*silk+.052*keyline+.033*sheen)*smoothstep(.2,.48,reflected.y)+ceiling*(.018+.16*fresnel)));
              float skyHeight=reflected.y*.39+roof*.67;
              float ridge=.49+.12*sin(7.*u+reflected.x)+.031*sin(16.*u+.5);
              vec3 horizon=mix(vec3(.021,.023,.032),vec3(.31,.20,.125),smoothstep(ridge-.028,ridge+.036,skyHeight));
              horizon=mix(horizon,vec3(.055,.092,.137),smoothstep(.57,1.,skyHeight));
              outgoingLight+=daylight*horizon*(.25+.72*fresnel);
              outgoingLight*=mix(1.,.32+.68*edge,windshield)*(1.-.56*frit);
              diffuseColor.a=mix(diffuseColor.a,.98,frit);
              diffuseColor.a=mix(diffuseColor.a,.98,clamp(1.85*fresnel+.21*roof,0.,1.));
            #endif
            #ifdef DASH_DISPLAY
              bool cluster=vCar.x<-.205;
              vec2 uv=cluster ? vec2(.5-(vCar.x+.418)/.329,.5-(h-1.224)/.138)
                              : vec2(.5-vCar.x/.343,.5-(h-1.257)/.184);
              uv.y=(uv.y+(cluster?1.:0.))*.5;
              outgoingLight=outgoingLight*.16+texture2D(instruments,uv).rgb*1.12;
            #endif
            #ifdef UPHOLSTERY
              vec3 hideCell=floor(vCar*1060.);
              vec3 seed=fract(hideCell*.1031);
              seed+=dot(seed,seed.yzx+33.33);
              float grain=fract((seed.x+seed.y)*seed.z)-.5;
              float detail=1.-smoothstep(.001,.005,length(fwidth(vCar)));
              outgoingLight*=(1.+grain*.30*detail)*(.18+.82*smoothstep(.625,1.16,h));
              #ifdef HIDE
                outgoingLight*=vec3(1.06,.84,.68);
                // Saddle stitching and the shadow beneath the dashboard lip.
                if(vCar.z>.55 && vCar.z<.69 && h>1.){
                  float dist=abs(h-1.133);
                  float seam=1.-smoothstep(.0008,.0028,dist);
                  float thread=smoothstep(.12,.3,fract(vCar.x*98.));
                  outgoingLight*=1.-.55*smoothstep(1.11,1.16,h)-.32*seam;
                  outgoingLight+=vec3(.24,.155,.084)*thread*seam*detail;
                  float vent=length(vec2(min(abs(pos.x-.094),abs(pos.x-.676)),h-1.064));
                  outgoingLight*=.32+.68*smoothstep(.065,.097,vent);
                }
                if(vCar.z<.28 && abs(pos.x-.416)<.145){
                  vec2 dots=fract(vec2(vCar.x,h+vCar.z)*176.)-.5;
                  outgoingLight*=1.-.49*detail*(1.-smoothstep(.11,.27,length(dots)));
                }
              #endif
            #endif
            #ifdef TYRE
              bool spare=vCar.z < -2.;
              vec2 wheel=spare?vec2(h-1.005,vCar.x):vec2(h-.402,vCar.z-sign(vCar.z)*1.425);
              vec2 spin=wheelRotation;
              if(!spare) wheel=mat2(spin.x,-spin.y,spin.y,spin.x)*wheel;
              float r=length(wheel);
              float wall=smoothstep(.096,.139,spare?abs(vCar.z+2.194):abs(pos.x-.806));
              float shoulder=smoothstep(.322,.391,r);
              float grooves=sin(r*1740.)*(1.-smoothstep(.0006,.003,fwidth(r)));
              vec3 cell=floor(vec3(wheel,spare?vCar.z:vCar.x)*1370.);
              vec3 hash=fract(cell*.1031);
              hash+=dot(hash,hash.yzx+33.33);
              float grain=fract((hash.x+hash.y)*hash.z);
              // Filter subpixel tread grain as the camera recedes.
              float strength=1.-smoothstep(.0015,.006,length(fwidth(vCar)));
              grain=mix(.5,grain,.14+.86*strength);
              float fleck=(grain-.5)*.17;
              float occlusion=.31+.69*smoothstep(.376,.402,r);
              outgoingLight*=mix(occlusion,.58+.33*shoulder+.09*grooves,wall)+fleck;
              float ribs=sin(atan(wheel.y,wheel.x)*288.)*(1.-smoothstep(.001,.005,fwidth(r)));
              float band=smoothstep(.322,.328,r)*(1.-smoothstep(.35,.36,r));
              outgoingLight*=1.+band*wall*(.11+.22*ribs);
              outgoingLight+=vec3(.006,.005,.004)*shoulder*grain*ao;
              #ifdef RELIEF
                outgoingLight*=1.34;
              #endif
            #endif
            #ifdef TRIM
              outgoingLight*=.53+.29*smoothstep(.42,1.36,h);
            #endif
            #ifdef OPTICS
              vec2 lamp=vec2(pos.x-.659,h-1.113);
              float radius=length(lamp);
              if(vCar.z>2.01 && radius<.17){
                // Fade the reflector facets below a pixel to prevent sparkling in motion.
                float pattern=sin(atan(lamp.y,lamp.x)*64.)*(1.-smoothstep(.002,.009,fwidth(radius)));
                float projector=1.-smoothstep(.037,.048,radius);
                float glint=1.-smoothstep(.001,.009,abs(lamp.y+.32*lamp.x-.024));
                float core=1.-smoothstep(.006,.043,radius);
                outgoingLight*=mix(.32,1.19,core)+.08*pattern;
                outgoingLight+=vec3(.47,.69,1.)*glint*projector*.38;
                outgoingLight+=vec3(.32,.54,.88)*(.06+.28*fresnel)*
                   (1.-smoothstep(.005,.032,abs(lamp.y+.22*lamp.x-.036)));
              }
            #endif
            outgoingLight*=mix(vec3(1.),vec3(1.164,.887,.669),daylight);
            #include <opaque_fragment>
          `,
            );
        };
      }
    }
  });
  const texture = flare();
  const halos: T.Sprite[] = [];
  for (const x of [-0.659, 0.659]) {
    for (const streak of [false, true]) {
      const mat = new T.SpriteMaterial({
        map: texture,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const halo = new T.Sprite(mat);
      halo.scale.set(streak ? 1.72 : 0.72, streak ? 0.066 : 0.821, 1);
      halo.position.set(x, 1.113, 2.139);
      model.add(halo);
      halos.push(halo);
    }
  }
  return {
    halos,
    adjust(
      paint: T.Color,
      lampsOn: number,
      doors: number,
      variant: number,
      travelled: number,
      sun: number,
      blue: number,
      cabin: number,
      low: boolean,
      config: boolean,
    ) {
      offset.value = travelled;
      daylight.value = sun;
      for (const mat of paints.values()) {
        mat.color.copy(paint).lerp(blueprint, blue * 0.963);
        mat.metalness = lerp(0.467, 0.77, blue);
        mat.clearcoat = lerp(0.98, 0.7, sun);
      }
      for (const mat of lamps) {
        mat.color.setScalar(0.061 + lampsOn * 0.839);
        mat.emissiveIntensity =
          lampsOn * (mat.name.startsWith("LED") ? 3.5 : 5.6);
      }
      for (const mat of glass)
        mat.opacity = lerp(mat.name === "Tint" ? 0.9 : 0.758, 0.21, cabin);
      for (const mesh of sport) mesh.visible = variant === 0;
      for (const mesh of trail) mesh.visible = variant !== 0;
      for (const mesh of detail) mesh.visible = !low || cabin > 0.2;
      const angle = travelled / 0.402;
      rotation.value.set(Math.cos(angle), Math.sin(angle));
      spin(angle);
      for (const wheel of wheels)
        if (wheel) wheel.rotation.x = travelled / 0.402;
      if (front[0]) front[0].rotation.y = config ? -doors * 1.1 : 0;
      if (front[1]) front[1].rotation.y = doors * 1.1;
    },
    beams(yaw: number, tilt: number, intensity: number) {
      const glow =
        intensity * ease(Math.cos(yaw) * Math.cos(tilt), 0.29, 0.926);
      for (const halo of halos) {
        halo.visible = glow > 0.002;
        halo.material.opacity = glow * (halo.scale.x > 1 ? 0.33 : 0.76);
      }
    },
  };
}
const blueprint = new T.Color(0x163254);
