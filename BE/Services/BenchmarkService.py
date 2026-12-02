"""Safe multi-language benchmark service for canonical simulated algorithms.

Executes only server-owned static harnesses (never untrusted user code) across
Python, JavaScript (Node.js), C++ (g++), and C (gcc), measuring pure algorithm
execution time inside each runtime via high-resolution monotonic clocks.
"""
from __future__ import annotations

from hashlib import sha256
import os
from pathlib import Path
import random
import shutil
import subprocess
import sys
import tempfile
from threading import Lock

from fastapi import HTTPException

from Services.CodeSamplesCatalog import SUPPORTED_LANGUAGES

SIMULATED_SLUGS = {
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
}

SORTING_SLUGS = {
    'bubble-sort',
    'selection-sort',
    'insertion-sort',
    'merge-sort',
    'quick-sort',
}
SEARCH_SLUGS = {'linear-search', 'binary-search'}
GRAPH_SLUGS = {'bfs', 'dfs', 'dijkstra'}
QUADRATIC_SLUGS = {'bubble-sort', 'selection-sort', 'insertion-sort'}

LANGUAGE_LABELS = {
    'python': 'Python',
    'javascript': 'JavaScript (Node.js)',
    'cpp': 'C++ (g++ -O2)',
    'c': 'C (gcc -O2)',
}

_SIMULATOR_GRAPH_EDGES: list[tuple[int, int, int]] = [
    (0, 1, 4),
    (0, 2, 2),
    (1, 3, 5),
    (1, 4, 10),
    (2, 4, 3),
    (2, 5, 7),
    (3, 4, 2),
    (4, 5, 1),
]

_COMPILE_LOCK = Lock()
_BENCH_DIR = Path(tempfile.gettempdir()) / 'algoweb-bench-v1'
_EXE_SUFFIX = '.exe' if os.name == 'nt' else ''

_PY_HARNESS = r'''import collections
import heapq
import sys
import time

def bubble_sort(a):
    n = len(a)
    for i in range(n):
        swapped = False
        for j in range(n - 1 - i):
            if a[j] > a[j + 1]:
                a[j], a[j + 1] = a[j + 1], a[j]
                swapped = True
        if not swapped:
            break

def selection_sort(a):
    n = len(a)
    for i in range(n - 1):
        m = i
        for j in range(i + 1, n):
            if a[j] < a[m]:
                m = j
        a[i], a[m] = a[m], a[i]

def insertion_sort(a):
    for i in range(1, len(a)):
        key = a[i]
        j = i - 1
        while j >= 0 and a[j] > key:
            a[j + 1] = a[j]
            j -= 1
        a[j + 1] = key

def merge_sort(a):
    if len(a) <= 1:
        return a
    m = len(a) // 2
    left = merge_sort(a[:m])
    right = merge_sort(a[m:])
    out = []
    i = j = 0
    ln, rn = len(left), len(right)
    while i < ln and j < rn:
        if left[i] <= right[j]:
            out.append(left[i])
            i += 1
        else:
            out.append(right[j])
            j += 1
    if i < ln:
        out.extend(left[i:])
    if j < rn:
        out.extend(right[j:])
    return out

def quick_sort(a, lo, hi):
    if lo >= hi:
        return
    pivot = a[(lo + hi) // 2]
    i, j = lo, hi
    while i <= j:
        while a[i] < pivot:
            i += 1
        while a[j] > pivot:
            j -= 1
        if i <= j:
            a[i], a[j] = a[j], a[i]
            i += 1
            j -= 1
    if lo < j:
        quick_sort(a, lo, j)
    if i < hi:
        quick_sort(a, i, hi)

def linear_search(a, target):
    for i, v in enumerate(a):
        if v == target:
            return i
    return -1

def binary_search(a, target):
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        m = (lo + hi) // 2
        if a[m] == target:
            return m
        if a[m] < target:
            lo = m + 1
        else:
            hi = m - 1
    return -1

def bfs(adj, n):
    visited = [False] * n
    q = collections.deque([0])
    visited[0] = True
    count = 0
    while q:
        u = q.popleft()
        count += 1
        for v, _ in adj[u]:
            if not visited[v]:
                visited[v] = True
                q.append(v)
    return count

def dfs(adj, n):
    visited = [False] * n
    stack = [0]
    count = 0
    while stack:
        u = stack.pop()
        if visited[u]:
            continue
        visited[u] = True
        count += 1
        for v, _ in reversed(adj[u]):
            if not visited[v]:
                stack.append(v)
    return count

def dijkstra(adj, n):
    inf = 10**18
    dist = [inf] * n
    dist[0] = 0
    pq = [(0, 0)]
    while pq:
        cost, u = heapq.heappop(pq)
        if cost != dist[u]:
            continue
        for v, w in adj[u]:
            nc = cost + w
            if nc < dist[v]:
                dist[v] = nc
                heapq.heappush(pq, (nc, v))
    return dist[-1] if dist[-1] < inf else -1

def main():
    tokens = sys.stdin.read().split()
    slug = tokens[0]
    iters = int(tokens[1])
    n = int(tokens[2])
    target = int(tokens[3])
    m = int(tokens[4])
    idx = 5
    arr = [int(tokens[idx + i]) for i in range(n)] if m == 0 else []
    adj = [[] for _ in range(n)] if m > 0 else []
    if m > 0:
        for i in range(m):
            u = int(tokens[idx + i * 3])
            v = int(tokens[idx + i * 3 + 1])
            w = int(tokens[idx + i * 3 + 2])
            adj[u].append((v, w))
            adj[v].append((u, w))

    last_val = 0
    start = time.perf_counter_ns()
    if slug == 'bubble-sort':
        for _ in range(iters):
            work = arr[:]
            bubble_sort(work)
            last_val = work[0] + work[-1]
    elif slug == 'selection-sort':
        for _ in range(iters):
            work = arr[:]
            selection_sort(work)
            last_val = work[0] + work[-1]
    elif slug == 'insertion-sort':
        for _ in range(iters):
            work = arr[:]
            insertion_sort(work)
            last_val = work[0] + work[-1]
    elif slug == 'merge-sort':
        for _ in range(iters):
            work = merge_sort(arr[:])
            last_val = work[0] + work[-1]
    elif slug == 'quick-sort':
        for _ in range(iters):
            work = arr[:]
            quick_sort(work, 0, len(work) - 1)
            last_val = work[0] + work[-1]
    elif slug == 'linear-search':
        for _ in range(iters):
            last_val = linear_search(arr, target)
    elif slug == 'binary-search':
        for _ in range(iters):
            last_val = binary_search(arr, target)
    elif slug == 'bfs':
        for _ in range(iters):
            last_val = bfs(adj, n)
    elif slug == 'dfs':
        for _ in range(iters):
            last_val = dfs(adj, n)
    elif slug == 'dijkstra':
        for _ in range(iters):
            last_val = dijkstra(adj, n)
    elapsed_ms = (time.perf_counter_ns() - start) / 1_000_000.0
    print(f'{elapsed_ms:.6f}\t{last_val}')

if __name__ == '__main__':
    main()
'''

