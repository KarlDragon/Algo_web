"""Canonical multi-language code samples for simulated algorithms."""

SUPPORTED_LANGUAGES: tuple[tuple[str, str], ...] = (
    ('python', 'Python'),
    ('javascript', 'JavaScript'),
    ('cpp', 'C++'),
    ('c', 'C'),
)

CODE_SAMPLES_BY_SLUG: dict[str, dict[str, str]] = {
    'bubble-sort': {
        'python': '''def bubble_sort(a):
    a = a[:]
    for i in range(len(a)):
        swapped = False
        for j in range(len(a) - 1 - i):
            if a[j] > a[j + 1]:
                a[j], a[j + 1] = a[j + 1], a[j]
                swapped = True
        if not swapped:
            break
    return a''',
        'javascript': '''function bubbleSort(arr) {
  const a = [...arr];
  for (let i = 0; i < a.length; i += 1) {
    let swapped = false;
    for (let j = 0; j < a.length - 1 - i; j += 1) {
      if (a[j] > a[j + 1]) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        swapped = true;
      }
    }
    if (!swapped) break;
  }
  return a;
}''',
        'cpp': '''#include <vector>
#include <utility>

void bubbleSort(std::vector<int>& a) {
    int n = static_cast<int>(a.size());
    for (int i = 0; i < n; ++i) {
        bool swapped = false;
        for (int j = 0; j < n - 1 - i; ++j) {
            if (a[j] > a[j + 1]) {
                std::swap(a[j], a[j + 1]);
                swapped = true;
            }
        }
        if (!swapped) break;
    }
}''',
        'c': '''void bubble_sort(int a[], int n) {
    for (int i = 0; i < n; i++) {
        int swapped = 0;
        for (int j = 0; j < n - 1 - i; j++) {
            if (a[j] > a[j + 1]) {
                int tmp = a[j];
                a[j] = a[j + 1];
                a[j + 1] = tmp;
                swapped = 1;
            }
        }
        if (!swapped) break;
    }
}''',
    },
    'selection-sort': {
        'python': '''def selection_sort(a):
    a = a[:]
    for i in range(len(a)):
        m = min(range(i, len(a)), key=a.__getitem__)
        a[i], a[m] = a[m], a[i]
    return a''',
        'javascript': '''function selectionSort(arr) {
  const a = [...arr];
  for (let i = 0; i < a.length - 1; i += 1) {
    let minIdx = i;
    for (let j = i + 1; j < a.length; j += 1) {
      if (a[j] < a[minIdx]) minIdx = j;
    }
    [a[i], a[minIdx]] = [a[minIdx], a[i]];
  }
  return a;
}''',
        'cpp': '''#include <vector>
#include <utility>

void selectionSort(std::vector<int>& a) {
    int n = static_cast<int>(a.size());
    for (int i = 0; i < n - 1; ++i) {
        int minIdx = i;
        for (int j = i + 1; j < n; ++j) {
            if (a[j] < a[minIdx]) minIdx = j;
        }
        std::swap(a[i], a[minIdx]);
    }
}''',
        'c': '''void selection_sort(int a[], int n) {
    for (int i = 0; i < n - 1; i++) {
        int min_idx = i;
        for (int j = i + 1; j < n; j++) {
            if (a[j] < a[min_idx]) min_idx = j;
        }
        int tmp = a[i];
        a[i] = a[min_idx];
        a[min_idx] = tmp;
    }
}''',
    },
    'insertion-sort': {
        'python': '''def insertion_sort(a):
    a = a[:]
    for i in range(1, len(a)):
        v, j = a[i], i - 1
        while j >= 0 and a[j] > v:
            a[j + 1] = a[j]
            j -= 1
        a[j + 1] = v
    return a''',
        'javascript': '''function insertionSort(arr) {
  const a = [...arr];
  for (let i = 1; i < a.length; i += 1) {
    const key = a[i];
    let j = i - 1;
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      j -= 1;
    }
    a[j + 1] = key;
  }
  return a;
}''',
        'cpp': '''#include <vector>

void insertionSort(std::vector<int>& a) {
    int n = static_cast<int>(a.size());
    for (int i = 1; i < n; ++i) {
        int key = a[i];
        int j = i - 1;
        while (j >= 0 && a[j] > key) {
            a[j + 1] = a[j];
            --j;
        }
        a[j + 1] = key;
    }
}''',
        'c': '''void insertion_sort(int a[], int n) {
    for (int i = 1; i < n; i++) {
        int key = a[i];
        int j = i - 1;
        while (j >= 0 && a[j] > key) {
            a[j + 1] = a[j];
            j--;
        }
        a[j + 1] = key;
    }
}''',
    },
    'merge-sort': {
        'python': '''def merge_sort(a):
    if len(a) <= 1:
        return a[:]
    m = len(a) // 2
    l, r = merge_sort(a[:m]), merge_sort(a[m:])
    out = []
    i = j = 0
    while i < len(l) and j < len(r):
        if l[i] <= r[j]:
            out.append(l[i])
            i += 1
        else:
            out.append(r[j])
            j += 1
    return out + l[i:] + r[j:]''',
        'javascript': '''function mergeSort(arr) {
  if (arr.length <= 1) return [...arr];
  const mid = Math.floor(arr.length / 2);
  const left = mergeSort(arr.slice(0, mid));
  const right = mergeSort(arr.slice(mid));
  const out = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    out.push(left[i] <= right[j] ? left[i++] : right[j++]);
  }
  return out.concat(left.slice(i), right.slice(j));
}''',
        'cpp': '''#include <vector>

void mergeRanges(std::vector<int>& a, int l, int m, int r, std::vector<int>& tmp) {
    int i = l, j = m + 1, k = l;
    while (i <= m && j <= r) {
        tmp[k++] = (a[i] <= a[j]) ? a[i++] : a[j++];
    }
    while (i <= m) tmp[k++] = a[i++];
    while (j <= r) tmp[k++] = a[j++];
    for (int idx = l; idx <= r; ++idx) a[idx] = tmp[idx];
}

void mergeSort(std::vector<int>& a, int l, int r, std::vector<int>& tmp) {
    if (l >= r) return;
    int m = l + (r - l) / 2;
    mergeSort(a, l, m, tmp);
    mergeSort(a, m + 1, r, tmp);
    mergeRanges(a, l, m, r, tmp);
}''',
        'c': '''void merge_ranges(int a[], int l, int m, int r, int tmp[]) {
    int i = l, j = m + 1, k = l;
    while (i <= m && j <= r) {
        tmp[k++] = (a[i] <= a[j]) ? a[i++] : a[j++];
    }
    while (i <= m) tmp[k++] = a[i++];
    while (j <= r) tmp[k++] = a[j++];
    for (int idx = l; idx <= r; idx++) a[idx] = tmp[idx];
}

void merge_sort(int a[], int l, int r, int tmp[]) {
    if (l >= r) return;
    int m = l + (r - l) / 2;
    merge_sort(a, l, m, tmp);
    merge_sort(a, m + 1, r, tmp);
    merge_ranges(a, l, m, r, tmp);
}''',
    },
    'quick-sort': {
        'python': '''def quick_sort(a):
    if len(a) <= 1:
        return a[:]
    p = a[len(a) // 2]
    return (
        quick_sort([x for x in a if x < p])
        + [x for x in a if x == p]
        + quick_sort([x for x in a if x > p])
    )''',
        'javascript': '''function quickSort(a, left = 0, right = a.length - 1) {
  if (left >= right) return a;
  const pivot = a[Math.floor((left + right) / 2)];
  let i = left;
  let j = right;
  while (i <= j) {
    while (a[i] < pivot) i += 1;
    while (a[j] > pivot) j -= 1;
    if (i <= j) {
      [a[i], a[j]] = [a[j], a[i]];
      i += 1;
      j -= 1;
    }
  }
  if (left < j) quickSort(a, left, j);
  if (i < right) quickSort(a, i, right);
  return a;
}''',
        'cpp': '''#include <vector>
#include <utility>

void quickSort(std::vector<int>& a, int left, int right) {
    if (left >= right) return;
    int pivot = a[left + (right - left) / 2];
    int i = left, j = right;
    while (i <= j) {
        while (a[i] < pivot) ++i;
        while (a[j] > pivot) --j;
        if (i <= j) {
            std::swap(a[i], a[j]);
            ++i;
            --j;
        }
    }
    if (left < j) quickSort(a, left, j);
    if (i < right) quickSort(a, i, right);
}''',
        'c': '''void quick_sort(int a[], int left, int right) {
    if (left >= right) return;
    int pivot = a[left + (right - left) / 2];
    int i = left, j = right;
    while (i <= j) {
        while (a[i] < pivot) i++;
        while (a[j] > pivot) j--;
        if (i <= j) {
            int tmp = a[i];
            a[i] = a[j];
            a[j] = tmp;
            i++;
            j--;
        }
    }
    if (left < j) quick_sort(a, left, j);
    if (i < right) quick_sort(a, i, right);
}''',
    },
    'binary-search': {
        'python': '''def binary_search(a, target):
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        m = (lo + hi) // 2
        if a[m] == target:
            return m
        if a[m] < target:
            lo = m + 1
        else:
            hi = m - 1
    return -1''',
        'javascript': '''function binarySearch(a, target) {
  let lo = 0;
  let hi = a.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (a[mid] === target) return mid;
    if (a[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}''',
        'cpp': '''#include <vector>

int binarySearch(const std::vector<int>& a, int target) {
    int lo = 0;
    int hi = static_cast<int>(a.size()) - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == target) return mid;
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}''',
        'c': '''int binary_search(const int a[], int n, int target) {
    int lo = 0;
    int hi = n - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == target) return mid;
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}''',
    },
    'bfs': {
        'python': '''from collections import deque

def bfs(graph, start):
    q = deque([start])
    visited = {start}
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in graph.get(u, []):
            if v not in visited:
                visited.add(v)
                q.append(v)
    return order''',
        'javascript': '''function bfs(graph, start) {
  const queue = [start];
  const visited = new Set([start]);
  const order = [];
  let head = 0;
  while (head < queue.length) {
    const u = queue[head++];
    order.push(u);
    for (const v of graph[u] ?? []) {
      if (!visited.has(v)) {
        visited.add(v);
        queue.push(v);
      }
    }
  }
  return order;
}''',
        'cpp': '''#include <queue>
#include <vector>

std::vector<int> bfs(const std::vector<std::vector<int>>& graph, int start) {
    std::vector<bool> visited(graph.size(), false);
    std::queue<int> q;
    std::vector<int> order;
    visited[start] = true;
    q.push(start);
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        order.push_back(u);
        for (int v : graph[u]) {
            if (!visited[v]) {
                visited[v] = true;
                q.push(v);
            }
        }
    }
    return order;
}''',
        'c': '''void bfs(int n, const int* head, const int* to, const int* next_edge, int start, int* order, int* out_len) {
    int visited[2048] = {0};
    int queue[2048];
    int front = 0, back = 0, len = 0;
    visited[start] = 1;
    queue[back++] = start;
    while (front < back) {
        int u = queue[front++];
        order[len++] = u;
        for (int e = head[u]; e != -1; e = next_edge[e]) {
            int v = to[e];
            if (!visited[v]) {
                visited[v] = 1;
                queue[back++] = v;
            }
        }
    }
    *out_len = len;
}''',
    },
    'dfs': {
        'python': '''def dfs(graph, start):
    visited = set()
    order = []

    def visit(u):
        if u in visited:
            return
        visited.add(u)
        order.append(u)
        for v in graph.get(u, []):
            visit(v)

    visit(start)
    return order''',
        'javascript': '''function dfs(graph, start) {
  const visited = new Set();
  const order = [];
  function visit(u) {
    if (visited.has(u)) return;
    visited.add(u);
    order.push(u);
    for (const v of graph[u] ?? []) {
      visit(v);
    }
  }
  visit(start);
  return order;
}''',
        'cpp': '''#include <vector>

void dfsVisit(const std::vector<std::vector<int>>& graph, int u,
              std::vector<bool>& visited, std::vector<int>& order) {
    visited[u] = true;
    order.push_back(u);
    for (int v : graph[u]) {
        if (!visited[v]) dfsVisit(graph, v, visited, order);
    }
}

std::vector<int> dfs(const std::vector<std::vector<int>>& graph, int start) {
    std::vector<bool> visited(graph.size(), false);
    std::vector<int> order;
    dfsVisit(graph, start, visited, order);
    return order;
}''',
        'c': '''void dfs_visit(int u, const int* head, const int* to, const int* next_edge,
               int* visited, int* order, int* out_len) {
    visited[u] = 1;
    order[(*out_len)++] = u;
    for (int e = head[u]; e != -1; e = next_edge[e]) {
        int v = to[e];
        if (!visited[v]) {
            dfs_visit(v, head, to, next_edge, visited, order, out_len);
        }
    }
}''',
    },
    'dijkstra': {
        'python': '''import heapq

def dijkstra(g, s):
    d = {v: float('inf') for v in g}
    d[s] = 0
    pq = [(0, s)]
    while pq:
        cost, u = heapq.heappop(pq)
        if cost != d[u]:
            continue
        for v, w in g.get(u, []):
            if cost + w < d.get(v, float('inf')):
                d[v] = cost + w
                heapq.heappush(pq, (d[v], v))
    return d''',
        'javascript': '''function dijkstra(graph, start) {
  const n = graph.length;
  const dist = Array(n).fill(Infinity);
  const used = Array(n).fill(false);
  dist[start] = 0;
  for (let step = 0; step < n; step += 1) {
    let u = -1;
    for (let i = 0; i < n; i += 1) {
      if (!used[i] && (u === -1 || dist[i] < dist[u])) u = i;
    }
    if (u === -1 || dist[u] === Infinity) break;
    used[u] = true;
    for (const [v, w] of graph[u]) {
      if (dist[u] + w < dist[v]) dist[v] = dist[u] + w;
    }
  }
  return dist;
}''',
        'cpp': '''#include <limits>
#include <queue>
#include <utility>
#include <vector>

std::vector<int> dijkstra(const std::vector<std::vector<std::pair<int, int>>>& g, int s) {
    const int INF = std::numeric_limits<int>::max();
    std::vector<int> dist(g.size(), INF);
    using P = std::pair<int, int>;
    std::priority_queue<P, std::vector<P>, std::greater<P>> pq;
    dist[s] = 0;
    pq.push({0, s});
    while (!pq.empty()) {
        auto top = pq.top();
        pq.pop();
        int cost = top.first, u = top.second;
        if (cost != dist[u]) continue;
        for (const auto& edge : g[u]) {
            int v = edge.first, w = edge.second;
            if (cost + w < dist[v]) {
                dist[v] = cost + w;
                pq.push({dist[v], v});
            }
        }
    }
    return dist;
}''',
        'c': '''#include <limits.h>

void dijkstra(int n, const int* head, const int* to, const int* weight,
              const int* next_edge, int start, int* dist) {
    int used[2048] = {0};
    for (int i = 0; i < n; i++) dist[i] = INT_MAX;
    dist[start] = 0;
    for (int step = 0; step < n; step++) {
        int u = -1;
        for (int i = 0; i < n; i++) {
            if (!used[i] && (u == -1 || dist[i] < dist[u])) u = i;
        }
        if (u == -1 || dist[u] == INT_MAX) break;
        used[u] = 1;
        for (int e = head[u]; e != -1; e = next_edge[e]) {
            int v = to[e], w = weight[e];
            if (dist[u] + w < dist[v]) dist[v] = dist[u] + w;
        }
    }
}''',
    },
}
