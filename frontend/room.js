import { roomVertices } from "./room-geometry.js?v=8";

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

export function mountRoom(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "low-power" });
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
    uniform int uMode;
    uniform float uHover;
    uniform vec3 uBackdrop;
    out vec4 color;
    void main() {
      if (uMode == 1) { color = vec4(1.0); return; }
      if (uMode == 2) { color = vec4(vDestination / 255.0, 0.0, 0.0, 1.0); return; }
      vec3 normal = normalize(vNormal);
      vec3 light = normalize(vec3(-3.0, 8.0, 5.0));
      vec3 shadowPosition = vShadow.xyz * 0.5 + 0.5;
      float shade = 0.0;
      float bias = max(0.00035, 0.0012 * (1.0 - dot(normal, light)));
      if (all(greaterThan(shadowPosition, vec3(0.0))) && all(lessThan(shadowPosition, vec3(1.0)))) {
        for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
          float depth = texture(uDepth, shadowPosition.xy + vec2(float(x), float(y)) / 2048.0).r;
          shade += shadowPosition.z - bias > depth ? 0.04 : 0.0;
        }
      }
      if (vMaterial > 3.5) {
        float falloff = 1.0 - smoothstep(4.88, 5.22, length(vPosition.xz));
        color = vec4(uBackdrop * (1.0 - shade * falloff * 0.12), 1.0);
        return;
      }
      vec3 pigment = vColor;
      if (vMaterial > 0.5 && vMaterial < 1.5) {
        float grain = sin(vPosition.x * 68.0 + sin(vPosition.z * 6.0) * 1.7) * 0.014;
        pigment += grain;
        if (vPosition.y < 0.05 && normal.y > 0.5) {
          float seam = step(0.975, fract(vPosition.x * 2.5));
          float end = step(0.993, fract(vPosition.z * 0.5 + floor(vPosition.x * 2.5) * 0.37));
          pigment *= 1.0 - max(seam, end) * 0.17;
        }
      }
      if (vMaterial > 1.5 && vMaterial < 2.5) pigment += sin(vPosition.x * 180.0) * sin(vPosition.z * 180.0 + vPosition.y * 150.0) * 0.012;
      float diffuse = max(dot(normal, light), 0.0);
      float sky = 0.60 + max(normal.y, 0.0) * 0.10;
      vec3 lit = pigment * (sky + diffuse * 0.36 * (1.0 - shade * 0.85));
      lit *= 0.96 + smoothstep(0.0, 0.22, max(vPosition.y, 0.0)) * 0.04;
      if (vMaterial > 2.5) lit = pigment;
      if (uHover > 0.5 && abs(vDestination - uHover) < 0.1) lit = mix(lit, lit * 1.06 + vec3(0.015), 0.7);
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
  const uniforms = Object.fromEntries(["uCamera", "uLight", "uMode", "uDepth", "uHover", "uBackdrop"].map(name => [name, gl.getUniformLocation(program, name)]));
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
  const lightMatrix = cameraMatrix([-3, 8, 5], [0, 0, 0], 15, 1);
  gl.uniformMatrix4fv(uniforms.uCamera, false, lightMatrix);
  gl.uniformMatrix4fv(uniforms.uLight, false, lightMatrix);
  gl.uniform1i(uniforms.uMode, 1);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.viewport(0, 0, 2048, 2048);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, roomVertices.length / 11);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const pickBuffer = gl.createFramebuffer();
  const pickTexture = gl.createTexture();
  const pickDepth = gl.createRenderbuffer();
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const palette = matchMedia("(prefers-color-scheme: dark)");
  const positions = { room: [0, 1.433, 0, 10.6, 0], ask: [-1.65, 1.05, 0.4, 6.2, -0.55], projects: [-2.25, 1.4, -2.1, 5.7, -0.55], exchange: [1.65, 1.5, -2.2, 6.0, -0.55], built: [-1.65, 1.05, 0.4, 8, -0.55] };
  let current = [...positions.room];
  let from = current;
  let target = current;
  let start = 0;
  let frame = 0;
  let hover = 0;
  let width = 0;
  let height = 0;
  let lost = false;
  const pixel = new Uint8Array(4);

  function draw(time = performance.now()) {
    frame = 0;
    if (lost || document.hidden) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const ratio = Math.min(devicePixelRatio, 1.75);
    const nextWidth = Math.round(bounds.width * ratio);
    const nextHeight = Math.round(bounds.height * ratio);
    if (width !== nextWidth || height !== nextHeight) {
      canvas.width = width = nextWidth;
      canvas.height = height = nextHeight;
      gl.bindTexture(gl.TEXTURE_2D, pickTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindRenderbuffer(gl.RENDERBUFFER, pickDepth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, pickBuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pickTexture, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pickDepth);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    const progress = motion.matches ? 1 : Math.min(1, (time - start) / 650);
    const ease = 1 - (1 - progress) ** 4;
    current = from.map((value, index) => value + (target[index] - value) * ease);
    const eye = [current[0] + 9, current[1] + 5, current[2] + 11];
    const matrix = cameraMatrix(eye, current.slice(0, 3), current[3], width / height, current[4]);
    const background = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
    const channels = background.match(/[a-f\d]{2}/gi).map(value => parseInt(value, 16) / 255);
    gl.uniform3fv(uniforms.uBackdrop, channels);
    gl.clearColor(...channels, 1);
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

  function focusRoom() {
    from = [...current];
    target = positions[location.hash.slice(2)] || positions.room;
    start = performance.now();
    hover = 0;
    canvas.dataset.interactive = "false";
    if (frame) cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }

  function pick(event) {
    if (lost || !["", "#/", "#/room"].includes(location.hash)) return 0;
    const bounds = canvas.getBoundingClientRect();
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickBuffer);
    gl.uniform1i(uniforms.uMode, 2);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, roomVertices.length / 11);
    gl.readPixels(Math.floor((event.clientX - bounds.left) / bounds.width * width), Math.floor((bounds.bottom - event.clientY) / bounds.height * height), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.uniform1i(uniforms.uMode, 0);
    return pixel[0];
  }

  canvas.addEventListener("click", event => {
    const destination = ["", "ask", "projects", "exchange"][pick(event)];
    if (destination && !document.querySelector(`.room-object[href="#/${destination}"]`).hidden) location.hash = `/${destination}`;
  });
  canvas.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || frame) return;
    const selected = pick(event);
    if (selected === hover) return;
    hover = selected;
    canvas.dataset.interactive = String(selected > 0);
    frame = requestAnimationFrame(draw);
  });
  canvas.addEventListener("pointerleave", () => { hover = 0; if (!frame) frame = requestAnimationFrame(draw); });
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
    canvas.parentElement.classList.remove("room-rendered");
    canvas.parentElement.classList.add("room-fallback");
  });
  new ResizeObserver(() => { if (!frame) frame = requestAnimationFrame(draw); }).observe(canvas);
  palette.addEventListener("change", () => { if (!frame) frame = requestAnimationFrame(draw); });
  motion.addEventListener("change", focusRoom);
  window.addEventListener("hashchange", focusRoom);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
    else focusRoom();
  });
  focusRoom();
  return true;
}
