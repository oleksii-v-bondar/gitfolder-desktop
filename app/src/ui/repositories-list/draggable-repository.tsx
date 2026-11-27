import * as React from 'react'

import { dragAndDropManager } from '../../lib/drag-and-drop-manager'
import { DragType, DropTargetSelector } from '../../models/drag-drop'
import { Repository } from '../../models/repository'
import { Dispatcher } from '../dispatcher'
import { Draggable } from '../lib/draggable'

/**
 * Lets `App.onDragEnd` tell real drops from canceled drags for the
 * `dragStartedAndCanceledCount` metric. The drops themselves are handled by
 * `RepositoryDropTarget`'s mouseup handler.
 */
const RepositoryDropTargetSelectors: ReadonlyArray<DropTargetSelector> = [
  DropTargetSelector.RepositoryDropTarget,
]

interface IDraggableRepositoryProps {
  readonly repository: Repository
  readonly dispatcher: Dispatcher
}

/** Lets a repository list item be dragged onto repository folders. */
export class DraggableRepository extends React.Component<IDraggableRepositoryProps> {
  public render() {
    return (
      <Draggable
        isEnabled={true}
        onDragStart={this.onDragStart}
        onDragEnd={this.onDragEnd}
        onRenderDragElement={this.onRenderDragElement}
        onRemoveDragElement={this.onRemoveDragElement}
        dropTargetSelectors={RepositoryDropTargetSelectors}
      >
        {this.props.children}
      </Draggable>
    )
  }

  private onDragStart = () => {
    dragAndDropManager.setDragData({
      type: DragType.Repository,
      repository: this.props.repository,
    })
  }

  private onDragEnd = () => {
    dragAndDropManager.setDragData(null)
  }

  private onRenderDragElement = () => {
    this.props.dispatcher.setDragElement({
      type: DragType.Repository,
      repository: this.props.repository,
    })
  }

  private onRemoveDragElement = () => {
    this.props.dispatcher.clearDragElement()
  }
}
