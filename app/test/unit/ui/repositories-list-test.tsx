import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import * as React from 'react'
import { fireEvent, render, screen, waitFor } from '../../helpers/ui/render'
import { RepositoriesList } from '../../../src/ui/repositories-list/repositories-list'
import { Repository } from '../../../src/models/repository'
import { Account } from '../../../src/models/account'
import { gitHubRepoFixture } from '../../helpers/github-repo-builder'
import { createMockDispatcher } from '../../helpers/mock-dispatcher'
import { ListResizeObserver } from '../../helpers/ui/list-resize-observer'
import { IRepositoryFolder } from '../../../src/models/repository-folder'
import { dragAndDropManager } from '../../../src/lib/drag-and-drop-manager'
import { DragType, DragData } from '../../../src/models/drag-drop'

function repository(id: number, login: string | null, endpoint: string | null) {
  return new Repository(
    `/repo-${id}`,
    id,
    endpoint === null
      ? null
      : gitHubRepoFixture({ owner: 'acme', name: `repo-${id}`, endpoint }),
    false,
    null,
    undefined,
    false,
    undefined,
    undefined,
    login
  )
}

function props(
  repositories: ReadonlyArray<Repository>,
  accounts: ReadonlyArray<Account>
): React.ComponentProps<typeof RepositoriesList> {
  return {
    repositories,
    accounts,
    selectedRepository: null,
    recentRepositories: [],
    localRepositoryStateLookup: new Map(),
    onSelectionChanged: () => {},
    askForConfirmationOnRemoveRepository: false,
    onRemoveRepository: () => {},
    onShowRepository: () => {},
    onViewOnGitHub: () => {},
    onOpenInShell: () => {},
    onOpenInExternalEditor: () => {},
    onFilterTextChanged: () => {},
    filterText: '',
    onChangeRepositoryAccount: () => {},
    onShowRepositorySettings: () => {},
    repositoryFolders: null,
    dispatcher: createMockDispatcher({}),
  }
}

describe('RepositoriesList account groups', () => {
  const endpoint = 'https://api.github.com'
  const alice = new Account('alice', endpoint, '', [], '', 1, '')
  const bob = new Account('bob', endpoint, '', [], '', 2, '')
  const originalResizeObserver = window.ResizeObserver

  beforeEach(() => {
    window.ResizeObserver = ListResizeObserver
  })

  afterEach(() => {
    window.ResizeObserver = originalResizeObserver
  })

  it('updates headings when accounts change without changing the repository list', async () => {
    const repositories = [
      repository(1, 'alice', endpoint),
      repository(2, null, endpoint),
    ]
    const initial = props(repositories, [alice])
    const view = render(<RepositoriesList {...initial} />)

    await waitFor(() => assert.ok(screen.getByText('acme')))
    view.rerender(<RepositoriesList {...initial} accounts={[alice, bob]} />)

    await waitFor(() => {
      assert.ok(screen.getByText('acme \u2014 @alice'))
      assert.ok(screen.getByText('acme \u2014 Unassociated'))
      assert.equal(screen.queryByText('acme'), null)
    })

    view.rerender(<RepositoriesList {...initial} />)
    await waitFor(() => assert.ok(screen.getByText('acme')))
  })

  it('renders signed-out, enterprise and local-only account headings and updates after reassignment', async () => {
    const enterpriseEndpoint = 'https://ghe.example/api/v3'
    const repositories = [
      repository(1, 'alice', enterpriseEndpoint),
      repository(2, 'bob', enterpriseEndpoint),
      repository(3, 'alice', null),
      repository(4, 'bob', null),
      repository(5, null, null),
    ]
    const initial = props(repositories, [])
    const view = render(<RepositoriesList {...initial} />)

    await waitFor(() => {
      assert.ok(screen.getByText('ghe.example \u2014 @alice'))
      assert.ok(screen.getByText('ghe.example \u2014 @bob'))
      assert.ok(screen.getByText('Other \u2014 @alice'))
      assert.ok(screen.getByText('Other \u2014 @bob'))
      assert.ok(screen.getByText('Other'))
    })

    view.rerender(
      <RepositoriesList
        {...initial}
        repositories={[
          repository(1, 'bob', enterpriseEndpoint),
          ...repositories.slice(1),
        ]}
      />
    )

    await waitFor(() => {
      assert.ok(screen.getByText('ghe.example'))
      assert.equal(screen.queryByText('ghe.example \u2014 @alice'), null)
      assert.equal(screen.queryByText('ghe.example \u2014 @bob'), null)
    })
  })
})

