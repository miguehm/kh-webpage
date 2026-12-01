import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import '../../i18n'
import type { TodoView } from '../../db/hooks'
import { TodoRow } from './TodoRow'

const todo: TodoView = {
  id: 't1',
  title: 'Buy milk',
  tags: ['home'],
  parent_id: null,
  position: 0,
  children_total: 2,
  children_open: 1,
  children_done: 1,
  done: false,
  created_at: '2026-11-30T10:00:00Z',
  updated_at: '2026-11-30T10:00:00Z',
  revision: 1,
  hasPending: true,
}

describe('TodoRow', () => {
  it('uses a real checkbox named after the task and announces pending sync', () => {
    const onToggle = vi.fn()
    render(<TodoRow todo={todo} onToggle={onToggle} onOpen={() => undefined} />)
    const checkbox = screen.getByRole('checkbox', { name: 'Buy milk' })
    expect(checkbox).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(checkbox)
    expect(onToggle).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Change waiting to sync')).toHaveClass('sr-only')
  })

  it('reflects the done state and exposes the subtask shortcut', () => {
    const onOpenSubtasks = vi.fn()
    render(
      <TodoRow
        todo={{ ...todo, done: true }}
        progress={{ total: 2, open: 1, done: 1 }}
        onToggle={() => undefined}
        onOpen={() => undefined}
        onOpenSubtasks={onOpenSubtasks}
      />,
    )
    expect(screen.getByRole('checkbox', { name: 'Buy milk' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Open subtasks, 1 of 2 done' }))
    expect(onOpenSubtasks).toHaveBeenCalledTimes(1)
  })
})
