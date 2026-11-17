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

function ellipsoid(center, scale, color, destination = 0) {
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
      vertices.push(...point.map((value, axis) => center[axis] + value * scale[axis]), ...normal.map(value => value / length), ...color, 0, destination);
    }
  }
}

cylinder([0, -0.27, 0], 4.88, 0.4, ivory, 0, 0, 4.88, 128);
cylinder([0, -0.055, 0], 4.73, 0.045, [0.66, 0.52, 0.37], 1, 0, 4.73, 128);
box([0, 1.65, -2.9], [7.5, 3.3, 0.18], plaster);
box([-3.75, 1.65, -0.17], [0.18, 3.3, 5.65], [0.67, 0.72, 0.66]);
box([0, 0.09, -2.78], [7.5, 0.17, 0.075], ivory);
box([-3.63, 0.09, -0.17], [0.075, 0.17, 5.65], ivory);
box([0, 3.32, -2.9], [7.58, 0.08, 0.25], ivory);
box([-3.75, 3.32, -0.17], [0.25, 0.08, 5.75], ivory);

box([-3.64, 2.02, -0.45], [0.09, 1.9, 2.0], walnut, 1);
box([-3.57, 2.02, -0.45], [0.08, 1.7, 1.8], [0.79, 0.86, 0.82], 3);
box([-3.5, 2.02, -0.45], [0.09, 1.8, 0.055], ivory);
box([-3.5, 2.05, -0.45], [0.09, 0.055, 1.9], ivory);
box([-3.45, 1.07, -0.45], [0.4, 0.08, 2.17], ivory);

box([-2.25, 1.33, -2.32], [2.34, 2.66, 0.09], walnut, 1, 2);
for (const x of [-3.42, -1.08]) box([x, 1.38, -2.14], [0.09, 2.76, 0.55], timber, 1, 2);
for (const y of [0.16, 0.94, 1.72, 2.53]) box([-2.25, y, -2.12], [2.45, 0.085, 0.64], timber, 1, 2);
export const featuredBook = [-1.82, 2.995, 0.68, 0.85];
const [bookX, bookY, bookWidth, bookHeight] = featuredBook;
box([bookX, bookY, -2.13], [bookWidth, bookHeight, 0.035], burgundy, 2, 5);
box([bookX, bookY, -2.07], [bookWidth - 0.025, bookHeight - 0.025, 0.09], ivory, 0, 5);
box([bookX, bookY, -2.01], [bookWidth, bookHeight, 0.035], burgundy, 10, 5);
box([bookX - bookWidth / 2 + 0.01, bookY, -2.07], [0.03, bookHeight, 0.13], burgundy, 2, 5);
const bookColors = [ivory, teal, burgundy, [0.66, 0.52, 0.39], [0.73, 0.72, 0.62], ink];
for (let i = 0; i < 9; i++) {
  const height = 0.43 + (i % 3) * 0.085;
  const x = -3.19 + i * 0.21;
  box([x, 1.77 + height / 2, -2.07], [0.15, height, 0.35], bookColors[i % 6], 0, 2);
  box([x, 1.87, -1.889], [0.09, 0.012, 0.012], ivory, 0, 2);
}
for (let i = 0; i < 5; i++) box([-3.1 + i * 0.18, 1.22, -2.07], [0.13, 0.48 - i * 0.025, 0.35], bookColors[(i + 2) % 6], 0, 2);
for (let i = 0; i < 3; i++) box([-1.59, 1.03 + i * 0.07, -2.05], [0.62, 0.055, 0.39], bookColors[i], 0, 2, 0.03 * i);
box([-2.82, 0.45, -2.04], [0.72, 0.48, 0.4], [0.61, 0.60, 0.51], 2, 2);
box([-2.82, 0.48, -1.831], [0.18, 0.065, 0.014], ivory, 0, 2);
cylinder([-1.57, 0.39, -2.05], 0.17, 0.38, ivory, 0, 2, 0.12);
cylinder([-1.57, 0.62, -2.05], 0.09, 0.12, ivory, 0, 2);

