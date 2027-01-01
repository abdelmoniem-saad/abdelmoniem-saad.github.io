const vertices = [];
const ivory = [224 / 255, 212 / 255, 197 / 255];
const plaster = [224 / 255, 212 / 255, 197 / 255];
const walnut = [0.39, 0.25, 0.16];
const timber = [0.58, 0.42, 0.28];
const teal = [0, 61 / 255, 64 / 255];
const burgundy = [74 / 255, 4 / 255, 4 / 255];
const ink = [0, 37 / 255, 38 / 255];
const brass = [0.54, 0.43, 0.27];

function triangle(points, normal, color, material, destination) {
  for (const point of points) vertices.push(...point, ...normal, ...color, material, destination);
}

function box(center, size, color, material = 0, destination = 0, rotation = 0) {
  const corners = [];
  for (const z of [-1, 1]) for (const y of [-1, 1]) for (const x of [-1, 1]) {
    const px = x * size[0] / 2;
    const pz = z * size[2] / 2;
    corners.push([center[0] + px * Math.cos(rotation) + pz * Math.sin(rotation), center[1] + y * size[1] / 2, center[2] + pz * Math.cos(rotation) - px * Math.sin(rotation)]);
  }
  const faces = [[0, 2, 3, 1, 0, 0, -1], [4, 5, 7, 6, 0, 0, 1], [0, 4, 6, 2, -1, 0, 0], [1, 3, 7, 5, 1, 0, 0], [0, 1, 5, 4, 0, -1, 0], [2, 6, 7, 3, 0, 1, 0]];
  for (const face of faces) {
    const normal = [face[4] * Math.cos(rotation) + face[6] * Math.sin(rotation), face[5], face[6] * Math.cos(rotation) - face[4] * Math.sin(rotation)];
    triangle([corners[face[0]], corners[face[1]], corners[face[2]]], normal, color, material, destination);
    triangle([corners[face[0]], corners[face[2]], corners[face[3]]], normal, color, material, destination);
  }
}

function cylinder(center, radius, height, color, material = 0, destination = 0, topRadius = radius, segments = 48) {
  for (let segment = 0; segment < segments; segment++) {
    const a = segment / segments * Math.PI * 2;
    const b = (segment + 1) / segments * Math.PI * 2;
    const bottomA = [center[0] + Math.cos(a) * radius, center[1] - height / 2, center[2] + Math.sin(a) * radius];
    const bottomB = [center[0] + Math.cos(b) * radius, center[1] - height / 2, center[2] + Math.sin(b) * radius];
    const topA = [center[0] + Math.cos(a) * topRadius, center[1] + height / 2, center[2] + Math.sin(a) * topRadius];
    const topB = [center[0] + Math.cos(b) * topRadius, center[1] + height / 2, center[2] + Math.sin(b) * topRadius];
    const slope = (radius - topRadius) / height;
    const length = Math.hypot(1, slope);
    const normal = [Math.cos((a + b) / 2) / length, slope / length, Math.sin((a + b) / 2) / length];
    triangle([bottomA, bottomB, topB], normal, color, material, destination);
    triangle([bottomA, topB, topA], normal, color, material, destination);
    triangle([[center[0], center[1] + height / 2, center[2]], topA, topB], [0, 1, 0], color, material, destination);
    triangle([[center[0], center[1] - height / 2, center[2]], bottomB, bottomA], [0, -1, 0], color, material, destination);
  }
}

function ellipsoid(center, scale, color, destination = 0, material = 0) {
  for (let row = 0; row < 8; row++) for (let column = 0; column < 16; column++) {
    const points = [];
    for (const [u, v] of [[0, 0], [0, 1], [1, 1], [1, 0]]) {
      const latitude = (row + u) / 8 * Math.PI;
      const longitude = (column + v) / 16 * Math.PI * 2;
      points.push([Math.sin(latitude) * Math.cos(longitude), Math.cos(latitude), Math.sin(latitude) * Math.sin(longitude)]);
    }
    for (const order of [[0, 1, 2], [0, 2, 3]]) for (const index of order) {
      const point = points[index];
      const normal = point.map((value, axis) => value / scale[axis]);
      const length = Math.hypot(...normal);
      vertices.push(...point.map((value, axis) => center[axis] + value * scale[axis]), ...normal.map(value => value / length), ...color, material, destination);
    }
  }
}

const enamel = [0.045, 0.32, 0.32];
const porcelain = [0.96, 0.90, 0.77];
const honey = [0.82, 0.60, 0.33];

