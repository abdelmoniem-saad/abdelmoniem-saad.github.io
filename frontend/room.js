import { roomVertices, roomFrames, featuredBooks, coverBounds } from "./room-geometry.js?v=28";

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
    out vec3 vPosition;
    out vec3 vNormal;
    out vec3 vColor;
    out vec4 vShadow;
    flat out float vMaterial;
    flat out float vDestination;
    void main() {
      vPosition = aPosition;
      vNormal = aNormal;
      vColor = aColor;
      vMaterial = aMaterial;
      vDestination = aDestination;
      vShadow = uLight * vec4(aPosition, 1.0);
      gl_Position = uCamera * vec4(aPosition, 1.0);
    }`], [gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    in vec3 vPosition;
    in vec3 vNormal;
    in vec3 vColor;
    in vec4 vShadow;
    flat in float vMaterial;
    flat in float vDestination;
    uniform sampler2D uDepth;
    uniform sampler2D uBookCovers[3];
    uniform vec4 uBookBounds[3];
    uniform sampler2D uPhotos[3];
    uniform vec4 uFrames[3];
    uniform vec3 uPhotoRatios;
    uniform int uMode;
    uniform float uHover;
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
      if (vMaterial == 11.0) {
        vec2 pane = vec2(0.06 - p.z, p.y - 1.03);
        float sun = length(pane - vec2(-0.76, 1.04));
        vec3 sky = mix(vec3(1.0, 0.77, 0.49), vec3(0.54, 0.78, 0.78), smoothstep(0.55, 1.9, pane.y));
        sky += vec3(0.22, 0.22, 0.15) * exp(-sun * 2.1);
        sky = mix(sky, vec3(1.0, 1.0, 0.86), 1.0 - smoothstep(0.145, 0.16, sun));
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
          sky = mix(sky, haze, 1.0 - smoothstep(roof - 0.009, roof + 0.009, pane.y));
        }
        color = vec4(sky + vec3(0.18, 0.13, 0.055) * exp(-sun * 1.6) + grain * 0.019, 1.0);
        return;
      }
      if (vMaterial == 13.0) {
        float glow = 1.0 - smoothstep(0.0, 0.39, abs(p.y - 2.44));
        color = vec4(vColor * (0.92 + normal.x * 0.05) + vec3(0.28, 0.13, 0.07) * glow + grain * 0.047, 1.0);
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
      bool albumPrint = vMaterial > 7.5;
      bool cover = vMaterial >= 15.0 && vMaterial <= 17.0 && normal.z > 0.5;
      if (cover) {
        int book = int(vMaterial) - 15;
        vec4 bounds = uBookBounds[book];
        vec2 uv = (vPosition.xy - bounds.xy) / bounds.zw + 0.5;
        if (book == 0) pigment = texture(uBookCovers[0], uv).rgb;
        else if (book == 1) pigment = texture(uBookCovers[1], uv).rgb;
        else pigment = texture(uBookCovers[2], uv).rgb;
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
        vec2 hour = vec2(-0.79, 0.61);
        vec2 minute = vec2(0.866, 0.5);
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
        occlusion *= 1.0 - 0.61 * pool((p.xz - vec2(-2.25, -2.14)) / vec2(1.32, 0.55));
        occlusion *= 1.0 - 0.43 * pool((p.xz - vec2(1.62, -2.25)) / vec2(1.79, 0.52));
      } else if (normal.y < 0.8) {
        occlusion *= 0.77 + 0.23 * smoothstep(0.0, 0.68, abs(p.y));
      }
      vec3 sky = mix(vec3(0.43, 0.46, 0.49), vec3(0.68, 0.69, 0.7), normal.y * 0.5 + 0.5);
      vec3 ambient = sky + vec3(0.13, 0.085, 0.055) * max(normal.z, 0.0);
      vec3 lit = pigment * (ambient + vec3(0.48, 0.42, 0.35) * diffuse * (1.0 - shade * 0.84));
      float distanceToWindow = max(0.0, p.x + 3.5);
      vec2 projection = vec2(p.z - 0.06 - 0.23 * distanceToWindow, p.y + 0.44 * distanceToWindow);
      float softness = 0.018 + distanceToWindow * 0.014;
      float ray = 1.0 - smoothstep(1.18 - softness, 1.18 + softness, abs(projection.x));
      ray *= 1.0 - smoothstep(0.826 - softness, 0.826 + softness, abs(projection.y - 1.867));
      ray *= smoothstep(0.006, 0.041 + softness, abs(abs(projection.x) - 0.4));
      ray *= smoothstep(0.005, 0.04 + softness, abs(projection.y - 2.37));
      ray *= max(0.0, dot(normal, normalize(vec3(-1.0, 0.44, -0.23)))) * (1.0 - shade * 0.69);
      float spill = pool(vec2(distanceToWindow * 0.66, (p.z - 0.06) * 0.68)) * exp(-abs(p.y - 2.0) * 0.8);
      float pendant = pool((p.xz - vec2(-0.4, -2.105)) * 0.67) * exp(-abs(p.y - 2.35) * 0.96);
      float lamp = pool((p.xz - vec2(-2.65, -0.28)) * 1.79) * smoothstep(0.37, 1.15, p.y) * (1.0 - smoothstep(1.94, 2.02, p.y));
      lit += (pigment + 0.18) * vec3(1.0, 0.72, 0.42) * (ray * 0.97 + 0.64 * spill + 0.45 * pendant + 0.54 * lamp);
      lit *= occlusion;
      lit += grain * (vMaterial == 2.0 ? 0.062 : 0.024);
      if (vMaterial == 3.0) lit = pigment;
      if (cover || (vMaterial >= 5.0 && vMaterial <= 9.0)) lit = mix(lit, pigment, 0.64);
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
  const uniforms = Object.fromEntries(["uCamera", "uLight", "uMode", "uDepth", "uHover", "uPhotos[0]", "uFrames[0]", "uPhotoRatios"].map(name => [name, gl.getUniformLocation(program, name)]));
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
  gl.uniform1iv(gl.getUniformLocation(program, "uBookCovers[0]"), [4, 5, 6]);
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
    ask: [-1.65, 1.37, 0.12, 3.52, 0.54, 0.44, 1, 2.76],
    projects: [-2.18, 1.97, -2.06, 3.38, 0.38, 0.21, 1, 3.38],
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
    if (progress < 1) frame = requestAnimationFrame(draw);
  }

  function highlight(id) {
    if (hover === id) return;
    links[hover]?.classList.remove("pointed");
    hover = id;
    links[hover]?.classList.add("pointed");
    canvas.dataset.interactive = String(id > 0);
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function focusRoom() {
    const next = positions[location.hash] || positions[document.body.dataset.focus] || positions.room;
    if (target !== next || motion.matches) {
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
    cancelAnimationFrame(frame);
    canvas.parentElement.classList.remove("room-rendered");
    canvas.parentElement.classList.add("room-fallback");
  });
  new ResizeObserver(() => { if (!frame) frame = requestAnimationFrame(draw); }).observe(canvas);
  motion.addEventListener("change", focusRoom);
  window.addEventListener("hashchange", focusRoom);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
    else focusRoom();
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
