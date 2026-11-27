import * as React from 'react'

import { IRepositoryFolder } from '../../models/repository-folder'
import { Repository } from '../../models/repository'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { RepositoryDropTarget } from './repository-drop-target'

/** Folder content nested deeper than this isn't indented any further. */
const MaxIndentLevel = 6

/** Get the left padding that indents folder content by the given level. */
export function getRepositoryFolderIndentStyle(
  level: number
): React.CSSProperties {
  return {
    paddingLeft: `calc(var(--spacing) * ${Math.min(level, MaxIndentLevel)})`,
  }
}

interface IRepositoryFolderHeaderProps {
  readonly folder: IRepositoryFolder

  /** The nesting depth of the folder, 0 for top-level folders. */
  readonly depth: number

  /** The text to show for the folder. */
  readonly label: string

  /**
   * Whether the repository list is filtered. Filtered lists show every
   * folder expanded, so the collapse toggle is hidden.
   */
  readonly isFiltering: boolean

  /** Called when the user expands or collapses the folder. */
  readonly onToggleCollapsed: (folder: IRepositoryFolder) => void

  /** Called when the user requests the folder's context menu. */
  readonly onContextMenu: (folder: IRepositoryFolder) => void

  /** Called when a dragged repository is dropped onto the folder header. */
  readonly onDropRepository: (
    repository: Repository,
    folder: IRepositoryFolder
  ) => void
}

/** The header of a repository folder group in the repository list. */
export class RepositoryFolderHeader extends React.Component<IRepositoryFolderHeaderProps> {
  public render() {
    const { folder, depth, label, isFiltering } = this.props
    const isExpanded = isFiltering || !folder.isCollapsed

    return (
      <RepositoryDropTarget onDropRepository={this.onDropRepository}>
        <div
          className="filter-list-group-header repository-folder-header"
          style={getRepositoryFolderIndentStyle(depth + 1)}
          onContextMenu={this.onContextMenu}
        >
          {isFiltering ? (
            <>
              <Octicon symbol={octicons.fileDirectory} />
              <span className="repository-folder-header-label">{label}</span>
            </>
          ) : (
            <button
              type="button"
              className="repository-folder-header-toggle"
              aria-expanded={isExpanded}
              onClick={this.onToggle}
              onKeyDown={this.onToggleKeyDown}
            >
              <Octicon
                symbol={
                  isExpanded ? octicons.chevronDown : octicons.chevronRight
                }
              />
              <span className="repository-folder-header-label">{label}</span>
            </button>
          )}
        </div>
      </RepositoryDropTarget>
    )
  }

  private onToggle = () => {
    this.props.onToggleCollapsed(this.props.folder)
  }

  /**
   * Toggle the folder on Enter/Space ourselves. The list row would otherwise
   * handle these keys as activating the selected repository and prevent the
   * button's click.
   */
  private onToggleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const hasModifier =
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey

    if (!hasModifier && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      this.props.onToggleCollapsed(this.props.folder)
    }
  }

  private onContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault()
    this.props.onContextMenu(this.props.folder)
  }

  private onDropRepository = (repository: Repository) => {
    this.props.onDropRepository(repository, this.props.folder)
  }
}