cylinder([0, -0.35, 0], 4.82, 0.2, walnut, 1, 0, 4.88, 160);
cylinder([0, -0.238, 0], 4.88, 0.027, honey, 0, 0, 4.88, 160);
cylinder([0, -0.15, 0], 4.88, 0.15, teal, 0, 0, 4.88, 160);
cylinder([0, -0.072, 0], 4.88, 0.026, timber, 1, 0, 4.85, 160);
cylinder([0, -0.055, 0], 4.8, 0.045, [0.73, 0.52, 0.34], 1, 0, 4.8, 160);
box([0, 1.63, -2.9], [7.5, 3.34, 0.18], plaster);
box([-3.75, 1.63, -0.17], [0.18, 3.34, 5.65], [0.22, 0.43, 0.42]);
box([0, 0.39, -2.78], [7.5, 0.86, 0.07], teal);
box([-3.63, 0.39, -0.17], [0.07, 0.86, 5.65], teal);
for (let i = 0; i < 14; i++) {
  box([-3.56 + i * 0.55, 0.44, -2.73], [0.045, 0.73, 0.035], enamel);
  if (i < 11) box([-3.58, 0.44, 2.59 - i * 0.52], [0.035, 0.73, 0.045], enamel);
}
for (const [y, thickness, color] of [[0.035, 0.14, walnut], [0.795, 0.065, enamel], [0.85, 0.05, timber], [3.24, 0.085, walnut], [3.32, 0.082, timber]]) {
  box([0, y, -2.85], [7.59, thickness, 0.32], color, 1);
  box([-3.72, y, -0.17], [0.32, thickness, 5.74], color, 1);
}
box([3.72, 1.59, -2.87], [0.08, 3.33, 0.245], walnut, 1);
box([-3.73, 1.59, 2.64], [0.245, 3.33, 0.08], walnut, 1);

for (let i = 0; i < 64; i++) {
  const start = i * Math.PI / 32;
  const end = (i + 1) * Math.PI / 32;
  const rim = [-3.65, -3.55].flatMap(x => [start, end].map(angle => [x, 2.36 + 0.353 * Math.sin(angle), 1.966 + 0.353 * Math.cos(angle)]));
  const normal = [0, Math.sin(start), Math.cos(start)];
  triangle([rim[0], rim[1], rim[2]], normal, brass, 0, 11);
  triangle([rim[2], rim[1], rim[3]], normal, brass, 0, 11);
  triangle([rim[2], rim[3], [-3.55, 2.36, 1.966]], [1, 0, 0], porcelain, 14, 11);
}

box([-3.64, 2.02, 0.06], [0.09, 2.14, 2.56], walnut, 1);
box([-3.57, 2.02, 0.06], [0.08, 1.98, 2.4], porcelain, 11, 15);
for (const z of [-1.15, -0.34, 0.46, 1.27]) box([-3.50, 2.02, z], [0.13, 2.05, 0.048], ivory, 0, 15);
for (const y of [1.04, 2.37, 3.0]) box([-3.5, y, 0.06], [0.13, 0.045, 2.47], ivory, 0, 15);
box([-3.40, 1.0, 0.62], [0.52, 0.09, 3.86], timber, 1);
box([-3.34, 3.1, 0.06], [0.045, 0.045, 2.95], brass, 0, 15);
for (const side of [-1, 1]) {
  ellipsoid([-3.34, 3.1, 0.06 + side * 1.49], [0.062, 0.062, 0.062], honey, 15);
  for (let row = 0; row < 16; row++) for (let column = 0; column < 64; column++) {
    const fabric = [];
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const t = (column + u) / 64;
      const y = (row + v) / 16;
      fabric.push([-3.34, 1.06 + 2.04 * y, 0.06 + side * (1.41 - 1.406 * t)]);
    }
    triangle([fabric[0], fabric[1], fabric[2]], [1, 0, 0], ivory, 20, 15);
    triangle([fabric[0], fabric[2], fabric[3]], [1, 0, 0], ivory, 20, 15);
  }
}

