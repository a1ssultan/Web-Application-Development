import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'

const VARIANTS = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700',
  secondary: 'border border-steel bg-white hover:bg-canvas',
  danger: 'bg-red-700 text-white hover:bg-red-800',
  ghost: 'text-muted hover:bg-canvas hover:text-ink',
}

type Variant = keyof typeof VARIANTS
type Size = 'sm' | 'md'

/** Also used for links that look like buttons. */
export function buttonClass(variant: Variant = 'primary', size: Size = 'md') {
  const sizing = size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm'
  return `inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors disabled:opacity-60 ${sizing} ${VARIANTS[variant]}`
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

export function Button({ variant, size, loading, disabled, className = '', children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      aria-busy={loading}
      className={`${buttonClass(variant, size)} ${className}`}
      {...props}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}
