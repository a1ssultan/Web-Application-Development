import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useNow } from '../hooks/useNow'
import type { ApiError } from '../services/api'
import { rentalsService } from '../services/rentals.service'
import type { Rental } from '../types'
import { estimateTotal, formatDateTime, formatPrice } from '../utils/format'
import { validateHours } from '../utils/validation'
import { Button } from './Button'
import { TextField } from './Field'
import { ConfirmDialog, FormError, Modal } from './Modal'

interface Props {
  rental: Rental
  onChanged: () => void
}

/** Extend, complete and cancel buttons of an active rental. The backend enforces the same rules. */
export function RentalActions({ rental, onChanged }: Props) {
  const { user } = useAuth()
  const toast = useToast()
  const now = useNow()
  const [dialog, setDialog] = useState<'extend' | 'complete' | 'cancel' | null>(null)

  if (rental.status !== 'ACTIVE') return null
  const canCancel = user?.role === 'ADMIN' || now < new Date(rental.cancellable_until).getTime()
  const close = () => setDialog(null)

  async function complete() {
    await rentalsService.complete(rental.id)
    toast.success(`Rental of locker ${rental.locker.number} completed`)
    onChanged()
  }

  async function cancel() {
    await rentalsService.cancel(rental.id)
    toast.success(`Rental of locker ${rental.locker.number} cancelled`)
    onChanged()
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" onClick={() => setDialog('complete')}>
        Complete
      </Button>
      <Button size="sm" variant="secondary" onClick={() => setDialog('extend')}>
        Extend
      </Button>
      {canCancel && (
        <Button size="sm" variant="ghost" onClick={() => setDialog('cancel')}>
          Cancel
        </Button>
      )}

      {dialog === 'complete' && (
        <ConfirmDialog title="Complete this rental?" confirmLabel="Complete rental" onConfirm={complete} onClose={close}>
          Make sure locker {rental.locker.number} is empty. It becomes available to other customers right away. The price
          stays {formatPrice(rental.total_price)}.
        </ConfirmDialog>
      )}
      {dialog === 'cancel' && (
        <ConfirmDialog title="Cancel this rental?" confirmLabel="Cancel rental" danger onConfirm={cancel} onClose={close}>
          Locker {rental.locker.number} is released and the rental is not charged. Customers can cancel until{' '}
          {formatDateTime(rental.cancellable_until)}.
        </ConfirmDialog>
      )}
      {dialog === 'extend' && <ExtendDialog rental={rental} onClose={close} onChanged={onChanged} />}
    </div>
  )
}

function ExtendDialog({ rental, onClose, onChanged }: Props & { onClose: () => void }) {
  const toast = useToast()
  const [hours, setHours] = useState(String(rental.duration_hours))
  const [note, setNote] = useState(rental.note)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const hoursError = validateHours(hours, rental.duration_hours)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (hoursError) return
    setBusy(true)
    try {
      await rentalsService.update(rental.id, { duration_hours: Number(hours), note })
      toast.success('Rental updated')
      onChanged()
      onClose()
    } catch (reason) {
      setError((reason as ApiError).message)
      setBusy(false)
    }
  }

  return (
    <Modal title={`Extend locker ${rental.locker.number}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        <TextField
          label="Total duration, hours"
          type="number"
          min={rental.duration_hours}
          value={hours}
          error={hoursError}
          hint={`Counted from ${formatDateTime(rental.start_time)}. A rental cannot be shortened.`}
          onChange={(event) => setHours(event.target.value)}
        />
        <TextField label="Note" maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
        {!hoursError && (
          <p className="text-sm">
            New total: <strong>{formatPrice(estimateTotal(rental.hourly_rate, Number(hours)))}</strong>
          </p>
        )}
        {error && <FormError message={error} />}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Go back
          </Button>
          <Button type="submit" loading={busy}>
            Save changes
          </Button>
        </div>
      </form>
    </Modal>
  )
}
