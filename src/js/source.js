// solarization — source.js
// Handles u_source input: image upload, webcam, or upstream FBO,
// plus a procedural placeholder so the rig has something to develop
// before any real photo is loaded.

export class Source {
  constructor(gl) {
    this.gl = gl;
    this.texture = gl.createTexture();
    this.width = 2;
    this.height = 2;
    this.video = null;
    this._setupTexture();
  }

  _setupTexture() {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  _uploadFromSource(source, width, height) {
    const gl = this.gl;
    this.width = width;
    this.height = height;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  async fromImage(file) {
    const bitmap = await createImageBitmap(file);
    this._uploadFromSource(bitmap, bitmap.width, bitmap.height);
    return this;
  }

  async fromWebcam() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    await video.play();
    this.video = video;
    this.width = video.videoWidth;
    this.height = video.videoHeight;
    return this;
  }

  // Call once per frame when a webcam stream is live.
  updateFromVideo() {
    if (!this.video) return;
    this._uploadFromSource(this.video, this.video.videoWidth, this.video.videoHeight);
  }

  fromFBO(fbo) {
    // An upstream pass can hand us its color attachment directly —
    // solarization is a pure finisher, it just needs a texture handle.
    this.texture = fbo.texture;
    this.width = fbo.width;
    this.height = fbo.height;
    return this;
  }

  // A bust-like radial gradient with a few soft shapes — enough tonal
  // range to see the reversal curve work before a real photo is loaded.
  loadPlaceholder(width = 1024, height = 1024) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, width, height);

    const grad = ctx.createRadialGradient(
      width * 0.5, height * 0.42, width * 0.05,
      width * 0.5, height * 0.5, width * 0.55
    );
    grad.addColorStop(0, '#f5f0e6');
    grad.addColorStop(0.35, '#a89a82');
    grad.addColorStop(0.7, '#3a3228');
    grad.addColorStop(1, '#050505');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(width * 0.5, height * 0.46, width * 0.28, height * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    const rim = ctx.createLinearGradient(0, 0, width, height);
    rim.addColorStop(0, 'rgba(255,255,255,0.15)');
    rim.addColorStop(0.5, 'rgba(255,255,255,0)');
    rim.addColorStop(1, 'rgba(0,0,0,0.4)');
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, width, height);

    this._uploadFromSource(canvas, width, height);
    return this;
  }
}
