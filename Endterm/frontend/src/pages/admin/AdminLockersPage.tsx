import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { AvailabilityBadge } from '../../components/Badges'
import { Button } from '../../components/Button'
import { SelectField, TextField } from '../../components/Field'
import { LockerFilters, readLockerParams } from '../../components/LockerFilters'
import { ConfirmDialog, FormError, Modal } from '../../components/Modal'
import { PageHeader } from '../../components/PageHeader'
import { Pagination } from '../../components/Pagination'
import { EmptyState, ListStates } from '../../components/States'
import { Table } from '../../components/Table'
import { useToast } from '../../context/ToastContext'
import { useFetch } from '../../hooks/useFetch'
import { useListParams } from '../../hooks/useListParams'
import type { ApiError } from '../../services/api'
import { locationsService } from '../../services/locations.service'
import { lockersService } from '../../services/lockers.service'
import type { Locker, LockerInput, LockerSize } from '../../types'
import { formatPrice, SIZE_INFO } from '../../utils/format'
import { hasErrors, required, validatePrice, type FormErrors } from '../../utils/validation'

const toInput = (locker: Locker): LockerInput => ({
  location_id: locker.location.id,
  number: locker.number,
  size: locker.size,
  hourly_rate: locker.hourly_rate,
  is_active: locker.is_active,
})

export function AdminLockersPage() {
  const toast = useToast()
  const params = useListParams()
  const lockers = useFetch(lockersService.list, readLockerParams(params, 15))
  const [editing, setEditing] = useState<Locker | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Locker | null>(null)

  async function toggleActive(locker: Locker) {
    try {
      await lockersService.update(locker.id, { ...toInput(locker), is_active: !locker.is_active })
      toast.success(`Locker ${locker.number} ${locker.is_active ? 'deactivated' : 'activated'}`)
      lockers.reload()
    } catch (error) {
      toast.error((error as ApiError).message)
    }
  }

  async function remove(locker: Locker) {
    await lockersService.remove(locker.id)
    toast.success(`Locker ${locker.number} deleted`)
    lockers.reload()
  }

  return (
    <div className="page">
      <PageHeader
        title="Manage lockers"
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden /> Add locker
          </Button>
        }
      />
      <LockerFilters params={params} />
      <ListStates
        list={lockers}
        onReset={params.reset}
        empty={<EmptyState title={params.hasFilters ? 'No lockers match these filters' : 'No lockers yet'} />}
      >
        {(items) => (
          <Table label="Lockers" columns={['Number', 'Location', 'Size', 'Price per hour', 'State', 'Actions']}>
            {items.map((locker) => (
              <tr key={locker.id}>
                <td>
                  <Link to={`/lockers/${locker.id}`} className="link whitespace-nowrap">
                    {locker.number}
                  </Link>
                </td>
                <td className="min-w-44">
                  {locker.location.name}
                  <p className="text-[13px] text-muted">{locker.location.city}</p>
                </td>
                <td>{SIZE_INFO[locker.size].label}</td>
                <td className="whitespace-nowrap tabular-nums">{formatPrice(locker.hourly_rate)}</td>
                <td>
                  <AvailabilityBadge locker={locker} />
                </td>
                <td>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(locker)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => toggleActive(locker)}>
                      {locker.is_active ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleting(locker)}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </ListStates>
      <Pagination data={lockers.data} noun="locker" onPage={params.setPage} />

      {editing && (
        <LockerForm
          locker={editing === 'new' ? null : editing}
          defaultLocationId={params.get('location_id')}
          onClose={() => setEditing(null)}
          onSaved={lockers.reload}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete locker ${deleting.number}?`}
          confirmLabel="Delete locker"
          danger
          onConfirm={() => remove(deleting)}
          onClose={() => setDeleting(null)}
        >
          This cannot be undone. A locker that has been rented at least once cannot be deleted: deactivate it instead.
        </ConfirmDialog>
      )}
    </div>
  )
}

interface LockerFormProps {
  locker: Locker | null
  defaultLocationId: string
  onClose: () => void
  onSaved: () => void
}

function LockerForm({ locker, defaultLocationId, onClose, onSaved }: LockerFormProps) {
  const toast = useToast()
  const locations = useFetch(locationsService.list, { page_size: 100 })
  const [locationId, setLocationId] = useState(String(locker?.location.id ?? defaultLocationId))
  const [number, setNumber] = useState(locker?.number ?? '')
  const [size, setSize] = useState<LockerSize>(locker?.size ?? 'SMALL')
  const [rate, setRate] = useState(locker?.hourly_rate ?? '')
  const [isActive, setIsActive] = useState(locker?.is_active ?? true)
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = {
      location_id: required(locationId, 'Location'),
      number: required(number, 'Number'),
      hourly_rate: validatePrice(rate),
    }
    setErrors(found)
    setFormError('')
    if (hasErrors(found)) return

    const data = { location_id: Number(locationId), number, size, hourly_rate: rate.trim(), is_active: isActive }
    setBusy(true)
    try {
      await (locker ? lockersService.update(locker.id, data) : lockersService.create(data))
      toast.success(`Locker ${number.trim()} ${locker ? 'updated' : 'created'}`)
      onSaved()
      onClose()
    } catch (reason) {
      const error = reason as ApiError
      setErrors(error.fieldErrors)
      setFormError(error.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={locker ? `Edit locker ${locker.number}` : 'Add locker'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        <SelectField
          label="Location"
          value={locationId}
          error={errors.location_id}
          onChange={(event) => setLocationId(event.target.value)}
        >
          <option value="">Choose a location</option>
          {locations.data?.items.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}, {location.city}
            </option>
          ))}
        </SelectField>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Number"
            maxLength={20}
            placeholder="A-101"
            value={number}
            error={errors.number}
            onChange={(event) => setNumber(event.target.value)}
          />
          <SelectField label="Size" value={size} onChange={(event) => setSize(event.target.value as LockerSize)}>
            {Object.entries(SIZE_INFO).map(([key, { label }]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </SelectField>
        </div>
        <TextField
          label="Price per hour, ₸"
          inputMode="decimal"
          value={rate}
          error={errors.hourly_rate}
          hint={locker ? 'Existing rentals keep their old price' : undefined}
          onChange={(event) => setRate(event.target.value)}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-brand-600"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
          In service (can be rented)
        </label>
        {formError && <FormError message={formError} />}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Go back
          </Button>
          <Button type="submit" loading={busy}>
            {locker ? 'Save changes' : 'Create locker'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
