import * as React from 'react'

import { Dispatcher } from '../dispatcher'
import { Dialog, DialogContent, DialogFooter } from '../dialog'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'
import { TextBox } from '../lib/text-box'
import { InputError } from '../lib/input-description/input-error'
import {
  IRepositoryFolder,
  RepositoryFolderNameOperation,
} from '../../models/repository-folder'
import { getRepositoryFolderNameError } from '../../lib/repository-folders'

interface IRepositoryFolderNameDialogProps {
  readonly dispatcher: Dispatcher
  readonly operation: RepositoryFolderNameOperation

  /** All repository folders, used to reject duplicate sibling names. */
  readonly folders: ReadonlyArray<IRepositoryFolder>

  readonly onDismissed: () => void
}

interface IRepositoryFolderNameDialogState {
  readonly name: string
  readonly isSubmitting: boolean
}

const ErrorId = 'repository-folder-name-error'

/** A dialog for naming a new repository folder or renaming an existing one. */
export class RepositoryFolderNameDialog extends React.Component<
  IRepositoryFolderNameDialogProps,
  IRepositoryFolderNameDialogState
> {
  public constructor(props: IRepositoryFolderNameDialogProps) {
    super(props)

    this.state = {
      name:
        props.operation.kind === 'rename' ? props.operation.folder.name : '',
      isSubmitting: false,
    }
  }

  public render() {
    const { name, isSubmitting } = this.state
    const error = getRepositoryFolderNameError(name, this.getSiblings())
    // An empty name disables the button but isn't worth an error message.
    const visibleError = name.trim().length > 0 ? error : null

    return (
      <Dialog
        id="repository-folder-name"
        title={this.getTitle()}
        loading={isSubmitting}
        disabled={isSubmitting}
        dismissDisabled={isSubmitting}
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        <DialogContent>
          <TextBox
            label="Name"
            value={name}
            autoFocus={true}
            onValueChanged={this.onNameChanged}
            ariaDescribedBy={visibleError !== null ? ErrorId : undefined}
          />
          {visibleError !== null && (
            <InputError
              id={ErrorId}
              trackedUserInput={name}
              ariaLiveMessage={visibleError}
            >
              {visibleError}
            </InputError>
          )}
        </DialogContent>

        <DialogFooter>
          <OkCancelButtonGroup
            okButtonText={
              this.props.operation.kind === 'rename' ? 'Rename' : 'Create'
            }
            okButtonDisabled={error !== null || isSubmitting}
          />
        </DialogFooter>
      </Dialog>
    )
  }

  private getTitle() {
    const { operation } = this.props

    if (operation.kind === 'rename') {
      return __DARWIN__ ? 'Rename Folder' : 'Rename folder'
    }

    if (operation.parentId !== null) {
      return __DARWIN__ ? 'New Subfolder' : 'New subfolder'
    }

    return __DARWIN__ ? 'New Folder' : 'New folder'
  }

  private getSiblings(): ReadonlyArray<IRepositoryFolder> {
    const { operation, folders } = this.props

    if (operation.kind === 'rename') {
      const { folder } = operation
      return folders.filter(
        f => f.parentId === folder.parentId && f.id !== folder.id
      )
    }

    return folders.filter(f => f.parentId === operation.parentId)
  }

  private onNameChanged = (name: string) => {
    this.setState({ name })
  }

  private onSubmit = async () => {
    const { dispatcher, operation } = this.props
    this.setState({ isSubmitting: true })

    try {
      if (operation.kind === 'rename') {
        await dispatcher.renameRepositoryFolder(
          operation.folder.id,
          this.state.name
        )
      } else {
        await dispatcher.createRepositoryFolder(
          this.state.name,
          operation.parentId,
          operation.repository
        )
      }
    } catch (e) {
      dispatcher.postError(e)
    }

    this.props.onDismissed()
  }
}