_JS_HARNESS = r'''const fs = require('fs');

function bubbleSort(a) {
  const n = a.length;
  for (let i = 0; i < n; i++) {
    let swapped = false;
    for (let j = 0; j < n - 1 - i; j++) {
      if (a[j] > a[j + 1]) {
        const tmp = a[j];
        a[j] = a[j + 1];
        a[j + 1] = tmp;
        swapped = true;
      }
    }
    if (!swapped) break;
  }
}

function selectionSort(a) {
  const n = a.length;
  for (let i = 0; i < n - 1; i++) {
    let minIdx = i;
    for (let j = i + 1; j < n; j++) {
      if (a[j] < a[minIdx]) minIdx = j;
    }
    const tmp = a[i];
    a[i] = a[minIdx];
    a[minIdx] = tmp;
  }
}

function insertionSort(a) {
  for (let i = 1; i < a.length; i++) {
    const key = a[i];
    let j = i - 1;
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;
  }
}

function mergeRanges(a, l, m, r, tmp) {
  let i = l, j = m + 1, k = l;
  while (i <= m && j <= r) {
    tmp[k++] = a[i] <= a[j] ? a[i++] : a[j++];
  }
  while (i <= m) tmp[k++] = a[i++];
  while (j <= r) tmp[k++] = a[j++];
  for (let idx = l; idx <= r; idx++) a[idx] = tmp[idx];
}

function mergeSort(a, l, r, tmp) {
  if (l >= r) return;
  const m = (l + r) >> 1;
  mergeSort(a, l, m, tmp);
  mergeSort(a, m + 1, r, tmp);
  mergeRanges(a, l, m, r, tmp);
}

function quickSort(a, lo, hi) {
  if (lo >= hi) return;
  const pivot = a[(lo + hi) >> 1];
  let i = lo, j = hi;
  while (i <= j) {
    while (a[i] < pivot) i++;
    while (a[j] > pivot) j--;
    if (i <= j) {
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
      i++;
      j--;
    }
  }
  if (lo < j) quickSort(a, lo, j);
  if (i < hi) quickSort(a, i, hi);
}

function linearSearch(a, target) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] === target) return i;
  }
  return -1;
}

function binarySearch(a, target) {
  let lo = 0, hi = a.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] === target) return mid;
    if (a[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

function bfs(adj, n) {
  const visited = new Uint8Array(n);
  const queue = [0];
  visited[0] = 1;
  let head = 0, count = 0;
  while (head < queue.length) {
    const u = queue[head++];
    count++;
    const edges = adj[u];
    for (let i = 0; i < edges.length; i += 2) {
      const v = edges[i];
      if (!visited[v]) {
        visited[v] = 1;
        queue.push(v);
      }
    }
  }
  return count;
}

function dfs(adj, n) {
  const visited = new Uint8Array(n);
  const stack = [0];
  let count = 0;
  while (stack.length > 0) {
    const u = stack.pop();
    if (visited[u]) continue;
    visited[u] = 1;
    count++;
    const edges = adj[u];
    for (let i = edges.length - 2; i >= 0; i -= 2) {
      const v = edges[i];
      if (!visited[v]) stack.push(v);
    }
  }
  return count;
}

function dijkstra(adj, n) {
  const INF = 1e15;
  const dist = new Float64Array(n);
  dist.fill(INF);
  const used = new Uint8Array(n);
  dist[0] = 0;
  for (let step = 0; step < n; step++) {
    let u = -1;
    for (let i = 0; i < n; i++) {
      if (!used[i] && (u === -1 || dist[i] < dist[u])) u = i;
    }
    if (u === -1 || dist[u] === INF) break;
    used[u] = 1;
    const edges = adj[u];
    for (let i = 0; i < edges.length; i += 2) {
      const v = edges[i], w = edges[i + 1];
      if (dist[u] + w < dist[v]) dist[v] = dist[u] + w;
    }
  }
  return dist[n - 1] < INF ? dist[n - 1] : -1;
}

const tokens = fs.readFileSync(0, 'utf8').trim().split(/\s+/);
const slug = tokens[0];
const iters = Number(tokens[1]);
const n = Number(tokens[2]);
const target = Number(tokens[3]);
const m = Number(tokens[4]);
let idx = 5;
const arr = m === 0 ? new Array(n) : [];
if (m === 0) {
  for (let i = 0; i < n; i++) arr[i] = Number(tokens[idx + i]);
}
const adj = m > 0 ? Array.from({ length: n }, () => []) : [];
if (m > 0) {
  for (let i = 0; i < m; i++) {
    const u = Number(tokens[idx + i * 3]);
    const v = Number(tokens[idx + i * 3 + 1]);
    const w = Number(tokens[idx + i * 3 + 2]);
    adj[u].push(v, w);
    adj[v].push(u, w);
  }
}

let lastVal = 0;
const tmp = m === 0 ? new Array(n) : [];
const start = process.hrtime.bigint();
if (slug === 'bubble-sort') {
  for (let k = 0; k < iters; k++) {
    const work = arr.slice();
    bubbleSort(work);
    lastVal = work[0] + work[n - 1];
  }
} else if (slug === 'selection-sort') {
  for (let k = 0; k < iters; k++) {
    const work = arr.slice();
    selectionSort(work);
    lastVal = work[0] + work[n - 1];
  }
} else if (slug === 'insertion-sort') {
  for (let k = 0; k < iters; k++) {
    const work = arr.slice();
    insertionSort(work);
    lastVal = work[0] + work[n - 1];
  }
} else if (slug === 'merge-sort') {
  for (let k = 0; k < iters; k++) {
    const work = arr.slice();
    mergeSort(work, 0, n - 1, tmp);
    lastVal = work[0] + work[n - 1];
  }
} else if (slug === 'quick-sort') {
  for (let k = 0; k < iters; k++) {
    const work = arr.slice();
    quickSort(work, 0, n - 1);
    lastVal = work[0] + work[n - 1];
  }
} else if (slug === 'linear-search') {
  for (let k = 0; k < iters; k++) {
    lastVal = linearSearch(arr, target);
  }
} else if (slug === 'binary-search') {
  for (let k = 0; k < iters; k++) {
    lastVal = binarySearch(arr, target);
  }
} else if (slug === 'bfs') {
  for (let k = 0; k < iters; k++) {
    lastVal = bfs(adj, n);
  }
} else if (slug === 'dfs') {
  for (let k = 0; k < iters; k++) {
    lastVal = dfs(adj, n);
  }
} else if (slug === 'dijkstra') {
  for (let k = 0; k < iters; k++) {
    lastVal = dijkstra(adj, n);
  }
}
const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
process.stdout.write(`${elapsedMs.toFixed(6)}\t${lastVal}\n`);
'''

