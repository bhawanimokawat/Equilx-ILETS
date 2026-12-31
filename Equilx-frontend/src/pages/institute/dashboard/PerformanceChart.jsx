import { Panel } from "./SharedUI.jsx";

export function PerformanceChart() {
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May",
    "Jun", "Jul", "Aug", "Sep", "Oct",
  ];

  const lines = [
    {
      name: "Overall",
      color: "#FF3864",
      values: [4.7, 5.4, 6.2, 6.6, 6.8, 7.1, 7.7, 8.2, 8.7, 9.0, 9.4],
    },
    {
      name: "Listening",
      color: "#A044FF",
      values: [3.8, 4.4, 5.0, 5.3, 5.7, 6.1, 6.5, 6.8, 7.2, 7.5, 8.1],
    },
    {
      name: "Reading",
      color: "#2995FF",
      values: [2.9, 3.3, 3.8, 4.0, 4.4, 4.9, 5.2, 5.7, 6.1, 6.5, 7.0],
    },
    {
      name: "Writing",
      color: "#06C99A",
      values: [2.6, 3.0, 3.5, 3.8, 4.0, 4.5, 4.8, 5.2, 5.8, 6.0, 6.4],
    },
    {
      name: "Speaking",
      color: "#FF9D35",
      values: [2.4, 2.8, 3.2, 3.5, 3.8, 4.1, 4.5, 4.8, 5.2, 5.7, 6.0],
    },
  ];

  const x = (index) => 34 + index * 68;
  const y = (value) => 178 - value * 15.5;

  return (
    <Panel title="Performance Overview" className="xl:col-span-2">
      <div className="mb-3 flex flex-wrap gap-x-3 gap-y-2">
        {lines.map((line) => (
          <span
            key={line.name}
            className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#B0A5BD]"
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: line.color }}
            />
            {line.name}
          </span>
        ))}
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox="0 0 720 230"
          className="w-full"
          role="img"
          aria-label="Institute skill performance trend chart"
        >
          {[0, 2, 4, 6, 8, 10].map((tick) => (
            <g key={tick}>
              <line
                x1="34"
                y1={y(tick)}
                x2="710"
                y2={y(tick)}
                stroke="#8B8494"
                strokeOpacity="0.2"
                strokeWidth="1"
              />

              <text
                x="7"
                y={y(tick) + 4}
                fill="#91899B"
                fontSize="11"
              >
                {tick}
              </text>
            </g>
          ))}

          {months.map((month, index) => (
            <g key={month}>
              <line
                x1={x(index)}
                y1="23"
                x2={x(index)}
                y2="178"
                stroke="#8B8494"
                strokeOpacity="0.12"
              />

              <text
                x={x(index)}
                y="204"
                textAnchor="middle"
                fill="#91899B"
                fontSize="11"
              >
                {month}
              </text>
            </g>
          ))}

          {lines.map((line) => (
            <g key={line.name}>
              <polyline
                points={line.values
                  .map((value, index) => `${x(index)},${y(value)}`)
                  .join(" ")}
                fill="none"
                stroke={line.color}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {line.values.map((value, index) => (
                <circle
                  key={`${line.name}-${index}`}
                  cx={x(index)}
                  cy={y(value)}
                  r="2.5"
                  className="fill-white dark:fill-[#211E27]"
                  stroke={line.color}
                  strokeWidth="1.5"
                />
              ))}
            </g>
          ))}
        </svg>
      </div>
    </Panel>
  );
}

// Band Distribution
