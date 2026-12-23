'use client'

import React, { useEffect, useRef, useState } from 'react'
import { WalletArtwork } from '@/components/layout/WalletArtwork'
import type { ResolvedSpatialTier } from '@/lib/stores/spatialQualityStore'

export type SpatialViewPreset = 'front' | 'perspective' | 'edge' | 'back'

export interface SpatialCardPalette {
  primaryRgb: [number, number, number]
  secondaryRgb: [number, number, number]
  accentRgb: [number, number, number]
  label: string
  subtitle: string
  last4?: string | null
  network?: string | null
}

interface SpatialCardCanvasProps {
  artworkSrc?: string
  presetRevision?: number
  tier: Exclude<ResolvedSpatialTier, 'off'>
  palette: SpatialCardPalette
  preset: SpatialViewPreset
  prefersReducedMotion: boolean
  onContextFallback: () => void
  onFrameSample?: (avgFrameMs: number, fps: number) => void
  onPresetChange?: (preset: SpatialViewPreset) => void
}

interface CardGeometryData {
  vertices: Float32Array // x, y, z, nx, ny, nz, u, v, zone (9 floats/vertex)
  indices: Uint16Array
}

const PRESET_ANGLES: Record<SpatialViewPreset, { yaw: number; pitch: number }> = {
  front: { yaw: 0.04, pitch: -0.04 },
  perspective: { yaw: -0.34, pitch: 0.19 },
  edge: { yaw: 1.12, pitch: 0.14 },
  back: { yaw: Math.PI - 0.16, pitch: 0.08 },
}

function roundedRectPerimeter(hw: number, hh: number, r: number, cornerSteps: number, straightSteps: number) {
  const pts: { x: number; y: number; nx: number; ny: number }[] = []

  const addCorner = (cx: number, cy: number, startAngle: number, endAngle: number) => {
    for (let i = 0; i < cornerSteps; i++) {
      const t = i / cornerSteps
      const a = startAngle + (endAngle - startAngle) * t
      const nx = Math.cos(a)
      const ny = Math.sin(a)
      pts.push({ x: cx + r * nx, y: cy + r * ny, nx, ny })
    }
  }

  const addEdge = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number) => {
    for (let i = 1; i < straightSteps; i++) {
      const t = i / straightSteps
      pts.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, nx, ny })
    }
  }

  // CCW traversal starting from right-top corner
  addCorner(hw - r, hh - r, 0, Math.PI * 0.5)
  addEdge(hw - r, hh, -(hw - r), hh, 0, 1)
  addCorner(-(hw - r), hh - r, Math.PI * 0.5, Math.PI)
  addEdge(-hw, hh - r, -hw, -(hh - r), -1, 0)
  addCorner(-(hw - r), -(hh - r), Math.PI, Math.PI * 1.5)
  addEdge(-(hw - r), -hh, hw - r, -hh, 0, -1)
  addCorner(hw - r, -(hh - r), Math.PI * 1.5, Math.PI * 2)
  addEdge(hw, -(hh - r), hw, hh - r, 1, 0)

  return pts
}

