import * as T from "three";

// The exported wheel sets share geometry. One instanced draw per material
// replaces the five individual draws, including the stationary spare.
export function batchVehicle(root: T.Group) {
  root.updateMatrixWorld(true);
  const rigid = new Map<T.Material, T.Mesh[]>();
  const repeats = new Map<T.BufferGeometry, T.Mesh[]>();
  const instances: {
    mesh: T.InstancedMesh;
    base: T.Matrix4[];
    pivots: (T.Vector3 | null)[];
  }[] = [];
  for (const part of root.children) {
    const wheel = part.name.startsWith("Wheel");
    if (
      !wheel &&
      !/^(Caliper[FR][LR]|Cockpit|Structure|Face|Tailgate|DoorR[LR])$/.test(part.name)
    )
      continue;
    part.traverse((obj) => {
      if (
        !(obj instanceof T.Mesh) ||
        obj.material.transparent ||
        Array.isArray(obj.material)
      )
        return;
      if (wheel) {
        const group = repeats.get(obj.geometry) ?? [];
        group.push(obj);
        repeats.set(obj.geometry, group);
      } else {
        const group = rigid.get(obj.material) ?? [];
        group.push(obj);
        rigid.set(obj.material, group);
      }
    });
  }
  for (const [material, group] of rigid) {
    if (group.length < 2) continue;
    const geometry = combine(group);
    root.add(new T.Mesh(geometry, material));
    for (const item of group) {
      item.removeFromParent();
    }
  }
  const rotation = new T.Matrix4(),
    transform = new T.Matrix4();
  for (const [geometry, group] of repeats) {
    if (group.length < 2 || group.some((m) => m.material !== group[0].material))
      continue;
    const mesh = new T.InstancedMesh(geometry, group[0].material, group.length);
    const pivots: (T.Vector3 | null)[] = [];
    const base = group.map((item, i) => {
      let wheel: T.Object3D = item;
      while (wheel.parent && !wheel.name.startsWith("Wheel")) {
        if (/^(Sport|Trail)/.test(wheel.name)) mesh.name = wheel.name;
        wheel = wheel.parent;
      }
      pivots.push(wheel.name === "WheelSpare" ? null : wheel.position.clone());
      mesh.setMatrixAt(i, item.matrixWorld);
      item.removeFromParent();
      return item.matrixWorld.clone();
    });
    mesh.computeBoundingSphere();
    // All rotations are about the hub, so the union of wheel envelopes is fixed.
    mesh.boundingSphere!.radius += 0.45;
    root.add(mesh);
    instances.push({ mesh, base, pivots });
  }
  let previous = 0;
  return (angle: number) => {
    if (angle === previous) return;
    previous = angle;
    rotation.makeRotationX(angle);
    for (const { mesh, base, pivots } of instances) {
      for (let i = 0; i < base.length; i++) {
        const p = pivots[i];
        if (!p) continue;
        const e = rotation.elements;
        // T(p) R T(-p), in the vehicle frame.
        rotation.setPosition(
          0,
          p.y - e[5] * p.y - e[9] * p.z,
          p.z - e[6] * p.y - e[10] * p.z,
        );
        mesh.setMatrixAt(i, transform.multiplyMatrices(rotation, base[i]));
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

// Flatten only rigid opaque pieces. Front door pivots and transparent
// surfaces remain independent for articulation and depth sorting.
// Convert the quantized positions once, retaining compact normals and AO.
function combine(group: T.Mesh[]) {
  let vertices = 0,
    indices = 0;
  for (const { geometry: g } of group) {
    vertices += g.attributes.position.count;
    indices += g.index!.count;
  }
  const position = new T.BufferAttribute(new Float32Array(vertices * 3), 3);
  const normal = new T.BufferAttribute(new Int16Array(vertices * 3), 3, true);
  const color = new T.BufferAttribute(new Uint8Array(vertices * 4), 4, true);
  const index =
    vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  const v = new T.Vector3(),
    matrix = new T.Matrix3();
  let offset = 0,
    cursor = 0;
  for (const item of group) {
    const g = item.geometry;
    const { position: pos, normal: n, color: c } = g.attributes;
    matrix.getNormalMatrix(item.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(item.matrixWorld);
      position.setXYZ(offset + i, v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyNormalMatrix(matrix);
      normal.setXYZ(offset + i, v.x, v.y, v.z);
      color.setXYZW(offset + i, c.getX(i), c.getY(i), c.getZ(i), 1);
    }
    for (let i = 0; i < g.index!.count; i++)
      index[cursor++] = offset + g.index!.getX(i);
    offset += pos.count;
  }
  const merged = new T.BufferGeometry();
  merged.setAttribute("position", position);
  merged.setAttribute("normal", normal);
  merged.setAttribute("color", color);
  merged.setIndex(new T.BufferAttribute(index, 1));
  merged.computeBoundingSphere();
  return merged;
}
