import type { useListParams } from '../hooks/useListParams'
import { SelectField } from './Field'

interface Props {
  params: ReturnType<typeof useListParams>
  /** "sort_by:order" -> label. The empty key is the default order of the backend. */
  options: Record<string, string>
}

export function SortField({ params: { get, update }, options }: Props) {
  const value = get('sort_by') ? `${get('sort_by')}:${get('order') || 'asc'}` : ''
  return (
    <SelectField
      label="Sort by"
      value={value}
      onChange={(event) => {
        const [sort_by, order = ''] = event.target.value.split(':')
        update({ sort_by, order })
      }}
    >
      {Object.entries(options).map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </SelectField>
  )
}
