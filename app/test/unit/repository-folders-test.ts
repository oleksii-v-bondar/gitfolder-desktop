import { describe, it } from 'node:test'
import assert from 'node:assert'
import {
  canMoveRepositoryToFolder,
  flattenRepositoryFolders,
  getRepositoryFolderNameError,
} from '../../src/lib/repository-folders'
import { IRepositoryFolder } from '../../src/models/repository-folder'
import { Repository } from '../../src/models/repository'
import { gitHubRepoFixture } from '../helpers/github-repo-builder'

const folder = (
  id: number,
  name: string,
  parentId: number | null = null
): IRepositoryFolder => ({ id, name, parentId, isCollapsed: false })

describe('flattenRepositoryFolders', () => {
  it('orders folders depth-first with siblings sorted case-insensitively', () => {
    const flattened = flattenRepositoryFolders([
      folder(1, 'Work'),
      folder(2, 'purple', 1),
      folder(3, 'Archive', 1),
      folder(4, 'personal'),
    ])

    assert.deepStrictEqual(
      flattened.map(f => [f.path.join('/'), f.depth]),
      [
        ['personal', 0],
        ['Work', 0],
        ['Work/Archive', 1],
        ['Work/purple', 1],
      ]
    )
    assert.deepStrictEqual(
      flattened[3].ancestors.map(a => a.id),
      [1]
    )
  })

  it('treats folders with a missing parent as top-level folders', () => {
    const flattened = flattenRepositoryFolders([folder(2, 'Orphan', 99)])
    assert.deepStrictEqual(
      flattened.map(f => [f.folder.id, f.depth]),
      [[2, 0]]
    )
  })
})

describe('getRepositoryFolderNameError', () => {
  const siblings = [folder(1, 'Work')]

  it('rejects empty names', () => {
    assert.equal(
      getRepositoryFolderNameError('   ', siblings),
      'Folder name cannot be empty.'
    )
  })

  it('rejects names used by a sibling, ignoring case and whitespace', () => {
    assert.equal(
      getRepositoryFolderNameError(' work ', siblings),
      'A folder named "work" already exists here.'
    )
  })

  it('accepts unique names', () => {
    assert.equal(getRepositoryFolderNameError('Personal', siblings), null)
  })
})

describe('canMoveRepositoryToFolder', () => {
  it('only allows repositories that are not hosted on GitHub', () => {
    assert.equal(
      canMoveRepositoryToFolder(new Repository('/local', 1, null, false)),
      true
    )
    assert.equal(
      canMoveRepositoryToFolder(
        new Repository(
          '/github',
          2,
          gitHubRepoFixture({ owner: 'me', name: 'repo' }),
          false
        )
      ),
      false
    )
  })
})
