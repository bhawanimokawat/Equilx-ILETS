import { useState } from "react";
import { Target } from "lucide-react";
import { BRAND, TEXT_MAIN, TEXT_SOFT, SURFACE, getDate, getShortDate } from ".././ResultPageModal";

export function TrendChart({ points, color, target, showTarget, onOpen }) {
  const [hover, setHover] = useState(null);

  if (!points?.length) return null;

  const W = 640;
  const H = 240;
  const L = 34;
  const R = 18;
  const T = 22;
  const B = 30;

  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values, showTarget ? target : 0);

  let hi = Math.min(9, Math.ceil(max) + 1);
  let lo = Math.max(0, Math.floor(min) - 1);

  if (hi - lo < 3) lo = Math.max(0, hi - 3);

  const n = points.length;
  const plotWidth = W - L - R;
  const plotHeight = H - T - B;

  const x = (index) =>
    n === 1 ? L + plotWidth / 2 : L + (index * plotWidth) / (n - 1);

  const y = (value) => T + ((hi - value) / (hi - lo)) * plotHeight;

  const ticks = [];
  for (let tick = lo; tick <= hi; tick += 1) ticks.push(tick);

  const line = points
    .map((point, index) => `${index ? "L" : "M"}${x(index)} ${y(point.value)}`)
    .join(" ");

  const area = `${line} L${x(n - 1)} ${y(lo)} L${x(0)} ${y(lo)} Z`;
  const activeIndex = hover ?? n - 1;
  const active = points[activeIndex];

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label="Band score trend chart"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={L}
              x2={W - R}
              y1={y(tick)}
              y2={y(tick)}
              stroke="#E8EAF0"
              strokeWidth="1"
              className="dark:stroke-[#393440]"
            />
            <text x={L - 8} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="#898394">
              {tick}
            </text>
          </g>
        ))}

        {showTarget && target >= lo && target <= hi && (
          <g>
            <line
              x1={L}
              x2={W - R}
              y1={y(target)}
              y2={y(target)}
              stroke={BRAND}
              strokeWidth="1.5"
              strokeDasharray="5 5"
              opacity="0.7"
            />
            <text
              x={W - R}
              y={y(target) - 6}
              textAnchor="end"
              fontSize="11"
              fontWeight="700"
              fill={BRAND}
            >
              Target {target.toFixed(1)}
            </text>
          </g>
        )}

        {n > 1 && <path d={area} fill={color} opacity="0.08" />}

        {n > 1 && (
          <path
            d={line}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {points.map((point, index) => {
          const isActive = index === activeIndex;

          return (
            <g key={point.id}>
              {(n <= 6 || isActive) && (
                <text
                  x={x(index)}
                  y={y(point.value) - 12}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fill={color}
                >
                  {point.value.toFixed(1)}
                </text>
              )}

              <circle
                cx={x(index)}
                cy={y(point.value)}
                r={isActive ? 7 : 5}
                fill={isActive ? color : "#FFFFFF"}
                stroke={color}
                strokeWidth="2.5"
              />

              {(n <= 6 || isActive || index === 0 || index === n - 1) && (
                <text x={x(index)} y={H - 8} textAnchor="middle" fontSize="10" fill="#898394">
                  {getShortDate(point.date)}
                </text>
              )}

              <circle
                cx={x(index)}
                cy={y(point.value)}
                r="16"
                fill="transparent"
                className="cursor-pointer"
                tabIndex={0}
                role="button"
                aria-label={`${point.name}, band ${point.value.toFixed(1)}`}
                onMouseEnter={() => setHover(index)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(index)}
                onBlur={() => setHover(null)}
                onClick={() => onOpen(point.test)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onOpen(point.test);
                  }
                }}
              />
            </g>
          );
        })}
      </svg>

      {active && (
        <div
          className={`mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2.5 ${SURFACE}`}
        >
          <p className={`min-w-0 truncate text-xs ${TEXT_SOFT}`}>
            <span className={`font-extrabold ${TEXT_MAIN}`}>{active.name}</span>
            {" · "}
            {getDate(active.date)}
            {" · "}
            <span className="font-extrabold" style={{ color }}>
              Band {active.value.toFixed(1)}
            </span>
          </p>
          <button
            type="button"
            onClick={() => onOpen(active.test)}
            className="text-xs font-bold text-[#FF456C] hover:underline"
          >
            View details
          </button>
        </div>
      )}
    </div>
  );
}

// =====================================================
// MAIN PAGE
// =====================================================