_CPP_HARNESS = r'''#include <chrono>
#include <iomanip>
#include <iostream>
#include <limits>
#include <queue>
#include <string>
#include <utility>
#include <vector>

static void bubbleSort(std::vector<int>& a) {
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
}

static void selectionSort(std::vector<int>& a) {
    int n = static_cast<int>(a.size());
    for (int i = 0; i < n - 1; ++i) {
        int minIdx = i;
        for (int j = i + 1; j < n; ++j) {
            if (a[j] < a[minIdx]) minIdx = j;
        }
        std::swap(a[i], a[minIdx]);
    }
}

static void insertionSort(std::vector<int>& a) {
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
}

static void mergeRanges(std::vector<int>& a, int l, int m, int r, std::vector<int>& tmp) {
    int i = l, j = m + 1, k = l;
    while (i <= m && j <= r) {
        tmp[k++] = (a[i] <= a[j]) ? a[i++] : a[j++];
    }
    while (i <= m) tmp[k++] = a[i++];
    while (j <= r) tmp[k++] = a[j++];
    for (int idx = l; idx <= r; ++idx) a[idx] = tmp[idx];
}

static void mergeSort(std::vector<int>& a, int l, int r, std::vector<int>& tmp) {
    if (l >= r) return;
    int m = l + (r - l) / 2;
    mergeSort(a, l, m, tmp);
    mergeSort(a, m + 1, r, tmp);
    mergeRanges(a, l, m, r, tmp);
}

static void quickSort(std::vector<int>& a, int lo, int hi) {
    if (lo >= hi) return;
    int pivot = a[lo + (hi - lo) / 2];
    int i = lo, j = hi;
    while (i <= j) {
        while (a[i] < pivot) ++i;
        while (a[j] > pivot) --j;
        if (i <= j) {
            std::swap(a[i], a[j]);
            ++i;
            --j;
        }
    }
    if (lo < j) quickSort(a, lo, j);
    if (i < hi) quickSort(a, i, hi);
}

static int linearSearch(const std::vector<int>& a, int target) {
    for (size_t i = 0; i < a.size(); ++i) {
        if (a[i] == target) return static_cast<int>(i);
    }
    return -1;
}

static int binarySearch(const std::vector<int>& a, int target) {
    int lo = 0, hi = static_cast<int>(a.size()) - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == target) return mid;
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

static int bfs(const std::vector<std::vector<std::pair<int, int>>>& adj, int n) {
    std::vector<char> visited(n, 0);
    std::queue<int> q;
    visited[0] = 1;
    q.push(0);
    int count = 0;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        ++count;
        for (const auto& edge : adj[u]) {
            int v = edge.first;
            if (!visited[v]) {
                visited[v] = 1;
                q.push(v);
            }
        }
    }
    return count;
}

static int dfs(const std::vector<std::vector<std::pair<int, int>>>& adj, int n) {
    std::vector<char> visited(n, 0);
    std::vector<int> stack;
    stack.push_back(0);
    int count = 0;
    while (!stack.empty()) {
        int u = stack.back();
        stack.pop_back();
        if (visited[u]) continue;
        visited[u] = 1;
        ++count;
        for (int i = static_cast<int>(adj[u].size()) - 1; i >= 0; --i) {
            int v = adj[u][i].first;
            if (!visited[v]) stack.push_back(v);
        }
    }
    return count;
}

static long long dijkstra(const std::vector<std::vector<std::pair<int, int>>>& adj, int n) {
    const long long INF = std::numeric_limits<long long>::max() / 4;
    std::vector<long long> dist(n, INF);
    using P = std::pair<long long, int>;
    std::priority_queue<P, std::vector<P>, std::greater<P>> pq;
    dist[0] = 0;
    pq.push({0, 0});
    while (!pq.empty()) {
        P top = pq.top();
        pq.pop();
        long long cost = top.first;
        int u = top.second;
        if (cost != dist[u]) continue;
        for (const auto& edge : adj[u]) {
            int v = edge.first;
            long long w = edge.second;
            if (cost + w < dist[v]) {
                dist[v] = cost + w;
                pq.push({dist[v], v});
            }
        }
    }
    return dist[n - 1] < INF ? dist[n - 1] : -1;
}

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);
    std::string slug;
    int iters = 1, n = 0, target = 0, m = 0;
    if (!(std::cin >> slug >> iters >> n >> target >> m)) return 1;
    std::vector<int> arr;
    std::vector<std::vector<std::pair<int, int>>> adj;
    if (m == 0) {
        arr.resize(n);
        for (int i = 0; i < n; ++i) std::cin >> arr[i];
    } else {
        adj.resize(n);
        for (int i = 0; i < m; ++i) {
            int u, v, w;
            std::cin >> u >> v >> w;
            adj[u].push_back({v, w});
            adj[v].push_back({u, w});
        }
    }

    std::vector<int> work(n);
    std::vector<int> tmp(n);
    volatile long long sink = 0;
    long long lastVal = 0;

    auto start = std::chrono::steady_clock::now();
    if (slug == "bubble-sort") {
        for (int k = 0; k < iters; ++k) {
            work = arr;
            bubbleSort(work);
            lastVal = work.front() + work.back();
            sink += lastVal;
        }
    } else if (slug == "selection-sort") {
        for (int k = 0; k < iters; ++k) {
            work = arr;
            selectionSort(work);
            lastVal = work.front() + work.back();
            sink += lastVal;
        }
    } else if (slug == "insertion-sort") {
        for (int k = 0; k < iters; ++k) {
            work = arr;
            insertionSort(work);
            lastVal = work.front() + work.back();
            sink += lastVal;
        }
    } else if (slug == "merge-sort") {
        for (int k = 0; k < iters; ++k) {
            work = arr;
            mergeSort(work, 0, n - 1, tmp);
            lastVal = work.front() + work.back();
            sink += lastVal;
        }
    } else if (slug == "quick-sort") {
        for (int k = 0; k < iters; ++k) {
            work = arr;
            quickSort(work, 0, n - 1);
            lastVal = work.front() + work.back();
            sink += lastVal;
        }
    } else if (slug == "linear-search") {
        for (int k = 0; k < iters; ++k) {
            lastVal = linearSearch(arr, target);
            sink += lastVal;
        }
    } else if (slug == "binary-search") {
        for (int k = 0; k < iters; ++k) {
            lastVal = binarySearch(arr, target);
            sink += lastVal;
        }
    } else if (slug == "bfs") {
        for (int k = 0; k < iters; ++k) {
            lastVal = bfs(adj, n);
            sink += lastVal;
        }
    } else if (slug == "dfs") {
        for (int k = 0; k < iters; ++k) {
            lastVal = dfs(adj, n);
            sink += lastVal;
        }
    } else if (slug == "dijkstra") {
        for (int k = 0; k < iters; ++k) {
            lastVal = dijkstra(adj, n);
            sink += lastVal;
        }
    }
    auto end = std::chrono::steady_clock::now();
    double elapsedMs = std::chrono::duration<double, std::milli>(end - start).count();
    (void)sink;
    std::cout << std::fixed << std::setprecision(6) << elapsedMs << "\t" << lastVal << "\n";
    return 0;
}
'''

