import { useEffect, useMemo, useState } from 'react'
import type { AlgorithmDetail, BenchmarkResponse, LanguageBenchmarkResult } from '../models/api'
import { ApiError } from '../services/apiClient'
import { benchmarkAlgorithm } from '../services/contentService'
import { formatDuration, languageLabel } from '../utils/formatters'

type Frame = {
  values: number[]
  active: number[]
  sorted: number[]
  message: string
  visited?: number[]
  nodeLabels?: string[]
}

type Simulation = {
  kind: 'array' | 'graph' | 'unsupported'
  frames: Frame[]
  elapsedMs: number
}

const initialValues = [64, 34, 25, 78, 12, 92, 45, 56, 18, 83]
const graphEdges: Array<[number, number, number]> = [
  [0, 1, 4], [0, 2, 2], [1, 3, 5], [1, 4, 10],
  [2, 4, 3], [2, 5, 7], [3, 4, 2], [4, 5, 1],
]

function arraySimulation(slug: string, input: number[], target: number): Simulation {
  const startedAt = performance.now()
  const values = [...input]
  const frames: Frame[] = [{ values: [...values], active: [], sorted: [], message: 'Dữ liệu ban đầu.' }]
  const sorted: number[] = []
  const record = (active: number[], message: string) => {
    frames.push({ values: [...values], active, sorted: [...sorted], message })
  }

  if (slug === 'bubble-sort') {
    for (let end = values.length - 1; end > 0; end -= 1) {
      let swapped = false
      for (let index = 0; index < end; index += 1) {
        record([index, index + 1], `So sánh ${values[index]} và ${values[index + 1]}.`)
        if (values[index] > values[index + 1]) {
          ;[values[index], values[index + 1]] = [values[index + 1], values[index]]
          swapped = true
          record([index, index + 1], 'Hoán đổi hai phần tử chưa đúng thứ tự.')
        }
      }
      sorted.unshift(end)
      if (!swapped) break
    }
    sorted.splice(0, sorted.length, ...values.map((_, index) => index))
    record([], 'Sắp xếp hoàn tất.')
  } else if (slug === 'selection-sort') {
    for (let start = 0; start < values.length - 1; start += 1) {
      let minimum = start
      for (let index = start + 1; index < values.length; index += 1) {
        record([minimum, index], `Tìm phần tử nhỏ nhất từ vị trí ${start}.`)
        if (values[index] < values[minimum]) minimum = index
      }
      ;[values[start], values[minimum]] = [values[minimum], values[start]]
      sorted.push(start)
      record([start, minimum], `Đưa ${values[start]} về vị trí ${start}.`)
    }
    sorted.splice(0, sorted.length, ...values.map((_, index) => index))
    record([], 'Sắp xếp hoàn tất.')
  } else if (slug === 'insertion-sort') {
    for (let index = 1; index < values.length; index += 1) {
      let current = index
      while (current > 0 && values[current - 1] > values[current]) {
        record([current - 1, current], 'So sánh phần tử hiện tại với phần đã sắp xếp.')
        ;[values[current - 1], values[current]] = [values[current], values[current - 1]]
        current -= 1
        record([current], 'Chèn phần tử vào đúng vị trí.')
      }
      sorted.splice(0, sorted.length, ...Array.from({ length: index + 1 }, (_, item) => item))
    }
    sorted.splice(0, sorted.length, ...values.map((_, index) => index))
    record([], 'Sắp xếp hoàn tất.')
  } else if (slug === 'merge-sort') {
    const mergeSort = (left: number, right: number) => {
      if (right - left < 2) return
      const middle = Math.floor((left + right) / 2)
      mergeSort(left, middle)
      mergeSort(middle, right)
      const merged: number[] = []
      let a = left
      let b = middle
      while (a < middle && b < right) {
        record([a, b], 'So sánh đầu hai nửa để trộn.')
        if (values[a] <= values[b]) merged.push(values[a++])
        else merged.push(values[b++])
      }
      merged.push(...values.slice(a, middle), ...values.slice(b, right))
      merged.forEach((value, offset) => { values[left + offset] = value })
      record(Array.from({ length: right - left }, (_, offset) => left + offset), 'Gộp hai nửa đã sắp xếp.')
    }
    mergeSort(0, values.length)
    sorted.splice(0, sorted.length, ...values.map((_, index) => index))
    record([], 'Sắp xếp hoàn tất.')
  } else if (slug === 'quick-sort') {
    const quickSort = (left: number, right: number) => {
      if (left >= right) return
      const pivot = values[right]
      let wall = left
      for (let index = left; index < right; index += 1) {
        record([index, right], `So sánh ${values[index]} với pivot ${pivot}.`)
        if (values[index] <= pivot) {
          ;[values[wall], values[index]] = [values[index], values[wall]]
          wall += 1
        }
      }
      ;[values[wall], values[right]] = [values[right], values[wall]]
      sorted.push(wall)
      record([wall], 'Đặt pivot vào vị trí chính xác.')
      quickSort(left, wall - 1)
      quickSort(wall + 1, right)
    }
    quickSort(0, values.length - 1)
    sorted.splice(0, sorted.length, ...values.map((_, index) => index))
    record([], 'Sắp xếp hoàn tất.')
  } else if (slug === 'linear-search') {
    let found = false
    for (let index = 0; index < values.length; index += 1) {
      record([index], `Kiểm tra giá trị ${values[index]}.`)
      if (values[index] === target) {
        sorted.push(index)
        record([index], `Tìm thấy ${target} ở vị trí ${index}.`)
        found = true
        break
      }
    }
    if (!found) record([], `Không tìm thấy ${target} trong mảng.`)
  } else if (slug === 'binary-search') {
    values.sort((a, b) => a - b)
    let left = 0
    let right = values.length - 1
    let found = false
    while (left <= right) {
      const middle = Math.floor((left + right) / 2)
      record([middle], `So sánh ${target} với phần tử giữa ${values[middle]}.`)
      if (values[middle] === target) {
        sorted.push(middle)
        record([middle], `Tìm thấy ${target} ở vị trí ${middle}.`)
        found = true
        break
      }
      if (values[middle] < target) left = middle + 1
      else right = middle - 1
    }
    if (!found) record([], `Không tìm thấy ${target} trong mảng.`)
  } else {
    return { kind: 'unsupported', frames: [], elapsedMs: 0 }
  }
  return { kind: 'array', frames, elapsedMs: Math.max(0.01, performance.now() - startedAt) }
}

