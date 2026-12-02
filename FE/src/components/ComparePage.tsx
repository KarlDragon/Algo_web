import { useEffect, useMemo, useState } from 'react'
import type { AlgorithmSummary, CompareItem, LanguageBenchmarkResult } from '../models/api'
import { ApiError } from '../services/apiClient'
import { benchmarkAlgorithm, compareAlgorithms, getAlgorithms } from '../services/contentService'
import { formatDuration, LANGUAGE_DISPLAY_NAMES, languageLabel } from '../utils/formatters'
import {
  createSimulation,
  DEFAULT_GRAPH_INPUT,
  DEFAULT_SIM_VALUES,
  isGraphSlug,
  isSearchSlug,
  parseGraphInput,
  SIMULATABLE_SLUGS,
  stepIntervalMs,
  type GraphDefinition,
  type Simulation,
} from '../utils/simulationEngine'
import { SimulationStage, SpeedControl } from './SimulationVisuals'

function messageFrom(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof TypeError) return 'Không thể kết nối máy chủ.'
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi.'
}

function difficultyLabel(difficulty: AlgorithmSummary['difficulty']): string {
  return { EASY: 'Dễ', MEDIUM: 'Trung bình', HARD: 'Nâng cao' }[difficulty]
}

const ALL_LANGUAGES = Object.keys(LANGUAGE_DISPLAY_NAMES)

type AlgoBenchState = {
  loading: boolean
  result: LanguageBenchmarkResult | null
  inputSize: number
  iterations: number
  error: string
}

type Props = { ids: string[] }

