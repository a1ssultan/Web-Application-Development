import { act, renderHook } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { useListParams } from './useListParams'

it('keeps both changes when two filters change before the next render', () => {
  const { result } = renderHook(useListParams, {
    wrapper: ({ children }) => <MemoryRouter initialEntries={['/?order=asc&page=3']}>{children}</MemoryRouter>,
  })
  act(() => {
    result.current.update({ size: 'SMALL' })
    result.current.update({ city: 'Almaty' })
  })
  expect(['size', 'city', 'order', 'page'].map(result.current.get)).toEqual(['SMALL', 'Almaty', 'asc', ''])
})
