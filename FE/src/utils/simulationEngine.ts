export type Frame = {
  values: number[]
  active: number[]
  sorted: number[]
  message: string
  visited?: number[]
  nodeLabels?: string[]
  nodeValues?: string[]
}

export type GraphEdge = {
  from: number
  to: number
  weight: number
}

export type GraphDefinition = {
  nodes: string[]
  edges: GraphEdge[]
  startNode: number
}

export type Simulation =
  | {
    kind: 'array' | 'unsupported'
    frames: Frame[]
    elapsedMs: number
  }
  | {
    kind: 'graph'
    frames: Frame[]
    elapsedMs: number
    graph: GraphDefinition
  }

export type SimulationInput =
  | { kind: 'array'; values: number[]; target: number }
  | { kind: 'graph'; graph: GraphDefinition }

export type GraphInputParseResult =
  | { ok: true; graph: GraphDefinition }
  | { ok: false; error: string }

export const DEFAULT_GRAPH_INPUT = {
  nodes: 'A, B, C, D, E, F',
  edges: 'A-B:4, A-C:2, B-D:5, B-E:10, C-E:3, C-F:7, D-E:2, E-F:1',
  startNode: 'A',
}

export function parseGraphInput(nodesText: string, edgesText: string, startText: string): GraphInputParseResult {
  const nodeNames = nodesText.split(',').map((name) => name.trim().toUpperCase())
  if (nodeNames.length < 2 || nodeNames.length > 10 || nodeNames.some((name) => !/^[A-Z]$/.test(name))) {
    return { ok: false, error: 'Nhập từ 2 đến 10 đỉnh, mỗi đỉnh là một chữ cái A-Z và phân tách bằng dấu phẩy.' }
  }
  if (new Set(nodeNames).size !== nodeNames.length) {
    return { ok: false, error: 'Danh sách đỉnh không được có tên trùng nhau.' }
  }

  const nodeIndexes = new Map(nodeNames.map((name, index) => [name, index]))
  const edgeTokens = edgesText.split(',').map((edge) => edge.trim())
  if (!edgeTokens.length || edgeTokens.some((edge) => !edge)) {
    return { ok: false, error: 'Nhập ít nhất một cạnh theo dạng A-B hoặc A-B:4, phân tách bằng dấu phẩy.' }
  }

  const edges: GraphEdge[] = []
  const seenEdges = new Set<string>()
  for (const token of edgeTokens) {
    const match = /^([A-Z])-([A-Z])(?::(\d+))?$/i.exec(token)
    if (!match) {
      return { ok: false, error: `Cạnh "${token}" không hợp lệ. Dùng dạng A-B hoặc A-B:4.` }
    }

    const from = nodeIndexes.get(match[1].toUpperCase())
    const to = nodeIndexes.get(match[2].toUpperCase())
    if (from === undefined || to === undefined) {
      return { ok: false, error: `Cạnh "${token}" có đỉnh chưa khai báo trong danh sách đỉnh.` }
    }
    if (from === to) {
      return { ok: false, error: `Cạnh "${token}" không được nối một đỉnh với chính nó.` }
    }

    const key = `${Math.min(from, to)}-${Math.max(from, to)}`
    if (seenEdges.has(key)) {
      return { ok: false, error: `Cạnh "${token}" bị lặp.` }
    }
    seenEdges.add(key)

    const weight = match[3] === undefined ? 1 : Number(match[3])
    if (!Number.isSafeInteger(weight)) {
      return { ok: false, error: `Trọng số của cạnh "${token}" phải là số nguyên không âm.` }
    }
    edges.push({ from, to, weight })
  }

  const startNode = nodeIndexes.get(startText.trim().toUpperCase())
  if (startNode === undefined) {
    return { ok: false, error: 'Đỉnh bắt đầu phải nằm trong danh sách đỉnh.' }
  }
  return { ok: true, graph: { nodes: nodeNames, edges, startNode } }
}

export const DEFAULT_SIM_VALUES = [64, 34, 25, 78, 12, 92, 45, 56, 18, 83]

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