function graphSimulation(slug: string): Simulation {
  const startedAt = performance.now()
  if (slug !== 'bfs' && slug !== 'dfs' && slug !== 'dijkstra') {
    return { kind: 'unsupported', frames: [], elapsedMs: 0 }
  }

  if (slug === 'dijkstra') {
    const adjacency = Array.from({ length: 6 }, () => [] as Array<[number, number]>)
    graphEdges.forEach(([from, to, w]) => {
      adjacency[from].push([to, w])
      adjacency[to].push([from, w])
    })
    const dist = Array(6).fill(Infinity)
    const settled = new Set<number>()
    dist[0] = 0
    const labels = () =>
      dist.map((d, idx) => `${String.fromCharCode(65 + idx)} (${Number.isFinite(d) ? d : '∞'})`)
    const frames: Frame[] = [{
      values: [], active: [0], sorted: [], visited: [], nodeLabels: labels(),
      message: 'Khởi tạo dist[A] = 0, các đỉnh khác = ∞.',
    }]
    for (let step = 0; step < 6; step += 1) {
      let u = -1
      for (let i = 0; i < 6; i += 1) {
        if (!settled.has(i) && (u === -1 || dist[i] < dist[u])) u = i
      }
      if (u === -1 || !Number.isFinite(dist[u])) break
      settled.add(u)
      frames.push({
        values: [], active: [u], sorted: [], visited: [...settled], nodeLabels: labels(),
        message: `Chọn đỉnh ${String.fromCharCode(65 + u)} với khoảng cách ngắn nhất ${dist[u]}.`,
      })
      for (const [v, w] of adjacency[u]) {
        if (!settled.has(v) && dist[u] + w < dist[v]) {
          dist[v] = dist[u] + w
          frames.push({
            values: [], active: [u, v], sorted: [], visited: [...settled], nodeLabels: labels(),
            message: `Cập nhật dist[${String.fromCharCode(65 + v)}] = ${dist[v]} qua cạnh ${String.fromCharCode(65 + u)}–${String.fromCharCode(65 + v)} (w=${w}).`,
          })
        }
      }
    }
    frames.push({
      values: [], active: [], sorted: [], visited: [...settled], nodeLabels: labels(),
      message: 'Hoàn tất tìm đường đi ngắn nhất từ đỉnh A.',
    })
    return { kind: 'graph', frames, elapsedMs: Math.max(0.01, performance.now() - startedAt) }
  }

  const adjacency = Array.from({ length: 6 }, () => [] as number[])
  graphEdges.forEach(([from, to]) => {
    adjacency[from].push(to)
    adjacency[to].push(from)
  })
  const frames: Frame[] = [{
    values: [], active: [0], sorted: [], visited: [], message: 'Bắt đầu từ đỉnh A.',
  }]
  const visited = new Set<number>([0])
  const pending = [0]
  const order: number[] = []
  while (pending.length) {
    const node = slug === 'bfs' ? pending.shift()! : pending.pop()!
    order.push(node)
    frames.push({
      values: [], active: [node], sorted: [...order], visited: [...visited],
      message: `Đang thăm đỉnh ${String.fromCharCode(65 + node)}.`,
    })
    const neighbors = slug === 'dfs' ? [...adjacency[node]].reverse() : adjacency[node]
    neighbors.forEach((neighbor) => {
      if (!visited.has(neighbor)) {
        visited.add(neighbor)
        pending.push(neighbor)
      }
    })
    frames.push({
      values: [], active: [], sorted: [...order], visited: [...visited],
      message: `Đã xếp các đỉnh chưa thăm vào ${slug === 'bfs' ? 'hàng đợi' : 'ngăn xếp'}.`,
    })
  }
  return { kind: 'graph', frames, elapsedMs: Math.max(0.01, performance.now() - startedAt) }
}

