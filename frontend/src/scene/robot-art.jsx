export function RobotArt({ accent }) {
  return (
    <g>
      <rect x={-8} y={-13} width={7} height={4} rx={1.5} fill="#1e222a" />
      <rect x={1} y={-13} width={7} height={4} rx={1.5} fill="#1e222a" />
      <rect x={-8} y={9} width={7} height={4} rx={1.5} fill="#1e222a" />
      <rect x={1} y={9} width={7} height={4} rx={1.5} fill="#1e222a" />
      <rect
        x={-11}
        y={-10.5}
        width={22}
        height={21}
        rx={6}
        fill="#ffffff"
        stroke={accent}
        strokeWidth={3}
      />
      <path d="M12.5 -6 Q17 0 12.5 6 Z" fill={accent} />
    </g>
  )
}