box([-2.15, 1.33, -2.32], [2.54, 2.66, 0.09], walnut, 1, 2);
for (const x of [-3.42, -0.88]) box([x, 1.38, -2.14], [0.09, 2.76, 0.55], timber, 1, 2);
for (const y of [0.16, 0.94, 1.72, 2.53]) box([-2.15, y, -2.12], [2.65, 0.085, 0.64], timber, 1, 2);
export const featuredBooks = [
  { project: "voice-lesion-triage", cover: "voice-cover.svg", destination: 14, cloth: [180 / 255, 201 / 255, 187 / 255] },
  { project: "slice-discovery", cover: "fairness-cover.svg?v=2", destination: 5, cloth: burgundy },
  { project: "penguin-classification", cover: "penguin-cover.svg", destination: 9, cloth: teal },
  { project: "yahtzee", cover: "yahtzee-cover.svg", destination: 10, cloth: [224 / 255, 198 / 255, 153 / 255] },
  { project: "fairness-in-federated-rag", cover: "routing-cover.svg", destination: 16, cloth: ivory }
];
export const coverBounds = featuredBooks.map((book, i) => [-3.17 + 0.51 * i, 2.86125, 0.462, 0.5775]);
for (const [index, { cloth, destination }] of featuredBooks.entries()) {
  const [x, y, width, height] = coverBounds[index];
  box([x, y, -1.96], [width, height, 0.02], cloth, 2, destination);
  box([x, y, -1.91], [width - 0.024, height - 0.024, 0.08], ivory, 0, destination);
  box([x, y, -1.86], [width, height, 0.02], cloth, 15 + index, destination);
  box([x - width / 2 + 0.01, y, -1.91], [0.02, height, 0.08], cloth, 2, destination);
}
const bookColors = [ivory, teal, burgundy, [0.66, 0.52, 0.39], [0.73, 0.72, 0.62], ink];
let bookEdge = -3.303;
for (let i = 0; i < 13; i++) {
  const height = 0.412 + (i * 5 % 7) * 0.034;
  const width = 0.109 + (i * 3 % 5) * 0.025;
  const x = bookEdge + width / 2;
  const spine = -1.887 + 0.02 * Math.sin(i);
  box([x, 1.77 + height / 2, spine - 0.175], [width, height, 0.35], bookColors[i % 6], 2, 2);
  box([x, 1.772 + height, spine - 0.187], [width - 0.032, 0.004, 0.294], ivory, 0, 2);
  for (const offset of [0.055, height - 0.05, height - 0.12]) {
    box([x, 1.77 + offset, spine + 0.003], [width * 0.78, offset === height - 0.12 ? 0.042 : 0.012, 0.008], i % 6 === 0 ? walnut : honey, 0, 2);
  }
  bookEdge += width + 0.013;
}
for (let i = 0; i < 5; i++) box([-3.1 + i * 0.18, 1.22, -2.07], [0.13, 0.48 - i * 0.025, 0.35], bookColors[(i + 2) % 6], 0, 2);
for (let i = 0; i < 3; i++) box([-1.59, 1.03 + i * 0.07, -2.05], [0.62, 0.055, 0.39], bookColors[i], 0, 2, 0.03 * i);
box([-2.82, 0.45, -2.04], [0.72, 0.48, 0.4], [0.61, 0.60, 0.51], 2, 2);
box([-2.82, 0.48, -1.831], [0.18, 0.065, 0.014], ivory, 0, 2);
cylinder([-1.57, 0.39, -2.05], 0.17, 0.38, ivory, 0, 2, 0.12);
cylinder([-1.57, 0.62, -2.05], 0.09, 0.12, ivory, 0, 2);