_C_HARNESS = r'''#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#ifdef _WIN32
#include <windows.h>
static double now_ms(void) {
    LARGE_INTEGER freq, counter;
    QueryPerformanceFrequency(&freq);
    QueryPerformanceCounter(&counter);
    return (double)counter.QuadPart * 1000.0 / (double)freq.QuadPart;
}
#else
#include <time.h>
static double now_ms(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (double)ts.tv_sec * 1000.0 + (double)ts.tv_nsec / 1000000.0;
}
#endif

static void bubble_sort(int a[], int n) {
    for (int i = 0; i < n; i++) {
        int swapped = 0;
        for (int j = 0; j < n - 1 - i; j++) {
            if (a[j] > a[j + 1]) {
                int t = a[j];
                a[j] = a[j + 1];
                a[j + 1] = t;
                swapped = 1;
            }
        }
        if (!swapped) break;
    }
}

static void selection_sort(int a[], int n) {
    for (int i = 0; i < n - 1; i++) {
        int m = i;
        for (int j = i + 1; j < n; j++) {
            if (a[j] < a[m]) m = j;
        }
        int t = a[i];
        a[i] = a[m];
        a[m] = t;
    }
}

static void insertion_sort(int a[], int n) {
    for (int i = 1; i < n; i++) {
        int key = a[i];
        int j = i - 1;
        while (j >= 0 && a[j] > key) {
            a[j + 1] = a[j];
            j--;
        }
        a[j + 1] = key;
    }
}

static void merge_ranges(int a[], int l, int m, int r, int tmp[]) {
    int i = l, j = m + 1, k = l;
    while (i <= m && j <= r) {
        tmp[k++] = (a[i] <= a[j]) ? a[i++] : a[j++];
    }
    while (i <= m) tmp[k++] = a[i++];
    while (j <= r) tmp[k++] = a[j++];
    for (int idx = l; idx <= r; idx++) a[idx] = tmp[idx];
}

static void merge_sort(int a[], int l, int r, int tmp[]) {
    if (l >= r) return;
    int m = l + (r - l) / 2;
    merge_sort(a, l, m, tmp);
    merge_sort(a, m + 1, r, tmp);
    merge_ranges(a, l, m, r, tmp);
}

static void quick_sort(int a[], int lo, int hi) {
    if (lo >= hi) return;
    int pivot = a[lo + (hi - lo) / 2];
    int i = lo, j = hi;
    while (i <= j) {
        while (a[i] < pivot) i++;
        while (a[j] > pivot) j--;
        if (i <= j) {
            int t = a[i];
            a[i] = a[j];
            a[j] = t;
            i++;
            j--;
        }
    }
    if (lo < j) quick_sort(a, lo, j);
    if (i < hi) quick_sort(a, i, hi);
}

static int linear_search(const int a[], int n, int target) {
    for (int i = 0; i < n; i++) {
        if (a[i] == target) return i;
    }
    return -1;
}

static int binary_search(const int a[], int n, int target) {
    int lo = 0, hi = n - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == target) return mid;
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

static int bfs(int n, const int* head, const int* to, const int* next_e,
               char* visited, int* queue) {
    memset(visited, 0, (size_t)n);
    int front = 0, back = 0, count = 0;
    visited[0] = 1;
    queue[back++] = 0;
    while (front < back) {
        int u = queue[front++];
        count++;
        for (int e = head[u]; e != -1; e = next_e[e]) {
            int v = to[e];
            if (!visited[v]) {
                visited[v] = 1;
                queue[back++] = v;
            }
        }
    }
    return count;
}

static int dfs(int n, const int* head, const int* to, const int* next_e,
               char* visited, int* stack) {
    memset(visited, 0, (size_t)n);
    int top = 0, count = 0;
    stack[top++] = 0;
    while (top > 0) {
        int u = stack[--top];
        if (visited[u]) continue;
        visited[u] = 1;
        count++;
        for (int e = head[u]; e != -1; e = next_e[e]) {
            int v = to[e];
            if (!visited[v]) stack[top++] = v;
        }
    }
    return count;
}

static long long dijkstra(int n, const int* head, const int* to, const int* weight,
                          const int* next_e, long long* dist, char* used) {
    const long long INF = LLONG_MAX / 4;
    for (int i = 0; i < n; i++) {
        dist[i] = INF;
        used[i] = 0;
    }
    dist[0] = 0;
    for (int step = 0; step < n; step++) {
        int u = -1;
        for (int i = 0; i < n; i++) {
            if (!used[i] && (u == -1 || dist[i] < dist[u])) u = i;
        }
        if (u == -1 || dist[u] == INF) break;
        used[u] = 1;
        for (int e = head[u]; e != -1; e = next_e[e]) {
            int v = to[e];
            long long w = weight[e];
            if (dist[u] + w < dist[v]) dist[v] = dist[u] + w;
        }
    }
    return dist[n - 1] < INF ? dist[n - 1] : -1;
}

int main(void) {
    char slug[64];
    int iters = 1, n = 0, target = 0, m = 0;
    if (scanf("%63s %d %d %d %d", slug, &iters, &n, &target, &m) != 5) return 1;

    int* arr = NULL;
    int* work = NULL;
    int* tmp = NULL;
    int* head = NULL;
    int* to = NULL;
    int* weight = NULL;
    int* next_e = NULL;
    char* visited = NULL;
    int* buf = NULL;
    long long* dist = NULL;

    if (m == 0) {
        arr = (int*)malloc((size_t)n * sizeof(int));
        work = (int*)malloc((size_t)n * sizeof(int));
        tmp = (int*)malloc((size_t)n * sizeof(int));
        for (int i = 0; i < n; i++) scanf("%d", &arr[i]);
    } else {
        int edges2 = m * 2;
        head = (int*)malloc((size_t)n * sizeof(int));
        to = (int*)malloc((size_t)edges2 * sizeof(int));
        weight = (int*)malloc((size_t)edges2 * sizeof(int));
        next_e = (int*)malloc((size_t)edges2 * sizeof(int));
        visited = (char*)malloc((size_t)n);
        buf = (int*)malloc((size_t)(n + edges2) * sizeof(int));
        dist = (long long*)malloc((size_t)n * sizeof(long long));
        for (int i = 0; i < n; i++) head[i] = -1;
        int idx = 0;
        for (int i = 0; i < m; i++) {
            int u, v, w;
            scanf("%d %d %d", &u, &v, &w);
            to[idx] = v; weight[idx] = w; next_e[idx] = head[u]; head[u] = idx++;
            to[idx] = u; weight[idx] = w; next_e[idx] = head[v]; head[v] = idx++;
        }
    }

    volatile long long sink = 0;
    long long last_val = 0;
    double start = now_ms();

    if (strcmp(slug, "bubble-sort") == 0) {
        for (int k = 0; k < iters; k++) {
            memcpy(work, arr, (size_t)n * sizeof(int));
            bubble_sort(work, n);
            last_val = work[0] + work[n - 1];
            sink += last_val;
        }
    } else if (strcmp(slug, "selection-sort") == 0) {
        for (int k = 0; k < iters; k++) {
            memcpy(work, arr, (size_t)n * sizeof(int));
            selection_sort(work, n);
            last_val = work[0] + work[n - 1];
            sink += last_val;
        }
    } else if (strcmp(slug, "insertion-sort") == 0) {
        for (int k = 0; k < iters; k++) {
            memcpy(work, arr, (size_t)n * sizeof(int));
            insertion_sort(work, n);
            last_val = work[0] + work[n - 1];
            sink += last_val;
        }
    } else if (strcmp(slug, "merge-sort") == 0) {
        for (int k = 0; k < iters; k++) {
            memcpy(work, arr, (size_t)n * sizeof(int));
            merge_sort(work, 0, n - 1, tmp);
            last_val = work[0] + work[n - 1];
            sink += last_val;
        }
    } else if (strcmp(slug, "quick-sort") == 0) {
        for (int k = 0; k < iters; k++) {
            memcpy(work, arr, (size_t)n * sizeof(int));
            quick_sort(work, 0, n - 1);
            last_val = work[0] + work[n - 1];
            sink += last_val;
        }
    } else if (strcmp(slug, "linear-search") == 0) {
        for (int k = 0; k < iters; k++) {
            last_val = linear_search(arr, n, target);
            sink += last_val;
        }
    } else if (strcmp(slug, "binary-search") == 0) {
        for (int k = 0; k < iters; k++) {
            last_val = binary_search(arr, n, target);
            sink += last_val;
        }
    } else if (strcmp(slug, "bfs") == 0) {
        for (int k = 0; k < iters; k++) {
            last_val = bfs(n, head, to, next_e, visited, buf);
            sink += last_val;
        }
    } else if (strcmp(slug, "dfs") == 0) {
        for (int k = 0; k < iters; k++) {
            last_val = dfs(n, head, to, next_e, visited, buf);
            sink += last_val;
        }
    } else if (strcmp(slug, "dijkstra") == 0) {
        for (int k = 0; k < iters; k++) {
            last_val = dijkstra(n, head, to, weight, next_e, dist, visited);
            sink += last_val;
        }
    }

    double elapsed_ms = now_ms() - start;
    (void)sink;
    printf("%.6f\t%lld\n", elapsed_ms, last_val);

    free(arr); free(work); free(tmp);
    free(head); free(to); free(weight); free(next_e);
    free(visited); free(buf); free(dist);
    return 0;
}
'''


