import * as React from 'react'

import { commitGrammar, RepositoryListItem } from './repository-list-item'
import {
  groupRepositories,
  IRepositoryListItem,
  Repositoryish,
  RepositoryListGroup,
  getGroupKey,
} from './group-repositories'
import { IFilterListGroup } from '../lib/filter-list'
import { IMatches } from '../../lib/fuzzy-find'
import { ILocalRepositoryState, Repository } from '../../models/repository'
import { Account } from '../../models/account'
import { Dispatcher } from '../dispatcher'
import { Button } from '../lib/button'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { showContextualMenu } from '../../lib/menu-item'
import { IMenuItem } from '../../lib/menu-item'
import { PopupType } from '../../models/popup'
import { encodePathAsUrl } from '../../lib/path'
import { TooltippedContent } from '../lib/tooltipped-content'
import memoizeOne from 'memoize-one'
import { KeyboardShortcut } from '../keyboard-shortcut/keyboard-shortcut'
import { generateRepositoryListContextMenu } from '../repositories-list/repository-list-item-context-menu'
import { SectionFilterList } from '../lib/section-filter-list'
import { assertNever } from '../../lib/fatal-error'
import { IAheadBehind } from '../../models/branch'
import { IRepositoryFolder } from '../../models/repository-folder'
import { canMoveRepositoryToFolder } from '../../lib/repository-folders'
import {
  RepositoryFolderHeader,
  getRepositoryFolderIndentStyle,
} from './repository-folder-header'
import { DraggableRepository } from './draggable-repository'
import { RepositoryDropTarget } from './repository-drop-target'

const BlankSlateImage = encodePathAsUrl(__dirname, 'static/empty-no-repo.svg')

interface IRepositoriesListProps {
  readonly selectedRepository: Repositoryish | null
  readonly repositories: ReadonlyArray<Repositoryish>
  readonly recentRepositories: ReadonlyArray<number>

  /** A cache of the latest repository state values, keyed by the repository id */
  readonly localRepositoryStateLookup: ReadonlyMap<
    number,
    ILocalRepositoryState
  >

  /** Called when a repository has been selected. */
  readonly onSelectionChanged: (repository: Repositoryish) => void

  /** Whether the user has enabled the setting to confirm removing a repository from the app */
  readonly askForConfirmationOnRemoveRepository: boolean

  /** Called when the repository should be removed. */
  readonly onRemoveRepository: (repository: Repositoryish) => void

  /** Called when the repository should be shown in Finder/Explorer/File Manager. */
  readonly onShowRepository: (repository: Repositoryish) => void

  /** Called when the repository should be opened on GitHub in the default web browser. */
  readonly onViewOnGitHub: (repository: Repositoryish) => void

  /** Called when the repository should be shown in the shell. */
  readonly onOpenInShell: (repository: Repositoryish) => void

  /** Called when the repository should be opened in an external editor */
  readonly onOpenInExternalEditor: (repository: Repositoryish) => void

  /** The current external editor selected by the user */
  readonly externalEditorLabel?: string

  /** The label for the user's preferred shell. */
  readonly shellLabel?: string

  /** The callback to fire when the filter text has changed */
  readonly onFilterTextChanged: (text: string) => void

  /** The text entered by the user to filter their repository list */
  readonly filterText: string

  /** The signed-in accounts, used to offer repository account choices. */
  readonly accounts: ReadonlyArray<Account>

  /**
   * The user-defined folders for repositories that aren't hosted on GitHub,
   * or null when the repository folders feature is disabled.
   */
  readonly repositoryFolders: ReadonlyArray<IRepositoryFolder> | null

  /** Called when the repository should be assigned to another account. */
  readonly onChangeRepositoryAccount: (
    repository: Repository,
    login: string
  ) => void

  /** Called when the repository's settings should be shown. */
  readonly onShowRepositorySettings: (repository: Repository) => void

  readonly dispatcher: Dispatcher
}

interface IRepositoriesListState {
  readonly newRepositoryMenuExpanded: boolean
  readonly selectedItem: IRepositoryListItem | null
}

const RowHeight = 29

/**
 * Iterate over all groups until a list item is found that matches
 * the id of the provided repository.
 */
