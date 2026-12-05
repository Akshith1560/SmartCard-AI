'use client'

import React, { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer, RoundedBox } from '@react-three/drei'

type Props = { animate: boolean }

const CARD_W = 3.2
const CARD_H = 1.94
const CARD_D = 0.06

/** Paints the card face once into a texture. No external fonts or images are fetched. */
function useFaceTexture(base: [string, string, string], label: string | null) {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 622
    const g = c.getContext('2d')!
    const grad = g.createLinearGradient(0, 0, c.width, c.height)
    grad.addColorStop(0, base[0])
    grad.addColorStop(0.55, base[1])
    grad.addColorStop(1, base[2])
    g.fillStyle = grad
    g.fillRect(0, 0, c.width, c.height)
    // Guilloche-style engraving: concentric ellipses fading to the left.
    g.save()
    g.globalAlpha = 0.16
    g.strokeStyle = '#d8fff0'
    g.lineWidth = 1.5
    for (let r = 12; r < 760; r += 14) {
      g.beginPath()
      g.ellipse(690, 250, r * 1.25, r * 0.8, 0.42, 0, Math.PI * 2)
      g.stroke()
    }
    g.restore()
    if (label) {
      g.fillStyle = 'rgba(236,255,249,0.96)'
      g.font = '600 52px -apple-system, "SF Pro Display", system-ui, sans-serif'
      g.fillText(label, 84, 128)
      // EMV-style chip drawn from primitives.
      const cx = 92
      const cy = 292
      const chip = g.createLinearGradient(cx, cy, cx + 142, cy + 108)
      chip.addColorStop(0, '#8d9686')
      chip.addColorStop(0.5, '#efecc9')
      chip.addColorStop(1, '#a6b39b')
      g.fillStyle = chip
      g.beginPath()
      g.roundRect(cx, cy, 142, 108, 20)
      g.fill()
      g.strokeStyle = 'rgba(70,74,60,0.7)'
      g.lineWidth = 3
      g.beginPath()
      g.moveTo(cx + 48, cy)
      g.lineTo(cx + 48, cy + 108)
      g.moveTo(cx + 94, cy)
      g.lineTo(cx + 94, cy + 108)
      g.moveTo(cx, cy + 54)
      g.lineTo(cx + 142, cy + 54)
      g.stroke()
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }, [base, label])
}

/** Rounded-rectangle face with planar UVs so the painted texture is never smeared across the bevel. */
function useFaceGeometry(w: number, h: number, r: number) {
  return useMemo(() => {
    const shape = new THREE.Shape()
    const x = -w / 2
    const y = -h / 2
    shape.moveTo(x + r, y)
    shape.lineTo(x + w - r, y)
    shape.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
    shape.lineTo(x + w, y + h - r)
    shape.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
    shape.lineTo(x + r, y + h)
    shape.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
    shape.lineTo(x, y + r)
    shape.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
    const geo = new THREE.ShapeGeometry(shape, 12)
    const pos = geo.attributes.position
    const uv = geo.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h)
    return geo
  }, [w, h, r])
}

function Card({
  index,
  colors,
  label,
  animate,
}: {
  index: number
  colors: [string, string, string]
  label: string | null
  animate: boolean
}) {
  const group = useRef<THREE.Group>(null)
  const face = useFaceTexture(colors, label)
  const faceGeo = useFaceGeometry(CARD_W - 0.016, CARD_H - 0.016, 0.108)
  const rest = useMemo(
    () => ({
      y: 0.46 - index * 0.46,
      z: -index * 0.34,
      rot: -0.1 * index,
    }),
    [index],
  )

  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
    // Critically damped follow of the pointer; the back cards lag slightly for parallax depth.
    const lag = 1 - Math.exp(-dt * (7 - index * 1.6))
    const px = animate ? state.pointer.x : 0
    const py = animate ? state.pointer.y : 0
    const t = animate ? state.clock.elapsedTime : 0
    g.rotation.y += (px * 0.38 - g.rotation.y) * lag
    g.rotation.x += (-py * 0.26 - g.rotation.x) * lag
    g.rotation.z = rest.rot + Math.sin(t * 0.6 + index) * 0.012
    g.position.y = rest.y + Math.sin(t * 0.8 + index * 1.7) * 0.025
    g.position.z = rest.z
  })

  return (
    <group ref={group} position={[0, rest.y, rest.z]}>
      <RoundedBox args={[CARD_W, CARD_H, CARD_D]} radius={0.12} smoothness={6}>
        <meshPhysicalMaterial color={colors[1]} roughness={0.45} metalness={0.1} clearcoat={0.6} />
      </RoundedBox>
      <mesh geometry={faceGeo} position={[0, 0, CARD_D / 2 + 0.002]}>
        <meshPhysicalMaterial
          map={face}
          roughness={0.38}
          metalness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.08}
          envMapIntensity={0.9}
        />
      </mesh>
    </group>
  )
}

export default function WalletScene({ animate }: Props) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      frameloop={animate ? 'always' : 'demand'}
      camera={{ position: [0, 0, 6.2], fov: 32 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'default' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
      }}
      aria-hidden="true"
    >
      {/* Procedural studio lighting: nothing is downloaded, so it works offline and under CSP. */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3.2} position={[-4, 3, 3]} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[4, -1, 4]} scale={[4, 4, 1]} color="#bfe9ff" />
        <Lightformer form="ring" intensity={2} position={[0, 4, -3]} scale={4} color="#d7ccff" />
      </Environment>
      <ambientLight intensity={0.55} />
      <directionalLight position={[-3, 4, 5]} intensity={1.1} />
      <group rotation={[0.06, -0.18, 0.04]}>
        <Card index={2} colors={['#d5ceef', '#968ac3', '#6378a8']} label={null} animate={animate} />
        <Card index={1} colors={['#c6f7e0', '#6aa99b', '#55867d']} label={null} animate={animate} />
        <Card index={0} colors={['#4d8a95', '#2c5f6c', '#8fc0b0']} label="SmartCard" animate={animate} />
      </group>
    </Canvas>
  )
}