box([-1.62, 1.12, 0.13], [2.75, 0.14, 1.28], walnut, 1, 1);
for (const x of [-2.77, -0.47]) for (const z of [-0.37, 0.61]) {
  cylinder([x, 0.53, z], 0.044, 1.06, walnut, 1, 1, 0.078);
  cylinder([x, 0.03, z], 0.046, 0.12, brass, 0, 1);
}
box([-1.62, 0.93, 0.13], [2.45, 0.24, 0.99], walnut, 1, 1);
for (const x of [-2.23, -1.01]) {
  box([x, 0.93, 0.66], [1.18, 0.19, 0.087], timber, 1, 1);
  box([x, 0.94, 0.715], [0.22, 0.028, 0.04], honey, 0, 1);
}
box([-1.62, 1.10, 0.13], [2.76, 0.02, 1.29], timber, 1, 1);
box([-1.61, 1.196, 0.13], [1.45, 0.012, 1.0], [0.15, 0.25, 0.23], 2, 1);
box([-1.64, 1.223, 0.11], [1.06, 0.048, 0.72], [0.55, 0.56, 0.53], 0, 1);
box([-1.64, 1.25, 0.04], [0.92, 0.008, 0.32], ink, 0, 1);
for (let row = 0; row < 4; row++) for (let col = 0; col < 12; col++) {
  box([-2.046 + col * 0.074, 1.26, -0.072 + row * 0.074], [0.063, 0.012, 0.06], [0.2, 0.23, 0.22], 0, 1);
}
box([-1.64, 1.25, 0.329], [0.31, 0.01, 0.17], [0.44, 0.48, 0.46], 0, 1);
box([-1.64, 1.593, -0.24], [1.06, 0.72, 0.046], ink, 0, 1);
box([-1.64, 1.598, -0.212], [0.975, 0.61, 0.012], [0.025, 0.19, 0.20], 3, 1);
cylinder([-0.63, 1.2, 0.29], 0.165, 0.02, timber, 1, 1);
cylinder([-0.63, 1.33, 0.29], 0.105, 0.24, porcelain, 0, 1, 0.12);
cylinder([-0.63, 1.454, 0.29], 0.102, 0.005, [0.19, 0.09, 0.05], 0, 1);
for (const y of [1.27, 1.398]) box([-0.484, y, 0.29], [0.122, 0.027, 0.032], porcelain, 0, 1);
box([-0.43, 1.334, 0.29], [0.03, 0.14, 0.032], porcelain, 0, 1);
box([-2.57, 1.225, 0.34], [0.45, 0.068, 0.56], burgundy, 2, 1, -0.16);
box([-2.57, 1.27, 0.34], [0.40, 0.022, 0.52], ivory, 0, 1, -0.16);
box([-2.56, 1.3, 0.36], [0.028, 0.028, 0.43], teal, 0, 1, -0.36);
cylinder([-2.65, 1.22, -0.28], 0.165, 0.06, brass, 0, 12);
cylinder([-2.65, 1.66, -0.28], 0.021, 0.84, honey, 0, 12);
cylinder([-2.65, 2.07, -0.28], 0.29, 0.24, enamel, 0, 12, 0.10);
cylinder([-2.65, 2.207, -0.28], 0.08, 0.045, honey, 0, 12);
cylinder([-2.65, 1.95, -0.28], 0.299, 0.033, honey, 0, 12);
ellipsoid([-2.65, 1.935, -0.28], [0.228, 0.08, 0.228], [1, 0.9, 0.65], 12, 3);

cylinder([-1.56, 0.59, 1.44], 0.44, 0.08, walnut, 1, 1);
cylinder([-1.56, 0.68, 1.44], 0.456, 0.14, enamel, 2, 1, 0.438);
for (const x of [-1.86, -1.26]) for (const z of [1.15, 1.73]) cylinder([x, 0.28, z], 0.032, 0.62, walnut, 1, 1, 0.05);
for (let i = -10; i <= 10; i++) {
  const a = i * 0.105;
  const x = -1.56 + Math.sin(a) * 0.456;
  const z = 1.44 + Math.cos(a) * 0.456;
  if (i % 2 === 0) cylinder([x, 0.86, z], 0.021, 0.5, walnut, 1, 1);
  box([x, 1.22, z], [0.055, 0.34, 0.09], enamel, 2, 1, a);
  for (const y of [1.06, 1.39]) box([x, y, z], [0.055, 0.045, 0.099], timber, 1, 1, a);
}

cylinder([0.68, -0.005, 1.15], 1.79, 0.052, burgundy, 12, 0, 1.79, 128);
cylinder([1.35, 0.55, 1.03], 0.64, 0.09, walnut, 1, 10);
cylinder([1.35, 0.592, 1.03], 0.645, 0.032, timber, 1, 10);
for (const angle of [0, 2.094, 4.188]) cylinder([1.35 + Math.cos(angle) * 0.37, 0.27, 1.03 + Math.sin(angle) * 0.37], 0.036, 0.5, walnut, 1, 0, 0.061);
box([1.17, 0.65, 1.16], [0.52, 0.07, 0.36], burgundy, 2, 10, 0.21);
box([1.17, 0.69, 1.16], [0.48, 0.035, 0.33], ivory, 0, 10, 0.21);
box([1.17, 0.72, 1.16], [0.52, 0.03, 0.36], teal, 2, 10, 0.21);
for (const [x, z, angle] of [[1.45, 0.79, 0.34], [1.65, 0.95, -0.52]]) {
  box([x, 0.684, z], [0.15, 0.15, 0.15], porcelain, 0, 10, angle);
  for (const offset of [-0.039, 0.039]) {
    cylinder([x + offset, 0.76, z + offset * 0.45], 0.014, 0.004, ink, 0, 10);
    ellipsoid([x + Math.sin(angle) * 0.076, 0.684 + offset, z + Math.cos(angle) * 0.076], [0.014, 0.014, 0.014], burgundy, 10);
  }
}