function buildCardGeometry(highDetail: boolean): CardGeometryData {
  const hw = 0.793
  const hh = 0.5
  const r = 0.095
  const hd = 0.025
  const bevelDepth = hd * 0.72
  const bevelInset = 0.986

  const cornerSteps = highDetail ? 14 : 9
  const straightSteps = highDetail ? 6 : 3
  const innerRings = highDetail ? 7 : 4

  const perimeter = roundedRectPerimeter(hw, hh, r, cornerSteps, straightSteps)
  const segs = perimeter.length

  const verts: number[] = []
  const inds: number[] = []

  const pushVert = (x: number, y: number, z: number, nx: number, ny: number, nz: number, zone: number) => {
    const len = Math.hypot(nx, ny, nz) || 1
    const u = (x / (2 * hw)) + 0.5
    const v = (y / (2 * hh)) + 0.5
    verts.push(x, y, z, nx / len, ny / len, nz / len, u, v, zone)
    return verts.length / 9 - 1
  }

  // 1. Front face center + concentric rings
  const frontCenter = pushVert(0, 0, hd, 0, 0, 1, 0)
  const frontRings: number[][] = []
  for (let ri = 1; ri <= innerRings; ri++) {
    const s = (ri / innerRings) * bevelInset
    const ring: number[] = []
    for (let i = 0; i < segs; i++) {
      const p = perimeter[i]
      ring.push(pushVert(p.x * s, p.y * s, hd, 0, 0, 1, 0))
    }
    frontRings.push(ring)
  }

  // Front bevel outer edge
  const frontOuterRing: number[] = []
  for (let i = 0; i < segs; i++) {
    const p = perimeter[i]
    frontOuterRing.push(pushVert(p.x, p.y, bevelDepth, p.nx * 0.72, p.ny * 0.72, 0.7, 1))
  }
  frontRings.push(frontOuterRing)

  // Front center fan (+Z)
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs
    inds.push(frontCenter, frontRings[0][i], frontRings[0][next])
  }
  // Front ring quads (+Z)
  for (let ri = 0; ri < frontRings.length - 1; ri++) {
    const r0 = frontRings[ri]
    const r1 = frontRings[ri + 1]
    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % segs
      inds.push(r0[i], r1[i], r1[next], r0[i], r1[next], r0[next])
    }
  }

  // 2. Back face center + concentric rings (-Z)
  const backCenter = pushVert(0, 0, -hd, 0, 0, -1, 2)
  const backRings: number[][] = []
  for (let ri = 1; ri <= innerRings; ri++) {
    const s = (ri / innerRings) * bevelInset
    const ring: number[] = []
    for (let i = 0; i < segs; i++) {
      const p = perimeter[i]
      ring.push(pushVert(p.x * s, p.y * s, -hd, 0, 0, -1, 2))
    }
    backRings.push(ring)
  }

  const backOuterRing: number[] = []
  for (let i = 0; i < segs; i++) {
    const p = perimeter[i]
    backOuterRing.push(pushVert(p.x, p.y, -bevelDepth, p.nx * 0.72, p.ny * 0.72, -0.7, 1))
  }
  backRings.push(backOuterRing)

  // Back center fan (-Z)
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs
    inds.push(backCenter, backRings[0][next], backRings[0][i])
  }
  // Back ring quads (-Z)
  for (let ri = 0; ri < backRings.length - 1; ri++) {
    const r0 = backRings[ri]
    const r1 = backRings[ri + 1]
    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % segs
      inds.push(r0[i], r1[next], r1[i], r0[i], r0[next], r1[next])
    }
  }

  // 3. Perimeter metallic/glass side strip (dedicated normal per vertex)
  const sideTop: number[] = []
  const sideBottom: number[] = []
  for (let i = 0; i < segs; i++) {
    const p = perimeter[i]
    sideTop.push(pushVert(p.x, p.y, bevelDepth, p.nx, p.ny, 0.14, 1))
    sideBottom.push(pushVert(p.x, p.y, -bevelDepth, p.nx, p.ny, -0.14, 1))
  }
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs
    inds.push(sideTop[i], sideTop[next], sideBottom[next], sideTop[i], sideBottom[next], sideBottom[i])
  }

  return {
    vertices: new Float32Array(verts),
    indices: new Uint16Array(inds),
  }
}

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in float aZone;

uniform mat4 uModelView;
uniform mat4 uProjection;
uniform mat3 uNormalMatrix;

out vec3 vNormal;
out vec3 vViewPos;
out vec2 vUv;
out float vZone;

