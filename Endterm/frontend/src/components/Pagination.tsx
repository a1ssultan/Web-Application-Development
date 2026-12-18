import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Page } from '../types'
import { plural } from '../utils/format'
import { Button } from './Button'

interface Props {
  data?: Page<unknown>
  noun: string
  onPage: (page: number) => void
}

export function Pagination({ data, noun, onPage }: Props) {
  if (!data || data.items.length === 0) return null
  return (
    <nav aria-label="Pagination" className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted">{plural(data.total, noun)}</p>
      {data.total_pages > 1 && (
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>
            <ChevronLeft className="size-4" aria-hidden /> Previous
          </Button>
          <span className="tabular-nums">
            Page {data.page} of {data.total_pages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={data.page >= data.total_pages}
            onClick={() => onPage(data.page + 1)}
          >
            Next <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      )}
    </nav>
  )
}