def _ensure_script(name: str, source: str) -> Path:
    _BENCH_DIR.mkdir(parents=True, exist_ok=True)
    digest = sha256(source.encode('utf-8')).hexdigest()[:12]
    path = _BENCH_DIR / f'{name}_{digest}'
    if not path.exists():
        path.write_text(source, encoding='utf-8')
    return path


def _ensure_compiled(kind: str, compiler: str, flags: list[str], source: str) -> Path | None:
    exe_path_bin = shutil.which(compiler)
    if exe_path_bin is None:
        return None
    _BENCH_DIR.mkdir(parents=True, exist_ok=True)
    digest = sha256(source.encode('utf-8')).hexdigest()[:12]
    ext = '.cpp' if kind == 'cpp' else '.c'
    src_path = _BENCH_DIR / f'bench_{kind}_{digest}{ext}'
    out_path = _BENCH_DIR / f'bench_{kind}_{digest}{_EXE_SUFFIX}'
    with _COMPILE_LOCK:
        if out_path.exists():
            return out_path
        src_path.write_text(source, encoding='utf-8')
        proc = subprocess.run(
            [exe_path_bin, *flags, str(src_path), '-o', str(out_path)],
            capture_output=True,
            text=True,
            timeout=15,
        )
        if proc.returncode != 0 or not out_path.exists():
            return None
        return out_path


