import { Clock } from 'lucide-react'
import { useEffect } from 'react'
import { useNow } from '../hooks/useNow'
import { formatTimeLeft } from '../utils/format'

/** Live countdown. Calls onEnd once the time is up, so the page can load the new status. */
export function TimeLeft({ endTime, onEnd }: { endTime: string; onEnd?: () => void }) {
  const now = useNow()
  const ended = now >= new Date(endTime).getTime()

  useEffect(() => {
    if (ended) onEnd?.()
  }, [ended, onEnd])

  return (
    <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
      <Clock className="size-4 text-brand-600" aria-hidden />
      {formatTimeLeft(endTime, now)}
    </span>
  )
}
