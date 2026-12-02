import { useEffect, useMemo, useState } from 'react'
import type { AlgorithmDetail, QuizAttempt } from '../models/api'
import { ApiError } from '../services/apiClient'
import { getQuizAttempts, saveQuizAttempt } from '../services/contentService'
import { generateQuizQuestions } from '../utils/quizQuestions'

type Props = {
  algorithm: AlgorithmDetail
}

type QuizResult = {
  score: number
  answers: Record<string, number>
}

function messageFrom(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof TypeError) return 'Không thể kết nối máy chủ.'
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi.'
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Không rõ thời gian'
    : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function QuizPage({ algorithm }: Props) {
  const questions = useMemo(() => generateQuizQuestions(algorithm), [algorithm])
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [questionIndex, setQuestionIndex] = useState(0)
  const [result, setResult] = useState<QuizResult | null>(null)
  const [attempts, setAttempts] = useState<QuizAttempt[]>([])
  const [attemptsLoading, setAttemptsLoading] = useState(true)
  const [attemptsError, setAttemptsError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    setAnswers({})
    setQuestionIndex(0)
    setResult(null)
    setSaveError('')
    setAttemptsLoading(true)
    setAttemptsError('')
    getQuizAttempts(algorithm.id)
      .then((items) => { if (active) setAttempts(items) })
      .catch((cause: unknown) => { if (active) setAttemptsError(messageFrom(cause)) })
      .finally(() => { if (active) setAttemptsLoading(false) })
    return () => { active = false }
  }, [algorithm.id])

  const question = questions[questionIndex]
  const answeredCount = questions.filter((item) => answers[item.id] !== undefined).length

  async function persistResult(quizResult: QuizResult) {
    setSaving(true)
    setSaveError('')
    try {
      const saved = await saveQuizAttempt(algorithm.id, quizResult.score, questions.length)
      setAttempts((previous) => [saved, ...previous].slice(0, 5))
    } catch (cause) {
      setSaveError(messageFrom(cause))
    } finally {
      setSaving(false)
    }
  }

  function finishQuiz() {
    if (answeredCount !== questions.length) {
      setSaveError('Hãy trả lời đủ 5 câu trước khi nộp bài.')
      return
    }
    const score = questions.reduce(
      (total, item) => total + (answers[item.id] === item.correctChoice ? 1 : 0),
      0,
    )
    const quizResult = { score, answers }
    setResult(quizResult)
    void persistResult(quizResult)
  }

  function restartQuiz() {
    setAnswers({})
    setQuestionIndex(0)
    setResult(null)
    setSaveError('')
  }

  return (
    <section className="workspace-section page-enter quiz-page">
      <div className="section-heading">
        <div>
          <h2>Trắc nghiệm: {algorithm.name}</h2>
          <p>5 câu hỏi, mỗi câu có 4 lựa chọn. Kiểm tra kiến thức về thuật toán bạn đang học.</p>
        </div>
        <a className="secondary-button" href={`/algorithm/${encodeURIComponent(algorithm.slug)}`}>
          ← Quay lại bài học
        </a>
      </div>

      {!result ? (
        <div className="content-panel quiz-card">
          <div className="quiz-progress-heading">
            <span>Câu {questionIndex + 1} / {questions.length}</span>
            <span>Đã trả lời {answeredCount} / {questions.length}</span>
          </div>
          <div
            aria-label={`Đã trả lời ${answeredCount} trên ${questions.length} câu`}
            aria-valuemax={questions.length}
            aria-valuemin={0}
            aria-valuenow={answeredCount}
            className="quiz-progress"
            role="progressbar"
          >
            <span style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
          </div>

          <fieldset className="quiz-question">
            <legend>{question.prompt}</legend>
            <div className="quiz-choices">
              {question.choices.map((choice, index) => (
                <button
                  aria-pressed={answers[question.id] === index}
                  className={`quiz-choice${answers[question.id] === index ? ' quiz-choice-selected' : ''}`}
                  key={`${question.id}-${choice}`}
                  onClick={() => {
                    setAnswers((previous) => ({ ...previous, [question.id]: index }))
                    setSaveError('')
                  }}
                  type="button"
                >
                  <span className="quiz-choice-letter">{String.fromCharCode(65 + index)}</span>
                  <span>{choice}</span>
                </button>
              ))}
            </div>
          </fieldset>

          {saveError && <p className="sim-error" role="alert">{saveError}</p>}
          <div className="quiz-navigation">
            <button
              className="secondary-button"
              disabled={questionIndex === 0}
              onClick={() => setQuestionIndex((index) => Math.max(0, index - 1))}
              type="button"
            >
              ← Câu trước
            </button>
            {questionIndex < questions.length - 1 ? (
              <button
                className="primary-button"
                onClick={() => setQuestionIndex((index) => Math.min(questions.length - 1, index + 1))}
                type="button"
              >
                Câu tiếp theo →
              </button>
            ) : (
              <button className="primary-button" disabled={saving} onClick={finishQuiz} type="button">
                {saving ? 'Đang lưu kết quả…' : 'Nộp bài'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="content-panel quiz-result">
          <div className="quiz-result-heading">
            <span className="quiz-result-icon" aria-hidden="true">{result.score >= 4 ? '✓' : '!'}</span>
            <div>
              <h3>Bạn trả lời đúng {result.score} / {questions.length} câu</h3>
              <p>{result.score >= 4 ? 'Làm tốt lắm! Bạn đã nắm khá vững thuật toán này.' : 'Hãy xem lại phần giải thích bên dưới rồi thử lại nhé.'}</p>
            </div>
          </div>
          {saving && <p role="status">Đang lưu kết quả…</p>}
          {saveError && (
            <div className="quiz-save-error" role="alert">
              <span>Kết quả đã chấm nhưng chưa lưu được: {saveError}</span>
              <button className="secondary-button" disabled={saving} onClick={() => void persistResult(result)} type="button">
                Thử lưu lại
              </button>
            </div>
          )}
          {!saving && !saveError && <p className="quiz-saved-notice" role="status">Kết quả đã được lưu.</p>}

          <div className="quiz-review">
            {questions.map((item, index) => {
              const chosen = result.answers[item.id]
              const isCorrect = chosen === item.correctChoice
              return (
                <article className={`quiz-review-item${isCorrect ? ' quiz-review-correct' : ' quiz-review-incorrect'}`} key={item.id}>
                  <h4>Câu {index + 1}. {item.prompt}</h4>
                  <p><strong>Bạn chọn:</strong> {chosen === undefined ? 'Chưa trả lời' : item.choices[chosen]}</p>
                  {!isCorrect && <p><strong>Đáp án đúng:</strong> {item.choices[item.correctChoice]}</p>}
                  <p className="quiz-explanation">{item.explanation}</p>
                </article>
              )
            })}
          </div>
          <div className="quiz-navigation">
            <button className="secondary-button" onClick={restartQuiz} type="button">Làm lại bài quiz</button>
            <a className="primary-button" href={`/algorithm/${encodeURIComponent(algorithm.slug)}`}>Tiếp tục học</a>
          </div>
        </div>
      )}

      <section className="quiz-history">
        <div className="section-heading">
          <div><h3>Kết quả gần đây</h3><p>Điểm các lần làm quiz của bạn sẽ được lưu tại đây.</p></div>
        </div>
        {attemptsError && <p className="notice-error" role="alert">{attemptsError}</p>}
        {attemptsLoading && <div className="loading-state" role="status"><span className="loading-spinner" />Đang tải kết quả…</div>}
        {!attemptsLoading && !attemptsError && attempts.length === 0 && (
          <div className="content-panel quiz-history-empty">Bạn chưa có kết quả nào cho thuật toán này.</div>
        )}
        {!attemptsLoading && attempts.length > 0 && (
          <ol className="quiz-attempt-list">
            {attempts.map((attempt) => (
              <li className="content-panel quiz-attempt" key={attempt.id}>
                <strong>{attempt.score} / {attempt.total_questions}</strong>
                <span>{Math.round((attempt.score / attempt.total_questions) * 100)}%</span>
                <time dateTime={attempt.created_at}>{formatDate(attempt.created_at)}</time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </section>
  )
}
