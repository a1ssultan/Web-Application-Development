import type { ReactNode } from 'react'
import { usePageTitle } from '../hooks/usePageTitle'

export function PageHeader({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  usePageTitle(title)
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pt-10 pb-6">
      <div>
        <h1 className="text-2xl">{title}</h1>
        {children && <p className="mt-1 max-w-2xl text-sm text-muted">{children}</p>}
      </div>
      {action}
    </div>
  )
}
