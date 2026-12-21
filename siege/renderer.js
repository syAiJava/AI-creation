// One instanced draw per mesh, regardless of crowd size. Each instance is a
// 3x4 transform followed by its individual hit colour and opacity.
class Renderer {
  constructor(canvas, images) {
    const gl = (this.gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: true,
      powerPreference: "high-performance",
    }));
    if (!gl) throw new Error("WebGL 2");
    this.canvas = canvas;
    const compile = (source, type) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const program = (vertex, fragment) => {
      const p = gl.createProgram();
      for (const [text, type] of [
        [vertex, gl.VERTEX_SHADER],
        [fragment, gl.FRAGMENT_SHADER],
      ]) {
        const s = compile(text, type);
        gl.attachShader(p, s);
        gl.deleteShader(s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
      gl.useProgram(p);
      const u = { program: p };
      for (const key of [
        "clock",
        "eye",
        "camX",
        "camY",
        "camZ",
        "lens",
        "hand",
        "flash",
        "shadows",
        "burns",
        "studio",
      ])
        u[key] = gl.getUniformLocation(p, key);
      [
        "materials",
        "actors",
        "signs",
        "noiseMap",
        "shadow",
        "armoryMap",
        "districtMap",
        "strainMap",
        "operatorsMap",
        "atelierMap",
        "regaliaMap",
        "mutantMap",
        "skylineMap",
        "gearMap",
        "etchMap",
        "boneMap",
      ].forEach((s, i) => gl.uniform1i(gl.getUniformLocation(p, s), i));
      return u;
    };
    this.world = program(objectVert, objectFrag);
    this.depth = program(
      objectVert.replace("precision highp float;", "#define DEPTH\nprecision highp float;"),
      shaderHead + "void main(){}",
    );
    this.sky = program(skyVert, skyFrag);
    const texture = (slot) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, t);
      return t;
    };
    const anis = gl.getExtension("EXT_texture_filter_anisotropic");
    images.forEach((img, i) => {
      texture(i < 3 ? i : i + 2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (
        anis &&
        (i === 0 || i === 1 || i === 3 || i === 4 || i === 5 || i === 6 || i === 9 || i === 11 || i === 12)
      )
        gl.texParameterf(
          gl.TEXTURE_2D,
          anis.TEXTURE_MAX_ANISOTROPY_EXT,
          Math.min(4, gl.getParameter(anis.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
        );
    });
    texture(3);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noiseData());
    gl.generateMipmap(gl.TEXTURE_2D);
    this.rows = 0;
    this.palette = texture(15);
    this.allocatePalette(64);
    this.shadowDepth = texture(4);
    const size = (this.shadowSize = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE)));
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.DEPTH_COMPONENT24,
      size,
      size,
      0,
      gl.DEPTH_COMPONENT,
      gl.UNSIGNED_INT,
      null,
    );
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowDepth, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    this.hasDepth = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.list = [];
    this.lights = new Float32Array(9);
    this.drawWidth = canvas.width;
    this.drawHeight = canvas.height;
    this.draws = 0;
    this.last = null;
  }
  mesh(shape, pass = "solid", cast = pass === "solid", shared = null) {
    const gl = this.gl;
    const batch = {
      pass,
      cast,
      n: 0,
      vao: gl.createVertexArray(),
      gpu: gl.createBuffer(),
      data: new Float32Array(64),
      length: shape.indices.length,
    };
    gl.bindVertexArray(batch.vao);
    // A viewmodel and its world counterpart have separate instance data
    // and draw passes but only need one copy of their immutable geometry.
    const geometry = shared?.geometry || {
      vertices: gl.createBuffer(),
      indices: gl.createBuffer(),
    };
    batch.geometry = geometry;
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geometry.indices);
    if (!shared) {
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape.data), gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(shape.indices), gl.STATIC_DRAW);
    }
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12);
    }
    if (shape.skin) {
      batch.bind = shape.bind;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(shape.skin), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(9);
      gl.vertexAttribPointer(9, 3, gl.UNSIGNED_BYTE, false, 3, 0);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, batch.gpu);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(i + 4);
      gl.vertexAttribPointer(i + 4, i === 4 ? 4 : 3, gl.FLOAT, false, 64, i * 12);
      gl.vertexAttribDivisor(i + 4, 1);
    }
    gl.bindVertexArray(null);
    this.list.push(batch);
    return batch;
  }
  put(batch, m = base, tint = null, alpha = 1) {
    let arr = batch.data;
    const i = batch.n++ * 16;
    if (i === arr.length) {
      arr = new Float32Array(2 * i);
      arr.set(batch.data);
      batch.data = arr;
    }
    arr.set(m, i);
    if (tint) arr.set(rgb(tint), i + 12);
    else arr[i + 12] = arr[i + 13] = arr[i + 14] = 1;
    arr[i + 15] = alpha;
  }
  // One row of 16 affine transforms per visible near actor. Colour and
  // depth passes index the same row, even if another actor shares the mesh.
  allocatePalette(rows) {
    const gl = this.gl;
    this.rowCount = rows;
    const data = new Float32Array(rows * 16 * 12);
    if (this.bones) data.set(this.bones);
    this.bones = data;
    gl.activeTexture(gl.TEXTURE0 + 15);
    gl.bindTexture(gl.TEXTURE_2D, this.palette);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 48, rows, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }
  skin(batch, pose, tint, effort = 0, dye = null) {
    if (this.rows === this.rowCount) this.allocatePalette(this.rows * 2);
    const row = this.rows++,
      joints = jointList(pose),
      data = this.bones;
    let i = row * 192;
    for (let j = 0; j < 16; j++) {
      const m = joints[j],
        q = batch.bind[j];
      for (let k = 0; k < 3; k++) {
        data[i++] = m[k];
        data[i++] = m[k + 3];
        data[i++] = m[k + 6];
        data[i++] = m[k + 9] - m[k] * q[0] - m[k + 3] * q[1] - m[k + 6] * q[2];
      }
    }
    this.put(batch, base, tint, 1 - effort);
    const start = (batch.n - 1) * 16;
    batch.data[start + 9] = row;
    if (dye) batch.data.set(rgb(dye), start);
    else batch.data[start + 1] = batch.data[start + 2] = 1;
  }
  resize(w, h, res = 1, reserve = res) {
    this.viewportWidth = w;
    this.viewportHeight = h;
    // Resizing a live multisampled canvas waits for the previous GPU work.
    // Keep one backing store for automatic quality. Draw in its lower left
    // corner and present just that rectangle, independently of the HUD.
    const ratio = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(2380000 / (w * h)));
    const size = Math.max(res, reserve);
    const width = Math.max(1, Math.round(w * ratio * size));
    const height = Math.max(1, Math.round(h * ratio * size));
    const canvas = this.canvas;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    this.drawWidth = Math.max(1, Math.round(w * ratio * res));
    this.drawHeight = Math.max(1, Math.round(h * ratio * res));
    this.aspect = this.drawWidth / this.drawHeight;
    canvas.style.transform =
      this.drawWidth === width && this.drawHeight === height
        ? ""
        : `scale(${width / this.drawWidth}, ${height / this.drawHeight})`;
  }
  paint(frame, withShadows) {
    const gl = this.gl;
    this.last = frame;
    this.draws = 0;
    if (this.rows) {
      gl.activeTexture(gl.TEXTURE0 + 15);
      gl.bindTexture(gl.TEXTURE_2D, this.palette);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 48, this.rows, gl.RGBA, gl.FLOAT, this.bones, 0);
      this.rows = 0;
    }
    const shadows = withShadows && this.hasDepth;
    const { eye, x, y, z, fov, flash, time } = frame;
    const lens = 1 / Math.tan(fov * 0.5);
    const draw = (test) => {
      for (const b of this.list) {
        if (!b.n || !test(b)) continue;
        gl.bindVertexArray(b.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, b.length, gl.UNSIGNED_INT, 0, b.n);
        this.draws++;
      }
    };
    const setup = (u) => {
      gl.useProgram(u.program);
      gl.uniform1f(u.clock, time);
      gl.uniform3fv(u.eye, eye);
      gl.uniform3fv(u.camX, x);
      gl.uniform3fv(u.camY, y);
      gl.uniform3fv(u.camZ, z);
      gl.uniform2f(u.lens, lens / this.aspect, lens);
      gl.uniform1i(u.hand, 0);
      gl.uniform1i(u.studio, !!frame.studio);
      gl.uniform1f(u.flash, flash);
      gl.uniform1i(u.shadows, shadows);
      gl.uniform3fv(u.burns, this.lights);
    };
    for (const b of this.list)
      if (b.n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.gpu);
        gl.bufferData(gl.ARRAY_BUFFER, b.data, gl.DYNAMIC_DRAW, 0, b.n * 16);
      }
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.depthFunc(gl.LEQUAL);
    // Reuse the depth map once the street is complete. The smaller second
    // viewport resolves the details on the hands independently of world scale.
    const depthPass = (hand) => {
      const size = hand ? this.shadowSize / 2 : this.shadowSize;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.viewport(0, 0, size, size);
      gl.useProgram(this.depth.program);
      gl.uniform1f(this.depth.clock, time);
      gl.uniform1i(this.depth.hand, hand);
      gl.uniform1i(this.depth.studio, !!frame.studio);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      draw((b) => (hand ? b.pass === "hand" : b.cast));
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    if (shadows) depthPass(false);
    gl.viewport(0, 0, this.drawWidth, this.drawHeight);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(null);
    setup(this.sky);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    setup(this.world);
    draw((b) => b.pass === "solid");
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    draw((b) => b.pass === "mist");
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    draw((b) => b.pass === "light");
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    if (shadows && this.list.some((b) => b.n && b.pass === "hand")) {
      depthPass(true);
      gl.viewport(0, 0, this.drawWidth, this.drawHeight);
      gl.useProgram(this.world.program);
    }
    gl.uniform1i(this.world.hand, 1);
    // An independent projection prevents geometry clipping through the player's
    // weapon. Its muzzle and optic stay on-screen as the world zooms.
    const l = weaponLens(this.aspect) * (frame.optic || 1);
    gl.uniform2f(this.world.lens, l / this.aspect, l);
    draw((b) => b.pass === "hand");
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    draw((b) => b.pass === "lens");
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    draw((b) => b.pass === "blast");
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.bindVertexArray(null);
    for (const b of this.list) b.n = 0;
  }
}
const weaponLens = (aspect) => Math.min(1.95, 2.28 * aspect);
function noiseData() {
  const random = seeded(217),
    field = new Float32Array(256 * 256);
  for (let side = 8; side <= 256; side *= 2) {
    const values = Array.from({ length: side ** 2 }, random);
    const sample = (i, j) => values[(i % side) + side * (j % side)];
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const u = (x * side) / 256,
          v = (y * side) / 256,
          i = Math.floor(u),
          j = Math.floor(v);
        const smooth = (t) => t * t * (3 - 2 * t);
        const a = smooth(u - i),
          b = smooth(v - j);
        const h = mix(
          mix(sample(i, j), sample(i + 1, j), a),
          mix(sample(i, j + 1), sample(i + 1, j + 1), a),
          b,
        );
        field[x + 256 * y] += (h - 0.5) * (8 / side) ** 0.72;
      }
  }
  return Uint8Array.from(field, (v) => Math.round(255 * clamp(v * 0.66 + 0.5)));
}
