export type Frame = {
  values: number[]
  active: number[]
  sorted: number[]
  message: string
  visited?: number[]
  nodeLabels?: string[]
}

export type Simulation = {
  kind: 'array' | 'graph' | 'unsupported'
  frames: Frame[]
  elapsedMs: number
}

export const DEFAULT_SIM_VALUES = [64, 34, 25, 78, 12, 92, 45, 56, 18, 83]

export const GRAPH_EDGES: Array<[number, number, number]> = [
  [0, 1, 4], [0, 2, 2], [1, 3, 5], [1, 4, 10],
  [2, 4, 3], [2, 5, 7], [3, 4, 2], [4, 5, 1],
]

export const SIMULATABLE_SLUGS = new Set([
  'bubble-sort',
  'selection-sort',
  'insertion-sort',
  'merge-sort',
  'quick-sort',
  'linear-search',
  'binary-search',
  'bfs',
  'dfs',
  'dijkstra',
])

export const SPEED_PRESETS = [0.25, 0.5, 1, 2, 4] as const

export function stepIntervalMs(speed: number): number {
  const safe = Math.max(0.25, Math.min(4, speed))
  return Math.round(500 / safe)
}

export function isGraphSlug(slug: string): boolean {
  return slug === 'bfs' || slug === 'dfs' || slug === 'dijkstra'
}

export function isSearchSlug(slug: string): boolean {
  return slug.includes('search')
}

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
    GRAPH_EDGES.forEach(([from, to, w]) => {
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
  GRAPH_EDGES.forEach(([from, to]) => {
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

export function createSimulation(slug: string, input: number[], target: number): Simulation {
  if (isGraphSlug(slug)) {
    return graphSimulation(slug)
  }
  return arraySimulation(slug, input, target)
}