def _generate_array(size: int, order: str) -> list[int]:
    rng = random.Random(2026)
    if order == 'sorted':
        return [i * 3 + 1 for i in range(size)]
    if order == 'reversed':
        return [(size - i) * 3 for i in range(size)]
    return [rng.randint(1, max(100, size * 5)) for _ in range(size)]


def _generate_graph(size: int) -> tuple[int, list[tuple[int, int, int]]]:
    if size <= 6:
        return 6, list(_SIMULATOR_GRAPH_EDGES)
    rng = random.Random(2026)
    edges: list[tuple[int, int, int]] = []
    for i in range(1, size):
        parent = rng.randrange(0, i)
        edges.append((parent, i, rng.randint(1, 20)))
    extra = min(size * 2, size * (size - 1) // 2)
    for _ in range(extra):
        u = rng.randrange(0, size)
        v = rng.randrange(0, size)
        if u != v:
            edges.append((u, v, rng.randint(1, 20)))
    return size, edges


def _clamp_iterations(slug: str, size: int, requested: int) -> int:
    if slug in QUADRATIC_SLUGS or slug == 'dijkstra':
        max_iters = max(1, 2_000_000 // max(1, size * size))
    else:
        max_iters = max(1, 200_000 // max(1, size))
    return max(1, min(requested, max_iters, 2000))


def _run_command(cmd: list[str], stdin_data: str) -> tuple[float, str] | None:
    proc = subprocess.run(
        cmd,
        input=stdin_data,
        capture_output=True,
        text=True,
        timeout=5,
    )
    if proc.returncode != 0:
        return None
    line = proc.stdout.strip().splitlines()[-1] if proc.stdout.strip() else ''
    if '\t' not in line:
        return None
    ms_text, val_text = line.split('\t', 1)
    return float(ms_text), val_text.strip()


def _format_preview(slug: str, raw_val: str, input_size: int) -> str:
    if slug in SORTING_SLUGS:
        return f'Đã sắp xếp {input_size} phần tử (tổng đầu+cuối = {raw_val})'
    if slug in SEARCH_SLUGS:
        idx = int(raw_val)
        return f'Tìm thấy tại vị trí {idx}' if idx >= 0 else 'Không tìm thấy giá trị cần tìm'
    if slug == 'dijkstra':
        dist = int(raw_val)
        return f'Khoảng cách ngắn nhất tới đỉnh cuối: {dist}' if dist >= 0 else 'Không có đường đi tới đỉnh cuối'
    return f'Đã duyệt {raw_val} / {input_size} đỉnh'


class BenchmarkService:
    def run(self, algorithm_slug: str, payload) -> dict:
        if algorithm_slug not in SIMULATED_SLUGS:
            raise HTTPException(400, 'Thuật toán này chưa hỗ trợ đo thời gian chạy')

        selected_lang = (payload.language or 'python').strip().lower()
        valid_langs = {lang for lang, _ in SUPPORTED_LANGUAGES}
        if selected_lang not in valid_langs:
            raise HTTPException(400, 'Ngôn ngữ không được hỗ trợ để đo thời gian chạy')

        if algorithm_slug in GRAPH_SLUGS:
            graph_n = len(payload.values) if payload.values else payload.size
            graph_n = max(6, min(graph_n, 1000))
            n, edges = _generate_graph(graph_n)
            effective_iters = _clamp_iterations(algorithm_slug, n, payload.iterations)
            target = 0
            stdin_data = (
                f'{algorithm_slug} {effective_iters} {n} {target} {len(edges)}\n'
                + ' '.join(f'{u} {v} {w}' for u, v, w in edges)
                + '\n'
            )
            input_size = n
        else:
            if payload.values is not None:
                arr = list(payload.values)
            else:
                arr = _generate_array(payload.size, payload.order)
            if algorithm_slug == 'binary-search':
                arr = sorted(arr)
            n = len(arr)
            target = payload.target if payload.target is not None else arr[n // 2]
            effective_iters = _clamp_iterations(algorithm_slug, n, payload.iterations)
            stdin_data = (
                f'{algorithm_slug} {effective_iters} {n} {target} 0\n'
                + ' '.join(str(x) for x in arr)
                + '\n'
            )
            input_size = n

        languages_to_run = (
            [lang for lang, _ in SUPPORTED_LANGUAGES]
            if payload.compare_all
            else [selected_lang]
        )

        raw_results: list[dict] = []
        for lang in languages_to_run:
            outcome = self._execute_language(lang, stdin_data)
            if outcome is None:
                raw_results.append({
                    'language': lang,
                    'label': LANGUAGE_LABELS[lang],
                    'available': False,
                    'elapsed_ms': None,
                    'per_run_us': None,
                    'speedup_vs_selected': None,
                    'output_preview': None,
                    'note': 'Trình biên dịch/thực thi chưa sẵn sàng trên máy chủ',
                })
            else:
                elapsed_ms, raw_val = outcome
                elapsed_ms = round(max(elapsed_ms, 0.0001), 4)
                per_run_us = round((elapsed_ms * 1000.0) / effective_iters, 3)
                raw_results.append({
                    'language': lang,
                    'label': LANGUAGE_LABELS[lang],
                    'available': True,
                    'elapsed_ms': elapsed_ms,
                    'per_run_us': per_run_us,
                    'speedup_vs_selected': None,
                    'output_preview': _format_preview(algorithm_slug, raw_val, input_size),
                    'note': None,
                })

        selected_row = next(
            (r for r in raw_results if r['language'] == selected_lang and r['available']),
            None,
        )
        if selected_row is not None and selected_row['elapsed_ms']:
            base_ms = selected_row['elapsed_ms']
            for row in raw_results:
                if row['available'] and row['elapsed_ms']:
                    row['speedup_vs_selected'] = round(base_ms / row['elapsed_ms'], 2)

        return {
            'algorithm_slug': algorithm_slug,
            'input_size': input_size,
            'iterations': effective_iters,
            'selected_language': selected_lang,
            'results': raw_results,
        }

    def _execute_language(self, lang: str, stdin_data: str) -> tuple[float, str] | None:
        try:
            if lang == 'python':
                script = _ensure_script('bench_py.py', _PY_HARNESS)
                return _run_command([sys.executable, str(script)], stdin_data)
            if lang == 'javascript':
                node_bin = shutil.which('node')
                if node_bin is None:
                    return None
                script = _ensure_script('bench_js.js', _JS_HARNESS)
                return _run_command([node_bin, str(script)], stdin_data)
            if lang == 'cpp':
                exe = _ensure_compiled('cpp', 'g++', ['-O2', '-std=c++14'], _CPP_HARNESS)
                if exe is None:
                    return None
                return _run_command([str(exe)], stdin_data)
            if lang == 'c':
                exe = _ensure_compiled('c', 'gcc', ['-O2', '-std=c11'], _C_HARNESS)
                if exe is None:
                    return None
                return _run_command([str(exe)], stdin_data)
        except (subprocess.TimeoutExpired, OSError, ValueError):
            return None
        return None
