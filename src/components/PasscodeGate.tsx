'use client'

import { useState } from 'react'
import type { ReactNode } from 'react'

type PasscodeGateProps = {
  children: ReactNode
}

const PASSCODE = '4321'

export function PasscodeGate({ children }: PasscodeGateProps) {
  const [input, setInput] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (input === PASSCODE) {
      setUnlocked(true)
      setError(null)
    } else {
      setError('パスコードが違います。')
    }
  }

  if (unlocked) {
    return <>{children}</>
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-900 to-slate-800 px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white/5 p-6 shadow-xl ring-1 ring-white/10 backdrop-blur">
        <h1 className="mb-1 text-center text-lg font-semibold text-white">
          Data Swipe / gedokun
        </h1>
        <p className="mb-4 text-center text-xs text-slate-200">
          データはセンシティブな内容を含むため、アクセスにはパスコードが必要です。
        </p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-200">
              パスコード
            </label>
            <input
              type="password"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="w-full rounded-lg border border-white/20 bg-black/20 px-3 py-2 text-sm text-white shadow-inner outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
              autoComplete="off"
            />
          </div>
          {error && <p className="text-xs text-rose-300">{error}</p>}
          <button
            type="submit"
            className="flex w-full items-center justify-center rounded-lg bg-blue-500 px-3 py-2 text-sm font-semibold text-white shadow hover:bg-blue-600"
          >
            入室する
          </button>
        </form>
      </div>
    </div>
  )
}

