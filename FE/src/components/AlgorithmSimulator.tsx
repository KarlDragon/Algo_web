import { useEffect, useMemo, useState } from 'react'
import type { AlgorithmDetail, BenchmarkResponse, LanguageBenchmarkResult } from '../models/api'
import { ApiError } from '../services/apiClient'
import { benchmarkAlgorithm } from '../services/contentService'
import { formatDuration, languageLabel } from '../utils/formatters'
import {
  createSimulation,
  DEFAULT_GRAPH_INPUT,
  DEFAULT_SIM_VALUES,
  isGraphSlug,
  isSearchSlug,
  parseGraphInput,
  SIMULATABLE_SLUGS,
  stepIntervalMs,
  type Simulation,
} from '../utils/simulationEngine'
import { SimulationStage, SpeedControl } from './SimulationVisuals'

function barWidthPercent(row: LanguageBenchmarkResult, maxMs: number): number {
  if (!row.available || row.elapsed_ms === null || maxMs <= 0) return 0
  const valLog = Math.log10(row.elapsed_ms * 1000 + 1)
  const maxLog = Math.log10(maxMs * 1000 + 1)
  if (maxLog <= 0) return 100
  return Math.max(12, Math.round((valLog / maxLog) * 100))
}

function comparisonNote(
  row: LanguageBenchmarkResult,
  selectedRow: LanguageBenchmarkResult | undefined,
  fastestMs: number | null,
): string {
  if (!row.available || row.elapsed_ms === null) {
    return row.note ?? 'Không khả dụng'
  }
  const parts: string[] = []
  if (fastestMs !== null && Math.abs(row.elapsed_ms - fastestMs) < 1e-6) {
    parts.push('Nhanh nhất')
  }
  if (selectedRow && selectedRow.available && selectedRow.elapsed_ms !== null) {
    if (row.language === selectedRow.language) {
      parts.push('Đang chọn')
    } else if (row.elapsed_ms < selectedRow.elapsed_ms) {
      parts.push(`Nhanh hơn ${(selectedRow.elapsed_ms / row.elapsed_ms).toFixed(1)}x`)
    } else if (row.elapsed_ms > selectedRow.elapsed_ms) {
      parts.push(`Chậm hơn ${(row.elapsed_ms / selectedRow.elapsed_ms).toFixed(1)}x`)
    }
  }
  return parts.join(' · ')
}

type Props = {
  algorithm: AlgorithmDetail
  selectedLanguage: string
  onLanguageChange: (language: string) => void
  benchmark: BenchmarkResponse | null
  onBenchmarkChange: (result: BenchmarkResponse | null) => void
}

