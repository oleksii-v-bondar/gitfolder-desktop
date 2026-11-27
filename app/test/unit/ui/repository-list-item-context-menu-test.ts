import assert from 'node:assert'
import { before, describe, it, mock } from 'node:test'
import { Account } from '../../../src/models/account'
import { GitHubRepository } from '../../../src/models/github-repository'
import { Owner } from '../../../src/models/owner'
import { Repository } from '../../../src/models/repository'
import { CloningRepository } from '../../../src/models/cloning-repository'
import type { Repositoryish } from '../../../src/ui/repositories-list/group-repositories'
import { IMenuItem } from '../../../src/lib/menu-item'
import { IRepositoryFolder } from '../../../src/models/repository-folder'

const endpoint = 'https://ghe.example.com/api/v3'
const otherEndpoint = 'https://api.github.com'
const first = new Account('first', endpoint, 'token', [], '', 1, '')
const second = new Account('second', endpoint, 'token', [], '', 2, '')
const elsewhere = new Account('third', otherEndpoint, 'token', [], '', 3, '')
const github = new GitHubRepository('repo', new Owner('owner', endpoint, 1), 1)

const repository = (
  login: string | null,
  gitHubRepository: GitHubRepository | null = github,
  missing = false
) =>
  new Repository(
    '/repo',
    1,
    gitHubRepository,
    missing,
    null,
    {},
    false,
    undefined,
    undefined,
    login
  )

let generateRepositoryListContextMenu: typeof import('../../../src/ui/repositories-list/repository-list-item-context-menu').generateRepositoryListContextMenu

before(async () => {
  mock.module('../../../src/ui/main-process-proxy.ts', {
    namedExports: { writeClipboardText: () => {} },
  })
  ;({ generateRepositoryListContextMenu } = await import(
    '../../../src/ui/repositories-list/repository-list-item-context-menu'
  ))
})

const getMenu = (
  repo: Repositoryish,
  accounts: ReadonlyArray<Account> = [],
  onChangeRepositoryAccount = (_r: Repository, _l: string) => {},
  onShowRepositorySettings = (_r: Repository) => {}
) =>
  generateRepositoryListContextMenu({
    repository: repo,
    accounts,
    onChangeRepositoryAccount,
    onShowRepositorySettings,
    shellLabel: undefined,
    externalEditorLabel: undefined,
    askForConfirmationOnRemoveRepository: false,
    onViewOnGitHub: () => {},
    onOpenInShell: () => {},
    onShowRepository: () => {},
    onOpenInExternalEditor: () => {},
    onRemoveRepository: () => {},
    onChangeRepositoryAlias: () => {},
    onRemoveRepositoryAlias: () => {},
  })

const getAccountMenu = (
  repo: Repository,
  accounts: ReadonlyArray<Account>,
  onChangeRepositoryAccount?: (r: Repository, l: string) => void
): IMenuItem | undefined =>
  getMenu(repo, accounts, onChangeRepositoryAccount).find(
    item => item.label === 'Account'
  )

const describeItems = (menu: IMenuItem | undefined) =>
  menu?.submenu?.map(({ label, checked, enabled }) => ({
    label,
    checked,
    enabled,
  }))

describe('repository list context menu Account submenu', () => {
  it('lists eligible signed-in accounts on the repository host', () => {
    const menu = getAccountMenu(repository('first'), [first, second, elsewhere])
    assert.deepStrictEqual(describeItems(menu), [
      { label: '@first', checked: true, enabled: undefined },
      { label: '@second', checked: false, enabled: undefined },
    ])
  })

  it('does not offer a "No account" option', () => {
    const menu = getAccountMenu(repository(null), [first, second])
    assert.deepStrictEqual(
      menu?.submenu?.map(i => i.label),
      ['@first', '@second']
    )
    assert.ok(menu?.submenu?.every(i => i.checked === false))
  })

  it('shows a signed-out current account as checked and disabled', () => {
    const menu = getAccountMenu(repository('gone'), [first])
    assert.deepStrictEqual(describeItems(menu), [
      { label: '@gone (Signed out)', checked: true, enabled: false },
      { label: '@first', checked: false, enabled: undefined },
    ])
  })

  it('matches the assigned login case-insensitively', () => {
    const menu = getAccountMenu(repository('FIRST'), [first, second])
    assert.deepStrictEqual(
      menu?.submenu?.map(i => i.checked),
      [true, false]
    )
  })

  it('reassigns the repository when selecting another account', () => {
    const calls: Array<[Repository, string]> = []
    const repo = repository('first')
    const menu = getAccountMenu(repo, [first, second], (r, l) =>
      calls.push([r, l])
    )
    assert.strictEqual(menu?.submenu?.[0].action, undefined)
    menu?.submenu?.[1].action?.()
    assert.deepStrictEqual(calls, [[repo, 'second']])
  })

  it('is hidden when an associated repository has one retained identity', () => {
    assert.strictEqual(getAccountMenu(repository('first'), [first]), undefined)
    assert.strictEqual(getAccountMenu(repository('gone'), []), undefined)
    assert.strictEqual(
      getAccountMenu(repository('gone'), [elsewhere]),
      undefined
    )
  })

  it('is hidden when an unassociated repository has no eligible account', () => {
    assert.strictEqual(getAccountMenu(repository(null), [elsewhere]), undefined)
  })

  it('is shown for an unassociated repository with one eligible account', () => {
    const menu = getAccountMenu(repository(null), [first])
    assert.deepStrictEqual(
      menu?.submenu?.map(i => i.label),
      ['@first']
    )
  })

  it('is hidden for non-GitHub repositories', () => {
    assert.strictEqual(
      getAccountMenu(repository(null, null), [first, second]),
      undefined
    )
  })
})

