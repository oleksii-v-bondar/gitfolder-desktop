import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import * as React from 'react'
import { fireEvent, render, screen } from '../../helpers/ui/render'
import { Draggable } from '../../../src/ui/lib/draggable'
import { dragAndDropManager } from '../../../src/lib/drag-and-drop-manager'
import { sleep } from '../../../src/lib/promise'

describe('Draggable', () => {
  // Outlasts the delay Draggable waits before listening for mouse moves.
  const dragDelay = 150

  const renderDraggable = (dragEnds: Array<string>) =>
    render(
      <Draggable
        isEnabled={true}
        onDragStart={() => {}}
        onDragEnd={() => dragEnds.push('draggable')}
        onRenderDragElement={() => {}}
        onRemoveDragElement={() => {}}
        dropTargetSelectors={[]}
      >
        <div>item</div>
      </Draggable>
    )

  const recordDragEnds = async (
    interact: (dragEnds: Array<string>) => Promise<void>
  ) => {
    const dragEnds = new Array<string>()
    const subscription = dragAndDropManager.onDragEnded(() =>
      dragEnds.push('manager')
    )

    try {
      await interact(dragEnds)
      return dragEnds
    } finally {
      subscription.dispose()
    }
  }

  it('does not end a drag that never started after a slow click', async () => {
    const dragEnds = await recordDragEnds(async ends => {
      renderDraggable(ends)
      fireEvent.mouseDown(screen.getByText('item'), { button: 0 })
      await sleep(dragDelay)
      fireEvent.mouseUp(document)
      fireEvent.mouseMove(document)
    })

    assert.deepStrictEqual(dragEnds, [])
  })

  it('does not end a drag again on a quick click after a drag', async () => {
    // jsdom doesn't implement elementFromPoint, which dragging relies on.
    const originalElementFromPoint = document.elementFromPoint
    document.elementFromPoint = () => null

    try {
      const dragEnds = await recordDragEnds(async ends => {
        renderDraggable(ends)
        const item = screen.getByText('item')
        fireEvent.mouseDown(item, { button: 0 })
        await sleep(dragDelay)
        fireEvent.mouseMove(document)
        fireEvent.mouseUp(document)

        fireEvent.mouseDown(item, { button: 0 })
        fireEvent.mouseUp(document)
        await sleep(dragDelay)
      })

      assert.deepStrictEqual(dragEnds, ['draggable', 'manager'])
    } finally {
      document.elementFromPoint = originalElementFromPoint
    }
  })
})