export const roomFrames = [[0.30, 2.02, 1.12, 1.42], [1.69, 2.25, 1.10, 0.88], [2.91, 1.81, 0.86, 1.18]];
for (const [index, [x, y, width, height]] of roomFrames.entries()) {
  box([x, y, -2.755], [width, height, 0.085], walnut, 1, 6 + index);
  box([x, y, -2.705], [width - 0.09, height - 0.09, 0.02], ivory, 0, 6 + index);
  box([x, y, -2.688], [width - 0.27, height - 0.28, 0.012], ivory, 5 + index, 6 + index);
}
box([1.62, 0.59, -2.25], [3.1, 0.1, 0.63], timber, 1, 3);
for (const x of [0.24, 3.0]) box([x, 0.28, -2.25], [0.07, 0.56, 0.43], walnut, 1, 3);
box([0.95, 0.663, -2.22], [1.09, 0.042, 0.59], burgundy, 2, 4);
for (const x of [0.69, 1.21]) {
  box([x, 0.702, -2.22], [0.496, 0.064, 0.54], ivory, 0, 4);
  box([x, 0.738, -2.23], [0.37, 0.013, 0.37], plaster, 0, 4);
}
box([0.69, 0.747, -2.23], [0.25, 0.012, 0.34], ivory, 8, 4);
box([1.21, 0.747, -2.23], [0.34, 0.012, 0.25], ivory, 9, 4);
cylinder([2.68, 0.83, -2.21], 0.14, 0.4, ivory, 0, 3, 0.09);

for (const [cx, cy, cz, scale] of [[3.88, -0.027, -0.59, 0.93], [-3.36, 1.044, 2.08, 0.35]]) {
  const onSill = cy > 0;
  cylinder([cx, cy + 0.33 * scale, cz], 0.276 * scale, 0.65 * scale, onSill ? porcelain : [0.77, 0.39, 0.245], 0, 0, 0.384 * scale);
  cylinder([cx, cy + 0.625 * scale, cz], 0.40 * scale, 0.103 * scale, onSill ? honey : [0.85, 0.49, 0.32]);
  cylinder([cx, cy + 0.68 * scale, cz], 0.35 * scale, 0.012 * scale, [0.19, 0.11, 0.07]);
  for (let i = 0; i < 19; i++) {
    const angle = i * 2.4;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const height = 0.66 + i * 0.062;
    const spread = 0.8 - i * 0.029;
    const green = onSill
      ? [0.46 + (i % 6) * 0.054, 0.68 + (i % 7) * 0.034, 0.36 + (i % 5) * 0.035]
      : [0.14 + (i % 6) * 0.037, 0.33 + (i % 7) * 0.032, 0.23 + (i % 5) * 0.02];
    let previous;
    for (let j = 0; j <= 12; j++) {
      const t = j / 12;
      const breadth = Math.sin(Math.max(0, (t - 0.25) / 0.75) * Math.PI);
      const radius = spread * t * t;
      const x = cx + dx * radius * scale;
      const y = cy + (0.64 + height * Math.sin(t * 1.97) - spread * t ** 4 * 0.48) * scale;
      const z = cz + dz * radius * scale;
      const strip = [-1, 0, 1].map(side => {
        const w = (0.009 + breadth * 0.14) * scale * side;
        return [x - dz * w, y - Math.abs(w) * 0.48, z + dx * w];
      });
      if (previous) for (const side of [0, 2]) {
        const pitch = 1.97 * height * Math.cos(1.97 * t) - spread * t ** 3 * 1.92;
        const tilt = 0.35 * (side - 1);
        const normal = [-dx * pitch - dz * tilt, 2 * spread * t, -dz * pitch + dx * tilt];
        triangle([previous[1], previous[side], strip[side]], normal, green, 0, 0);
        triangle([previous[1], strip[side], strip[1]], normal, green, 0, 0);
      }
      previous = strip;
    }
  }
}

box([-0.4, 3.08, -2.76], [0.16, 0.22, 0.095], walnut, 1);
box([-0.4, 3.12, -2.43], [0.045, 0.045, 0.70], honey);
cylinder([-0.4, 2.94, -2.105], 0.012, 0.36, ink, 0, 13);
cylinder([-0.4, 2.78, -2.105], 0.064, 0.12, brass, 0, 13);
for (let i = 0; i < 12; i++) {
  const radius = 0.329 * Math.sin((i + 1.8) / 14.6 * Math.PI) ** 0.73;
  cylinder([-0.4, 2.72 - i * 0.045, -2.105], radius, 0.047, [1, 0.84, 0.57], 13, 13, radius - 0.018);
}
cylinder([-0.4, 2.21, -2.105], 0.15, 0.035, brass, 0, 13);

box([0, -0.49, 0], [200, 0.02, 200], ivory, 4);

export const roomVertices = new Float32Array(vertices);
