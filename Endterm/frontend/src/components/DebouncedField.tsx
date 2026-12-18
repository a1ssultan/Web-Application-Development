import { useEffect, useState, type InputHTMLAttributes } from 'react'
import { TextField } from './Field'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  label: string
  value: string
  onChange: (value: string) => void
}

const DELAY_MS = 350

/** Text filter that updates the URL only after the user stops typing. */
export function DebouncedField({ value, onChange, ...props }: Props) {
  const [text, setText] = useState(value)
  const [lastValue, setLastValue] = useState(value)
  const [sent, setSent] = useState<string | null>(null)

  // The URL changed. Take its value, unless the change is only our own text coming back
  if (value !== lastValue) {
    setLastValue(value)
    if (value !== sent) setText(value)
    setSent(null)
  }

  useEffect(() => {
    if (text === value) return
    const timer = setTimeout(() => {
      setSent(text)
      onChange(text)
    }, DELAY_MS)
    return () => clearTimeout(timer)
  }, [text, value, onChange])

  return <TextField {...props} value={text} onChange={(event) => setText(event.target.value)} />
}
