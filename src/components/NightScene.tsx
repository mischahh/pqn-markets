// Moonlit wasteland with distant watchtowers. Pure SVG/CSS, no images.
function Tower({ x, y, s, fill }: { x: number; y: number; s: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill}>
      <path d="M-11 -58 0 -63 11 -58Z" />
      <rect x="-8" y="-57" width="16" height="8" />
      <rect x="-10" y="-49" width="20" height="2" />
      <path d="M-7 -47h2.2l-3.4 47h-2.4Zm12 0h2.2L10.6 0H8.2Z" />
      <path d="M-6.4 -40 7.6 -6.5 6.4 -5.8-7.6-39.3Zm12.8 0L-7.6-6.5l-1.2-.7L5.2-40.7Z" />
    </g>
  );
}

const STARS = [[6, 12], [14, 30], [22, 8], [31, 22], [38, 6], [47, 16], [55, 9], [61, 27], [69, 14], [76, 5], [83, 24], [91, 11], [96, 33], [3, 40], [44, 36], [72, 38]];

export function NightScene() {
  return (
    <div className="night-scene" aria-hidden>
      {STARS.map(([x, y], i) => <span key={i} className="star" style={{ left: `${x}%`, top: `${y}%`, opacity: i % 2 ? 0.35 : 0.7 }} />)}
      <div className="moon" />
      <svg className="land" viewBox="0 0 1600 260" preserveAspectRatio="xMidYMax slice">
        {/* Ruins */}
        <g fill="#14273B">
          <path d="M40 150V60h16V30h10v30h8V0h14v60h10V36h12v114Z" />
          <path d="M1470 160V70h12V30h14v40h10V0h12v70h22V34h14v126Z" />
          <path d="M1390 165v-60a26 26 0 0 1 52 0v60h-10v-60a16 16 0 0 0-32 0v60Z" />
        </g>
        {/* Far hills */}
        <path d="M0 150 C180 90 300 110 460 125 S760 70 920 105 1220 70 1400 105 1600 95 1600 95V260H0Z" fill="#14263A" />
        <Tower x={330} y={120} s={0.9} fill="#14263A" />
        <Tower x={1250} y={92} s={0.75} fill="#14263A" />
        <Tower x={760} y={92} s={0.55} fill="#14263A" />
        {/* Mid hills */}
        <path d="M0 195 C200 150 380 178 560 182 S880 150 1080 176 1380 150 1600 172V260H0Z" fill="#0F1D2B" />
        <Tower x={1090} y={176} s={1.2} fill="#0F1D2B" />
        <Tower x={190} y={178} s={0.8} fill="#0F1D2B" />
        {/* Foreground */}
        <path d="M0 236 C240 214 480 226 760 222 S1280 210 1600 226V260H0Z" fill="#0B1520" />
      </svg>
    </div>
  );
}