function graphSimulation(slug: string, graph: GraphDefinition): Simulation {
  const startedAt = performance.now()
  if (slug !== 'bfs' && slug !== 'dfs' && slug !== 'dijkstra') {
    return { kind: 'unsupported', frames: [], elapsedMs: 0 }
  }

  const adjacency = Array.from({ length: graph.nodes.length }, () => [] as Array<[number, number]>)
  graph.edges.forEach(({ from, to, weight }) => {
    adjacency[from].push([to, weight])
    adjacency[to].push([from, weight])
  })

  if (slug === 'dijkstra') {
    const dist = Array(graph.nodes.length).fill(Infinity)
    const settled = new Set<number>()
    dist[graph.startNode] = 0
    const labels = () => [...graph.nodes]
    const values = () => dist.map((distance) => Number.isFinite(distance) ? String(distance) : '∞')
    const frames: Frame[] = [{
      values: [], active: [graph.startNode], sorted: [], visited: [], nodeLabels: labels(), nodeValues: values(),
      message: `Khởi tạo dist[${graph.nodes[graph.startNode]}] = 0, các đỉnh khác = ∞.`,
    }]
    for (let step = 0; step < graph.nodes.length; step += 1) {
      let u = -1
      for (let i = 0; i < graph.nodes.length; i += 1) {
        if (!settled.has(i) && (u === -1 || dist[i] < dist[u])) u = i
      }
      if (u === -1 || !Number.isFinite(dist[u])) break
      settled.add(u)
      frames.push({
        values: [], active: [u], sorted: [], visited: [...settled], nodeLabels: labels(), nodeValues: values(),
        message: `Chọn đỉnh ${graph.nodes[u]} với khoảng cách ngắn nhất ${dist[u]}.`,
      })
      for (const [v, w] of adjacency[u]) {
        if (!settled.has(v) && dist[u] + w < dist[v]) {
          dist[v] = dist[u] + w
          frames.push({
            values: [], active: [u, v], sorted: [], visited: [...settled], nodeLabels: labels(), nodeValues: values(),
            message: `Cập nhật dist[${graph.nodes[v]}] = ${dist[v]} qua cạnh ${graph.nodes[u]}–${graph.nodes[v]} (w=${w}).`,
          })
        }
      }
    }
    frames.push({
      values: [], active: [], sorted: [], visited: [...settled], nodeLabels: labels(), nodeValues: values(),
      message: `Hoàn tất tìm đường đi ngắn nhất từ đỉnh ${graph.nodes[graph.startNode]}.`,
    })
    return { kind: 'graph', frames, elapsedMs: Math.max(0.01, performance.now() - startedAt), graph }
  }

  const frames: Frame[] = [{
    values: [], active: [graph.startNode], sorted: [], visited: [], nodeLabels: [...graph.nodes],
    message: `Bắt đầu từ đỉnh ${graph.nodes[graph.startNode]}.`,
  }]
  const visited = new Set<number>([graph.startNode])
  const pending = [graph.startNode]
  const order: number[] = []
  while (pending.length) {
    const node = slug === 'bfs' ? pending.shift()! : pending.pop()!
    order.push(node)
    frames.push({
      values: [], active: [node], sorted: [...order], visited: [...visited], nodeLabels: [...graph.nodes],
      message: `Đang thăm đỉnh ${graph.nodes[node]}.`,
    })
    const neighbors = slug === 'dfs' ? [...adjacency[node]].reverse() : adjacency[node]
    neighbors.forEach(([neighbor]) => {
      if (!visited.has(neighbor)) {
        visited.add(neighbor)
        pending.push(neighbor)
      }
    })
    frames.push({
      values: [], active: [], sorted: [...order], visited: [...visited], nodeLabels: [...graph.nodes],
      message: `Đã xếp các đỉnh chưa thăm vào ${slug === 'bfs' ? 'hàng đợi' : 'ngăn xếp'}.`,
    })
  }
  return { kind: 'graph', frames, elapsedMs: Math.max(0.01, performance.now() - startedAt), graph }
}

export function createSimulation(slug: string, input: SimulationInput): Simulation {
  if (input.kind === 'graph' && isGraphSlug(slug)) {
    return graphSimulation(slug, input.graph)
  }
  if (input.kind === 'array' && !isGraphSlug(slug)) {
    return arraySimulation(slug, input.values, input.target)
  }
  return { kind: 'unsupported', frames: [], elapsedMs: 0 }
}
