// Input: OpenFreeMap 20261214_190122_pt planet tiles. See public/map/README.md.
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
const dir = process.argv[2]
if (!dir) throw Error('Provide a directory of koja-ofm-X-Y.pbf files')
mkdirSync('public/map', { recursive: true })
const layers = {
  residential: ['#EBEAE5'],
  industrial: ['#E1E3E2'],
  university: ['#E0E2E9'],
  hospital: ['#EFE1DD'],
  grass: ['#C4DCC3'],
  wood: ['#B5D6B6'],
  park: ['#BEDCBF'],
  water: ['#A4D7E5'],
  river: ['none', '#a9d8e6', 1.8],
  rail: ['none', '#cfcecb', 1],
  minor: ['none', '#ffffff', 0.9],
  tertiary: ['none', '#fff', 1.75],
  secondary: ['none', '#fff', 2.45],
  primary: ['none', '#fff', 3.3],
  trunk: ['none', '#fff', 4.15],
  motorway: ['none', '#fff', 4.15],
}
for (const z of [11, 12])
  for (let x = z === 12 ? 2630 : 1314; x <= (z === 12 ? 2635 : 1317); x++)
    for (let y = z === 12 ? 1610 : 805; y <= (z === 12 ? 1613 : 807); y++) {
      if (z === 11 && x >= 1315 && y <= 806) continue
      let bytes = readFileSync(join(dir, 'koja-ofm-' + x + '-' + y + '.pbf'))
      if (bytes[0] === 31) bytes = gunzipSync(bytes)
      const tile = new VectorTile(new PbfReader(bytes)),
        paths = {}
      for (const name of ['landuse', 'landcover', 'park', 'water', 'waterway', 'transportation']) {
        const layer = tile.layers[name]
        if (!layer) continue
        for (let i = 0; i < layer.length; i++) {
          const ft = layer.feature(i)
          let k = ft.properties.class
          if (name === 'water' || name === 'park') k = name
          if (name === 'waterway') k = 'river'
          if (['stadium', 'cemetery'].includes(k)) k = 'grass'
          if (!Object.hasOwn(layers, k)) continue
          const d = ft
            .loadGeometry()
            .map((r) => 'M' + r.map((p) => p.x + ',' + p.y).join(' ') + (ft.type === 3 ? 'Z' : ''))
            .join('')
          paths[k] = (paths[k] || '') + d
        }
      }
      let svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 4096 4096" stroke-linecap="round" stroke-linejoin="round"><path fill="#f3f2ef" d="M0 0H4096V4096H0Z"/>'
      for (const [k, [fill, stroke, width]] of Object.entries(layers)) {
        if (!paths[k]) continue
        const scale = z === 12 ? 12 : 7
        if (width >= 2.45)
          svg +=
            '<path d="' +
            paths[k] +
            '" fill="none" stroke="#d6d5ce" stroke-width="' +
            (width + 1.3) * scale +
            '"/>'
        svg +=
          '<path d="' +
          paths[k] +
          '" fill="' +
          fill +
          '"' +
          (width ? ' stroke="' + stroke + '" stroke-width="' + width * scale + '"' : '') +
          '/>'
      }
      writeFileSync('public/map/' + x + '-' + y + '.svg', svg + '</svg>')
    }