describe('RepositoriesList folders', () => {
  const originalResizeObserver = window.ResizeObserver

  beforeEach(() => {
    window.ResizeObserver = ListResizeObserver
  })

  afterEach(() => {
    window.ResizeObserver = originalResizeObserver
  })

  const folder = (
    id: number,
    name: string,
    parentId: number | null = null,
    isCollapsed = false
  ): IRepositoryFolder => ({ id, name, parentId, isCollapsed })

  const localRepository = (id: number, folderId: number | null) =>
    new Repository(
      `/local-${id}`,
      id,
      null,
      false,
      null,
      undefined,
      false,
      undefined,
      undefined,
      null,
      folderId
    )

  it('renders nested folders above Other', async () => {
    render(
      <RepositoriesList
        {...props([localRepository(1, 2), localRepository(2, null)], [])}
        repositoryFolders={[folder(1, 'Work'), folder(2, 'Purple', 1)]}
      />
    )

    await waitFor(() => {
      assert.ok(screen.getByRole('button', { name: 'Work' }))
      assert.ok(screen.getByRole('button', { name: 'Purple' }))
      assert.ok(screen.getByText('local-1'))
      assert.ok(screen.getByText('Other'))
    })
  })

  it('hides the contents of collapsed folders', async () => {
    render(
      <RepositoriesList
        {...props([localRepository(1, 1), localRepository(2, 2)], [])}
        repositoryFolders={[
          folder(1, 'Work', null, true),
          folder(2, 'Purple', 1),
        ]}
      />
    )

    const toggle = await waitFor(() =>
      screen.getByRole('button', { name: 'Work' })
    )
    assert.equal(toggle.getAttribute('aria-expanded'), 'false')
    assert.equal(screen.queryByRole('button', { name: 'Purple' }), null)
    assert.equal(screen.queryByText('local-1'), null)
  })

  it('collapses a folder from its header', async () => {
    const calls = new Array<[number, boolean]>()
    const dispatcher = createMockDispatcher({
      setRepositoryFolderCollapsed: async (folderId, isCollapsed) => {
        calls.push([folderId, isCollapsed])
      },
    })
    render(
      <RepositoriesList
        {...props([localRepository(1, 1)], [])}
        repositoryFolders={[folder(1, 'Work')]}
        dispatcher={dispatcher}
      />
    )

    const toggle = await waitFor(() =>
      screen.getByRole('button', { name: 'Work' })
    )
    assert.equal(toggle.getAttribute('aria-expanded'), 'true')
    fireEvent.click(toggle)

    assert.deepStrictEqual(calls, [[1, true]])
  })

  it('collapses a folder from its header with the keyboard without selecting a repository', async () => {
    const calls = new Array<[number, boolean]>()
    const selections = new Array<number>()
    const dispatcher = createMockDispatcher({
      setRepositoryFolderCollapsed: async (folderId, isCollapsed) => {
        calls.push([folderId, isCollapsed])
      },
      recordRepoClicked: async () => {},
    })
    const repo = localRepository(1, 1)
    render(
      <RepositoriesList
        {...props([repo], [])}
        selectedRepository={repo}
        onSelectionChanged={r => selections.push(r.id)}
        repositoryFolders={[folder(1, 'Work')]}
        dispatcher={dispatcher}
      />
    )

    const toggle = await waitFor(() =>
      screen.getByRole('button', { name: 'Work' })
    )
    fireEvent.keyDown(toggle, { key: 'Enter' })

    assert.deepStrictEqual(calls, [[1, true]])
    assert.deepStrictEqual(selections, [])
  })

  it('shows full folder paths without toggles while filtering', async () => {
    render(
      <RepositoriesList
        {...props([localRepository(1, 2)], [])}
        filterText="local"
        repositoryFolders={[
          folder(1, 'Work', null, true),
          folder(2, 'Purple', 1),
        ]}
      />
    )

    await waitFor(() => assert.ok(screen.getByText('Work / Purple')))
    assert.equal(screen.queryByRole('button', { name: 'Work / Purple' }), null)
  })

  it('keeps repositories in Other when folders are disabled', async () => {
    render(
      <RepositoriesList
        {...props([localRepository(1, 1)], [])}
        repositoryFolders={null}
      />
    )

    await waitFor(() => assert.ok(screen.getByText('Other')))
    assert.ok(screen.getByText('local-1'))
  })

  it('does not offer drag and drop when folders are disabled', async () => {
    const view = render(
      <RepositoriesList
        {...props([localRepository(1, null)], [])}
        repositoryFolders={null}
      />
    )

    await waitFor(() => assert.ok(screen.getByText('local-1')))
    assert.equal(view.container.querySelectorAll('.draggable').length, 0)
    assert.equal(
      view.container.querySelectorAll('.repository-drop-target').length,
      0
    )
  })

  const drop = (dragData: DragData, target: Element) => {
    dragAndDropManager.setDragData(dragData)
    dragAndDropManager.dragStarted()
    fireEvent.mouseUp(target)
    dragAndDropManager.dragEnded(undefined)
    dragAndDropManager.setDragData(null)
  }

  it('moves dragged repositories onto folder headers and back to Other', async () => {
    const moves = new Array<[number, number | null]>()
    const dispatcher = createMockDispatcher({
      moveRepositoryToFolder: async (repository, folderId) => {
        moves.push([repository.id, folderId])
      },
    })
    const filed = localRepository(1, 1)
    const unfiled = localRepository(2, null)
    render(
      <RepositoriesList
        {...props([filed, unfiled], [])}
        repositoryFolders={[folder(1, 'Work')]}
        dispatcher={dispatcher}
      />
    )
    const workHeader = await waitFor(() =>
      screen.getByRole('button', { name: 'Work' })
    )
    const otherHeader = screen.getByText('Other')

    drop({ type: DragType.Repository, repository: unfiled }, workHeader)
    drop({ type: DragType.Repository, repository: filed }, otherHeader)
    // No-ops: already unfiled, and not a repository drag.
    drop({ type: DragType.Repository, repository: unfiled }, otherHeader)
    drop({ type: DragType.Commit, commits: [] }, workHeader)

    assert.deepStrictEqual(moves, [
      [2, 1],
      [1, null],
    ])
  })

  it('only lets repositories that are not hosted on GitHub be dragged', async () => {
    const view = render(
      <RepositoriesList
        {...props(
          [
            localRepository(1, null),
            repository(2, null, 'https://api.github.com'),
          ],
          []
        )}
        repositoryFolders={[]}
      />
    )

    await waitFor(() => assert.ok(screen.getByText('local-1')))
    assert.equal(view.container.querySelectorAll('.draggable').length, 1)
  })
})