void main() {
  vec4 viewPos = uModelView * vec4(aPosition, 1.0);
  vViewPos = viewPos.xyz;
  vNormal = normalize(uNormalMatrix * aNormal);
  vUv = aUv;
  vZone = aZone;
  gl_Position = uProjection * viewPos;
}
`

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec3 vNormal;
in vec3 vViewPos;
in vec2 vUv;
in float vZone;

uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform vec3 uAccentColor;
uniform float uTime;
uniform int uHighQuality;
uniform sampler2D uArtwork;
uniform bool uHasArtwork;

out vec4 fragColor;

float roundedBoxMask(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  float d = min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  return 1.0 - smoothstep(-0.008, 0.008, d);
}

vec3 sampleStudioEnvironment(vec3 dir) {
  float horizon = smoothstep(-0.35, 0.55, dir.y);
  vec3 floorCol = vec3(0.06, 0.11, 0.14);
  vec3 skyCol = vec3(0.55, 0.78, 0.84);
  vec3 softboxA = vec3(1.0, 0.98, 0.94) * pow(max(dot(dir, normalize(vec3(0.55, 0.72, 0.42))), 0.0), 18.0);
  vec3 softboxB = vec3(0.32, 0.86, 0.78) * pow(max(dot(dir, normalize(vec3(-0.68, -0.25, 0.68))), 0.0), 10.0);
  return mix(floorCol, skyCol, horizon) * 0.42 + softboxA * 0.75 + softboxB * 0.45;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(-vViewPos);
  float ndotv = max(dot(N, V), 0.001);

  // Subtle brushed metal / frosted glass surface grain
  float grain = sin(vUv.x * 210.0 + sin(vUv.y * 45.0) * 1.4) * 0.015;
  vec3 baseGradient = mix(uPrimaryColor, uSecondaryColor, clamp(vUv.x * 0.85 + (1.0 - vUv.y) * 0.35, 0.0, 1.0));
  vec3 albedo = baseGradient + grain;

  if (vZone < 0.5) {
    // Front card surface features: radial security lines + metallic EMV chip + holographic band
    vec2 emvDelta = vUv - vec2(0.185, 0.50);
    float chipMask = roundedBoxMask(emvDelta, vec2(0.072, 0.090), 0.016);
    float chipGridX = smoothstep(0.005, 0.009, abs(abs(emvDelta.x) - 0.025));
    float chipGridY = smoothstep(0.005, 0.009, abs(emvDelta.y));
    vec3 goldChip = vec3(0.86, 0.80, 0.54) * mix(0.68, 1.08, chipGridX * chipGridY);
    albedo = mix(albedo, goldChip, chipMask);

    // Fine radial guilloche security rings
    float ringDist = length((vUv - vec2(0.76, 0.24)) * vec2(1.586, 1.0));
    float guilloche = smoothstep(0.45, 0.95, sin(ringDist * 135.0) * 0.5 + 0.5);
    albedo += uAccentColor * (0.045 * guilloche * smoothstep(0.65, 0.12, ringDist));

    // Iridescent foil diagonal strip near bottom-right badge
    float holoMask = roundedBoxMask(vUv - vec2(0.82, 0.18), vec2(0.085, 0.065), 0.02);
    float angleShift = ndotv * 4.2 + vUv.x * 3.0 + uTime * 0.4;
    vec3 holo = 0.55 + 0.45 * cos(angleShift + vec3(0.0, 2.1, 4.2));
    albedo = mix(albedo, holo * 0.92, holoMask * 0.85);
  } else if (vZone > 1.5) {
    // Back card surface: magnetic stripe + signature security block
    float magMask = step(0.70, vUv.y) * step(vUv.y, 0.86);
    albedo = mix(albedo * 0.82, vec3(0.07, 0.09, 0.11), magMask);
    float sigMask = roundedBoxMask(vUv - vec2(0.62, 0.52), vec2(0.28, 0.065), 0.008);
    albedo = mix(albedo, vec3(0.86, 0.91, 0.90), sigMask * 0.85);
  } else {
    // Chamfered metallic + tempered glass perimeter
    albedo = mix(uAccentColor, vec3(0.84, 0.93, 0.94), 0.65);
  }

  // Dynamic orbiting key light + cool secondary rim light
  float lx = sin(uTime * 0.55) * 0.45 + 0.42;
  vec3 lightDir1 = normalize(vec3(lx, 0.68, 1.05));
  vec3 lightDir2 = normalize(vec3(-0.85, -0.45, 0.72));

  float diff1 = max(dot(N, lightDir1), 0.0);
  float diff2 = max(dot(N, lightDir2), 0.0);

  vec3 H1 = normalize(lightDir1 + V);
  vec3 H2 = normalize(lightDir2 + V);
  float shininess = (vZone > 0.5 && vZone < 1.5) ? 96.0 : 48.0;
  float spec1 = pow(max(dot(N, H1), 0.0), shininess);
  float spec2 = pow(max(dot(N, H2), 0.0), shininess * 0.65);

  float fresnel = 0.06 + 0.94 * pow(1.0 - ndotv, 4.2);

  vec3 lit = albedo * (0.36 + 0.66 * diff1 + 0.24 * diff2);
  lit += vec3(0.98, 0.99, 1.0) * (spec1 * 0.52) + uAccentColor * (spec2 * 0.28);

  if (uHighQuality == 1) {
    vec3 R = reflect(-V, N);
    vec3 envColor = sampleStudioEnvironment(R);
    lit += envColor * fresnel * ((vZone > 0.5 && vZone < 1.5) ? 0.85 : 0.42);

    // Chromatic glass refraction highlight along beveled edges
    if (vZone > 0.5 && vZone < 1.5) {
      vec3 rR = sampleStudioEnvironment(refract(-V, N, 0.90));
      vec3 rG = sampleStudioEnvironment(refract(-V, N, 0.94));
      vec3 rB = sampleStudioEnvironment(refract(-V, N, 0.98));
      vec3 refracted = vec3(rR.r, rG.g, rB.b);
      lit = mix(lit, refracted * 1.15, fresnel * 0.48);
    }
  } else {
    lit += uAccentColor * fresnel * 0.18;
  }

  if (uHasArtwork && vZone < 0.5) {
    vec4 artwork = texture(uArtwork, vec2(vUv.x, 1.0 - vUv.y));
    lit = mix(lit, artwork.rgb * (0.91 + ndotv * 0.09) + vec3(spec1 * 0.12), artwork.a);
  }
  fragColor = vec4(clamp(lit, 0.0, 1.0), 1.0);
}
`

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function perspectiveMatrix(fovyRad: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1.0 / Math.tan(fovyRad / 2)
  const nf = 1 / (near - far)
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ])
}

