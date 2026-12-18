import { Plus } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button'
import { TextField } from '../../components/Field'
import { LocationFilters, readLocationParams } from '../../components/LocationFilters'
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
import type { Location, LocationInput } from '../../types'
import { hasErrors, required, type FormErrors } from '../../utils/validation'

export function AdminLocationsPage() {
  const toast = useToast()
  const params = useListParams()
  const locations = useFetch(locationsService.list, readLocationParams(params, 15))
  const [editing, setEditing] = useState<Location | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Location | null>(null)

  async function remove(location: Location) {
    await locationsService.remove(location.id)
    toast.success(`${location.name} deleted`)
    locations.reload()
  }

  return (
    <div className="page">
      <PageHeader
        title="Manage locations"
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden /> Add location
          </Button>
        }
      />
      <LocationFilters params={params} />
      <ListStates
        list={locations}
        onReset={params.reset}
        empty={<EmptyState title={params.hasFilters ? 'No locations match these filters' : 'No locations yet'} />}
      >
        {(items) => (
          <Table label="Locations" columns={['Name', 'City', 'Address', 'Lockers', 'Actions']}>
            {items.map((location) => (
              <tr key={location.id}>
                <td className="min-w-44 font-medium">{location.name}</td>
                <td>{location.city}</td>
                <td className="min-w-44">{location.address}</td>
                <td className="whitespace-nowrap">
                  <Link to={`/admin/lockers?location_id=${location.id}`} className="link">
                    {location.available_lockers} of {location.total_lockers} available
                  </Link>
                </td>
                <td>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(location)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleting(location)}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </ListStates>
      <Pagination data={locations.data} noun="location" onPage={params.setPage} />

      {editing && (
        <LocationForm
          location={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={locations.reload}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          confirmLabel="Delete location"
          danger
          onConfirm={() => remove(deleting)}
          onClose={() => setDeleting(null)}
        >
          This cannot be undone. Only a location without lockers can be deleted.
        </ConfirmDialog>
      )}
    </div>
  )
}

interface LocationFormProps {
  location: Location | null
  onClose: () => void
  onSaved: () => void
}

function LocationForm({ location, onClose, onSaved }: LocationFormProps) {
  const toast = useToast()
  const [form, setForm] = useState<LocationInput>({
    name: location?.name ?? '',
    city: location?.city ?? '',
    address: location?.address ?? '',
    description: location?.description ?? '',
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const field = (name: keyof LocationInput) => ({
    value: form[name],
    error: errors[name],
    onChange: (event: ChangeEvent<HTMLInputElement>) => setForm({ ...form, [name]: event.target.value }),
  })

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = {
      name: required(form.name, 'Name'),
      city: required(form.city, 'City'),
      address: required(form.address, 'Address'),
    }
    setErrors(found)
    setFormError('')
    if (hasErrors(found)) return
    setBusy(true)
    try {
      await (location ? locationsService.update(location.id, form) : locationsService.create(form))
      toast.success(`${form.name.trim()} ${location ? 'updated' : 'created'}`)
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
    <Modal title={location ? 'Edit location' : 'Add location'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        <TextField label="Name" maxLength={120} {...field('name')} />
        <TextField label="City" maxLength={80} {...field('city')} />
        <TextField label="Address" maxLength={200} {...field('address')} />
        <TextField
          label="Description (optional)"
          maxLength={1000}
          hint="How to find the lockers, opening hours"
          {...field('description')}
        />
        {formError && <FormError message={formError} />}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Go back
          </Button>
          <Button type="submit" loading={busy}>
            {location ? 'Save changes' : 'Create location'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
