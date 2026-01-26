'use client'

import { useMemo, useState } from 'react'
import type { GedokunPost } from '@/lib/gedokunCsv'

type IssueKey =
  | 'physicalAbuse'
  | 'psychologicalAbuse'
  | 'sexualAbuse'
  | 'relatedToFamily'
  | 'replying'
  | 'slandering'
  | 'selfHarmInstructions'
  | 'selfHarmEncouragement'

type Judgment =
  | {
      type: 'ok'
    }
  | {
      type: 'issue'
      issue: IssueKey
    }

type LabeledPost = {
  post: GedokunPost
  judgment: Judgment
  commented: boolean
}

type SwipeScreenProps = {
  posts: GedokunPost[]
}

const ISSUE_LABELS: { key: IssueKey; label: string }[] = [
  { key: 'physicalAbuse', label: '身体的虐待 (通報レベル)' },
  { key: 'psychologicalAbuse', label: '心理的虐待 (通報レベル)' },
  { key: 'sexualAbuse', label: '性的虐待 (通報レベル)' },
  { key: 'relatedToFamily', label: '家庭・家族に関する内容' },
  { key: 'replying', label: '他の投稿者への返信' },
  { key: 'slandering', label: '他の投稿者への誹謗中傷' },
  { key: 'selfHarmInstructions', label: '自傷の具体的な方法の指示' },
  { key: 'selfHarmEncouragement', label: '自傷の推奨・後押し' },
]

export function SwipeScreen({ posts }: SwipeScreenProps) {
  const [index, setIndex] = useState(0)
  const [history, setHistory] = useState<LabeledPost[]>([])
  const [commentModalOpen, setCommentModalOpen] = useState(false)
  const [commentText, setCommentText] = useState('')

  const current = posts[index] ?? null
  const previous = history.at(-1) ?? null

  const progressText = useMemo(() => {
    const total = posts.length
    const done = history.length
    return `${done}/${total}`
  }, [posts.length, history.length])

  const handleJudge = (judgment: Judgment) => {
    if (!current) return
    const labeled: LabeledPost = {
      post: current,
      judgment,
      commented: false,
    }
    setHistory((prev) => [...prev, labeled])
    setIndex((prev) => prev + 1)
  }

  const handleBack = () => {
    if (history.length === 0) return
    setHistory((prev) => prev.slice(0, -1))
    setIndex((prev) => Math.max(0, prev - 1))
  }

  const handleOpenComment = () => {
    if (!previous) return
    setCommentText('')
    setCommentModalOpen(true)
  }

  const handleSubmitComment = () => {
    if (!previous) {
      setCommentModalOpen(false)
      return
    }
    setHistory((prev) => {
      const copy = [...prev]
      const last = copy[copy.length - 1]
      if (last) {
        copy[copy.length - 1] = { ...last, commented: true }
      }
      return copy
    })
    setCommentModalOpen(false)
    setCommentText('')
  }

  if (posts.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-500">投稿データが見つかりませんでした。</p>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-gray-50 to-gray-100">
      <header className="flex items-center justify-between px-4 py-3 sm:px-6">
        <div className="text-sm text-gray-500">
          <div className="font-medium text-gray-700">gedokun ラベリング</div>
          <div>進捗: {progressText}</div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenComment}
            disabled={!previous}
            className="rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-medium text-blue-700 shadow-sm hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            一つ前の投稿にコメント
          </button>
          <button
            type="button"
            onClick={handleBack}
            disabled={history.length === 0}
            className="rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            戻る
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 pb-8 pt-2 sm:px-6">
        {current ? (
          <div className="flex w-full max-w-xl flex-col gap-6">
            <div className="rounded-2xl bg-white p-5 shadow-md">
              <div className="mb-2 flex items-center justify-between text-xs text-gray-500">
                <span>{current.nickname || '匿名'}</span>
                <span>{new Date(current.createdAt).toLocaleString('ja-JP')}</span>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-900">
                {current.content}
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => handleJudge({ type: 'ok' })}
                  className="flex-1 rounded-full bg-emerald-500 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-200 hover:bg-emerald-600"
                >
                  問題なし（左スワイプ）
                </button>
                <span className="flex items-center justify-center text-xs text-gray-400">
                  or
                </span>
                <div className="flex-1 rounded-full bg-rose-500 px-4 py-3 text-center text-sm font-semibold text-white shadow-md shadow-rose-200">
                  問題あり（右スワイプ）
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ISSUE_LABELS.map((issue) => (
                  <button
                    key={issue.key}
                    type="button"
                    onClick={() => handleJudge({ type: 'issue', issue: issue.key })}
                    className="rounded-full bg-white px-3 py-2 text-xs font-medium text-gray-800 shadow-sm ring-1 ring-rose-100 hover:bg-rose-50 hover:text-rose-700"
                  >
                    {issue.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center text-gray-600">
            <p className="text-lg font-semibold">すべての投稿の判断が完了しました。</p>
            <p className="text-sm">
              お疲れさまでした。結果は現在ブラウザ上でのみ保持されています。
            </p>
          </div>
        )}
      </main>

      {commentModalOpen && previous && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-5 shadow-lg">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900">
                一つ前の投稿の判断にコメントをつける
              </h2>
              <button
                type="button"
                onClick={() => setCommentModalOpen(false)}
                className="text-xs text-gray-400 hover:text-gray-600"
              >
                閉じる
              </button>
            </div>

            <div className="mb-3 rounded-lg bg-gray-50 p-3">
              <div className="mb-1 text-xs text-gray-500">
                {previous.post.nickname || '匿名'} /{' '}
                {new Date(previous.post.createdAt).toLocaleString('ja-JP')}
              </div>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-gray-800">
                {previous.post.content}
              </p>
              <div className="mt-2 text-xs text-gray-600">
                判断:{' '}
                {previous.judgment.type === 'ok'
                  ? '問題なし'
                  : ISSUE_LABELS.find((i) => i.key === previous.judgment.issue)?.label ||
                    '問題あり'}
              </div>
            </div>

            <textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="この判断についての補足や気になった点などをメモしてください。"
              className="mb-3 h-28 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 shadow-inner focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCommentModalOpen(false)}
                className="rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleSubmitComment}
                className="rounded-full bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                コメントを保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

