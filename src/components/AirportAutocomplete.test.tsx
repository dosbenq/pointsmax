import { describe, expect, it, vi, beforeAll } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { AirportAutocomplete } from './AirportAutocomplete'

beforeAll(() => {
  // cmdk and Radix need these browser APIs, which jsdom lacks.
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
  Element.prototype.scrollIntoView ??= () => {}
})

describe('AirportAutocomplete', () => {
  it('finds a city by its everyday name and returns the city code', async () => {
    const onChange = vi.fn()
    render(<AirportAutocomplete id="from" value="" onChange={onChange} />)

    fireEvent.click(screen.getByRole('combobox'))
    const input = await screen.findByPlaceholderText(/City, airport or code/)
    fireEvent.change(input, { target: { value: 'new york' } })

    const option = await screen.findByText('New York (all airports)')
    fireEvent.click(option)
    expect(onChange).toHaveBeenCalledWith('NYC')
  })

  it('shows the chosen airport by city name', async () => {
    render(<AirportAutocomplete id="to" value="BOM" onChange={() => {}} />)
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('Mumbai'))
    expect(screen.getByRole('combobox')).toHaveTextContent('BOM')
  })
})
