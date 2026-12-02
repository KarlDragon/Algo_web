import {
  SPEED_PRESETS,
  stepIntervalMs,
  type Frame,
  type GraphDefinition,
} from '../utils/simulationEngine'

export function SimulationStage({
  kind,
  frame,
  graph,
  speed = 1,
  compact = false,
}: {
  kind: 'array' | 'graph'
  frame: Frame
  graph?: GraphDefinition
  speed?: number
  compact?: boolean
}) {
  const transitionMs = Math.min(250, Math.max(60, Math.round(stepIntervalMs(speed) * 0.6)))
  if (kind === 'graph') {
    if (!graph) throw new Error('Graph simulation is missing its input graph.')
    const positions = graph.nodes.map((_, index) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * index) / graph.nodes.length
      return {
        x: 500 + 400 * Math.cos(angle),
        y: 240 + 170 * Math.sin(angle),
      }
    })
    return (
      <div className={`sim-stage${compact ? ' sim-stage-compact' : ''}`}>
        <div className="graph-input-summary">
          <div><strong>Đỉnh:</strong><span>{graph.nodes.join(', ')}</span></div>
          <div><strong>Cạnh vô hướng:</strong><span>{graph.edges.map(({ from, to, weight }) => `${graph.nodes[from]}-${graph.nodes[to]} (${weight})`).join(' · ')}</span></div>
          <div><strong>Bắt đầu:</strong><span>{graph.nodes[graph.startNode]}</span></div>
        </div>
        <div className="sim-graph" role="img" aria-label={`Đồ thị đầu vào gồm các đỉnh ${graph.nodes.join(', ')} và các cạnh có trọng số`}>
          <svg aria-hidden="true" className="graph-edges" preserveAspectRatio="none" viewBox="0 0 1000 480">
            {graph.edges.map(({ from, to, weight }) => {
              const start = positions[from]
              const end = positions[to]
              const middleX = (start.x + end.x) / 2
              const middleY = (start.y + end.y) / 2
              return (
                <g key={`${from}-${to}`}>
                  <line className="graph-edge" x1={start.x} y1={start.y} x2={end.x} y2={end.y} />
                  <rect className="graph-edge-weight-bg" height="28" rx="12" width="38" x={middleX - 19} y={middleY - 14} />
                  <text className="graph-edge-weight" textAnchor="middle" x={middleX} y={middleY + 5}>{weight}</text>
                </g>
              )
            })}
          </svg>
          {graph.nodes.map((node, index) => (
            <span
              className={`graph-node${frame.active.includes(index) ? ' graph-node-active' : frame.visited?.includes(index) ? ' graph-node-visited' : ''}`}
              key={node}
              style={{ left: `${positions[index].x / 10}%`, top: `${positions[index].y / 4.8}%` }}
            >
              <span>{frame.nodeLabels?.[index] ?? node}</span>
              {frame.nodeValues && <small>{frame.nodeValues[index]}</small>}
            </span>
          ))}
        </div>
      </div>
    )
  }

  const max = Math.max(...frame.values, 1)
  return (
    <div className={`sim-stage${compact ? ' sim-stage-compact' : ''}`}>
      <div className="sim-bars" aria-label={`Mảng: ${frame.values.join(', ')}`}>
        {frame.values.map((value, index) => (
          <div className="sim-bar-column" key={`${index}-${value}`}>
            <span className="sim-value">{value}</span>
            <div
              className={`sim-bar${frame.sorted.includes(index) ? ' sim-bar-sorted' : frame.active.includes(index) ? ' sim-bar-active' : ''}`}
              style={{
                height: `${Math.max(8, (value / max) * 82)}%`,
                transitionDuration: `${transitionMs}ms`,
              }}
            />
            <small>{index}</small>
          </div>
        ))}
      </div>
    </div>
  )
}

export function SpeedControl({
  speed,
  onChange,
}: {
  speed: number
  onChange: (nextSpeed: number) => void
}) {
  const currentIndex = SPEED_PRESETS.indexOf(speed as (typeof SPEED_PRESETS)[number])

  function stepDown() {
    if (currentIndex > 0) {
      onChange(SPEED_PRESETS[currentIndex - 1])
    } else {
      const lower = [...SPEED_PRESETS].reverse().find((s) => s < speed)
      onChange(lower ?? SPEED_PRESETS[0])
    }
  }

  function stepUp() {
    if (currentIndex >= 0 && currentIndex < SPEED_PRESETS.length - 1) {
      onChange(SPEED_PRESETS[currentIndex + 1])
    } else {
      const higher = SPEED_PRESETS.find((s) => s > speed)
      onChange(higher ?? SPEED_PRESETS[SPEED_PRESETS.length - 1])
    }
  }

  return (
    <div className="sim-speed" role="group" aria-label="Tốc độ chạy mô phỏng">
      <span className="sim-speed-label">Tốc độ</span>
      <button
        aria-label="Giảm tốc độ"
        className="sim-speed-step"
        disabled={speed <= SPEED_PRESETS[0]}
        onClick={stepDown}
        type="button"
      >
        −
      </button>
      <div className="sim-speed-presets">
        {SPEED_PRESETS.map((preset) => (
          <button
            aria-pressed={speed === preset}
            className={`sim-speed-pill${speed === preset ? ' sim-speed-pill-active' : ''}`}
            key={preset}
            onClick={() => onChange(preset)}
            type="button"
          >
            {preset}x
          </button>
        ))}
      </div>
      <button
        aria-label="Tăng tốc độ"
        className="sim-speed-step"
        disabled={speed >= SPEED_PRESETS[SPEED_PRESETS.length - 1]}
        onClick={stepUp}
        type="button"
      >
        +
      </button>
      <small className="sim-speed-ms">{stepIntervalMs(speed)} ms/bước</small>
    </div>
  )
}
