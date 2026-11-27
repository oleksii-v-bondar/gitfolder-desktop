import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import * as React from 'react'
import { render, screen, waitFor } from '../../helpers/ui/render'
import { SectionFilterList } from '../../../src/ui/lib/section-filter-list'
import {
  IFilterListGroup,
  IFilterListItem,
} from '../../../src/ui/lib/filter-list'
import { ListResizeObserver } from '../../helpers/ui/list-resize-observer'

const groups: ReadonlyArray<IFilterListGroup<IFilterListItem>> = [
  { identifier: 'Empty opted in', items: [], showWhenEmpty: true },
  { identifier: 'Empty default', items: [] },
  { identifier: 'Fruit', items: [{ id: '1', text: ['apple'] }] },
]

function renderList(filterText: string) {
  return render(
    <SectionFilterList<IFilterListItem>
      rowHeight={20}
      groups={groups}
      selectedItem={null}
      filterText={filterText}
      renderItem={item => <div>{item.text[0]}</div>}
      renderGroupHeader={identifier => <div>{identifier}</div>}
      invalidationProps={{ filterText }}
    />
  )
}

describe('SectionFilterList showWhenEmpty', () => {
  const originalResizeObserver = window.ResizeObserver

  beforeEach(() => {
    window.ResizeObserver = ListResizeObserver
  })

  afterEach(() => {
    window.ResizeObserver = originalResizeObserver
  })

  it('renders the header of an empty group that opts in', async () => {
    renderList('')

    await waitFor(() => assert.ok(screen.getByText('Empty opted in')))
    assert.ok(screen.getByText('Fruit'))
    assert.equal(screen.queryByText('Empty default'), null)
  })

  it('hides empty groups while filtering even when they opt in', async () => {
    renderList('app')

    await waitFor(() => assert.ok(screen.getByText('apple')))
    assert.equal(screen.queryByText('Empty opted in'), null)
  })
})