export default function AlgorithmSimulator({
  algorithm,
  selectedLanguage,
  onLanguageChange,
  benchmark,
  onBenchmarkChange,
}: Props) {
  const [valuesText, setValuesText] = useState(DEFAULT_SIM_VALUES.join(', '))
  const [targetText, setTargetText] = useState('45')
  const [graphNodesText, setGraphNodesText] = useState(DEFAULT_GRAPH_INPUT.nodes)
  const [graphEdgesText, setGraphEdgesText] = useState(DEFAULT_GRAPH_INPUT.edges)
  const [graphStartText, setGraphStartText] = useState(DEFAULT_GRAPH_INPUT.startNode)
  const [simulation, setSimulation] = useState<Simulation | null>(null)
  const [step, setStep] = useState(0)
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState<number>(1)
  const [error, setError] = useState('')
  const [inputMode, setInputMode] = useState<'current' | 'preset'>('preset')
  const [presetSize, setPresetSize] = useState<number>(500)
  const [arrayOrder, setArrayOrder] = useState<'random' | 'reversed' | 'sorted'>('random')
  const [benchBusy, setBenchBusy] = useState(false)
  const [benchError, setBenchError] = useState('')

  const frame = simulation?.frames[step]
  const isGraph = isGraphSlug(algorithm.slug)
  const canSearch = isSearchSlug(algorithm.slug)
  const availableLanguages = useMemo(() => {
    const fromSamples = algorithm.code_samples.map((s) => s.language.toLowerCase())
    return fromSamples.length ? fromSamples : ['python', 'javascript', 'cpp', 'c']
  }, [algorithm.code_samples])

  useEffect(() => {
    setSimulation(null)
    setStep(0)
    setRunning(false)
    setBenchError('')
  }, [algorithm.id])

  useEffect(() => {
    if (!running || !simulation) return
    const timer = window.setInterval(() => {
      setStep((current) => {
        if (current >= simulation.frames.length - 1) {
          setRunning(false)
          return current
        }
        return current + 1
      })
    }, stepIntervalMs(speed))
    return () => window.clearInterval(timer)
  }, [running, simulation, speed])

  function parseSimulatorInputs(): { values: number[]; target: number } | null {
    const parsed = valuesText.split(',').map((item) => Number(item.trim()))
    if (parsed.length < 2 || parsed.length > 20 || parsed.some((value) => !Number.isFinite(value))) {
      setError('Nhập từ 2 đến 20 số, phân tách bằng dấu phẩy.')
      return null
    }
    const target = Number(targetText)
    if (canSearch && !Number.isFinite(target)) {
      setError('Giá trị cần tìm phải là một số hợp lệ.')
      return null
    }
    return { values: parsed.map((v) => Math.trunc(v)), target: Math.trunc(target) }
  }

  function run() {
    if (isGraph) {
      const parsed = parseGraphInput(graphNodesText, graphEdgesText, graphStartText)
      if (!parsed.ok) {
        setError(parsed.error)
        return
      }
      setSimulation(createSimulation(algorithm.slug, { kind: 'graph', graph: parsed.graph }))
      setStep(0)
      setRunning(false)
      setError('')
      return
    }

    const parsed = parseSimulatorInputs()
    if (!parsed) return
    const result = createSimulation(algorithm.slug, { kind: 'array', ...parsed })
    setSimulation(result)
    setStep(0)
    setRunning(false)
    setError('')
  }

  async function runBenchmark(languageOverride?: string) {
    setBenchBusy(true)
    setBenchError('')
    const lang = languageOverride ?? selectedLanguage
    try {
      let payload: Parameters<typeof benchmarkAlgorithm>[1]
      if (inputMode === 'current' && !isGraph) {
        const parsed = parseSimulatorInputs()
        if (!parsed) {
          setBenchBusy(false)
          return
        }
        payload = {
          language: lang,
          compare_all: true,
          values: parsed.values,
          target: canSearch ? parsed.target : undefined,
          iterations: 400,
        }
      } else {
        payload = {
          language: lang,
          compare_all: true,
          size: isGraph ? Math.min(presetSize, 300) : presetSize,
          order: arrayOrder,
          iterations: presetSize >= 1000 ? 5 : 20,
        }
      }
      const response = await benchmarkAlgorithm(algorithm.slug, payload)
      onBenchmarkChange(response)
    } catch (cause) {
      if (cause instanceof ApiError) setBenchError(cause.message)
      else if (cause instanceof TypeError) setBenchError('Không thể kết nối máy chủ.')
      else setBenchError(cause instanceof Error ? cause.message : 'Không thể đo thời gian chạy.')
    } finally {
      setBenchBusy(false)
    }
  }

  if (!SIMULATABLE_SLUGS.has(algorithm.slug)) {
    return (
      <section className="simulator-panel">
        <div className="section-heading"><div><h3>Mô phỏng từng bước</h3><p>Mô phỏng được đánh dấu cho nội dung này nhưng chưa có bộ trực quan hóa tương ứng ở giao diện.</p></div></div>
      </section>
    )
  }

  const availableRows = benchmark?.results.filter((r) => r.available && r.elapsed_ms !== null) ?? []
  const maxMs = availableRows.length ? Math.max(...availableRows.map((r) => r.elapsed_ms ?? 0)) : 0
  const fastestMs = availableRows.length ? Math.min(...availableRows.map((r) => r.elapsed_ms ?? 0)) : null
  const selectedResult = benchmark?.results.find((r) => r.language === selectedLanguage)

  return (
    <section className="simulator-panel">
      <div className="section-heading">
        <div>
          <h3>Mô phỏng tương tác</h3>
          <p>Điều khiển từng bước, tùy chỉnh tốc độ và đo thời gian thực thi thực tế giữa các ngôn ngữ.</p>
        </div>
        <span className="sim-local-badge">Xử lý tại trình duyệt</span>
      </div>
      {isGraph ? (
        <div className="sim-inputs graph-inputs">
          <label>Danh sách đỉnh<input aria-label="Danh sách đỉnh đồ thị" onChange={(event) => setGraphNodesText(event.target.value)} value={graphNodesText} /></label>
          <label>Danh sách cạnh (vô hướng)<input aria-label="Danh sách cạnh đồ thị" onChange={(event) => setGraphEdgesText(event.target.value)} value={graphEdgesText} /></label>
          <label>Đỉnh bắt đầu<input aria-label="Đỉnh bắt đầu đồ thị" maxLength={1} onChange={(event) => setGraphStartText(event.target.value)} value={graphStartText} /></label>
          <button className="primary-button" onClick={run}>Tạo mô phỏng</button>
          <p className="graph-input-hint">Cạnh nhập theo dạng A-B:4; trọng số có thể bỏ trống (mặc định 1) và chỉ ảnh hưởng đến Dijkstra.</p>
        </div>
      ) : (
        <div className="sim-inputs">
          <label>Dữ liệu đầu vào<input aria-label="Mảng số" onChange={(event) => setValuesText(event.target.value)} value={valuesText} /></label>
          {canSearch && <label>Giá trị cần tìm<input aria-label="Giá trị cần tìm" onChange={(event) => setTargetText(event.target.value)} type="number" value={targetText} /></label>}
          <button className="primary-button" onClick={run}>Tạo mô phỏng</button>
        </div>
      )}
      {error && <p className="sim-error" role="alert">{error}</p>}
      {simulation?.kind === 'unsupported' && <p className="sim-error">Chưa có mô phỏng phù hợp cho thuật toán này.</p>}
        {frame && simulation && simulation.kind !== 'unsupported' && (
        <>
        <SimulationStage
          frame={frame}
          graph={simulation.kind === 'graph' ? simulation.graph : undefined}
          kind={simulation.kind}
          speed={speed}
        />
          <p className="sim-description" aria-live="polite">
            {frame.message}
            <span className="sim-runtime-inline">
              {' '}· Dựng {simulation.frames.length} bước trên trình duyệt (JS): {formatDuration(simulation.elapsedMs)}
            </span>
          </p>
          <div className="sim-controls-wrap">
            <div className="sim-controls">
              <button disabled={step === 0} onClick={() => { setRunning(false); setStep(0) }}>⏮</button>
              <button disabled={step === 0} onClick={() => { setRunning(false); setStep((current) => Math.max(0, current - 1)) }}>←</button>
              <button className="primary-button" onClick={() => setRunning((value) => !value)}>
                {running ? 'Tạm dừng' : step >= (simulation?.frames.length ?? 1) - 1 ? 'Phát lại' : 'Tiếp tục'}
              </button>
              <button disabled={step >= (simulation?.frames.length ?? 1) - 1} onClick={() => { setRunning(false); setStep((current) => Math.min((simulation?.frames.length ?? 1) - 1, current + 1)) }}>→</button>
              <span>Bước {step + 1} / {simulation?.frames.length ?? 0}</span>
            </div>
            <SpeedControl onChange={setSpeed} speed={speed} />
          </div>
        </>
      )}

      <div className="benchmark-panel">
        <div className="benchmark-header">
          <div>
            <h4>Thời gian chạy &amp; So sánh ngôn ngữ</h4>
            <p>Đổi ngôn ngữ mã nguồn để xem mã tương ứng và chênh lệch thời gian thực thi trên cùng dữ liệu.</p>
          </div>
          <div className="lang-tabs" role="group" aria-label="Chọn ngôn ngữ chạy">
            {availableLanguages.map((lang) => (
              <button
                aria-pressed={selectedLanguage === lang}
                className={`lang-tab${selectedLanguage === lang ? ' lang-tab-active' : ''}`}
                key={lang}
                onClick={() => onLanguageChange(lang)}
                type="button"
              >
                {languageLabel(lang)}
              </button>
            ))}
          </div>
        </div>

        <div className="benchmark-controls">
          <label>
            Bộ dữ liệu đo
            <select
              onChange={(event) => setInputMode(event.target.value as 'current' | 'preset')}
              value={inputMode}
            >
              <option value="preset">Dữ liệu chuẩn (thấy rõ chênh lệch)</option>
              <option value="current">Dữ liệu mô phỏng hiện tại</option>
            </select>
          </label>
          {inputMode === 'preset' && (
            <label>
              Kích thước (N)
              <select
                onChange={(event) => setPresetSize(Number(event.target.value))}
                value={presetSize}
              >
                <option value={200}>{isGraph ? '200 đỉnh' : '200 phần tử'}</option>
                <option value={500}>{isGraph ? '300 đỉnh' : '500 phần tử'}</option>
                <option value={1000}>{isGraph ? '300 đỉnh (nặng)' : '1.000 phần tử'}</option>
              </select>
            </label>
          )}
          {inputMode === 'preset' && !isGraph && (
            <label>
              Trạng thái mảng
              <select
                onChange={(event) => setArrayOrder(event.target.value as 'random' | 'reversed' | 'sorted')}
                value={arrayOrder}
              >
                <option value="random">Ngẫu nhiên (trung bình)</option>
                <option value="reversed">Đảo ngược (tệ nhất)</option>
                <option value="sorted">Đã sắp xếp (tốt nhất)</option>
              </select>
            </label>
          )}
          <button
            className="primary-button"
            disabled={benchBusy}
            onClick={() => void runBenchmark()}
            type="button"
          >
            {benchBusy ? 'Đang đo thời gian…' : 'Đo thời gian chạy'}
          </button>
        </div>

        {benchError && <p className="sim-error" role="alert">{benchError}</p>}

        {benchmark && (
          <div className="benchmark-results">
            {selectedResult && (
              <div className="benchmark-highlight">
                <div>
                  <small>Ngôn ngữ đang chọn: {selectedResult.label}</small>
                  <strong>
                    {selectedResult.available
                      ? formatDuration(selectedResult.elapsed_ms)
                      : 'Không khả dụng'}
                  </strong>
                  {selectedResult.available && selectedResult.per_run_us !== null && (
                    <span>
                      Trung bình {selectedResult.per_run_us.toFixed(2)} µs/lần · {benchmark.iterations} lần lặp · N = {benchmark.input_size}
                    </span>
                  )}
                </div>
                {selectedResult.output_preview && (
                  <small className="benchmark-preview">{selectedResult.output_preview}</small>
                )}
              </div>
            )}

            <div className="benchmark-bars" aria-label="Bảng so sánh thời gian chạy theo ngôn ngữ">
              {benchmark.results.map((row) => {
                const isSelected = row.language === selectedLanguage
                const width = barWidthPercent(row, maxMs)
                return (
                  <button
                    className={`benchmark-row${isSelected ? ' benchmark-row-selected' : ''}`}
                    key={row.language}
                    onClick={() => onLanguageChange(row.language)}
                    type="button"
                  >
                    <div className="benchmark-row-top">
                      <span className="benchmark-lang">{row.label}</span>
                      <span className="benchmark-metrics">
                        <strong>{formatDuration(row.elapsed_ms)}</strong>
                        {row.per_run_us !== null && <small>({row.per_run_us.toFixed(1)} µs/lần)</small>}
                      </span>
                    </div>
                    <div className="benchmark-bar-track">
                      <div
                        className={`benchmark-bar-fill${isSelected ? ' benchmark-bar-fill-selected' : ''}`}
                        style={{ width: `${width}%` }}
                      />
                    </div>
                    <div className="benchmark-row-meta">
                      <span>{comparisonNote(row, selectedResult, fastestMs)}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
