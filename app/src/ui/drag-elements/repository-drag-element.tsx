import * as React from 'react'

import { Repository } from '../../models/repository'
import { Octicon, iconForRepository } from '../octicons'

interface IRepositoryDragElementProps {
  readonly repository: Repository
}

/** The element that follows the cursor while a repository is dragged. */
export class RepositoryDragElement extends React.Component<IRepositoryDragElementProps> {
  public render() {
    const { repository } = this.props

    return (
      <div className="repository-drag-element">
        <Octicon symbol={iconForRepository(repository)} />
        <span className="name">{repository.alias ?? repository.name}</span>
      </div>
    )
  }
}
