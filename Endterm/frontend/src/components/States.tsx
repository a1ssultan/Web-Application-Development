import { LoaderCircle, PackageOpen, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ApiError } from '../services/api'
import { Button } from './Button'

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-20 text-sm text-muted">
      <LoaderCircle className="size-5 animate-spin" aria-hidden />
      {label}
    </div>
  )
}

interface MessageProps {
  title: string
  children?: ReactNode
  action?: ReactNode
}

export function EmptyState({ title, children, action }: MessageProps) {
  return (
    <div className="card grid justify-items-center gap-2 px-6 py-12 text-center">
      <PackageOpen className="size-8 text-muted" strokeWidth={1.5} aria-hidden />
      <p className="font-medium">{title}</p>
      {children && <p className="max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry, action }: { error: ApiError; onRetry: () => void; action?: ReactNode }) {
  return (
    <div role="alert" className="card grid justify-items-center gap-2 px-6 py-12 text-center">
      <TriangleAlert className="size-8 text-amber-600" strokeWidth={1.5} aria-hidden />
      <p className="font-medium">{error.status === 422 ? 'These filters are not valid' : 'This could not be loaded'}</p>
      <p className="max-w-md text-sm text-muted">{error.message}</p>
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
        {action}
      </div>
    </div>
  )
}

interface ListProps<T> {
  list: { data?: { items: T[]; total: number }; error?: ApiError; loading: boolean; reload: () => void }
  empty: ReactNode
  onReset: () => void
  children: (items: T[]) => ReactNode
}

/** Chooses between the loading, error, empty and normal state of a list. */
export function ListStates<T>({ list, empty, onReset, children }: ListProps<T>) {
  if (list.error) {
    const reset = (
      <Button variant="secondary" onClick={onReset}>
        Reset filters
      </Button>
    )
    return <ErrorState error={list.error} onRetry={list.reload} action={reset} />
  }
  if (!list.data) return <Loading />
  if (list.data.total > 0 && list.data.items.length === 0) {
    return (
      <EmptyState title="This page does not exist" action={<Button onClick={onReset}>Back to the first page</Button>}>
        The list is shorter than the page number in the address.
      </EmptyState>
    )
  }
  if (list.data.items.length === 0) return empty
  return (
    <div aria-busy={list.loading} className={list.loading ? 'opacity-60 transition-opacity' : undefined}>
      {children(list.data.items)}
    </div>
  )
}