function modelViewAndNormal(yaw: number, pitch: number, distZ: number) {
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)

  // R = Rx(pitch) * Ry(yaw), stored column-major for GLSL
  const r00 = cy
  const r10 = sp * sy
  const r20 = -cp * sy

  const r01 = 0
  const r11 = cp
  const r21 = sp

  const r02 = sy
  const r12 = -sp * cy
  const r22 = cp * cy

  const modelView = new Float32Array([
    r00, r10, r20, 0,
    r01, r11, r21, 0,
    r02, r12, r22, 0,
    0, 0, distZ, 1,
  ])

  const normalMatrix = new Float32Array([
    r00, r10, r20,
    r01, r11, r21,
    r02, r12, r22,
  ])

  return { modelView, normalMatrix }
}

/**
 * WebGL2 3D SmartCard renderer with:
 * - 45-frame rolling FPS budget sampling (`onFrameSample(avgMs, fps)`) for Auto-tier thermal/perf downgrade.
 * - `webglcontextlost` (`e.preventDefault()`, shows 2.5D `WalletArtwork` fallback while keeping `<canvas>` mounted)
 *   and `webglcontextrestored` (rebuilds shaders/VAO/buffers via `contextEpoch` when GPU context returns).
 * - Full `prefers-reduced-motion` support (immediate angle settle, no idle oscillation).
 */
