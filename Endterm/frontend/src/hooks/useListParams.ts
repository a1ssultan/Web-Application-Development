import { useCallback, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'

/**
 * Keeps search, filters, sorting and the page number in the URL query string.
 * The URL is the only source of truth, so reload, Back/Forward and shared links all work.
 */
export function useListParams() {
  const [searchParams, setSearchParams] = useSearchParams()

  // React Router does not queue updates: without this ref, two quick changes made
  // before the next render would both start from the old URL and the first would be lost
  const latest = useRef(searchParams)
  useEffect(() => {
    latest.current = searchParams
  }, [searchParams])

  const get = (name: string) => searchParams.get(name) ?? ''

  const update = useCallback(
    (changes: Record<string, string>, options?: { replace?: boolean }) => {
      const next = new URLSearchParams(latest.current)
      next.delete('page') // a changed filter starts again from the first page
      for (const [name, value] of Object.entries(changes)) {
        if (value) next.set(name, value)
        else next.delete(name)
      }
      latest.current = next
      setSearchParams(next, options)
    },
    [setSearchParams],
  )

  const setPage = (page: number) => update({ page: page > 1 ? String(page) : '' })
  const reset = () => setSearchParams({})

  return { get, update, setPage, reset, hasFilters: searchParams.size > 0 }
}
