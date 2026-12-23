'use client'

import React, { useMemo } from 'react'

/**
 * Self-contained, zero-dependency ISO/IEC 18004 QR Code SVG generator (Byte mode, ECC Level M).
 * Renders TOTP otpauth:// URIs 100% locally in the browser so authenticator secrets never leave the device.
 */

const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x = (x << 1) ^ (x & 0x80 ? 0x11d : 0)
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGeneratorPoly(ecLen: number): Uint8Array {
  let poly = new Uint8Array([1])
  for (let i = 0; i < ecLen; i++) {
    const next = new Uint8Array(poly.length + 1)
    const factor = GF_EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], factor)
    }
    poly = next
  }
  return poly
}

function rsRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLen)
  const res = new Uint8Array(ecLen)
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0]
    res.copyWithin(0, 1)
    res[ecLen - 1] = 0
    for (let j = 0; j < ecLen; j++) {
      res[j] ^= gfMul(gen[j + 1], factor)
    }
  }
  return res
}

// Version specs for ECC Level M: [version, totalCodewords, ecPerBlock, numBlocksGroup1, dataPerBlockG1, numBlocksG2, dataPerBlockG2, alignCenters]
interface QrSpec {
  version: number
  size: number
  ecPerBlock: number
  g1Blocks: number
  g1Data: number
  g2Blocks: number
  g2Data: number
  align: number[]
}

const SPECS_M: QrSpec[] = [
  { version: 1, size: 21, ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, align: [] },
  { version: 2, size: 25, ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, align: [6, 18] },
  { version: 3, size: 29, ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, align: [6, 22] },
  { version: 4, size: 33, ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, align: [6, 26] },
  { version: 5, size: 37, ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, align: [6, 30] },
  { version: 6, size: 41, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, align: [6, 34] },
  { version: 7, size: 45, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, align: [6, 22, 38] },
  { version: 8, size: 49, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, align: [6, 24, 42] },
  { version: 9, size: 53, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, align: [6, 26, 46] },
  { version: 10, size: 57, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, align: [6, 28, 50] },
]

// Format info bits for ECC M (00) with mask 0..7 (pre-masked with 0x5412)
const FORMAT_M = [0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0]
const VERSION_BITS: Record<number, number> = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
}

