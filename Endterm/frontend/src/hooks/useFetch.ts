import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../services/api'

interface Result<T> {
  request: string
  data?: T
  error?: ApiError
}

/**
 * Loads data when the component appears and whenever `params` change.
 * `load` must be a service function, e.g. useFetch(lockersService.list, { page: '2' }).
 * During a reload the previous data stays available, so the page does not flicker.
 */
export function useFetch<T, P>(load: (params: P) => Promise<T>, params: P) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<Result<T>>({ request: '' })

  const key = JSON.stringify(params ?? null)
  const request = `${version} ${key}`

  useEffect(() => {
    let outdated = false
    load(JSON.parse(key) as P).then(
      (data) => !outdated && setResult({ request, data }),
      (error: ApiError) => !outdated && setResult({ request, error }),
    )
    return () => {
      outdated = true // ignore the answer if newer parameters were requested meanwhile
    }
  }, [load, key, request])

  const reload = useCallback(() => setVersion((current) => current + 1), [])
  return { data: result.data, error: result.error, loading: result.request !== request, reload }
}