box([-1.62, 1.12, 0.13], [2.75, 0.14, 1.28], walnut, 1, 1);
for (const x of [-2.77, -0.47]) for (const z of [-0.37, 0.61]) box([x, 0.53, z], [0.085, 1.06, 0.085], ink, 0, 1);
box([-1.62, 0.77, -0.38], [2.35, 0.1, 0.06], ink, 0, 1);
box([-1.64, 1.21, 0.10], [0.88, 0.045, 0.62], [0.48, 0.52, 0.51], 0, 1);
box([-1.64, 1.237, 0.05], [0.74, 0.012, 0.30], ink, 0, 1);
box([-1.64, 1.24, 0.28], [0.24, 0.01, 0.12], [0.39, 0.43, 0.42], 0, 1);
box([-1.64, 1.54, -0.185], [0.88, 0.63, 0.045], ink, 0, 1);
box([-1.64, 1.55, -0.158], [0.79, 0.52, 0.01], [0.08, 0.22, 0.21], 3, 1);
for (let i = 0; i < 4; i++) box([-1.78 + (i % 2) * 0.04, 1.69 - i * 0.065, -0.149], [0.32 + (i % 2) * 0.12, 0.014, 0.005], [0.48, 0.72, 0.66], 3, 1);
box([-1.91, 1.43, -0.149], [0.014, 0.04, 0.005], ivory, 3, 1);
cylinder([-0.63, 1.33, 0.29], 0.105, 0.24, ivory, 0, 1, 0.12);
cylinder([-0.63, 1.454, 0.29], 0.092, 0.004, walnut, 0, 1);
box([-2.51, 1.225, 0.34], [0.42, 0.07, 0.54], teal, 0, 1, -0.12);
box([-2.52, 1.27, 0.34], [0.34, 0.018, 0.44], ivory, 0, 1, -0.12);
cylinder([-2.65, 1.22, -0.28], 0.18, 0.06, brass, 0, 1);
box([-2.65, 1.64, -0.28], [0.028, 0.84, 0.028], brass, 0, 1);
cylinder([-2.65, 2.07, -0.28], 0.25, 0.24, teal, 0, 1, 0.11);
cylinder([-2.65, 1.945, -0.28], 0.21, 0.012, [0.94, 0.83, 0.59], 3, 1);

cylinder([-1.56, 0.66, 1.44], 0.46, 0.15, teal, 2, 1);
box([-1.56, 1.03, 1.83], [0.87, 0.65, 0.12], teal, 2, 1);
for (const x of [-1.86, -1.26]) for (const z of [1.15, 1.73]) box([x, 0.29, z], [0.045, 0.58, 0.045], walnut, 1, 1);
box([-1.56, 0.72, 1.87], [0.84, 0.05, 0.05], walnut, 1, 1);

cylinder([0.68, 0.012, 1.15], 1.65, 0.035, [0.69, 0.67, 0.55], 2, 0, 1.65, 96);
cylinder([0.68, 0.034, 1.15], 1.51, 0.008, [0.74, 0.72, 0.61], 2, 0, 1.51, 96);
cylinder([1.35, 0.55, 1.03], 0.64, 0.09, timber, 1);
for (const angle of [0, 2.094, 4.188]) box([1.35 + Math.cos(angle) * 0.37, 0.27, 1.03 + Math.sin(angle) * 0.37], [0.055, 0.54, 0.055], walnut, 1);
box([1.33, 0.63, 1.03], [0.45, 0.07, 0.34], teal, 0, 0, 0.21);
box([1.33, 0.68, 1.03], [0.41, 0.035, 0.31], ivory, 0, 0, 0.21);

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

cylinder([3.15, 0.34, -0.56], 0.28, 0.62, [0.65, 0.53, 0.40], 0, 0, 0.38);
cylinder([3.15, 0.655, -0.56], 0.34, 0.012, [0.16, 0.14, 0.10]);
box([3.15, 1.12, -0.56], [0.026, 1.0, 0.026], walnut);
for (let i = 0; i < 7; i++) {
  const angle = i * 2.4;
  ellipsoid([3.15 + Math.cos(angle) * 0.27, 0.88 + i * 0.13, -0.56 + Math.sin(angle) * 0.25], [0.25, 0.12, 0.17], [0.25 + i * 0.014, 0.39 + i * 0.012, 0.28 + i * 0.008]);
}

box([-0.3, 3.97, -1.05], [0.017, 0.9, 0.017], ink);
cylinder([-0.3, 3.44, -1.05], 0.43, 0.32, [0.71, 0.60, 0.42], 2, 0, 0.24, 64);
cylinder([-0.3, 3.27, -1.05], 0.35, 0.015, [0.96, 0.85, 0.65], 3);

box([0, -0.49, 0], [200, 0.02, 200], ivory, 4);

export const roomVertices = new Float32Array(vertices);
