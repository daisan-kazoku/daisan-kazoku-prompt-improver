import { loadGedokunDummyPosts } from '@/lib/gedokunCsv'
import { SwipeScreen } from '@/components/SwipeScreen'
import { PasscodeGate } from '@/components/PasscodeGate'

export default function Home() {
  const posts = loadGedokunDummyPosts(10)

  return (
    <PasscodeGate>
      <SwipeScreen posts={posts} />
    </PasscodeGate>
  )
}
