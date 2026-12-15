import { useId } from 'react'

const palettes = [
  ['#C3DCE9', '#FFF5DA', '#D8B88C', '#A76842', '#9D5337', '#375768', '#5C824F'],
  ['#BDDCE9', '#E39C73', '#A9644E', '#FFEBCD', '#CFD3C3', '#344F5E', '#486F56'],
  ['#DCE5CC', '#E8E2CD', '#BAB6A5', '#758D83', '#345E58', '#23454A', '#638445'],
  ['#F7D9B6', '#F8E8D0', '#D5AE88', '#AD664C', '#844532', '#665752', '#847E42'],
  ['#C9DEE2', '#C1C3B9', '#8A9A99', '#FEF3DF', '#CB8E5C', '#394D55', '#34755B'],
  ['#E7DECF', '#F6E8D2', '#BDA785', '#AB7356', '#D7A25F', '#34434B', '#497365'],
]

/** Decorative streetscapes. No attempt to reconstruct a particular property. */
export function Facade({ id }: { id: string }) {
  const seed = [...id].reduce((n, c) => n * 31 + c.charCodeAt(0), 0) % 9503
  const idx = id === 'gaqzdKHt' ? 0 : id === 'gaLPri5_' ? 1 : seed % palettes.length
  const [sky, wall, shade, trim, accent, glass, leaf] = palettes[idx]
  const uid = useId()
  const rows = idx % 3 === 0 ? 4 : 3
  const step = rows === 4 ? 30 : 37
  const roof = 163 - rows * step
  const balcony = idx % 2 === 0
  return (
    <svg className="facade" aria-hidden="true" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={uid}>
          <stop stopColor={sky} />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".4" />
        </linearGradient>
        <pattern id={uid + 'b'} width="12" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 0H12M0 3H12M0 0V3M6 3V6" stroke="#674333" strokeOpacity=".2" strokeWidth=".7" />
        </pattern>
        <g id={uid + 'w'}>
          <rect width="22" height="19" fill={shade} />
          <rect x="1" y="1" width="21" height="18" fill={glass} />
          <path d="M1 16 15 1h7L6 19H1Z" fill="#ffffff" opacity=".16" />
          <path d="M11 1V19M1 6H22" stroke={wall} strokeWidth="1.2" />
          <path d="M-1 20H24" stroke={trim} strokeWidth="2" />
        </g>
        <g id={uid + 'tree'}>
          <path d="M0 0V-56M0-15L-12-36M0-23L10-44" stroke="#65503B" strokeWidth="3" fill="none" />
          <g fill={leaf}>
            <ellipse cy="-52" rx="15" ry="30" />
            <circle cx="-10" cy="-41" r="13" />
            <circle cx="10" cy="-45" r="12" />
          </g>
          <path d="M-8-24Q-30-40-13-55Q-11-80 3-81Q-5-68-2-55Q-18-43-8-24" fill="#E0EF9F" opacity=".36" />
          <path
            d="M0-12V-55M0-31L-8-45M0-37L10-51"
            stroke="#314C38"
            strokeWidth="1.5"
            opacity=".5"
            fill="none"
          />
        </g>
      </defs>
      <rect width="200" height="200" fill={sky} />
      <rect width="200" height="200" fill={'url(#' + uid + ')'} />
      <circle cx={idx % 2 ? 40 : 151} cy="32" r="20" fill="#FFF6CF" opacity=".84" />
      <path d="M0 91 40 56 56 68 123 26 180 77 200 68V200H0Z" fill="#799294" opacity=".29" />
      <path d="M0 195V82H23V70H49V113H151V96H170V65H198V105H200V200Z" fill="#9AACA7" />
      <g transform={idx % 2 ? 'translate(200) scale(-1 1)' : ''}>
        <g transform="translate(39,0) skewY(-6)">
          <path d={'M0 ' + roof + 'L-24 ' + (roof + 10) + 'V190H0Z'} fill={shade} />
          <rect y={roof} width="122" height={193 - roof} fill={wall} />
          <rect x="36" y={roof} width="44" height={166 - roof} fill={trim} />
          <rect x="36" y={roof} width="44" height={166 - roof} fill={'url(#' + uid + 'b)'} />
          <path d={'M-3 ' + roof + 'H126'} stroke={accent} strokeWidth="5" />
          <rect x="23" y={roof - 9} width="30" height="7" fill={shade} />
          <path d={'M100 ' + roof + 'v-16m-7 4h14m-12-3h10'} stroke={glass} strokeWidth="1.2" />
          {Array.from({ length: rows }, (_, i) => (
            <g key={i} transform={'translate(0 ' + (roof + 6 + i * step) + ')'}>
              <use href={'#' + uid + 'w'} x="7" />
              <use href={'#' + uid + 'w'} x="47" />
              <use href={'#' + uid + 'w'} x="91" />
              <path d="M0 -3H122V1H0Z" fill="#4B372A" opacity=".13" />
              <g transform={'translate(' + (balcony ? 81 : 33) + ' 0)'}>
                <path d="M0 22H43L38 27H0Z" fill="#39291E" opacity=".22" />
                <rect y="20" width="44" height="4" fill={wall} />
                <path
                  d="M1 20V12H43V20M7 12V20M13 12V20M19 12V20M25 12V20M31 12V20M37 12V20"
                  fill="none"
                  stroke={glass}
                  strokeWidth="1"
                />
                {(i + idx) % 2 === 0 && (
                  <g>
                    <circle cx="10" cy="12" r="5" fill={leaf} />
                    <circle cx="6" cy="10" r="3" fill={leaf} />
                    <rect x="6" y="15" width="9" height="5" fill="#A3543B" />
                  </g>
                )}
              </g>
              <path d="M-16 7L-8 4V20L-16 23Z" fill={glass} opacity=".7" />
            </g>
          ))}
          <rect x="0" y="163" width="122" height="30" fill={shade} />
          <rect x="8" y="166" width="48" height="26" fill={glass} />
          <path d="M14 166V192M22 166V192M30 166V192M38 166V192M46 166V192" stroke={shade} />
          <rect x="76" y="166" width="20" height="27" fill={trim} />
        </g>
        <use href={'#' + uid + 'tree'} transform="translate(172 186) scale(1.17)" />
        <use href={'#' + uid + 'tree'} transform="translate(25 194) scale(1.32)" />
        <use href={'#' + uid + 'tree'} transform="translate(194 193) scale(.8)" />
      </g>
      <path d="M0 194 200 183V200H0Z" fill="#98A49E" />
    </svg>
  )
}
