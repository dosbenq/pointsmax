/**
 * Optional WebGL clouds for DuskSky. Draws only the cloud layer (transparent elsewhere), so the
 * CSS gradient, halo, stars and horizon stay as they are. Starts when the browser is idle, only
 * on devices that look able (WebGL, 4+ cores, 4+ GB if reported, no Save-Data, no reduced
 * motion), renders at reduced resolution, lowers it again if frames run long, and gives up
 * (leaving the CSS clouds) if they still do. Returns a cleanup function.
 */

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`

const FRAG = `precision mediump float;
uniform vec2 r;uniform float t;uniform float hz;uniform float sx;uniform vec2 m;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
float dens(vec2 uv){
  vec2 q=vec2(uv.x*1.6+t*.006+m.x*.01,uv.y*7.);
  vec2 w=vec2(fbm(q*.8+t*.01),fbm(q*.8+3.1));
  float d=fbm(q+w*.9);
  float band=smoothstep(.0,.25,uv.y-hz+.62)*smoothstep(hz-.02,hz-.2,uv.y);
  return smoothstep(.47,.76,d)*band;
}
void main(){
  vec2 uv=gl_FragCoord.xy/r;uv.y=1.-uv.y;uv.x*=r.x/r.y*.56;
  float d=dens(uv);
  if(d<.002){gl_FragColor=vec4(0.);return;}
  float below=dens(uv+vec2(0.,.012));
  float lit=clamp((d-below)*4.+.35,0.,1.);
  float height=clamp((hz-uv.y)/.6,0.,1.);
  float sun=exp(-pow((gl_FragCoord.x/r.x-sx)*2.2,2.))*(1.-height);
  vec3 dark=mix(vec3(.42,.2,.27),vec3(.2,.12,.2),height);
  vec3 glow=mix(vec3(.95,.62,.4),vec3(1.,.83,.6),sun);
  vec3 c=mix(dark,glow,lit*(.45+.55*(1.-height))+sun*.35);
  float a=d*.82;
  gl_FragColor=vec4(c*a,a);
}`

export interface DuskGLOptions {
  sun: number
  variant: 'hero' | 'panel' | 'band'
  onReady: () => void
  /** Called if the device turned out too slow and the canvas was stopped. */
  onFail?: () => void
}

function capable(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  if (nav.connection?.saveData) return false
  if ((nav.hardwareConcurrency ?? 2) < 4) return false
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return false
  return true
}

export function startDuskGL(canvas: HTMLCanvasElement, host: HTMLElement, opts: DuskGLOptions): () => void {
  let stopped = false
  let raf = 0
  let cleanupGL = () => {}
  const hasIdle = typeof window.requestIdleCallback === 'function'
  const idle = (cb: () => void): number => (hasIdle ? window.requestIdleCallback(cb, { timeout: 2500 }) : globalThis.setTimeout(cb, 1200) as unknown as number)
  const idleId = capable() ? idle(() => !stopped && init()) : 0

  function init() {
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' })
    if (!gl) return
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null
    }
    const vs = sh(gl.VERTEX_SHADER, VERT)
    const fs = sh(gl.FRAGMENT_SHADER, FRAG)
    if (!vs || !fs) return
    const prog = gl.createProgram()!
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const u = (k: string) => gl.getUniformLocation(prog, k)
    const uR = u('r'), uT = u('t'), uHz = u('hz'), uSx = u('sx'), uM = u('m')
    gl.uniform1f(uHz, opts.variant === 'panel' ? 1.04 : opts.variant === 'band' ? 0.66 : 0.74)
    gl.uniform1f(uSx, opts.sun)

    let scale = Math.min(window.devicePixelRatio || 1, 1) * 0.5
    const resize = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth * scale))
      const hgt = Math.max(1, Math.round(canvas.clientHeight * scale))
      if (canvas.width !== w || canvas.height !== hgt) {
        canvas.width = w
        canvas.height = hgt
        gl.viewport(0, 0, w, hgt)
      }
      gl.uniform2f(uR, w, hgt)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()

    let running = true
    let ready = false
    let last = performance.now()
    let slow = 0
    let frames = 0
    const t0 = performance.now()
    const frame = (now: number) => {
      if (!running || stopped) return
      const dt = now - last
      last = now
      frames++
      if (frames > 10 && dt > 24) slow++
      if (frames % 60 === 0) {
        if (slow > 20) {
          if (scale > 0.26) {
            scale /= 1.5
            resize()
          } else {
            // Still too slow: give up and leave the CSS clouds.
            stop()
            opts.onFail?.()
            return
          }
        }
        slow = 0
      }
      const px = parseFloat(host.style.getPropertyValue('--pma-px') || '0')
      const py = parseFloat(host.style.getPropertyValue('--pma-py') || '0')
      gl.uniform1f(uT, (now - t0) / 1000)
      gl.uniform2f(uM, px, py)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (!ready && frames > 2) {
        ready = true
        opts.onReady()
      }
      raf = requestAnimationFrame(frame)
    }
    const pause = () => {
      running = false
      cancelAnimationFrame(raf)
    }
    const resume = () => {
      if (running || stopped) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    canvas.addEventListener('pma-pause', pause)
    canvas.addEventListener('pma-resume', resume)
    raf = requestAnimationFrame(frame)
    const stop = () => {
      pause()
      ro.disconnect()
      canvas.removeEventListener('pma-pause', pause)
      canvas.removeEventListener('pma-resume', resume)
    }
    cleanupGL = () => {
      stop()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }

  return () => {
    stopped = true
    if (idleId) {
      if (hasIdle) window.cancelIdleCallback(idleId)
      else globalThis.clearTimeout(idleId)
    }
    cancelAnimationFrame(raf)
    cleanupGL()
  }
}