describe('repository list context menu Repository Settings item', () => {
  const label = __DARWIN__ ? 'Repository Settings…' : 'Repository settings…'
  const labels = (repo: Repositoryish, accounts: ReadonlyArray<Account> = []) =>
    getMenu(repo, accounts).map(i => i.label)

  it('opens settings for the right-clicked repository', () => {
    const calls: Array<Repository> = []
    const repo = repository(null, null)
    getMenu(repo, [], undefined, r => calls.push(r))
      .find(i => i.label === label)
      ?.action?.()
    assert.deepStrictEqual(calls, [repo])
  })

  it('follows the Account submenu', () => {
    const items = labels(repository('first'), [first, second])
    assert.strictEqual(items.indexOf(label), items.indexOf('Account') + 1)
  })

  it('is hidden for missing and cloning repositories', () => {
    assert.ok(!labels(repository(null, github, true)).includes(label))
    assert.ok(!labels(new CloningRepository('/repo', 'url')).includes(label))
  })
})

describe('Move to folder menu', () => {
  // __DARWIN__ follows the host platform in tests (see app/test/globals.mts).
  const label = (darwin: string, other: string) => (__DARWIN__ ? darwin : other)
  const newFolder = label('New Folder…', 'New folder…')
  const removeFromFolder = label('Remove from Folder', 'Remove from folder')

  const folders = [
    { id: 1, name: 'Work', parentId: null, isCollapsed: false },
    { id: 2, name: 'Purple', parentId: 1, isCollapsed: false },
  ]

  const localRepository = (folderId: number | null) =>
    new Repository(
      '/local',
      7,
      null,
      false,
      null,
      {},
      false,
      undefined,
      undefined,
      null,
      folderId
    )

  const getFolderMenu = (
    repo: Repositoryish,
    onMoveRepositoryToFolder = (_r: Repository, _id: number | null) => {},
    onCreateRepositoryFolder = (_r: Repository) => {},
    repositoryFolders: ReadonlyArray<IRepositoryFolder> = folders
  ) =>
    generateRepositoryListContextMenu({
      repository: repo,
      accounts: [],
      onChangeRepositoryAccount: () => {},
      onShowRepositorySettings: () => {},
      shellLabel: undefined,
      externalEditorLabel: undefined,
      askForConfirmationOnRemoveRepository: false,
      onViewOnGitHub: () => {},
      onOpenInShell: () => {},
      onShowRepository: () => {},
      onOpenInExternalEditor: () => {},
      onRemoveRepository: () => {},
      onChangeRepositoryAlias: () => {},
      onRemoveRepositoryAlias: () => {},
      repositoryFolders,
      onMoveRepositoryToFolder,
      onCreateRepositoryFolder,
    }).find(item => item.label === label('Move to Folder', 'Move to folder'))

  it('lists folders as a tree and marks the current folder', () => {
    const submenu = getFolderMenu(localRepository(2))?.submenu ?? []

    assert.deepStrictEqual(
      submenu.map(i => [i.label, i.checked, i.enabled]),
      [
        ['Work', false, true],
        ['\u2003Purple', true, false],
        [undefined, undefined, undefined],
        [newFolder, undefined, undefined],
        [removeFromFolder, undefined, true],
      ]
    )
  })

  it('moves, unfiles and creates folders for the repository', () => {
    const moves = new Array<number | null>()
    const created = new Array<number>()
    const submenu =
      getFolderMenu(
        localRepository(2),
        (_r, folderId) => moves.push(folderId),
        r => created.push(r.id)
      )?.submenu ?? []

    submenu.find(i => i.label === 'Work')?.action?.()
    submenu.find(i => i.label === removeFromFolder)?.action?.()
    submenu.find(i => i.label === newFolder)?.action?.()

    assert.deepStrictEqual(moves, [1, null])
    assert.deepStrictEqual(created, [7])
  })

  it('disables Remove from folder for unfiled repositories', () => {
    const submenu = getFolderMenu(localRepository(null))?.submenu ?? []
    assert.strictEqual(
      submenu.find(i => i.label === removeFromFolder)?.enabled,
      false
    )
  })

  it('is not offered for GitHub or cloning repositories', () => {
    assert.strictEqual(getFolderMenu(repository('first')), undefined)
    assert.strictEqual(
      getFolderMenu(new CloningRepository('/cloning', 'https://example.com')),
      undefined
    )
  })

  for (const darwin of [true, false]) {
    const platform = darwin ? 'macOS' : 'Windows and Linux'
    const action = darwin ? 'keeps' : 'escapes'

    it(`${action} ampersands in folder names on ${platform}`, async t => {
      const originalDarwin = __DARWIN__
      Object.assign(globalThis, { __DARWIN__: darwin })
      t.after(() => Object.assign(globalThis, { __DARWIN__: originalDarwin }))

      const submenu =
        getFolderMenu(localRepository(null), undefined, undefined, [
          { id: 3, name: 'R&D', parentId: null, isCollapsed: false },
          { id: 4, name: 'Q&A', parentId: 3, isCollapsed: false },
        ])?.submenu ?? []

      assert.deepStrictEqual(
        submenu.slice(0, 2).map(i => i.label),
        darwin ? ['R&D', '\u2003Q&A'] : ['R&&D', '\u2003Q&&A']
      )
    })
  }
})
