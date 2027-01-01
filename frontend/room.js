import { roomVertices, roomFrames, featuredBooks, coverBounds } from "./room-geometry.js?v=34";

function multiply(left, right) {
  const result = new Float32Array(16);
  for (let column = 0; column < 4; column++) for (let row = 0; row < 4; row++) {
    for (let index = 0; index < 4; index++) result[column * 4 + row] += left[index * 4 + row] * right[column * 4 + index];
  }
  return result;
}

function cameraMatrix(eye, target, span, aspect, shift = 0) {
  const z = eye.map((value, index) => value - target[index]);
  const length = Math.hypot(...z);
  for (let index = 0; index < 3; index++) z[index] /= length;
  const horizontal = Math.hypot(z[0], z[2]);
  const x = [z[2] / horizontal, 0, -z[0] / horizontal];
  const y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]];
  const view = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -x.reduce((sum, value, index) => sum + value * eye[index], 0), -y.reduce((sum, value, index) => sum + value * eye[index], 0), -z.reduce((sum, value, index) => sum + value * eye[index], 0), 1]);
  return multiply(new Float32Array([2 / span, 0, 0, 0, 0, 2 * aspect / span, 0, 0, 0, 0, -2 / 80, 0, shift, 0, -1, 1]), view);
}

export function mountRoom(canvas, framePhotos) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
  if (!gl) return;
  const program = gl.createProgram();
  const shaders = [[gl.VERTEX_SHADER, `#version 300 es
    in vec3 aPosition;
    in vec3 aNormal;
    in vec3 aColor;
    in float aMaterial;
    in float aDestination;
    uniform mat4 uCamera;
    uniform mat4 uLight;
    uniform float uSwing;
    uniform float uCurtain;
    uniform float uBooks[5];
    uniform highp int uMode;
    out vec3 vPosition;
    out vec3 vNormal;
    out vec3 vColor;
    out vec4 vShadow;
    flat out float vMaterial;
    flat out float vDestination;
    void main() {
      vPosition = aPosition;
      vNormal = aNormal;
      if (aDestination == 13.0) {
        vec2 hook = vec2(-0.4, 3.12);
        mat2 turn = mat2(cos(uSwing), sin(uSwing), -sin(uSwing), cos(uSwing));
        vPosition.xy = hook + turn * (aPosition.xy - hook);
        vNormal.xy = turn * aNormal.xy;
      }
      if (aMaterial == 20.0) {
        float side = sign(aPosition.z - 0.06);
        float t = (1.41 - abs(aPosition.z - 0.06)) / 1.406;
        float height = (aPosition.y - 1.06) / 2.04;
        float gather = smoothstep(0.0, 0.58, abs(height - 0.35));
        float width = mix(0.30 + 0.18 * gather, 1.406, uCurtain);
        float wave = t * 25.1327 + 0.32 * sin(4.0 * height + t * 5.0);
        float depth = mix(0.049, 0.034, uCurtain);
        vPosition.z = 0.06 + side * (1.41 - width * t);
        vPosition.x += depth * cos(wave);
        vPosition.y += 0.014 * sin(wave) * (1.0 - height);
        vNormal = normalize(vec3(1.0, 0.0, -side * sin(wave) * 25.1327 * depth / width));
      }
      vColor = aColor;
      vMaterial = aMaterial;
      vDestination = aDestination;
      vShadow = uLight * vec4(aPosition, 1.0);
      vec3 placed = vPosition;
      bool onTopShelf = aPosition.y > 2.5 && aPosition.z < -1.8;
      if (uMode == 0 && onTopShelf) {
        float lift = aDestination == 14.0 ? uBooks[0] : aDestination == 5.0 ? uBooks[1] : aDestination == 9.0 ? uBooks[2] : aDestination == 10.0 ? uBooks[3] : aDestination == 16.0 ? uBooks[4] : 0.0;
        placed.yz += lift * vec2(0.068, 0.115);
      }
      gl_Position = uCamera * vec4(placed, 1.0);
    }`], [gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    in vec3 vPosition;
    in vec3 vNormal;
    in vec3 vColor;
    in vec4 vShadow;
    flat in float vMaterial;
    flat in float vDestination;
    uniform sampler2D uDepth;
    uniform sampler2D uLaptop;
    uniform sampler2D uBookCovers[5];
    uniform vec4 uBookBounds[5];
    uniform sampler2D uPhotos[3];
    uniform vec4 uFrames[3];
    uniform vec3 uPhotoRatios;
    uniform highp int uMode;
    uniform float uHover;
    uniform vec4 uHands;
    uniform vec2 uSun;
    uniform vec2 uLamps;
    uniform float uSwing;
    uniform float uCurtain;
    uniform float uFlight;
    float noise(vec2 point) {
      vec3 p = fract(point.xyx * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }
    float pool(vec2 delta) {
      return exp(-dot(delta, delta));
    }
    out vec4 color;
    void main() {
      if (uMode == 1) { color = vec4(1.0); return; }
      if (uMode == 2) { color = vec4(vDestination / 255.0, 0.0, 0.0, 1.0); return; }
      vec3 normal = normalize(vNormal);
      vec3 p = vPosition;
      float grain = noise(gl_FragCoord.xy) - 0.5;
      if (vMaterial == 4.0) {
        float base = length(p.xz) - 4.82;
        float contact = 1.0 - smoothstep(-0.08, 0.29, base);
        float shadow = 1.0 - smoothstep(-0.26, 0.53, length(p.xz - vec2(0.1, -0.04)) - 4.62);
        float opacity = contact * 0.17 + shadow * 0.28;
        color = vec4(vec3(0.18, 0.09, 0.042) * opacity, opacity);
        return;
      }
      float day = smoothstep(-0.22, 0.27, uSun.y);
      float highSun = smoothstep(0.02, 0.85, uSun.y);
      float twilight = 1.0 - smoothstep(0.01, 0.47, abs(uSun.y));
      if (vMaterial == 11.0) {
        vec2 pane = vec2(0.06 - p.z, p.y - 1.03);
        float sun = length(pane - vec2(0.79 * uSun.x, 0.95 + 1.1 * uSun.y));
        vec2 moon = pane - vec2(-0.225 * uSun.x, 1.48 - 0.06 * uSun.y);
        float altitude = smoothstep(0.55, 1.85, pane.y);
        vec3 blue = mix(vec3(0.91, 0.89, 0.73), vec3(0.37, 0.71, 0.78), altitude);
        vec3 dusk = mix(vec3(1.0, 0.60, 0.32), vec3(0.49, 0.41, 0.55), altitude);
        vec3 night = mix(vec3(0.19, 0.34, 0.40), vec3(0.028, 0.095, 0.17), altitude);
        vec2 cell = pane * 8.0;
        float star = noise(floor(cell));
        night += 0.78 * step(0.90, star) * (1.0 - smoothstep(0.035, 0.125, length(fract(cell) - vec2(star * 0.5, fract(star * 7.0)))));
        night += vec3(0.18, 0.23, 0.27) * exp(-length(moon) * 4.0);
        float crescent = (1.0 - smoothstep(0.119, 0.134, length(moon))) * smoothstep(0.099, 0.113, length(moon - vec2(0.06, 0.042)));
        night = mix(night, vec3(1.0, 0.94, 0.75), crescent);
        vec3 sky = mix(night, blue, day);
        sky = mix(sky, dusk, twilight * 0.90);
        sky += vec3(0.46, 0.34, 0.16) * exp(-sun * 2.4) * day;
        sky = mix(sky, vec3(1.0, 0.99, 0.8), day * (1.0 - smoothstep(0.143, 0.16, sun)));
        if (uFlight > 0.0 && uFlight < 1.0) {
          if (day > 0.4) {
            for (int i = 0; i < 3; i++) {
              float n = float(i);
              vec2 bird = pane - vec2(3.0 * uFlight - 1.36 - n * 0.16, 1.34 + sin(uFlight * 4.0 + n) * 0.09 + n * 0.075);
              float wing = abs(bird.x);
              float rise = wing * (0.4 + 0.64 * sin(44.0 * uFlight + n * 1.7)) - wing * wing * 5.0;
              sky = mix(sky, vec3(0.12, 0.17, 0.16), (1.0 - smoothstep(0.004, 0.017, abs(bird.y - rise))) * (1.0 - smoothstep(0.044, 0.066, wing)));
            }
          } else {
            vec2 starPath = pane - vec2(3.5 * uFlight - 1.45, 1.96 - 1.14 * uFlight);
            float streak = exp(-abs(starPath.y + 0.326 * starPath.x) * 120.0);
            sky += vec3(0.86, 0.83, 0.66) * streak * smoothstep(-0.44, 0.0, starPath.x) * (1.0 - smoothstep(0.0, 0.019, starPath.x));
          }
        }
        for (int i = 0; i < 3; i++) {
          float layer = float(i);
          float column = floor((pane.x - layer) * (9.5 - 2.8 * layer));
          float roof = 0.68 - layer * 0.21 + noise(vec2(column, layer)) * 0.25;
          if (i == 1) {
            float tower = abs(pane.x - 0.21);
            if (tower < 0.046) roof = 0.974;
            if (tower < 0.03) roof = 1.10;
            if (tower < 0.056 && pane.y < 1.0) roof = 1.0;
            if (tower < 0.034) roof = 1.27 - tower * 5.3;
            roof = max(roof, 0.59 + sqrt(max(0.0, 0.031 - pow(abs(pane.x + 0.027), 2.0))));
          }
          vec3 haze = mix(vec3(0.87, 0.69, 0.51), vec3(0.38, 0.47, 0.46), layer * 0.46);
          haze += vec3(-0.13, 0.08, 0.19) * highSun;
          vec3 building = mix(vec3(0.112, 0.196, 0.254) - layer * 0.042, haze, day);
          vec2 windows = pane * vec2(14.0, 11.0) + 4.3 * layer;
          float lighted = step(0.76, noise(floor(windows))) * (1.0 - day);
          lighted *= 1.0 - smoothstep(0.12, 0.34, length((fract(windows) - 0.5) * vec2(1.18, 1.0)));
          building += vec3(0.94, 0.59, 0.22) * lighted * smoothstep(0.02, 0.11, roof - pane.y);
          sky = mix(sky, building, 1.0 - smoothstep(roof - 0.009, roof + 0.009, pane.y));
        }
        color = vec4(sky + vec3(0.18, 0.13, 0.055) * day * exp(-sun * 1.6) + grain * 0.019, 1.0);
        return;
      }
      if (vMaterial == 13.0) {
        float glow = 1.0 - smoothstep(0.0, 0.39, abs(p.y - 2.44));
        vec3 paper = mix(vec3(0.31, 0.36, 0.41), vec3(0.82, 0.77, 0.65), day) * (0.94 + normal.y * 0.15 - normal.x * 0.08);
        vec3 bulb = vColor * (0.88 + normal.x * 0.06) + vec3(0.37, 0.19, 0.09) * glow;
        color = vec4(mix(paper, bulb, uLamps.y) + grain * 0.047 + (uHover == 13.0 ? 0.096 : 0.0), 1.0);
        return;
      }
      if (vMaterial == 20.0) {
        float border = abs(p.y - 1.209);
        float pleat = 0.84 + normal.z * 0.14 + normal.x * 0.13;
        float weave = grain * 0.066 + sin(p.y * 300.0) * 0.012;
        vec3 cloth = mix(vec3(0.41, 0.40, 0.37), vec3(0.94, 0.82, 0.64), day);
        cloth += (uLamps.x + uLamps.y) * vec3(0.1, 0.066, 0.03) * (1.0 - day);
        if (border < 0.027 || abs(border - 0.061) < 0.009 || p.y > 3.045) cloth *= vec3(0.37, 0.54, 0.49);
        color = vec4(cloth * pleat + weave + (uHover == 15.0 ? 0.055 : 0.0), 1.0);
        return;
      }
      vec3 light = normalize(vec3(-4.0, 8.0, 5.0));
      vec3 shadowPosition = vShadow.xyz * 0.5 + 0.5;
      float shade = 0.0;
      float bias = max(0.00037, 0.00115 * (1.0 - dot(normal, light)));
      if (all(greaterThan(shadowPosition, vec3(0.0))) && all(lessThan(shadowPosition, vec3(1.0)))) {
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          float depth = texture(uDepth, shadowPosition.xy + vec2(x, y) * 1.6 / 2048.0).r;
          shade += shadowPosition.z - bias > depth ? 0.11111 : 0.0;
        }
      }
      vec3 pigment = vColor;
      if (vMaterial == 3.0 && vDestination == 1.0 && normal.z > 0.5) {
        vec2 uv = (p.xy - vec2(-1.64, 1.598)) / vec2(0.975, 0.61) + 0.5;
        pigment = texture(uLaptop, uv).rgb + grain * 0.016;
      }
      bool albumPrint = vMaterial > 7.5;
      bool cover = vMaterial >= 15.0 && vMaterial <= 19.0 && normal.z > 0.5;
      if (cover) {
        int book = int(vMaterial) - 15;
        vec4 bounds = uBookBounds[book];
        vec2 uv = (vPosition.xy - bounds.xy) / bounds.zw + 0.5;
        if (book == 0) pigment = texture(uBookCovers[0], uv).rgb;
        else if (book == 1) pigment = texture(uBookCovers[1], uv).rgb;
        else if (book == 2) pigment = texture(uBookCovers[2], uv).rgb;
        else if (book == 3) pigment = texture(uBookCovers[3], uv).rgb;
        else pigment = texture(uBookCovers[4], uv).rgb;
      } else if (vMaterial > 4.5 && vMaterial < 9.5 && (albumPrint ? normal.y : normal.z) > 0.5) {
        int index = int(vMaterial) - (albumPrint ? 8 : 5);
        vec4 frame = uFrames[index];
        vec2 surface = vPosition.xy;
        if (albumPrint) {
          frame = index == 0 ? vec4(0.69, 2.23, 0.25, 0.34) : vec4(1.21, 2.23, 0.34, 0.25);
          surface = vec2(vPosition.x, -vPosition.z);
        }
        vec2 uv = (surface - frame.xy) / frame.zw;
        float aspect = frame.z / frame.w;
        float ratio = uPhotoRatios[index];
        if (ratio > aspect) uv.y *= ratio / aspect;
        else uv.x *= aspect / ratio;
        uv += 0.5;
        if (all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)))) {
          if (index == 0) pigment = texture(uPhotos[0], uv).rgb;
          else if (index == 1) pigment = texture(uPhotos[1], uv).rgb;
          else pigment = texture(uPhotos[2], uv).rgb;
        }
      }
      if (vMaterial == 14.0) {
        vec2 dial = vec2(1.966 - p.z, p.y - 2.36);
        float radius = length(dial);
        float tick = abs(fract(atan(dial.x, dial.y) * 1.90986 + 0.5) - 0.5);
        if (radius > 0.298) pigment = vec3(0.71, 0.5, 0.25);
        if (radius > 0.327 || (radius > 0.246 && radius < 0.287 && tick < 0.072)) pigment = vec3(0.07, 0.21, 0.2);
        vec2 hour = uHands.xy;
        vec2 minute = uHands.zw;
        if (length(dial - hour * clamp(dot(dial, hour), 0.0, 0.146)) < 0.017 ||
            length(dial - minute * clamp(dot(dial, minute), 0.0, 0.22)) < 0.013 ||
            radius < 0.032) pigment = vec3(0.11, 0.14, 0.12);
      }
      if (vMaterial == 1.0) {
        float board = floor(p.x * 2.52);
        float line = p.x * 74.0 + 2.7 * sin(3.0 * p.z + board) + 0.63 * sin(7.0 * p.z - board);
        if (abs(normal.y) < 0.5) line = p.y * 143.0 + sin(13.0 * p.x + p.z * 9.0);
        pigment += (sin(line) + 0.83 * sin(2.37 * line)) * 0.012;
        if (p.y < 0.0 && normal.y > 0.5) {
          vec2 boards = vec2(p.x * 2.52, p.z * 0.55 + board * 0.37);
          float tint = noise(floor(boards));
          vec2 seams = abs(fract(boards) - 0.5);
          float groove = max(smoothstep(0.477, 0.499, seams.x), smoothstep(0.488, 0.5, seams.y));
          pigment *= 0.86 + tint * 0.24 - groove * 0.22;
        }
      }
      if (vMaterial == 12.0 && normal.y > 0.5) {
        vec2 rug = p.xz - vec2(0.68, 1.15);
        float r = length(rug);
        float angle = atan(rug.y, rug.x);
        float wave = abs(fract(angle * 5.72958) - 0.5);
        float diamond = abs(r - 1.487) + wave * 0.285;
        vec3 cotton = vec3(0.9, 0.73, 0.51);
        vec3 dye = vec3(0.372, 0.088, 0.071);
        pigment = dye;
        if (r > 1.741 || abs(r - 1.671) < 0.015 || abs(r - 1.296) < 0.02 || abs(r - 1.218) < 0.014) pigment = cotton;
        if (abs(r - 1.487) < 0.136) pigment = vec3(0.046, 0.245, 0.24);
        if ((diamond < 0.113 && diamond > 0.074) || diamond < 0.029) pigment = cotton;
        if (abs(r - 1.066) + wave * 0.18 < 0.084) pigment *= 1.3;
        pigment += grain * 0.082 + sin(r * 267.0) * 0.022;
      }
      float diffuse = max(dot(normal, light), 0.0);
      float corner = max(0.0, min(p.x + 3.66, p.z + 2.81));
      if (normal.x > 0.9) corner = p.z + 2.81;
      if (normal.z > 0.9) corner = p.x + 3.66;
      float occlusion = 1.0 - 0.23 * exp(-max(corner, 0.0) * 2.7);
      if (p.y < 0.05 && normal.y > 0.9) {
        occlusion *= 1.0 - 0.38 * pool((p.xz - vec2(-1.61, 0.14)) / vec2(1.48, 0.86));
        occlusion *= 1.0 - 0.47 * pool((p.xz - vec2(-1.56, 1.44)) / 0.53);
        occlusion *= 1.0 - 0.5 * pool((p.xz - vec2(1.35, 1.03)) / 0.54);
        occlusion *= 1.0 - 0.65 * pool((p.xz - vec2(3.88, -0.59)) / 0.38);
        occlusion *= 1.0 - 0.61 * pool((p.xz - vec2(-2.15, -2.14)) / vec2(1.42, 0.55));
        occlusion *= 1.0 - 0.43 * pool((p.xz - vec2(1.62, -2.25)) / vec2(1.79, 0.52));
      } else if (normal.y < 0.8) {
        occlusion *= 0.77 + 0.23 * smoothstep(0.0, 0.68, abs(p.y));
      }
      vec3 sky = mix(vec3(0.43, 0.46, 0.49), vec3(0.68, 0.69, 0.7), normal.y * 0.5 + 0.5);
      vec3 ambient = sky + vec3(0.13, 0.085, 0.055) * max(normal.z, 0.0);
      vec3 nightFill = vec3(0.26, 0.35, 0.45) + 0.055 * normal.y;
      vec3 key = mix(vec3(0.16, 0.23, 0.32), vec3(0.48, 0.42, 0.35), day);
      vec3 lit = pigment * (mix(nightFill, ambient, day) + key * diffuse * (1.0 - shade * 0.84));
      lit *= 1.0 - uCurtain * (0.12 + 0.22 * day);
      float distanceToWindow = max(0.0, p.x + 3.5);
      float elevation = 0.33 + 0.39 * abs(uSun.y);
      float azimuth = 0.19 + 0.42 * uSun.x * (day * 2.0 - 1.0);
      vec2 projection = vec2(p.z - 0.06 - azimuth * distanceToWindow, p.y + elevation * distanceToWindow);
      float softness = 0.018 + distanceToWindow * 0.014;
      float opening = 1.08 * (1.0 - uCurtain);
      float ray = (1.0 - smoothstep(opening - softness, opening + softness, abs(projection.x))) * (1.0 - uCurtain * uCurtain);
      ray *= 1.0 - smoothstep(0.826 - softness, 0.826 + softness, abs(projection.y - 1.867));
      ray *= smoothstep(0.006, 0.041 + softness, abs(abs(projection.x) - 0.4));
      ray *= smoothstep(0.005, 0.04 + softness, abs(projection.y - 2.37));
      ray *= max(0.0, dot(normal, normalize(vec3(-1.0, elevation, -azimuth)))) * (1.0 - shade * 0.69);
      float spill = pool(vec2(distanceToWindow * 0.66, (p.z - 0.06) * 0.68)) * exp(-abs(p.y - 2.0) * 0.8);
      vec3 sunlight = mix(vec3(1.0, 0.58, 0.27), vec3(1.0, 0.89, 0.68), highSun);
      vec3 windowLight = mix(vec3(0.14, 0.32, 0.51), sunlight, day);
      lit += (pigment + 0.19) * windowLight * (ray * (0.46 + 0.52 * day - twilight * 0.34) + 0.61 * spill * (1.0 - 0.84 * uCurtain));
      vec3 pendantDelta = p - vec3(-0.4 + 0.67 * sin(uSwing), 2.45, -2.105);
      float pendant = uLamps.y / (1.0 + dot(pendantDelta, pendantDelta) * 1.8);
      vec3 lampDelta = p - vec3(-2.65, 1.91, -0.28);
      float cone = 1.0 - smoothstep(0.15, 1.0, length(lampDelta.xz) + 0.38 * lampDelta.y);
      float lamp = uLamps.x * cone * (1.0 - smoothstep(1.88, 2.12, p.y)) * smoothstep(0.23, 1.12, p.y);
      float deskGlow = uLamps.x / (1.0 + dot(lampDelta, lampDelta) * 3.2);
      vec3 warmth = vec3(1.0, 0.64, 0.31);
      lit += (pigment + 0.19) * warmth * ((1.43 - 0.71 * day) * pendant + 0.72 * lamp + 0.25 * deskGlow);
      float bounce = pool((p.xz - vec2(1.0, 0.5)) * 0.45) * max(0.0, 1.0 - p.y * 0.56);
      lit += (pigment + 0.07) * warmth * bounce * (0.32 * uLamps.y + 0.14 * uLamps.x) * (1.0 - day);
      float screen = pool((p.xz - vec2(-1.63, 0.02)) / vec2(0.66, 0.44)) * pool(vec2(p.y - 1.4, 0.0) * 3.2);
      lit += vec3(0.016, 0.11, 0.12) * screen * (1.0 - day);
      lit *= occlusion;
      lit += grain * (vMaterial == 2.0 ? 0.062 : 0.024);
      if (vMaterial == 3.0) lit = mix(lit, pigment, vDestination == 12.0 ? uLamps.x : 1.0);
      if (vMaterial == 14.0) lit = mix(lit, pigment, 0.29);
      if (cover || (vMaterial >= 5.0 && vMaterial <= 9.0)) lit = mix(lit, pigment, 0.44 + day * 0.2);
      if (uHover > 0.5 && abs(vDestination - uHover) < 0.1) lit = lit * 1.09 + vec3(0.036, 0.028, 0.015);
      color = vec4(lit, 1.0);
    }`]];
  for (const [type, source] of shaders) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return;
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, roomVertices, gl.STATIC_DRAW);
  for (const [name, size, offset] of [["aPosition", 3, 0], ["aNormal", 3, 3], ["aColor", 3, 6], ["aMaterial", 1, 9], ["aDestination", 1, 10]]) {
    const attribute = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, size, gl.FLOAT, false, 44, offset * 4);
  }
  const uniforms = Object.fromEntries(["uCamera", "uLight", "uMode", "uDepth", "uHover", "uHands", "uSun", "uLamps", "uSwing", "uCurtain", "uFlight", "uBooks", "uPhotos[0]", "uFrames[0]", "uPhotoRatios"].map(name => [name, gl.getUniformLocation(program, name)]));
  const photoTextures = roomFrames.map((frame, index) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1 + index);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([224, 212, 197, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  });
  gl.uniform1iv(uniforms["uPhotos[0]"], [1, 2, 3]);
  gl.uniform4fv(uniforms["uFrames[0]"], roomFrames.flatMap(([x, y, width, height]) => [x, y, width - 0.27, height - 0.28]));
  gl.uniform3fv(uniforms.uPhotoRatios, [1, 1, 1]);
  gl.uniform1iv(gl.getUniformLocation(program, "uBookCovers[0]"), [4, 5, 6, 7, 8]);
  gl.uniform4fv(gl.getUniformLocation(program, "uBookBounds[0]"), coverBounds.flat());
  gl.activeTexture(gl.TEXTURE0);
  gl.enable(gl.DEPTH_TEST);
  const depthTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, depthTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 2048, 2048, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const shadowBuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTexture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return;
  const lightMatrix = cameraMatrix([-4, 8, 5], [0, 0, 0], 15, 1);
  gl.uniformMatrix4fv(uniforms.uCamera, false, lightMatrix);
  gl.uniformMatrix4fv(uniforms.uLight, false, lightMatrix);
  gl.uniform1i(uniforms.uMode, 1);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.viewport(0, 0, 2048, 2048);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, roomVertices.length / 11);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const mapWidth = 896;
  const mapHeight = 640;
  let objectMap;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const panel = document.querySelector(".focus-panel");
  const links = [null, ...[".object-laptop", ".object-projects", ".object-gallery", ".object-album"].map(selector => document.querySelector(selector)), null, ...document.querySelectorAll(".wall-print")];
  const positions = {
    room: [0, 1.433, 0, 10.46, Math.atan2(9, 11), 5 / Math.hypot(9, 11), 0, 0],
    ask: [-1.75, 1.48, -0.04, 2.53, 0.35, 0.39, 1, 1.95],
    projects: [-2.08, 1.97, -2.06, 3.48, 0.38, 0.21, 1, 3.38],
    exchange: [1.55, 1.66, -2.39, 4.29, 0.085, 0.32, 1, 2.76],
    "#/exchange/album": [0.95, 0.73, -2.22, 2.07, 0.26, 1.12, 1, 1.3],
    built: [-1.65, 1.32, 0.15, 4.55, 0.64, 0.55, 1, 2.76]
  };
  let covered = 0;
  let current = positions.room;
  let from = current;
  let target = positions.room;
  let start = -680;
  let frame = 0;
  let hover = 0;
  let width = 0;
  let height = 0;
  let lost = false;
  const clock = document.querySelector(".wall-clock");
  const clockHint = clock.querySelector("span");
  const cairo = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const scenes = [[405, "morning"], [720, "noon"], [1050, "sunset"], [1320, "night"]];
  let nextScene;
  let previews = 0;
  let minuteTimer;
  let minutes = 0;
  let targetMinutes = 0;
  let previousMinutes = 0;
  let changeStarted = -920;
  const lights = [".desk-light", ".pendant-light"].map(selector => ({
    button: document.querySelector(selector), level: 1, from: 1, to: 1, started: -2000
  }));
  const curtains = document.querySelector(".curtains");
  const lifts = new Float32Array(featuredBooks.length);
  let bookChanged = -300;
  let previousLifts = lifts.slice();
  let curtain = 0;
  let previousCurtain = 0;
  let closing = false;
  let pulled = -1000;
  let flightStarted = -5000;
  links[15] = curtains;
  curtains.addEventListener("click", () => {
    previousCurtain = curtain;
    closing = !closing;
    pulled = performance.now();
    flightStarted = closing || motion.matches ? -5000 : pulled + 570;
    const action = closing ? "Open curtains" : "Close curtains";
    curtains.setAttribute("aria-label", action);
    curtains.querySelector("span").textContent = action;
    if (!frame) frame = requestAnimationFrame(draw);
  });
  links[11] = clock;
  for (const [index, light] of lights.entries()) {
    links[12 + index] = light.button;
    light.button.addEventListener("click", () => {
      light.from = light.level;
      light.to = 1 - light.to;
      light.started = performance.now();
      light.button.setAttribute("aria-pressed", String(light.to === 1));
      if (!frame) frame = requestAnimationFrame(draw);
    });
  }

  function setTime(value, animate) {
    clearTimeout(minuteTimer);
    previousMinutes = minutes;
    if (previousMinutes - value > 720) previousMinutes -= 1440;
    if (value - previousMinutes > 720) previousMinutes += 1440;
    changeStarted = animate ? performance.now() : -920;
    targetMinutes = value;
    nextScene = scenes.find(([minute]) => minute > value) || scenes[0];
    const shown = String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
    const action = previews === scenes.length ? "Back to Cairo time" : "Show " + nextScene[1];
    clockHint.textContent = (previews ? "" : "Cairo ") + shown + ". " + action;
    clock.setAttribute("aria-label", "Wall clock. " + clockHint.textContent);
    if (!previews && !document.hidden && !lost && canvas.offsetWidth) minuteTimer = setTimeout(syncClock, 60000 - Date.now() % 60000);
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function syncClock(animate = false) {
    const [hours, minute] = cairo.format(new Date()).split(":").map(Number);
    previews = 0;
    setTime(hours * 60 + minute, animate);
  }

  clock.addEventListener("click", () => {
    if (!closing && !motion.matches) flightStarted = performance.now() + 850;
    if (previews === scenes.length) return syncClock(true);
    previews++;
    setTime(nextScene[0], true);
  });
  clock.addEventListener("keydown", event => {
    if (event.key === "Escape" && previews) syncClock(true);
  });
  syncClock();

  function draw(time = performance.now()) {
    frame = 0;
    if (lost || document.hidden) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const ratio = Math.min(2, Math.max(devicePixelRatio, 1, 850 / bounds.width));
    const nextWidth = Math.round(bounds.width * ratio);
    const nextHeight = Math.round(bounds.height * ratio);
    if (width !== nextWidth || height !== nextHeight) {
      canvas.width = width = nextWidth;
      canvas.height = height = nextHeight;
    }
    const progress = motion.matches ? 1 : Math.min(1, Math.max(0, time - start) / 680);
    const ease = progress * progress * (3 - 2 * progress);
    current = progress === 1 ? target : from.map((value, index) => value + (target[index] - value) * ease);
    const daylight = motion.matches ? 1 : Math.min(1, Math.max(0, time - changeStarted) / 920);
    minutes = previousMinutes + (targetMinutes - previousMinutes) * daylight * daylight * (3 - 2 * daylight);
    const hour = minutes * Math.PI / 360;
    const minute = minutes * Math.PI / 30;
    const sun = (minutes - 360) * Math.PI / 720;
    gl.uniform4f(uniforms.uHands, Math.sin(hour), Math.cos(hour), Math.sin(minute), Math.cos(minute));
    gl.uniform2f(uniforms.uSun, Math.cos(sun), Math.sin(sun));
    let moving = progress < 1 || daylight < 1;
    const slide = motion.matches ? 1 : Math.min(1, Math.max(0, time - pulled) / 780);
    curtain = previousCurtain + (Number(closing) - previousCurtain) * slide * slide * (3 - 2 * slide);
    gl.uniform1f(uniforms.uCurtain, curtain);
    const flight = motion.matches || target !== positions.room ? 1 : Math.min(1, Math.max(0, time - flightStarted) / 2450);
    gl.uniform1f(uniforms.uFlight, flight);
    const lift = motion.matches ? 1 : Math.min(1, Math.max(0, time - bookChanged) / 210);
    for (let i = 0; i < lifts.length; i++) {
      const raised = !motion.matches && hover === featuredBooks[i].destination ? 1 : 0;
      lifts[i] = previousLifts[i] + (raised - previousLifts[i]) * lift * (2 - lift);
    }
    gl.uniform1fv(uniforms.uBooks, lifts);
    moving ||= lift < 1 || slide < 1 || flight < 1;
    for (const light of lights) {
      const fade = motion.matches ? 1 : Math.min(1, Math.max(0, time - light.started) / 240);
      light.level = light.from + (light.to - light.from) * fade * (2 - fade);
      if (fade < 1) moving = true;
    }
    const elapsed = Math.max(0, time - lights[1].started) / 1000;
    const swinging = !motion.matches && elapsed < 1.8;
    gl.uniform1f(uniforms.uSwing, swinging ? 0.16 * Math.sin(6.98 * elapsed) * Math.exp(-2.15 * elapsed) : 0);
    gl.uniform2f(uniforms.uLamps, lights[0].level, lights[1].level);
    if (!panel.hidden) covered = panel.offsetWidth / bounds.width;
    const [x, y, z, span, yaw, rise, focus, minimumHeight] = current;
    const shift = -focus * Math.min(covered, 0.7);
    const eye = [x + 14 * Math.sin(yaw), y + 14 * rise, z + 14 * Math.cos(yaw)];
    const aspect = width / height;
    const matrix = cameraMatrix(eye, [x, y, z], Math.max(span / (1 + shift), minimumHeight * aspect), aspect, shift);
    gl.clearColor(0, 0, 0, 0);
    gl.viewport(0, 0, width, height);
    gl.uniformMatrix4fv(uniforms.uCamera, false, matrix);
    gl.uniform1i(uniforms.uMode, 0);
    gl.uniform1f(uniforms.uHover, hover);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, depthTexture);
    gl.uniform1i(uniforms.uDepth, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, roomVertices.length / 11);
    canvas.parentElement.classList.add("room-rendered");
    if (moving || swinging) frame = requestAnimationFrame(draw);
  }

  function highlight(id) {
    if (hover === id) return;
    if (featuredBooks.some(book => book.destination === id || book.destination === hover)) {
      previousLifts = lifts.slice();
      bookChanged = performance.now();
    }
    links[hover]?.classList.remove("pointed");
    hover = id;
    links[hover]?.classList.add("pointed");
    canvas.dataset.interactive = String(id > 0);
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function focusRoom() {
    const next = positions[location.hash] || positions[document.body.dataset.focus] || positions.room;
    if (target !== next || motion.matches) {
      if (target === positions.ask) paintScreen();
      start = performance.now();
      from = current;
      target = next;
    }
    highlight(0);
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function pick(event) {
    if (lost || target !== positions.room || current !== target || !width || !height) return 0;
    const bounds = canvas.getBoundingClientRect();
    if (!objectMap) {
      const buffer = gl.createFramebuffer();
      const ids = gl.createRenderbuffer();
      const depth = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.bindRenderbuffer(gl.RENDERBUFFER, ids);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, mapWidth, mapHeight);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ids);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, mapWidth, mapHeight);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      gl.viewport(0, 0, mapWidth, mapHeight);
      gl.uniform1i(uniforms.uMode, 2);
      gl.uniform1f(uniforms.uSwing, 0);
      gl.uniform1f(uniforms.uCurtain, 0);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, roomVertices.length / 11);
      const pixels = new Uint8Array(mapWidth * mapHeight * 4);
      gl.readPixels(0, 0, mapWidth, mapHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      objectMap = new Uint8Array(mapWidth * mapHeight);
      for (let i = 0; i < objectMap.length; i++) objectMap[i] = pixels[i * 4];
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(buffer);
      gl.deleteRenderbuffer(ids);
      gl.deleteRenderbuffer(depth);
      gl.viewport(0, 0, width, height);
      gl.uniform1i(uniforms.uMode, 0);
    }
    const x = Math.floor((event.clientX - bounds.left) / bounds.width * mapWidth);
    const y = mapHeight - 1 - Math.floor((event.clientY - bounds.top) / bounds.height * mapHeight);
    const id = objectMap[y * mapWidth + x];
    return links[id] && !links[id].hidden ? id : 0;
  }

  const screenTexture = gl.createTexture();
  const display = document.createElement("canvas");
  display.width = 512;
  display.height = 320;
  const ink = display.getContext("2d");
  const plates = new Image();
  gl.uniform1i(gl.getUniformLocation(program, "uLaptop"), 9);
  gl.activeTexture(gl.TEXTURE9);
  gl.bindTexture(gl.TEXTURE_2D, screenTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  let screenTopic;
  function paintScreen(topic = "") {
    if (lost || screenTopic === topic) return;
    screenTopic = topic;
    const plate = ["Yahtzee", "Penguins", "This site"].indexOf(topic);
    ink.fillStyle = "#003d40";
    ink.fillRect(0, 0, 512, 320);
    ink.strokeStyle = "#9ec8af";
    ink.lineWidth = 1.6;
    for (let i = 0; i < 14; i++) {
      ink.globalAlpha = .68 - i * .035;
      ink.beginPath();
      ink.moveTo(0, 226 + i * 8);
      ink.bezierCurveTo(140, 176 + i * 6, 264, 402 - i * 6, 512, 136 + i * 11);
      ink.stroke();
    }
    ink.globalAlpha = 1;
    ink.fillStyle = "#f2e9dc";
    ink.textAlign = "center";
    ink.font = plate < 0 ? "116px Georgia, serif" : "62px Georgia, serif";
    if (plate < 0) {
      ink.fillText("Ask", 249, 181);
      ink.fillStyle = "#e2ad64";
      ink.fillRect(260 + ink.measureText("Ask").width / 2, 98, 5, 90);
    } else {
      if (plates.naturalWidth) ink.drawImage(plates, 64 * plate, 0, 64, 64, 196, 30, 120, 120);
      ink.fillText(topic, 256, 216);
    }
    gl.activeTexture(gl.TEXTURE9);
    gl.bindTexture(gl.TEXTURE_2D, screenTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, display);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    if (!frame) frame = requestAnimationFrame(draw);
  }
  paintScreen();
  plates.addEventListener("load", () => {
    if (screenTopic) {
      const topic = screenTopic;
      screenTopic = "";
      paintScreen(topic);
    }
  });
  plates.src = "ask-plates.svg";
  const questions = document.querySelector("#suggestions");
  for (const event of ["pointerover", "focusin"]) questions.addEventListener(event, e => {
    if (e.pointerType !== "touch") paintScreen(e.target.dataset.topic);
  });
  for (const event of ["pointerleave", "focusout", "click"]) questions.addEventListener(event, () => paintScreen());
  for (const [index, { project, destination, cloth, cover }] of featuredBooks.entries()) {
    const route = `#/projects/${project}`;
    const [x, y] = coverBounds[index];
    positions[route] = [x, y - 0.15, -1.85, 1.25, 0.18, 0.12, 1, 1.3];
    links[destination] = document.querySelector(`.book-hotspot[href="${route}"]`);
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4 + index);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const fallback = new Uint8Array([...cloth.map(value => Math.round(value * 255)), 255]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, fallback);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const image = new Image();
    image.addEventListener("load", () => {
      if (lost) return;
      gl.activeTexture(gl.TEXTURE4 + index);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.activeTexture(gl.TEXTURE0);
      if (!frame) frame = requestAnimationFrame(draw);
    });
    image.src = cover;
  }
  gl.activeTexture(gl.TEXTURE0);
  links.forEach((link, id) => {
    if (!link) return;
    link.addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse") highlight(id);
    });
    link.addEventListener("focus", () => {
      if (link.matches(":focus-visible")) highlight(id);
    });
    link.addEventListener("blur", () => highlight(0));
    link.addEventListener("pointerleave", () => highlight(0));
  });
  canvas.addEventListener("click", event => links[pick(event)]?.click());
  canvas.addEventListener("pointermove", event => {
    if (event.pointerType === "mouse") highlight(pick(event));
  });
  canvas.addEventListener("pointerleave", () => highlight(0));
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    lost = true;
    clearTimeout(minuteTimer);
    cancelAnimationFrame(frame);
    canvas.parentElement.classList.remove("room-rendered");
    canvas.parentElement.classList.add("room-fallback");
  });
  new ResizeObserver(() => {
    if (lost || !canvas.offsetWidth) {
      clearTimeout(minuteTimer);
      return;
    }
    if (!previews) syncClock();
    else if (!frame) frame = requestAnimationFrame(draw);
  }).observe(canvas);
  motion.addEventListener("change", focusRoom);
  window.addEventListener("hashchange", focusRoom);
  document.addEventListener("visibilitychange", () => {
    if (lost) return;
    if (document.hidden) {
      clearTimeout(minuteTimer);
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      if (!previews) syncClock();
      focusRoom();
    }
  });
  focusRoom();
  async function loadFramePhotos() {
    try {
      const selected = await framePhotos;
      if (lost || !selected.length) return;
      gl.uniform3fv(uniforms.uPhotoRatios, selected.map(photo => photo ? photo.w / photo.h : 1));
      await Promise.all(selected.map(async (photo, index) => {
        if (!photo) return;
        const sources = [];
        if (/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(photo.preview || "") && photo.preview.length <= 1024) sources.push(photo.preview);
        sources.push(`photos/exchange/thumb/${photo.file}.webp`);
        for (const source of sources) {
          if (lost) return;
          try {
            let blob;
            if (source.startsWith("data:")) blob = new Blob([Uint8Array.from(atob(source.split(",")[1]), character => character.charCodeAt(0))], { type: "image/webp" });
            else {
              const imageResponse = await fetch(source, { signal: AbortSignal.timeout(12000) });
              if (!imageResponse.ok) continue;
              blob = await imageResponse.blob();
            }
            const bitmap = await createImageBitmap(blob, { imageOrientation: "flipY" });
            if (lost) { bitmap.close(); return; }
            gl.activeTexture(gl.TEXTURE1 + index);
            gl.bindTexture(gl.TEXTURE_2D, photoTextures[index]);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
            bitmap.close();
            gl.activeTexture(gl.TEXTURE0);
            if (!frame) frame = requestAnimationFrame(draw);
          } catch { continue; }
        }
      }));
    } catch { return; }
  }
  loadFramePhotos();
  return true;
}
