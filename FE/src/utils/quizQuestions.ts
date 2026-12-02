import type { AlgorithmDetail } from '../models/api'

export type QuizQuestion = {
  id: string
  prompt: string
  choices: string[]
  correctChoice: number
  explanation: string
}

type QuizFacts = {
  strategy: string
  characteristic: string
}

const quizFacts: Record<string, QuizFacts> = {
  'bubble-sort': {
    strategy: 'So sánh từng cặp phần tử liền kề và đổi chỗ khi chúng sai thứ tự.',
    characteristic: 'Có thể dừng sớm khi một lượt duyệt không phát sinh lần đổi chỗ nào.',
  },
  'selection-sort': {
    strategy: 'Chọn phần tử nhỏ nhất trong phần chưa sắp xếp rồi đưa về đầu phần đó.',
    characteristic: 'Mỗi lượt chỉ cần đưa một phần tử về đúng vị trí.',
  },
  'insertion-sort': {
    strategy: 'Chèn phần tử hiện tại vào đúng vị trí trong phần bên trái đã sắp xếp.',
    characteristic: 'Chạy tốt khi dữ liệu ban đầu đã gần hoặc hoàn toàn có thứ tự.',
  },
  'merge-sort': {
    strategy: 'Chia dãy thành hai nửa, sắp xếp đệ quy rồi trộn hai nửa đã sắp xếp.',
    characteristic: 'Cần bộ nhớ phụ tỉ lệ với số phần tử để trộn.',
  },
  'quick-sort': {
    strategy: 'Chọn pivot, phân hoạch phần tử quanh pivot rồi sắp xếp các phần đệ quy.',
    characteristic: 'Trường hợp xấu nhất có thể đạt độ phức tạp O(n²).',
  },
  'binary-search': {
    strategy: 'So sánh với phần tử giữa và loại bỏ một nửa khoảng tìm kiếm sau mỗi bước.',
    characteristic: 'Mảng đầu vào phải được sắp xếp trước khi tìm kiếm.',
  },
  bfs: {
    strategy: 'Dùng hàng đợi FIFO để duyệt đồ thị theo từng lớp tính từ đỉnh bắt đầu.',
    characteristic: 'Tìm được đường đi ít cạnh nhất trên đồ thị không trọng số.',
  },
  dfs: {
    strategy: 'Đi sâu theo một nhánh và quay lui khi không còn đỉnh kề chưa thăm.',
    characteristic: 'Có thể cài đặt bằng đệ quy hoặc bằng ngăn xếp.',
  },
  dijkstra: {
    strategy: 'Liên tục chọn đỉnh gần nhất và nới lỏng khoảng cách qua các cạnh kề.',
    characteristic: 'Không bảo đảm kết quả đúng khi đồ thị có cạnh trọng số âm.',
  },
}

const strategyDistractors = Object.values(quizFacts).map((fact) => fact.strategy)
const characteristicDistractors = Object.values(quizFacts).map((fact) => fact.characteristic)
const goalDistractors = [
  'Sắp xếp các phần tử trong mảng theo một thứ tự.',
  'Tìm vị trí của một giá trị trong tập dữ liệu.',
  'Duyệt các đỉnh của đồ thị bắt đầu từ một đỉnh nguồn.',
  'Tìm đường đi có tổng trọng số nhỏ nhất trong đồ thị.',
  'Giải bài toán bằng cách kết hợp các bài toán con.',
]
const complexityChoices = ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n²)', 'O(V + E)', 'O(V)', 'O(n + m)']

function uniqueChoices(correct: string, distractors: string[]): string[] {
  const choices = [...new Set([correct, ...distractors.filter((choice) => choice !== correct)])]
  for (const fallback of complexityChoices) {
    if (choices.length >= 4) break
    if (!choices.includes(fallback)) choices.push(fallback)
  }
  return choices.slice(0, 4)
}

function createQuestion(
  id: string,
  prompt: string,
  answer: string,
  distractors: string[],
  explanation: string,
): QuizQuestion {
  const choices = uniqueChoices(answer, distractors)
  for (let index = choices.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[choices[index], choices[swapIndex]] = [choices[swapIndex], choices[index]]
  }
  return { id, prompt, choices, correctChoice: choices.indexOf(answer), explanation }
}

export function generateQuizQuestions(algorithm: AlgorithmDetail): QuizQuestion[] {
  const fact = quizFacts[algorithm.slug]
  if (!fact) {
    const complexities = algorithm.complexity
    return [
      createQuestion('summary', `Mục tiêu chính của ${algorithm.name} là gì?`, algorithm.summary, goalDistractors, algorithm.summary),
      createQuestion('best', 'Độ phức tạp thời gian tốt nhất là gì?', complexities.time_best, complexityChoices, `Trường hợp tốt nhất: ${complexities.time_best}.`),
      createQuestion('average', 'Độ phức tạp thời gian trung bình là gì?', complexities.time_average, complexityChoices, `Trường hợp trung bình: ${complexities.time_average}.`),
      createQuestion('worst', 'Độ phức tạp thời gian xấu nhất là gì?', complexities.time_worst, complexityChoices, `Trường hợp xấu nhất: ${complexities.time_worst}.`),
      createQuestion('space', 'Độ phức tạp bộ nhớ của thuật toán là gì?', complexities.space, complexityChoices, `Độ phức tạp bộ nhớ: ${complexities.space}.`),
    ]
  }

  const complexities = algorithm.complexity
  return [
    createQuestion('summary', `Mục tiêu chính của ${algorithm.name} là gì?`, algorithm.summary, goalDistractors, algorithm.summary),
    createQuestion(
      'average',
      'Độ phức tạp thời gian trung bình là gì?',
      complexities.time_average,
      [complexities.time_best, complexities.time_worst, ...complexityChoices],
      `Trường hợp trung bình: ${complexities.time_average}.`,
    ),
    createQuestion(
      'space',
      'Độ phức tạp bộ nhớ của thuật toán là gì?',
      complexities.space,
      [complexities.time_best, complexities.time_average, complexities.time_worst, ...complexityChoices],
      `Độ phức tạp bộ nhớ: ${complexities.space}.`,
    ),
    createQuestion(
      'strategy',
      'Thuật toán này hoạt động theo cách nào?',
      fact.strategy,
      strategyDistractors,
      fact.strategy,
    ),
    createQuestion(
      'characteristic',
      'Đặc điểm nào sau đây đúng với thuật toán này?',
      fact.characteristic,
      characteristicDistractors,
      fact.characteristic,
    ),
  ]
}
