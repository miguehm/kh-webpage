import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import '../../i18n'
import { FilterToolbar } from './FilterToolbar'

const statuses = [
  { id: 'open', label: 'Open', count: 2 },
  { id: 'done', label: 'Done', count: 1 },
] as const

function renderToolbar(onStatus = vi.fn(), onTag = vi.fn()) {
  render(
    <FilterToolbar<'open' | 'done'>
      search=""
      onSearch={() => undefined}
      searchPlaceholder="Search tasks"
      statuses={statuses}
      status="open"
      onStatus={onStatus}
      tags={['home']}
      tag="home"
      onTag={onTag}
      hasUntagged
      onReset={() => undefined}
      active
    />,
  )
  return { onStatus, onTag }
}

describe('FilterToolbar', () => {
  it('labels the search field and exposes pressed state on every chip', () => {
    renderToolbar()
    expect(screen.getByRole('searchbox', { name: 'Search tasks' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Open, 2/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /^Done, 1/ })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: '#home' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Untagged' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('toggles the active tag off when pressed again', () => {
    const { onStatus, onTag } = renderToolbar()
    fireEvent.click(screen.getByRole('button', { name: '#home' }))
    expect(onTag).toHaveBeenCalledWith(null)
    fireEvent.click(screen.getByRole('button', { name: /^Done/ }))
    expect(onStatus).toHaveBeenCalledWith('done')
  })
})