function findMatchingListItem(
  groups: ReadonlyArray<
    IFilterListGroup<IRepositoryListItem, RepositoryListGroup>
  >,
  selectedRepository: Repositoryish | null
) {
  if (selectedRepository !== null) {
    for (const group of groups) {
      for (const item of group.items) {
        if (item.repository.id === selectedRepository.id) {
          return item
        }
      }
    }
  }

  return null
}

/** The list of user-added repositories. */
export class RepositoriesList extends React.Component<
  IRepositoriesListProps,
  IRepositoriesListState
> {
  /**
   * A memoized function for grouping repositories for display
   * in the FilterList. The groups will not be recomputed while the repositories,
   * local state, recent repositories, accounts and folders have the same
   * references and the filtering state is unchanged.
   */
  private getRepositoryGroups = memoizeOne(
    (
      repositories: ReadonlyArray<Repositoryish> | null,
      localRepositoryStateLookup: ReadonlyMap<number, ILocalRepositoryState>,
      recentRepositories: ReadonlyArray<number>,
      accounts: ReadonlyArray<Account>,
      folders: ReadonlyArray<IRepositoryFolder> | null,
      isFiltering: boolean
    ) =>
      repositories === null
        ? []
        : groupRepositories(
            repositories,
            localRepositoryStateLookup,
            recentRepositories,
            accounts,
            folders ?? [],
            isFiltering
          )
  )

  /**
   * A memoized function for finding the selected list item based
   * on an IAPIRepository instance. The selected item will not be
   * recomputed as long as the provided list of repositories and
   * the selected data object is equal to the last time the method
   * was called (reference equality).
   *
   * See findMatchingListItem for more details.
   */
  private getSelectedListItem = memoizeOne(findMatchingListItem)

  public constructor(props: IRepositoriesListProps) {
    super(props)

    this.state = {
      newRepositoryMenuExpanded: false,
      selectedItem: null,
    }
  }

  private isFiltering() {
    return this.props.filterText.length > 0
  }

  private renderItem = (item: IRepositoryListItem, matches: IMatches) => {
    const repository = item.repository
    const listItem = (
      <RepositoryListItem
        key={repository.id}
        repository={repository}
        needsDisambiguation={item.needsDisambiguation}
        matches={matches}
        aheadBehind={item.aheadBehind}
        changedFilesCount={item.changedFilesCount}
      />
    )

    const content =
      item.indentLevel > 0 ? (
        <div
          className="repository-folder-item"
          style={getRepositoryFolderIndentStyle(item.indentLevel)}
        >
          {listItem}
        </div>
      ) : (
        listItem
      )

    return this.props.repositoryFolders !== null &&
      repository instanceof Repository &&
      canMoveRepositoryToFolder(repository) ? (
      <DraggableRepository
        repository={repository}
        dispatcher={this.props.dispatcher}
      >
        {content}
      </DraggableRepository>
    ) : (
      content
    )
  }

  private getAheadBehindTooltip = (aheadBehind: IAheadBehind | null) => {
    if (aheadBehind === null) {
      return null
    }

    const { ahead, behind } = aheadBehind

    if (behind === 0 && ahead === 0) {
      return null
    }

    return (
      'The currently checked out branch is' +
      (behind ? ` ${commitGrammar(behind)} behind ` : '') +
      (behind && ahead ? 'and' : '') +
      (ahead ? ` ${commitGrammar(ahead)} ahead of ` : '') +
      'its tracked branch.'
    )
  }

  private renderRowFocusTooltip = (
    item: IRepositoryListItem
  ): JSX.Element | string | null => {
    const { repository, aheadBehind, changedFilesCount } = item
    const gitHubRepo =
      repository instanceof Repository ? repository.gitHubRepository : null
    const alias = repository instanceof Repository ? repository.alias : null
    const realName = gitHubRepo ? gitHubRepo.fullName : repository.name
    const aheadBehindTooltip = this.getAheadBehindTooltip(aheadBehind)
    const hasChanges = changedFilesCount > 0
    const uncommittedChangesTooltip = hasChanges
      ? `There are uncommitted changes in this repository.`
      : null

    const ahead = aheadBehind?.ahead ?? 0
    const behind = aheadBehind?.behind ?? 0

    return (
      <div className="repository-list-item-tooltip list-item-tooltip">
        <div>
          <div className="label">Full Name: </div>
          {realName}
          {alias && <> ({alias})</>}
        </div>
        <div>
          <div className="label">Path: </div>
          {repository.path}
        </div>
        {aheadBehindTooltip && (
          <div>
            <div className="label">
              <div className="ahead-behind">
                {ahead > 0 && <Octicon symbol={octicons.arrowUp} />}
                {behind > 0 && <Octicon symbol={octicons.arrowDown} />}
              </div>
            </div>
            {aheadBehindTooltip}
          </div>
        )}
        {uncommittedChangesTooltip && (
          <div>
            <div className="label">
              <span className="change-indicator-wrapper">
                <Octicon symbol={octicons.dotFill} />
              </span>
            </div>
            {uncommittedChangesTooltip}
          </div>
        )}
      </div>
    )
  }

  private getGroupLabel(group: RepositoryListGroup) {
    const { kind } = group
    if (kind === 'folder') {
      return this.isFiltering() ? group.path.join(' / ') : group.folder.name
    }
    const qualifier =
      kind === 'recent' || group.accountLogin === undefined
        ? ''
        : ` \u2014 ${
            group.accountLogin === null
              ? 'Unassociated'
              : `@${group.accountLogin}`
          }`
    if (kind === 'enterprise') {
      return group.host + qualifier
    } else if (kind === 'other') {
      return 'Other' + qualifier
    } else if (kind === 'dotcom') {
      return group.owner.login + qualifier
    } else if (kind === 'recent') {
      return 'Recent'
    } else {
      assertNever(kind, `Unknown repository group kind ${kind}`)
    }
  }

  private renderGroupHeader = (group: RepositoryListGroup) => {
    const label = this.getGroupLabel(group)

    if (group.kind === 'folder') {
      return (
        <RepositoryFolderHeader
          key={getGroupKey(group)}
          folder={group.folder}
          depth={group.depth}
          label={label}
          isFiltering={this.isFiltering()}
          onToggleCollapsed={this.onToggleFolderCollapsed}
          onContextMenu={this.onFolderContextMenu}
          onDropRepository={this.onDropRepositoryOnFolder}
        />
      )
    }

    const header = (
      <TooltippedContent
        key={getGroupKey(group)}
        className="filter-list-group-header"
        tooltip={label}
        onlyWhenOverflowed={true}
        tagName="div"
      >
        {label}
      </TooltippedContent>
    )

    return group.kind === 'other' && this.props.repositoryFolders !== null ? (
      <RepositoryDropTarget
        key={getGroupKey(group)}
        onDropRepository={this.onDropRepositoryOnOther}
      >
        {header}
      </RepositoryDropTarget>
    ) : (
      header
    )
  }

  private onItemClick = (item: IRepositoryListItem) => {
    const hasIndicator =
      item.changedFilesCount > 0 ||
      (item.aheadBehind !== null
        ? item.aheadBehind.ahead > 0 || item.aheadBehind.behind > 0
        : false)
    this.props.dispatcher.recordRepoClicked(hasIndicator)
    this.props.onSelectionChanged(item.repository)
  }

  private onItemContextMenu = (
    item: IRepositoryListItem,
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    event.preventDefault()

    const items = generateRepositoryListContextMenu({
      onRemoveRepository: this.props.onRemoveRepository,
      onShowRepository: this.props.onShowRepository,
      onOpenInShell: this.props.onOpenInShell,
      onOpenInExternalEditor: this.props.onOpenInExternalEditor,
      askForConfirmationOnRemoveRepository:
        this.props.askForConfirmationOnRemoveRepository,
      accounts: this.props.accounts,
      onChangeRepositoryAccount: this.props.onChangeRepositoryAccount,
      onShowRepositorySettings: this.props.onShowRepositorySettings,
      externalEditorLabel: this.props.externalEditorLabel,
      onChangeRepositoryAlias: this.onChangeRepositoryAlias,
      onRemoveRepositoryAlias: this.onRemoveRepositoryAlias,
      onViewOnGitHub: this.props.onViewOnGitHub,
      onCreateWorktree: this.onCreateWorktree,
      onShowWorktrees: this.onShowWorktrees,
      repository: item.repository,
      shellLabel: this.props.shellLabel,
      repositoryFolders: this.props.repositoryFolders ?? undefined,
      onMoveRepositoryToFolder: this.onMoveRepositoryToFolder,
      onCreateRepositoryFolder: this.onCreateRepositoryFolder,
    })

    showContextualMenu(items)
  }

  private getItemAriaLabel = (item: IRepositoryListItem) => item.repository.name
  private getGroupAriaLabelGetter =
    (
      groups: ReadonlyArray<
        IFilterListGroup<IRepositoryListItem, RepositoryListGroup>
      >
    ) =>
    (group: number) =>
      this.getGroupLabel(groups[group].identifier)

  public render() {
    const groups = this.getRepositoryGroups(
      this.props.repositories,
      this.props.localRepositoryStateLookup,
      this.props.recentRepositories,
      this.props.accounts,
      this.props.repositoryFolders,
      this.isFiltering()
    )

    // So there's two types of selection at play here. There's the repository
    // selection for the whole app and then there's the keyboard selection in
    // the list itself. If the user has selected a repository using keyboard
    // navigation we want to honor that selection. If the user hasn't selected a
    // repository yet we'll select the repository currently selected in the app.
    const selectedItem =
      this.state.selectedItem ??
      this.getSelectedListItem(groups, this.props.selectedRepository)

    return (
      <div className="repository-list">
        <SectionFilterList<IRepositoryListItem, RepositoryListGroup>
          rowHeight={RowHeight}
          selectedItem={selectedItem}
          filterText={this.props.filterText}
          onFilterTextChanged={this.props.onFilterTextChanged}
          renderItem={this.renderItem}
          renderRowFocusTooltip={this.renderRowFocusTooltip}
          renderGroupHeader={this.renderGroupHeader}
          onItemClick={this.onItemClick}
          renderPostFilter={this.renderPostFilter}
          renderNoItems={this.renderNoItems}
          groups={groups}
          invalidationProps={{
            repositories: this.props.repositories,
            filterText: this.props.filterText,
            accounts: this.props.accounts,
            repositoryFolders: this.props.repositoryFolders,
          }}
          onItemContextMenu={this.onItemContextMenu}
          getGroupAriaLabel={this.getGroupAriaLabelGetter(groups)}
          getItemAriaLabel={this.getItemAriaLabel}
          onSelectionChanged={this.onSelectionChanged}
        />
      </div>
    )
  }

  private onSelectionChanged = (selectedItem: IRepositoryListItem | null) => {
    this.setState({ selectedItem })
  }

  private renderPostFilter = () => {
    return (
      <Button
        className="new-repository-button"
        onClick={this.onNewRepositoryButtonClick}
        ariaExpanded={this.state.newRepositoryMenuExpanded}
        onKeyDown={this.onNewRepositoryButtonKeyDown}
      >
        Add
        <Octicon symbol={octicons.triangleDown} />
      </Button>
    )
  }

  private onNewRepositoryButtonKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (event.key === 'ArrowDown') {
      this.onNewRepositoryButtonClick()
    }
  }

  private renderNoItems = () => {
    return (
      <div className="no-items no-results-found">
        <img src={BlankSlateImage} className="blankslate-image" alt="" />
        <div className="title">Sorry, I can't find that repository</div>

        <div className="protip">
          ProTip! Press{' '}
          <div className="kbd-shortcut">
            <KeyboardShortcut darwinKeys={['⌘', 'O']} keys={['Ctrl', 'O']} />
          </div>{' '}
          to quickly add a local repository, and{' '}
          <div className="kbd-shortcut">
            <KeyboardShortcut
              darwinKeys={['⇧', '⌘', 'O']}
              keys={['Ctrl', 'Shift', 'O']}
            />
          </div>{' '}
          to clone from anywhere within the app
        </div>
      </div>
    )
  }

  private onNewRepositoryButtonClick = () => {
    const items: IMenuItem[] = [
      {
        label: __DARWIN__ ? 'Clone Repository…' : 'Clone repository…',
        action: this.onCloneRepository,
      },
      {
        label: __DARWIN__ ? 'Create New Repository…' : 'Create new repository…',
        action: this.onCreateNewRepository,
      },
      {
        label: __DARWIN__
          ? 'Add Existing Repository…'
          : 'Add existing repository…',
        action: this.onAddExistingRepository,
      },
    ]

    this.setState({ newRepositoryMenuExpanded: true })
    showContextualMenu(items).then(() => {
      this.setState({ newRepositoryMenuExpanded: false })
    })
  }

  private onCloneRepository = () => {
    this.props.dispatcher.showPopup({
      type: PopupType.CloneRepository,
      initialURL: null,
    })
  }

  private onAddExistingRepository = () => {
    this.props.dispatcher.showPopup({ type: PopupType.AddRepository })
  }

  private onCreateNewRepository = () => {
    this.props.dispatcher.showPopup({ type: PopupType.CreateRepository })
  }

  private onChangeRepositoryAlias = (repository: Repository) => {
    this.props.dispatcher.showPopup({
      type: PopupType.ChangeRepositoryAlias,
      repository,
    })
  }

  private onRemoveRepositoryAlias = (repository: Repository) => {
    this.props.dispatcher.changeRepositoryAlias(repository, null)
  }

  private onCreateWorktree = (repository: Repository) => {
    this.props.dispatcher.showPopup({
      type: PopupType.AddWorktree,
      repository,
    })
  }

  private onShowWorktrees = (repository: Repository) => {
    this.props.dispatcher.selectRepository(repository)
    this.props.dispatcher.showWorktreesFoldout()
  }

  private onToggleFolderCollapsed = (folder: IRepositoryFolder) => {
    this.props.dispatcher
      .setRepositoryFolderCollapsed(folder.id, !folder.isCollapsed)
      .catch(e => this.props.dispatcher.postError(e))
  }

  private moveRepositoryToFolder(
    repository: Repository,
    folderId: number | null
  ) {
    this.props.dispatcher
      .moveRepositoryToFolder(repository, folderId)
      .catch(e => this.props.dispatcher.postError(e))
  }

  private onMoveRepositoryToFolder = (
    repository: Repository,
    folderId: number | null
  ) => {
    this.moveRepositoryToFolder(repository, folderId)
  }

  private onCreateRepositoryFolder = (repository: Repository) => {
    this.props.dispatcher.showPopup({
      type: PopupType.RepositoryFolderName,
      operation: { kind: 'create', parentId: null, repository },
    })
  }

  private onDropRepositoryOnFolder = (
    repository: Repository,
    folder: IRepositoryFolder
  ) => {
    if (repository.folderId !== folder.id) {
      this.moveRepositoryToFolder(repository, folder.id)
    }
  }

  private onDropRepositoryOnOther = (repository: Repository) => {
    if (repository.folderId !== null) {
      this.moveRepositoryToFolder(repository, null)
    }
  }

  private isFolderEmpty(folder: IRepositoryFolder) {
    const folders = this.props.repositoryFolders ?? []

    return (
      !folders.some(f => f.parentId === folder.id) &&
      !this.props.repositories.some(
        r =>
          r instanceof Repository &&
          canMoveRepositoryToFolder(r) &&
          r.folderId === folder.id
      )
    )
  }

  private onFolderContextMenu = (folder: IRepositoryFolder) => {
    const isEmpty = this.isFolderEmpty(folder)

    const items: ReadonlyArray<IMenuItem> = [
      {
        label: __DARWIN__ ? 'New Subfolder…' : 'New subfolder…',
        action: () =>
          this.props.dispatcher.showPopup({
            type: PopupType.RepositoryFolderName,
            operation: {
              kind: 'create',
              parentId: folder.id,
              repository: null,
            },
          }),
      },
      {
        label: 'Rename…',
        action: () =>
          this.props.dispatcher.showPopup({
            type: PopupType.RepositoryFolderName,
            operation: { kind: 'rename', folder },
          }),
      },
      {
        label: folder.isCollapsed ? 'Expand' : 'Collapse',
        action: () => this.onToggleFolderCollapsed(folder),
        enabled: !this.isFiltering(),
      },
      { type: 'separator' },
      {
        label: isEmpty ? 'Delete' : 'Delete…',
        action: () =>
          isEmpty
            ? this.props.dispatcher
                .deleteRepositoryFolder(folder.id)
                .catch(e => this.props.dispatcher.postError(e))
            : this.props.dispatcher.showPopup({
                type: PopupType.ConfirmDeleteRepositoryFolder,
                folder,
              }),
      },
    ]

    showContextualMenu(items)
  }
}
