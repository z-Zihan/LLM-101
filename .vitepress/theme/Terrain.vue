<script setup>
// A projected wire grid. The three peaks also anchor the three course entry points.
const peaks = [
  [303, 32, 28, 101],
  [252, 72, 21, 56],
  [356, 75, 22, 49]
]
function project(x, z) {
  const wave = (x, mean, width) => Math.exp(-(((x - mean) / width) ** 2))
  const f = z / 164
  let y = 135 + f * 85 + 4 * Math.sin(x * 0.05 - f * 8) + 3 * Math.cos(x * 0.023 - f * 9)
  for (const [a, b, w, h] of peaks) y -= h * wave(x, a, w + 8 * f) * wave(z, 0, 45)
  y -= (26 * wave(x, 309, 62) + 22 * wave(x, 129, 40) + 18 * wave(x, 211, 38)) * wave(z, 82, 84)
  y += Math.cos(x * 0.045 + z * 0.03) * 12 * wave(z, 78, 50)
  y += 15 * wave(x, 0, 100)
  return [Math.round(x), Math.round(y * 10) / 10]
}
function curve(n, at) {
  return Array.from({ length: n }, (_, i) => (i ? 'L' : 'M') + at(i).join(',')).join('')
}
const lines =
  Array.from({ length: 27 }, (_, i) => curve(70, (j) => project(j * 6 - 12, i * 6.4))).join('') +
  Array.from({ length: 55 }, (_, i) =>
    curve(23, (j) => project(300 + (i * 8 - 300) * (0.94 + j * 0.024), j * 8))
  ).join('')
</script>
<template>
  <svg viewBox="0 0 390 198" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="depth" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="currentColor" />
        <stop offset=".58" stop-color="currentColor" stop-opacity=".68" />
        <stop offset="1" stop-color="currentColor" stop-opacity="0" />
      </linearGradient>
      <linearGradient id="mist">
        <stop stop-color="white" stop-opacity="0" />
        <stop offset=".64" stop-color="white" />
      </linearGradient>
      <mask id="horizon"><rect width="390" height="198" fill="url(#mist)" /></mask>
    </defs>
    <path :d="lines" stroke="url(#depth)" stroke-width=".45" fill="none" mask="url(#horizon)" />
    <circle
      v-for="[x, z] in peaks"
      :key="x"
      :cx="x"
      :cy="project(x, 0)[1]"
      r="4.3"
      fill="currentColor"
      stroke="var(--bg)"
      stroke-width="1.2"
    />
  </svg>
</template>