export function SpatialCardCanvas({
  artworkSrc,
  presetRevision,
  tier,
  palette,
  preset,
  prefersReducedMotion,
  onContextFallback,
  onFrameSample,
  onPresetChange,
}: SpatialCardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [flippedHint, setFlippedHint] = useState(false)
  const [contextLost, setContextLost] = useState(false)
  const [contextEpoch, setContextEpoch] = useState(0)

  const targetAnglesRef = useRef({ ...PRESET_ANGLES[preset] })
  const currentAnglesRef = useRef({ ...PRESET_ANGLES[preset] })
  const dragStateRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  })
  const paletteRef = useRef(palette)
  const tierRef = useRef(tier)
  const reducedMotionRef = useRef(prefersReducedMotion)
  const onFrameSampleRef = useRef(onFrameSample)
  const onContextFallbackRef = useRef(onContextFallback)
  const wakeRenderRef = useRef<(() => void) | null>(null)

  paletteRef.current = palette
  tierRef.current = tier
  reducedMotionRef.current = prefersReducedMotion
  onFrameSampleRef.current = onFrameSample
  onContextFallbackRef.current = onContextFallback

  useEffect(() => {
    targetAnglesRef.current = { ...PRESET_ANGLES[preset] }
    setFlippedHint(preset === 'back')
    wakeRenderRef.current?.()
  }, [preset, presetRevision])

  useEffect(() => {
    wakeRenderRef.current?.()
  }, [palette, prefersReducedMotion])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: tier === 'high' ? 'high-performance' : 'default',
    })
    if (!gl) {
      onContextFallbackRef.current()
      return
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC)
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC)
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs)
      if (fs) gl.deleteShader(fs)
      onContextFallbackRef.current()
      return
    }

    const program = gl.createProgram()
    if (!program) {
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      onContextFallbackRef.current()
      return
    }
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      onContextFallbackRef.current()
      return
    }

    const geometry = buildCardGeometry(tier === 'high')
    const vao = gl.createVertexArray()
    const vbo = gl.createBuffer()
    const ebo = gl.createBuffer()
    if (!vao || !vbo || !ebo) {
      onContextFallbackRef.current()
      return
    }

    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
    gl.bufferData(gl.ARRAY_BUFFER, geometry.vertices, gl.STATIC_DRAW)

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW)

    const stride = 9 * 4
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 6 * 4)
    gl.enableVertexAttribArray(3)
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 8 * 4)
    gl.bindVertexArray(null)

    const uModelView = gl.getUniformLocation(program, 'uModelView')
    const uProjection = gl.getUniformLocation(program, 'uProjection')
    const uNormalMatrix = gl.getUniformLocation(program, 'uNormalMatrix')
    const uPrimaryColor = gl.getUniformLocation(program, 'uPrimaryColor')
    const uSecondaryColor = gl.getUniformLocation(program, 'uSecondaryColor')
    const uAccentColor = gl.getUniformLocation(program, 'uAccentColor')
    const uTime = gl.getUniformLocation(program, 'uTime')
    const uHighQuality = gl.getUniformLocation(program, 'uHighQuality')

    const artworkTexture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, artworkTexture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const uHasArtwork = gl.getUniformLocation(program, 'uHasArtwork')
    const artwork = artworkSrc ? new Image() : null
    let artworkReady = false
    if (artwork && artworkSrc) {
      artwork.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, artworkTexture)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, artwork)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        artworkReady = true
        wakeRenderRef.current?.()
      }
      artwork.onerror = () => onContextFallbackRef.current()
      artwork.src = artworkSrc
    }

    let rafId = 0
    let disposed = false
    let isContextLost = gl.isContextLost()
    let isOnScreen = true
    let isDocVisible = typeof document !== 'undefined' ? !document.hidden : true
    const startTs = performance.now()
    let prevTs = startTs
    let frameAccMs = 0
    let frameCount = 0

    const resizeIfNeeded = () => {
      const rect = canvas.getBoundingClientRect()
      const maxDpr = tierRef.current === 'high' ? 2 : 1.25
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr)
      const targetW = Math.max(1, Math.round(rect.width * dpr))
      const targetH = Math.max(1, Math.round(rect.height * dpr))
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }
      gl.viewport(0, 0, canvas.width, canvas.height)
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault()
      isContextLost = true
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      setContextLost(true)
    }

    const handleContextRestored = () => {
      if (disposed) return
      isContextLost = false
      setContextLost(false)
      setContextEpoch((epoch) => epoch + 1)
    }

    canvas.addEventListener('webglcontextlost', handleContextLost)
    canvas.addEventListener('webglcontextrestored', handleContextRestored)

    const requestNextFrame = () => {
      if (disposed || isContextLost || rafId !== 0 || !isOnScreen || !isDocVisible) return
      prevTs = performance.now()
      rafId = window.requestAnimationFrame(renderFrame)
    }
    wakeRenderRef.current = requestNextFrame

    const renderFrame = (now: number) => {
      rafId = 0
      if (disposed || isContextLost || !isOnScreen || !isDocVisible) return
      const dt = Math.min(64, Math.max(0.1, now - prevTs))
      prevTs = now

      resizeIfNeeded()

      const reduced = reducedMotionRef.current
      const elapsed = (now - startTs) / 1000
      const target = targetAnglesRef.current
      const curr = currentAnglesRef.current

      // Smooth spring interpolation toward target angles (or immediate settle under reduced motion)
      if (reduced && !dragStateRef.current.active) {
        curr.yaw = target.yaw
        curr.pitch = target.pitch
      } else {
        curr.yaw += (target.yaw - curr.yaw) * 0.14
        curr.pitch += (target.pitch - curr.pitch) * 0.14
      }

      const idleYaw = !reduced && !dragStateRef.current.active ? Math.sin(elapsed * 0.7) * 0.08 : 0
      const idlePitch = !reduced && !dragStateRef.current.active ? Math.cos(elapsed * 0.5) * 0.035 : 0
      const effectiveYaw = curr.yaw + idleYaw
      const effectivePitch = curr.pitch + idlePitch

      // Determine normalized side facing viewer cleanly for accessible indicator
      const facingBack = Math.cos(effectiveYaw) < -0.05
      setFlippedHint((prev) => (prev === facingBack ? prev : facingBack))

      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      gl.enable(gl.CULL_FACE)
      gl.cullFace(gl.BACK)

      const aspect = canvas.width / Math.max(1, canvas.height)
      const proj = perspectiveMatrix((34 * Math.PI) / 180, aspect, 0.1, 20.0)
      const { modelView, normalMatrix } = modelViewAndNormal(effectiveYaw, effectivePitch, -3.15)

      gl.useProgram(program)
      gl.bindVertexArray(vao)
      gl.uniformMatrix4fv(uModelView, false, modelView)
      gl.uniformMatrix4fv(uProjection, false, proj)
      gl.uniformMatrix3fv(uNormalMatrix, false, normalMatrix)
      gl.uniform3fv(uPrimaryColor, paletteRef.current.primaryRgb)
      gl.uniform3fv(uSecondaryColor, paletteRef.current.secondaryRgb)
      gl.uniform3fv(uAccentColor, paletteRef.current.accentRgb)
      gl.uniform1f(uTime, reduced ? 0.45 : elapsed)
      gl.uniform1i(uHasArtwork, artworkReady ? 1 : 0)
      gl.uniform1i(uHighQuality, tierRef.current === 'high' ? 1 : 0)

      gl.drawElements(gl.TRIANGLES, geometry.indices.length, gl.UNSIGNED_SHORT, 0)
      gl.bindVertexArray(null)

      // Collect rolling frame timing to adjust Auto quality if mobile thermal throttling occurs
      if (!reduced) {
        frameAccMs += dt
        frameCount += 1
        if (frameCount >= 45) {
          const avgMs = frameAccMs / frameCount
          const fps = 1000 / Math.max(1, avgMs)
          onFrameSampleRef.current?.(avgMs, fps)
          frameAccMs = 0
          frameCount = 0
        }
        requestNextFrame()
      } else if (dragStateRef.current.active) {
        requestNextFrame()
      }
    }

    const handleVisibility = () => {
      isDocVisible = !document.hidden
      if (isDocVisible) {
        requestNextFrame()
      } else if (rafId !== 0) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    let intersectionObserver: IntersectionObserver | null = null
    if (typeof window !== 'undefined' && window.IntersectionObserver) {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((entry) => entry.isIntersecting)
          isOnScreen = visible
          if (visible) {
            requestNextFrame()
          } else if (rafId !== 0) {
            window.cancelAnimationFrame(rafId)
            rafId = 0
          }
        },
        { threshold: 0.05 }
      )
      intersectionObserver.observe(canvas)
    }

    let resizeObserver: ResizeObserver | null = null
    if (typeof window !== 'undefined' && window.ResizeObserver) {
      resizeObserver = new ResizeObserver(() => requestNextFrame())
      resizeObserver.observe(canvas)
    }

    requestNextFrame()

    return () => {
      disposed = true
      wakeRenderRef.current = null
      if (rafId !== 0) window.cancelAnimationFrame(rafId)
      document.removeEventListener('visibilitychange', handleVisibility)
      intersectionObserver?.disconnect()
      resizeObserver?.disconnect()
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      canvas.removeEventListener('webglcontextrestored', handleContextRestored)
      if (artwork) { artwork.onload = null; artwork.onerror = null }
      gl.deleteTexture(artworkTexture)
      gl.deleteBuffer(vbo)
      gl.deleteBuffer(ebo)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [tier, contextEpoch, artworkSrc])

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragStateRef.current = { active: true, lastX: e.clientX, lastY: e.clientY }
    setDragging(true)
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* ignore unsupported or synthetic pointer capture on WebKit */
    }
    wakeRenderRef.current?.()
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.active) return
    const dx = e.clientX - dragStateRef.current.lastX
    const dy = e.clientY - dragStateRef.current.lastY
    dragStateRef.current.lastX = e.clientX
    dragStateRef.current.lastY = e.clientY
    targetAnglesRef.current.yaw += dx * 0.011
    targetAnglesRef.current.pitch = Math.max(-0.78, Math.min(0.78, targetAnglesRef.current.pitch + dy * 0.009))
    wakeRenderRef.current?.()
  }

  const endDrag = () => {
    dragStateRef.current.active = false
    setDragging(false)
    wakeRenderRef.current?.()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault()
        targetAnglesRef.current.yaw -= 0.28
        wakeRenderRef.current?.()
        break
      case 'ArrowRight':
        e.preventDefault()
        targetAnglesRef.current.yaw += 0.28
        wakeRenderRef.current?.()
        break
      case 'ArrowUp':
        e.preventDefault()
        targetAnglesRef.current.pitch = Math.min(0.75, targetAnglesRef.current.pitch + 0.18)
        wakeRenderRef.current?.()
        break
      case 'ArrowDown':
        e.preventDefault()
        targetAnglesRef.current.pitch = Math.max(-0.75, targetAnglesRef.current.pitch - 0.18)
        wakeRenderRef.current?.()
        break
      case 'Home':
      case '0':
        e.preventDefault()
        targetAnglesRef.current = { ...PRESET_ANGLES.perspective }
        onPresetChange?.('perspective')
        wakeRenderRef.current?.()
        break
      case 'f':
      case 'F':
      case ' ':
      case 'Enter': {
        e.preventDefault()
        const isFront = Math.cos(targetAnglesRef.current.yaw) >= 0
        targetAnglesRef.current = { ...(isFront ? PRESET_ANGLES.back : PRESET_ANGLES.front) }
        onPresetChange?.(isFront ? 'back' : 'front')
        wakeRenderRef.current?.()
        break
      }
      default:
        break
    }
  }

  return (
    <div
      data-spatial-tier={tier}
      data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
      className="relative w-full h-full flex items-center justify-center select-none"
    >
      {contextLost && (
        <div className="w-full py-2">
          <WalletArtwork
            label={palette.label}
            subtitle={palette.subtitle}
            last4={palette.last4}
            network={palette.network}
          />
        </div>
      )}
      <canvas
        ref={canvasRef}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={handleKeyDown}
        aria-label={`Interactive 3D SmartCard model for ${palette.label}. Drag or use arrow keys to rotate, Enter or F to flip front and back, Home to reset.`}
        className={`w-full h-[210px] sm:h-[240px] touch-none rounded-[20px] focus-ring ${
          contextLost ? 'hidden' : dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      />
      {/* Crisp Vector Overlay Readout aligned safely below edge without obscuring card mesh */}
      {!contextLost && !artworkSrc && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[11px] font-medium text-white/90"
        >
          <span className="px-2.5 py-0.5 rounded-full bg-black/30 border border-white/15 backdrop-blur-md truncate max-w-[65%]">
            {palette.label}
            {palette.last4 ? ` · •••• ${palette.last4}` : ''}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-black/30 border border-white/15 font-mono text-[10px]">
            {flippedHint ? 'REAR' : palette.network || 'TITANIUM 3D'}
          </span>
        </div>
      )}
    </div>
  )
}
