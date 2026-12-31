

export function ScoreChart({ data }) {
  const points = data.map((item, index) => ({
    ...item,
    x: 40 + index * (320 / Math.max(data.length - 1, 1)),
    y: 150 - ((item.score - 5) / 4) * 120,
  }));

  const line = points.map((point) => `${point.x},${point.y}`).join(" ");
  const area = `40,150 ${line} ${points[points.length - 1]?.x || 360},150`;

  return (
    <div className="w-full">
      <div className="mb-3 flex items-center gap-2 text-xs text-slate-500 dark:text-[#B0A5BD]">
        <span className="h-2.5 w-2.5 rounded-full bg-[#FF4778]" />
        Average IELTS band score
      </div>

      <svg
        viewBox="0 0 390 195"
        className="w-full"
        role="img"
        aria-label="Average IELTS band score trend"
      >
        {[30, 60, 90, 120, 150].map((y) => (
          <g key={y}>
            <line
              x1="35"
              y1={y}
              x2="370"
              y2={y}
              stroke="#64748B"
              strokeOpacity="0.22"
              strokeDasharray="4 4"
            />

            <text
              x="25"
              y={y + 4}
              textAnchor="end"
              fontSize="10"
              fill="#94A3B8"
            >
              {(9 - ((y - 30) / 120) * 4).toFixed(0)}
            </text>
          </g>
        ))}

        <polygon points={area} fill="#FF4778" fillOpacity="0.10" />

        <polyline
          points={line}
          fill="none"
          stroke="#FF4778"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((point) => (
          <g key={point.month}>
            <circle
              cx={point.x}
              cy={point.y}
              r="4"
              fill="#FF4778"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />

            <text
              x={point.x}
              y="174"
              textAnchor="middle"
              fontSize="10"
              fill="#94A3B8"
            >
              {point.month}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

