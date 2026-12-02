import { GRAPH_EDGES, SPEED_PRESETS, stepIntervalMs, type Frame } from '../utils/simulationEngine'

export function SimulationStage({
  kind,
  frame,
  speed = 1,
  compact = false,
}: {
  kind: 'array' | 'graph'
  frame: Frame
  speed?: number
  compact?: boolean
}) {
  const transitionMs = Math.min(250, Math.max(60, Math.round(stepIntervalMs(speed) * 0.6)))
  if (kind === 'graph') {
    return (
      <div className={`sim-stage${compact ? ' sim-stage-compact' : ''}`}>
        <div className="sim-graph">
          {GRAPH_EDGES.map(([from, to]) => <span className="graph-edge" key={`${from}-${to}`} />)}
          {Array.from({ length: 6 }, (_, index) => (
            <span
              className={`graph-node${frame.active.includes(index) ? ' graph-node-active' : frame.visited?.includes(index) ? ' graph-node-visited' : ''}`}
              key={index}
            >
              {frame.nodeLabels?.[index] ?? String.fromCharCode(65 + index)}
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