export default function ComparePage({ ids: initialIds }: Props) {
  const [available, setAvailable] = useState<AlgorithmSummary[]>([])
  const [selected, setSelected] = useState<string[]>(() => [...new Set(initialIds)].slice(0, 4))
  const [pickerValue, setPickerValue] = useState('')
  const [comparison, setComparison] = useState<CompareItem[]>([])
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [loadingComparison, setLoadingComparison] = useState(false)
  const [error, setError] = useState('')

  // Simultaneous simulation & benchmark state
  const [valuesText, setValuesText] = useState(DEFAULT_SIM_VALUES.join(', '))
  const [targetText, setTargetText] = useState('45')
  const [graphNodesText, setGraphNodesText] = useState(DEFAULT_GRAPH_INPUT.nodes)
  const [graphEdgesText, setGraphEdgesText] = useState(DEFAULT_GRAPH_INPUT.edges)
  const [graphStartText, setGraphStartText] = useState(DEFAULT_GRAPH_INPUT.startNode)
  const [benchMode, setBenchMode] = useState<'preset' | 'current'>('preset')
  const [presetSize, setPresetSize] = useState<number>(500)
  const [arrayOrder, setArrayOrder] = useState<'random' | 'reversed' | 'sorted'>('random')
  const [defaultLanguage, setDefaultLanguage] = useState<string>('python')
  const [algoLanguages, setAlgoLanguages] = useState<Record<string, string>>({})
  const [simulations, setSimulations] = useState<Record<string, Simulation>>({})
  const [benchBySlug, setBenchBySlug] = useState<Record<string, AlgoBenchState>>({})
  const [step, setStep] = useState(0)
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState<number>(1)
  const [simError, setSimError] = useState('')

  useEffect(() => {
    let active = true
    getAlgorithms({ page: 1, pageSize: 100, sort: 'name' })
      .then((result) => { if (active) setAvailable(result.data) })
      .catch((cause: unknown) => { if (active) setError(messageFrom(cause)) })
      .finally(() => { if (active) setLoadingOptions(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (selected.length < 2) {
      setComparison([])
      setLoadingComparison(false)
      return
    }
    let active = true
    setLoadingComparison(true)
    setError('')
    compareAlgorithms(selected)
      .then((result) => { if (active) setComparison(result.algorithms) })
      .catch((cause: unknown) => {
        if (active) {
          setComparison([])
          setError(messageFrom(cause))
        }
      })
      .finally(() => { if (active) setLoadingComparison(false) })
    return () => { active = false }
  }, [selected])

  useEffect(() => {
    setSimulations({})
    setBenchBySlug({})
    setStep(0)
    setRunning(false)
    setSimError('')
  }, [comparison])

  const maxFrames = useMemo(() => {
    const counts = Object.values(simulations).map((s) => s.frames.length)
    return counts.length ? Math.max(...counts) : 0
  }, [simulations])

  useEffect(() => {
    if (!running || maxFrames <= 1) return
    const timer = window.setInterval(() => {
      setStep((current) => {
        if (current >= maxFrames - 1) {
          setRunning(false)
          return current
        }
        return current + 1
      })
    }, stepIntervalMs(speed))
    return () => window.clearInterval(timer)
  }, [running, maxFrames, speed])

  const optionLookup = useMemo(
    () => new Map(available.flatMap((item) => [[item.slug, item.name], [String(item.id), item.name]])),
    [available],
  )
  const availableToAdd = available.filter((item) => !selected.includes(item.slug))
  const hasGraphAlgo = comparison.some((item) => isGraphSlug(item.slug))
  const hasSearchAlgo = comparison.some((item) => isSearchSlug(item.slug))
  const hasArrayAlgo = comparison.some((item) => !isGraphSlug(item.slug))
  const simulatableItems = comparison.filter(
    (item) => item.has_simulation && SIMULATABLE_SLUGS.has(item.slug),
  )

  function addSelected() {
    if (!pickerValue || selected.length >= 4) return
    setSelected((previous) => [...previous, pickerValue])
    setPickerValue('')
  }

  function removeSelected(value: string) {
    setSelected((previous) => previous.filter((item) => item !== value))
  }

  function submitComparison() {
    if (selected.length < 2) return
    window.location.href = `/compare?ids=${selected.map(encodeURIComponent).join(',')}`
  }

  function languageFor(slug: string): string {
    return algoLanguages[slug] ?? defaultLanguage
  }

  function parseInputs(): { values: number[]; target: number; graph?: GraphDefinition } | null {
    let values = DEFAULT_SIM_VALUES
    let target = 45
    const hasArraySimulation = comparison.some(
      (item) => item.has_simulation && SIMULATABLE_SLUGS.has(item.slug) && !isGraphSlug(item.slug),
    )
    if (hasArraySimulation) {
      const parsedValues = valuesText.split(',').map((item) => Number(item.trim()))
      if (parsedValues.length < 2 || parsedValues.length > 20 || parsedValues.some((value) => !Number.isFinite(value))) {
        setSimError('Nhập từ 2 đến 20 số, phân tách bằng dấu phẩy.')
        return null
      }
      values = parsedValues.map((value) => Math.trunc(value))
    }

    if (hasSearchAlgo) {
      const parsedTarget = Number(targetText)
      if (!Number.isFinite(parsedTarget)) {
        setSimError('Giá trị cần tìm phải là một số hợp lệ.')
        return null
      }
      target = Math.trunc(parsedTarget)
    }

    let graph: GraphDefinition | undefined
    if (comparison.some((item) => item.has_simulation && isGraphSlug(item.slug))) {
      const parsedGraph = parseGraphInput(graphNodesText, graphEdgesText, graphStartText)
      if (!parsedGraph.ok) {
        setSimError(parsedGraph.error)
        return null
      }
      graph = parsedGraph.graph
    }

    return { values, target, graph }
  }

  async function benchmarkSingle(slug: string, language: string, parsed: { values: number[]; target: number }) {
    setBenchBySlug((prev) => ({
      ...prev,
      [slug]: { loading: true, result: prev[slug]?.result ?? null, inputSize: 0, iterations: 0, error: '' },
    }))
    try {
      const isGraph = isGraphSlug(slug)
      const useCurrent = benchMode === 'current' && !isGraph
      const payload = useCurrent
        ? {
            language,
            compare_all: false,
            values: parsed.values,
            target: isSearchSlug(slug) ? parsed.target : undefined,
            iterations: 400,
          }
        : {
            language,
            compare_all: false,
            size: isGraph ? Math.min(presetSize, 300) : presetSize,
            order: arrayOrder,
            iterations: presetSize >= 1000 ? 5 : 20,
          }
      const res = await benchmarkAlgorithm(slug, payload)
      const row = res.results.find((r) => r.language === language) ?? res.results[0] ?? null
      setBenchBySlug((prev) => ({
        ...prev,
        [slug]: {
          loading: false,
          result: row,
          inputSize: res.input_size,
          iterations: res.iterations,
          error: '',
        },
      }))
    } catch (cause) {
      setBenchBySlug((prev) => ({
        ...prev,
        [slug]: {
          loading: false,
          result: null,
          inputSize: 0,
          iterations: 0,
          error: messageFrom(cause),
        },
      }))
    }
  }

  async function runAllSimultaneous() {
    const parsed = parseInputs()
    if (!parsed) return
    setSimError('')

    const nextSims: Record<string, Simulation> = {}
    for (const item of simulatableItems) {
      if (isGraphSlug(item.slug)) {
        if (!parsed.graph) {
          setSimError('Thiếu dữ liệu đầu vào cho mô phỏng đồ thị.')
          return
        }
        nextSims[item.slug] = createSimulation(item.slug, { kind: 'graph', graph: parsed.graph })
      } else {
        nextSims[item.slug] = createSimulation(item.slug, { kind: 'array', values: parsed.values, target: parsed.target })
      }
    }
    setSimulations(nextSims)
    setStep(0)
    setRunning(simulatableItems.length > 0)

    await Promise.all(
      simulatableItems.map((item) => benchmarkSingle(item.slug, languageFor(item.slug), parsed)),
    )
  }

  function handleDefaultLanguageChange(nextLang: string) {
    setDefaultLanguage(nextLang)
    setAlgoLanguages({})
    if (Object.keys(simulations).length > 0) {
      const parsed = parseInputs()
      if (parsed) {
        void Promise.all(
          simulatableItems.map((item) => benchmarkSingle(item.slug, nextLang, parsed)),
        )
      }
    }
  }

  function handleAlgoLanguageChange(slug: string, nextLang: string) {
    setAlgoLanguages((prev) => ({ ...prev, [slug]: nextLang }))
    if (Object.keys(simulations).length > 0) {
      const parsed = parseInputs()
      if (parsed) {
        void benchmarkSingle(slug, nextLang, parsed)
      }
    }
  }

  const fastestCompareMs = useMemo(() => {
    const times = Object.values(benchBySlug)
      .map((entry) => (entry.result?.available ? entry.result.elapsed_ms : null))
      .filter((ms): ms is number => ms !== null && ms > 0)
    return times.length ? Math.min(...times) : null
  }, [benchBySlug])

  return (
    <section className="workspace-section page-enter">
      <div className="section-heading">
        <div><h2>So sánh thuật toán</h2><p>Đặt từ hai đến bốn thuật toán cạnh nhau để xem điểm khác biệt và chạy mô phỏng đồng loạt.</p></div>
      </div>
      <div className="content-panel compare-picker">
        <div className="compare-picker-controls">
          <label htmlFor="compare-algorithm">Thêm thuật toán</label>
          <div>
            <select
              id="compare-algorithm"
              disabled={loadingOptions || selected.length >= 4 || availableToAdd.length === 0}
              onChange={(event) => setPickerValue(event.target.value)}
              value={pickerValue}
            >
              <option value="">{loadingOptions ? 'Đang tải…' : 'Chọn thuật toán'}</option>
              {availableToAdd.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}
            </select>
            <button className="secondary-button" disabled={!pickerValue || selected.length >= 4} onClick={addSelected} type="button">Thêm</button>
          </div>
        </div>
        <div className="compare-chips" aria-label="Thuật toán đã chọn">
          {selected.map((value) => (
            <span className="compare-chip" key={value}>
              {optionLookup.get(value) ?? value}
              <button aria-label={`Bỏ ${optionLookup.get(value) ?? value}`} onClick={() => removeSelected(value)} type="button">×</button>
            </span>
          ))}
          {!selected.length && <span className="compare-helper">Hãy chọn ít nhất hai thuật toán.</span>}
        </div>
        <button className="primary-button" disabled={selected.length < 2} onClick={submitComparison} type="button">So sánh</button>
        {selected.length < 2 && <p className="compare-helper">Chọn ít nhất 2 thuật toán và tối đa 4 thuật toán.</p>}
      </div>

      {error && <p className="notice-error" role="alert">{error}</p>}
      {loadingComparison && <div className="loading-state" role="status"><span className="loading-spinner" />Đang so sánh…</div>}
      {!loadingComparison && comparison.length >= 2 && (
        <>
          <div className="compare-table-wrap" role="region" aria-label="Bảng so sánh thuật toán" tabIndex={0}>
            <table className="compare-table">
              <thead><tr><th scope="col">Tiêu chí</th>{comparison.map((item) => <th scope="col" key={item.id}><a href={`/algorithm/${encodeURIComponent(item.slug)}`}>{item.name}</a></th>)}</tr></thead>
              <tbody>
                <tr><th scope="row">Danh mục</th>{comparison.map((item) => <td key={item.id}>{item.category}</td>)}</tr>
                <tr><th scope="row">Độ khó</th>{comparison.map((item) => <td key={item.id}><span className={`difficulty difficulty-${item.difficulty.toLowerCase()}`}>{difficultyLabel(item.difficulty)}</span></td>)}</tr>
                <tr><th scope="row">Thời gian tốt nhất</th>{comparison.map((item) => <td className="complexity-value" key={item.id}>{item.complexity.time_best}</td>)}</tr>
                <tr><th scope="row">Thời gian trung bình</th>{comparison.map((item) => <td className="complexity-value" key={item.id}>{item.complexity.time_average}</td>)}</tr>
                <tr><th scope="row">Thời gian xấu nhất</th>{comparison.map((item) => <td className="complexity-value" key={item.id}>{item.complexity.time_worst}</td>)}</tr>
                <tr><th scope="row">Bộ nhớ</th>{comparison.map((item) => <td className="complexity-value" key={item.id}>{item.complexity.space}</td>)}</tr>
                <tr><th scope="row">Đánh giá</th>{comparison.map((item) => <td key={item.id}>{item.avg_rating.toFixed(1)} ★ ({item.rating_count})</td>)}</tr>
                <tr><th scope="row">Mô phỏng</th>{comparison.map((item) => <td key={item.id}>{item.has_simulation ? 'Có' : 'Không'}</td>)}</tr>
                <tr><th scope="row">Thẻ</th>{comparison.map((item) => <td key={item.id}>{item.tags.length ? item.tags.map((tag) => tag.name).join(', ') : '—'}</td>)}</tr>
              </tbody>
            </table>
          </div>

          <section className="content-panel compare-sim-panel">
            <div className="section-heading">
              <div>
                <h3>Chạy mô phỏng &amp; Đo thời gian đồng loạt</h3>
                <p>Nhập chung tham số đầu vào, chọn ngôn ngữ mặc định hoặc đổi riêng cho từng thuật toán để so sánh trực tiếp.</p>
              </div>
              <button
                className="primary-button"
                disabled={simulatableItems.length === 0}
                onClick={() => void runAllSimultaneous()}
                type="button"
              >
                Chạy tất cả thuật toán
              </button>
            </div>

            <div className="compare-sim-inputs">
              {hasArrayAlgo && <label>
                Dữ liệu mảng mô phỏng
                <input
                  aria-label="Mảng số so sánh"
                  onChange={(event) => setValuesText(event.target.value)}
                  value={valuesText}
                />
              </label>}
              {hasGraphAlgo && <>
                <label>
                  Danh sách đỉnh đồ thị
                  <input aria-label="Danh sách đỉnh đồ thị so sánh" onChange={(event) => setGraphNodesText(event.target.value)} value={graphNodesText} />
                </label>
                <label>
                  Danh sách cạnh vô hướng (A-B:4)
                  <input aria-label="Danh sách cạnh đồ thị so sánh" onChange={(event) => setGraphEdgesText(event.target.value)} value={graphEdgesText} />
                </label>
                <label>
                  Đỉnh bắt đầu
                  <input aria-label="Đỉnh bắt đầu đồ thị so sánh" maxLength={1} onChange={(event) => setGraphStartText(event.target.value)} value={graphStartText} />
                </label>
              </>}
              {hasSearchAlgo && (
                <label>
                  Giá trị cần tìm
                  <input
                    aria-label="Giá trị cần tìm so sánh"
                    onChange={(event) => setTargetText(event.target.value)}
                    type="number"
                    value={targetText}
                  />
                </label>
              )}
              <label>
                Ngôn ngữ mặc định
                <select
                  aria-label="Ngôn ngữ mặc định cho tất cả thuật toán"
                  onChange={(event) => handleDefaultLanguageChange(event.target.value)}
                  value={defaultLanguage}
                >
                  {ALL_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>{languageLabel(lang)}</option>
                  ))}
                </select>
              </label>
              <label>
                Bộ dữ liệu đo thời gian
                <select
                  onChange={(event) => setBenchMode(event.target.value as 'preset' | 'current')}
                  value={benchMode}
                >
                  <option value="preset">Dữ liệu chuẩn (N lớn)</option>
                  <option value="current">Dữ liệu mô phỏng ở trên</option>
                </select>
              </label>
              {benchMode === 'preset' && (
                <label>
                  Kích thước (N)
                  <select
                    onChange={(event) => setPresetSize(Number(event.target.value))}
                    value={presetSize}
                  >
                    <option value={200}>N = 200</option>
                    <option value={500}>N = 500</option>
                    <option value={1000}>N = 1.000</option>
                  </select>
                </label>
              )}
              {benchMode === 'preset' && hasArrayAlgo && (
                <label>
                  Trạng thái mảng
                  <select
                    onChange={(event) => setArrayOrder(event.target.value as 'random' | 'reversed' | 'sorted')}
                    value={arrayOrder}
                  >
                    <option value="random">Ngẫu nhiên</option>
                    <option value="reversed">Đảo ngược (tệ nhất)</option>
                    <option value="sorted">Đã sắp xếp (tốt nhất)</option>
                  </select>
                </label>
              )}
            </div>
            {hasGraphAlgo && <p className="graph-input-hint">Cạnh nhập theo dạng A-B:4; trọng số có thể bỏ trống (mặc định 1) và chỉ ảnh hưởng đến Dijkstra.</p>}

            {simError && <p className="sim-error" role="alert">{simError}</p>}

            <div className="compare-sim-toolbar">
              {maxFrames > 0 && (
                <div className="sim-controls">
                  <button disabled={step === 0} onClick={() => { setRunning(false); setStep(0) }} type="button">⏮</button>
                  <button disabled={step === 0} onClick={() => { setRunning(false); setStep((current) => Math.max(0, current - 1)) }} type="button">←</button>
                  <button className="primary-button" onClick={() => setRunning((value) => !value)} type="button">
                    {running ? 'Tạm dừng' : step >= maxFrames - 1 ? 'Phát lại' : 'Tiếp tục'}
                  </button>
                  <button disabled={step >= maxFrames - 1} onClick={() => { setRunning(false); setStep((current) => Math.min(maxFrames - 1, current + 1)) }} type="button">→</button>
                  <span>Bước đồng bộ {step + 1} / {maxFrames}</span>
                </div>
              )}
              <SpeedControl onChange={setSpeed} speed={speed} />
            </div>

            <div className="compare-sim-grid">
              {comparison.map((item) => {
                const canSim = item.has_simulation && SIMULATABLE_SLUGS.has(item.slug)
                const sim = simulations[item.slug]
                const localStep = sim && sim.frames.length ? Math.min(step, sim.frames.length - 1) : 0
                const frame = sim?.frames[localStep]
                const done = Boolean(sim && localStep >= sim.frames.length - 1)
                const lang = languageFor(item.slug)
                const bench = benchBySlug[item.slug]

                return (
                  <article className="compare-sim-card" key={item.id}>
                    <div className="compare-sim-card-head">
                      <div>
                        <h4><a href={`/algorithm/${encodeURIComponent(item.slug)}`}>{item.name}</a></h4>
                        <small>{item.complexity.time_average}</small>
                      </div>
                      {canSim && (
                        <select
                          aria-label={`Ngôn ngữ cho ${item.name}`}
                          className="compare-lang-select"
                          onChange={(event) => handleAlgoLanguageChange(item.slug, event.target.value)}
                          value={lang}
                        >
                          {ALL_LANGUAGES.map((code) => (
                            <option key={code} value={code}>{languageLabel(code)}</option>
                          ))}
                        </select>
                      )}
                    </div>

                    {!canSim && (
                      <p className="empty-state">Thuật toán này chưa hỗ trợ mô phỏng trực quan.</p>
                    )}

                    {canSim && !sim && (
                      <p className="compare-sim-idle">Nhấn “Chạy tất cả thuật toán” để bắt đầu.</p>
                    )}

                    {canSim && frame && sim.kind !== 'unsupported' && (
                      <>
                        <SimulationStage
                          compact
                          frame={frame}
                          graph={sim.kind === 'graph' ? sim.graph : undefined}
                          kind={sim.kind}
                          speed={speed}
                        />
                        <div className="compare-sim-status">
                          <span className="compare-sim-msg">{frame.message}</span>
                          <span className={`compare-step-badge${done ? ' compare-step-done' : ''}`}>
                            {done ? `Hoàn tất (${sim.frames.length} bước)` : `Bước ${localStep + 1}/${sim.frames.length}`}
                          </span>
                        </div>
                      </>
                    )}

                    {canSim && bench && (
                      <div className="compare-bench-footer">
                        {bench.loading && <span>Đang đo thời gian ({languageLabel(lang)})…</span>}
                        {bench.error && <span className="sim-error">{bench.error}</span>}
                        {!bench.loading && bench.result && (
                          <>
                            <span>
                              {bench.result.label}:{' '}
                              <strong>
                                {bench.result.available
                                  ? formatDuration(bench.result.elapsed_ms)
                                  : 'Không khả dụng'}
                              </strong>
                              {bench.result.available && bench.result.per_run_us !== null && (
                                <small> ({bench.result.per_run_us.toFixed(1)} µs/lần · N={bench.inputSize})</small>
                              )}
                            </span>
                            {bench.result.available &&
                              bench.result.elapsed_ms !== null &&
                              fastestCompareMs !== null && (
                                <span className="compare-bench-ratio">
                                  {Math.abs(bench.result.elapsed_ms - fastestCompareMs) < 1e-6
                                    ? 'Nhanh nhất'
                                    : `Chậm hơn ${(bench.result.elapsed_ms / fastestCompareMs).toFixed(1)}x`}
                                </span>
                              )}
                          </>
                        )}
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          </section>
        </>
      )}
    </section>
  )
}
