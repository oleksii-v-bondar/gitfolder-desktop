import * as React from 'react'

import { Dispatcher } from '../dispatcher'
import { Dialog, DialogContent, DialogFooter } from '../dialog'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'
import { IRepositoryFolder } from '../../models/repository-folder'

interface IConfirmDeleteRepositoryFolderDialogProps {
  readonly dispatcher: Dispatcher

  /** The folder to delete. */
  readonly folder: IRepositoryFolder

  /** All repository folders, used to name the folder's parent. */
  readonly folders: ReadonlyArray<IRepositoryFolder>

  readonly onDismissed: () => void
}

interface IConfirmDeleteRepositoryFolderDialogState {
  readonly isDeleting: boolean
}

/** Asks for confirmation before deleting a repository folder with contents. */
export class ConfirmDeleteRepositoryFolderDialog extends React.Component<
  IConfirmDeleteRepositoryFolderDialogProps,
  IConfirmDeleteRepositoryFolderDialogState
> {
  public constructor(props: IConfirmDeleteRepositoryFolderDialogProps) {
    super(props)
    this.state = { isDeleting: false }
  }

  public render() {
    const { folder, folders } = this.props
    const { isDeleting } = this.state
    const parent = folders.find(f => f.id === folder.parentId)
    const destination =
      parent === undefined
        ? 'Its repositories will move back to "Other" and its subfolders will become top-level folders.'
        : `Its repositories and subfolders will be moved to "${parent.name}".`

    return (
      <Dialog
        id="confirm-delete-repository-folder"
        type="warning"
        title={__DARWIN__ ? 'Delete Folder' : 'Delete folder'}
        loading={isDeleting}
        disabled={isDeleting}
        dismissDisabled={isDeleting}
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        <DialogContent>
          <p>Are you sure you want to delete the folder "{folder.name}"?</p>
          <p className="description">
            {destination} No repositories will be removed from GitHub Desktop or
            from disk.
          </p>
        </DialogContent>
        <DialogFooter>
          <OkCancelButtonGroup destructive={true} okButtonText="Delete" />
        </DialogFooter>
      </Dialog>
    )
  }

  private onSubmit = async () => {
    const { dispatcher, folder } = this.props
    this.setState({ isDeleting: true })

    try {
      await dispatcher.deleteRepositoryFolder(folder.id)
    } catch (e) {
      dispatcher.postError(e)
    }

    this.props.onDismissed()
  }
}