function createSimulation(algorithm: AlgorithmDetail, input: number[], target: number): Simulation {
  if (algorithm.slug === 'bfs' || algorithm.slug === 'dfs' || algorithm.slug === 'dijkstra') {
    return graphSimulation(algorithm.slug)
  }
  return arraySimulation(algorithm.slug, input, target)
}

function Bars({ frame }: { frame: Frame }) {
  const max = Math.max(...frame.values, 1)
  return (
    <div className="sim-bars" aria-label={`Mảng: ${frame.values.join(', ')}`}>
      {frame.values.map((value, index) => (
        <div className="sim-bar-column" key={`${index}-${value}`}>
          <span className="sim-value">{value}</span>
          <div
            className={`sim-bar${frame.sorted.includes(index) ? ' sim-bar-sorted' : frame.active.includes(index) ? ' sim-bar-active' : ''}`}
            style={{ height: `${Math.max(8, value / max * 82)}%` }}
          />
          <small>{index}</small>
        </div>
      ))}
    </div>
  )
}

function Graph({ frame }: { frame: Frame }) {
  return (
    <div className="sim-graph">
      {graphEdges.map(([from, to]) => <span className="graph-edge" key={`${from}-${to}`} />)}
      {Array.from({ length: 6 }, (_, index) => (
        <span className={`graph-node${frame.active.includes(index) ? ' graph-node-active' : frame.visited?.includes(index) ? ' graph-node-visited' : ''}`} key={index}>
          {frame.nodeLabels?.[index] ?? String.fromCharCode(65 + index)}
        </span>
      ))}
    </div>
  )
}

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
  const [valuesText, setValuesText] = useState(initialValues.join(', '))
  const [targetText, setTargetText] = useState('45')
  const [simulation, setSimulation] = useState<Simulation | null>(null)
  const [step, setStep] = useState(0)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [inputMode, setInputMode] = useState<'current' | 'preset'>('preset')
  const [presetSize, setPresetSize] = useState<number>(500)
  const [arrayOrder, setArrayOrder] = useState<'random' | 'reversed' | 'sorted'>('random')
  const [benchBusy, setBenchBusy] = useState(false)
  const [benchError, setBenchError] = useState('')

  const frame = simulation?.frames[step]
  const isGraph = algorithm.slug === 'bfs' || algorithm.slug === 'dfs' || algorithm.slug === 'dijkstra'
  const canSearch = algorithm.slug.includes('search')
  const allowedSlugs = useMemo(
    () => new Set([
      'bubble-sort', 'selection-sort', 'insertion-sort', 'merge-sort',
      'quick-sort', 'linear-search', 'binary-search', 'bfs', 'dfs', 'dijkstra',
    ]),
    [],
  )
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
    }, 500)
    return () => window.clearInterval(timer)
  }, [running, simulation])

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
    const parsed = parseSimulatorInputs()
    if (!parsed) return
    const result = createSimulation(algorithm, parsed.values, parsed.target)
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

  if (!allowedSlugs.has(algorithm.slug)) {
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
          <p>Điều khiển từng bước và đo thời gian thực thi thực tế giữa các ngôn ngữ.</p>
        </div>
        <span className="sim-local-badge">Xử lý tại trình duyệt</span>
      </div>
      <div className="sim-inputs">
        <label>Dữ liệu đầu vào<input aria-label="Mảng số" onChange={(event) => setValuesText(event.target.value)} value={valuesText} /></label>
        {canSearch && <label>Giá trị cần tìm<input aria-label="Giá trị cần tìm" onChange={(event) => setTargetText(event.target.value)} type="number" value={targetText} /></label>}
        <button className="primary-button" onClick={run}>Tạo mô phỏng</button>
      </div>
      {error && <p className="sim-error" role="alert">{error}</p>}
      {simulation?.kind === 'unsupported' && <p className="sim-error">Chưa có mô phỏng phù hợp cho thuật toán này.</p>}
      {frame && simulation?.kind !== 'unsupported' && (
        <>
          <div className="sim-stage">
            {simulation?.kind === 'graph' ? <Graph frame={frame} /> : <Bars frame={frame} />}
          </div>
          <p className="sim-description" aria-live="polite">
            {frame.message}
            <span className="sim-runtime-inline">
              {' '}· Dựng {simulation.frames.length} bước trên trình duyệt (JS): {formatDuration(simulation.elapsedMs)}
            </span>
          </p>
          <div className="sim-controls">
            <button disabled={step === 0} onClick={() => { setRunning(false); setStep(0) }}>⏮</button>
            <button disabled={step === 0} onClick={() => { setRunning(false); setStep((current) => Math.max(0, current - 1)) }}>←</button>
            <button className="primary-button" onClick={() => setRunning((value) => !value)}>{running ? 'Tạm dừng' : step >= (simulation?.frames.length ?? 1) - 1 ? 'Phát lại' : 'Tiếp tục'}</button>
            <button disabled={step >= (simulation?.frames.length ?? 1) - 1} onClick={() => { setRunning(false); setStep((current) => Math.min((simulation?.frames.length ?? 1) - 1, current + 1)) }}>→</button>
            <span>Bước {step + 1} / {simulation?.frames.length ?? 0}</span>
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