function encodeQrMatrix(text: string): boolean[][] | null {
  const bytes = new TextEncoder().encode(text)
  const spec = SPECS_M.find((s) => {
    const cap = s.g1Blocks * s.g1Data + s.g2Blocks * s.g2Data
    const headerBits = 4 + (s.version >= 10 ? 16 : 8)
    return bytes.length * 8 + headerBits <= cap * 8
  })
  if (!spec) return null

  const totalData = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data
  const bits: number[] = []
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1)
  }

  // Byte mode indicator 0100
  pushBits(0b0100, 4)
  pushBits(bytes.length, spec.version >= 10 ? 16 : 8)
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8)

  const maxBits = totalData * 8
  const term = Math.min(4, maxBits - bits.length)
  for (let i = 0; i < term; i++) bits.push(0)
  while (bits.length % 8 !== 0) bits.push(0)

  const dataBytes = new Uint8Array(totalData)
  for (let i = 0; i < bits.length / 8; i++) {
    let b = 0
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j]
    dataBytes[i] = b
  }
  const padCycle = [0xec, 0x11]
  for (let i = bits.length / 8, p = 0; i < totalData; i++, p++) {
    dataBytes[i] = padCycle[p & 1]
  }

  // Split into RS blocks and interleave
  const blocks: Uint8Array[] = []
  const ecs: Uint8Array[] = []
  let offset = 0
  for (let i = 0; i < spec.g1Blocks; i++) {
    const blk = dataBytes.subarray(offset, offset + spec.g1Data)
    blocks.push(blk)
    ecs.push(rsRemainder(blk, spec.ecPerBlock))
    offset += spec.g1Data
  }
  for (let i = 0; i < spec.g2Blocks; i++) {
    const blk = dataBytes.subarray(offset, offset + spec.g2Data)
    blocks.push(blk)
    ecs.push(rsRemainder(blk, spec.ecPerBlock))
    offset += spec.g2Data
  }

  const interleaved: number[] = []
  const maxBlockLen = Math.max(spec.g1Data, spec.g2Data)
  for (let i = 0; i < maxBlockLen; i++) {
    for (const blk of blocks) {
      if (i < blk.length) interleaved.push(blk[i])
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const ec of ecs) interleaved.push(ec[i])
  }

  const size = spec.size
  const modules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false))
  const isFunc: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false))

  const setFunc = (r: number, c: number, dark: boolean) => {
    modules[r][c] = dark
    isFunc[r][c] = true
  }

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r
        const cc = left + c
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6
        const border = r === 0 || r === 6 || c === 0 || c === 6
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4
        setFunc(rr, cc, inOuter && (border || center))
      }
    }
  }
  drawFinder(0, 0)
  drawFinder(0, size - 7)
  drawFinder(size - 7, 0)

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0)
    setFunc(i, 6, i % 2 === 0)
  }

  // Alignment patterns
  for (const r of spec.align) {
    for (const c of spec.align) {
      if (isFunc[r][c]) continue
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc))
          setFunc(r + dr, c + dc, dist !== 1)
        }
      }
    }
  }

  // Dark module & reserve format areas
  setFunc(size - 8, 8, true)
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      isFunc[8][i] = true
      isFunc[i][8] = true
    }
  }
  for (let i = size - 8; i < size; i++) {
    isFunc[8][i] = true
    isFunc[i][8] = true
  }

  // Version info for v7+
  if (spec.version >= 7 && VERSION_BITS[spec.version]) {
    const vbits = VERSION_BITS[spec.version]
    for (let i = 0; i < 18; i++) {
      const bit = ((vbits >>> i) & 1) === 1
      const r = Math.floor(i / 3)
      const c = size - 11 + (i % 3)
      setFunc(r, c, bit)
      setFunc(c, r, bit)
    }
  }

  // Place data bits (mask 0: (r + c) % 2 === 0)
  const maskId = 0
  let bitIdx = 0
  const totalBits = interleaved.length * 8
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5
    const upward = ((size - 1 - col) >> 1) % 2 === 0
    for (let i = 0; i < size; i++) {
      const row = upward ? size - 1 - i : i
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx
        if (isFunc[row][c]) continue
        let dark = false
        if (bitIdx < totalBits) {
          dark = ((interleaved[bitIdx >> 3] >>> (7 - (bitIdx & 7))) & 1) === 1
          bitIdx++
        }
        if ((row + c) % 2 === 0) dark = !dark
        modules[row][c] = dark
      }
    }
  }

  // Write format info
  const fmt = FORMAT_M[maskId]
  for (let i = 0; i <= 5; i++) modules[8][i] = ((fmt >>> (14 - i)) & 1) === 1
  modules[8][7] = ((fmt >>> 8) & 1) === 1
  modules[8][8] = ((fmt >>> 7) & 1) === 1
  modules[7][8] = ((fmt >>> 6) & 1) === 1
  for (let i = 0; i <= 5; i++) modules[5 - i][8] = ((fmt >>> (5 - i)) & 1) === 1
  for (let i = 0; i <= 7; i++) modules[8][size - 1 - i] = ((fmt >>> i) & 1) === 1
  for (let i = 0; i <= 6; i++) modules[size - 7 + i][8] = ((fmt >>> (14 - i)) & 1) === 1

  return modules
}

export function QrCodeSvg({ value, size = 184 }: { value: string; size?: number }) {
  const matrix = useMemo(() => encodeQrMatrix(value), [value])

  if (!matrix) {
    return (
      <div className="rounded-xl border border-black/10 dark:border-white/10 p-4 text-xs text-[rgb(var(--text-secondary))]">
        Copy the manual setup key below into your authenticator app.
      </div>
    )
  }

  const quiet = 4
  const dim = matrix.length + quiet * 2
  const rects: React.ReactNode[] = []
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        rects.push(<rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1} height={1} />)
      }
    }
  }

  return (
    <svg
      role="img"
      aria-label="Authenticator QR code"
      width={size}
      height={size}
      viewBox={`0 0 ${dim} ${dim}`}
      shapeRendering="crispEdges"
      className="rounded-xl bg-white p-2 shadow-sm border border-black/10"
    >
      <rect x={0} y={0} width={dim} height={dim} fill="#ffffff" />
      <g fill="#0b1020">{rects}</g>
    </svg>
  )
}
