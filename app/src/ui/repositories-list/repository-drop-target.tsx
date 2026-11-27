import * as React from 'react'
import classNames from 'classnames'

import { dragAndDropManager } from '../../lib/drag-and-drop-manager'
import { DragType } from '../../models/drag-drop'
import { Repository } from '../../models/repository'

interface IRepositoryDropTargetProps {
  /** Called when a dragged repository is dropped onto this target. */
  readonly onDropRepository: (repository: Repository) => void
}

interface IRepositoryDropTargetState {
  readonly isDropTarget: boolean
}

/** A part of the repository list that dragged repositories can be dropped on. */
export class RepositoryDropTarget extends React.Component<
  IRepositoryDropTargetProps,
  IRepositoryDropTargetState
> {
  public constructor(props: IRepositoryDropTargetProps) {
    super(props)
    this.state = { isDropTarget: false }
  }

  public render() {
    const className = classNames('repository-drop-target', {
      'drop-target': this.state.isDropTarget,
    })

    return (
      /**
       * This a11y linter is a false-positive as the element is a drop target
       * facilitating our drag and drop functionality for repository folders.
       * Keyboard users use the repository context menu instead.
       */
      // eslint-disable-next-line jsx-a11y/no-static-element-interactions
      <div
        className={className}
        onMouseEnter={this.onMouseEnter}
        onMouseLeave={this.onMouseLeave}
        onMouseUp={this.onMouseUp}
      >
        {this.props.children}
      </div>
    )
  }

  private onMouseEnter = () => {
    if (dragAndDropManager.isDragOfTypeInProgress(DragType.Repository)) {
      this.setState({ isDropTarget: true })
    }
  }

  private onMouseLeave = () => {
    this.setState({ isDropTarget: false })
  }

  private onMouseUp = () => {
    this.setState({ isDropTarget: false })

    const { dragData } = dragAndDropManager
    if (
      !dragAndDropManager.isDragInProgress ||
      dragData === null ||
      dragData.type !== DragType.Repository
    ) {
      return
    }

    this.props.onDropRepository(dragData.repository)
  }
}
