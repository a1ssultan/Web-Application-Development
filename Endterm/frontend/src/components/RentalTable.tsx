import { Link } from 'react-router'
import type { Rental } from '../types'
import { formatDateTime, formatPrice } from '../utils/format'
import { StatusBadge } from './Badges'
import { RentalActions } from './RentalActions'
import { Table } from './Table'

interface Props {
  rentals: Rental[]
  /** Where the details page lives: /my-rentals or /admin/rentals */
  basePath: string
  /** Admin view: adds the customer and the action buttons */
  onChanged?: () => void
}

export function RentalTable({ rentals, basePath, onChanged }: Props) {
  const columns = ['Locker', 'Period', 'Total', 'Status']
  if (onChanged) columns.splice(1, 0, 'Customer')
  if (onChanged) columns.push('Actions')

  return (
    <Table label="Rentals" columns={columns}>
      {rentals.map((rental) => (
        <tr key={rental.id}>
          <td className="min-w-40">
            <Link to={`${basePath}/${rental.id}`} className="link">
              {rental.locker.number}
            </Link>
            <p className="text-[13px] text-muted">{rental.locker.location.name}</p>
          </td>
          {onChanged && (
            <td className="min-w-40">
              {rental.customer.full_name}
              <p className="text-[13px] text-muted">{rental.customer.email}</p>
            </td>
          )}
          <td className="whitespace-nowrap tabular-nums">
            {formatDateTime(rental.start_time)}
            <p className="text-[13px] text-muted">
              {rental.status === 'ACTIVE' ? 'until' : 'ended'} {formatDateTime(rental.ended_at ?? rental.end_time)}
            </p>
          </td>
          <td className="whitespace-nowrap tabular-nums">
            {rental.status === 'CANCELLED' ? <span className="text-muted">Not charged</span> : formatPrice(rental.total_price)}
          </td>
          <td>
            <StatusBadge status={rental.status} />
          </td>
          {onChanged && (
            <td>
              <RentalActions rental={rental} onChanged={onChanged} />
            </td>
          )}
        </tr>
      ))}
    </Table>
  )
}
