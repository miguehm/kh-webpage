import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Fab } from './fab'

function mockPointer(coarse: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: coarse && query === '(pointer: coarse)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Fab', () => {
  it('is a named button that triggers the add action', () => {
    mockPointer(false)
    const onClick = vi.fn()
    render(<Fab aria-label="New task" onClick={onClick} />)
    fireEvent.click(screen.getByRole('button', { name: 'New task' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('can be disabled (subtask limit)', () => {
    mockPointer(false)
    render(<Fab aria-label="New subtask" onClick={() => undefined} disabled />)
    expect(screen.getByRole('button', { name: 'New subtask' })).toBeDisabled()
  })

  it('becomes inert while a sheet is open', () => {
    mockPointer(false)
    const { container } = render(<Fab aria-label="New task" onClick={() => undefined} hidden />)
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper).toHaveAttribute('inert')
    expect(wrapper).toHaveAttribute('data-state', 'hidden')
  })

  it('hides while a text field has focus on a touch device', () => {
    mockPointer(true)
    const { container } = render(
      <>
        <input aria-label="Quick add" />
        <Fab aria-label="New task" onClick={() => undefined} />
      </>,
    )
    const wrapper = container.querySelector('[data-state]') as HTMLElement
    expect(wrapper).toHaveAttribute('data-state', 'visible')
    act(() => {
      screen.getByRole('textbox', { name: 'Quick add' }).focus()
    })
    expect(wrapper).toHaveAttribute('data-state', 'hidden')
  })

  it('stays visible while typing with a fine pointer (desktop)', () => {
    mockPointer(false)
    const { container } = render(
      <>
        <input aria-label="Search" />
        <Fab aria-label="New task" onClick={() => undefined} />
      </>,
    )
    act(() => {
      screen.getByRole('textbox', { name: 'Search' }).focus()
    })
    expect(container.querySelector('[data-state]')).toHaveAttribute('data-state', 'visible')
  })
})
