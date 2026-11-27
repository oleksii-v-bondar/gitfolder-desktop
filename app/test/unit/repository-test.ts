import { describe, it } from 'node:test'
import assert from 'node:assert'
import { Repository } from '../../src/models/repository'

describe('Repository', () => {
  describe('name', () => {
    it('uses the last path component as the name', async () => {
      const repoPath = '/some/cool/path'
      const repository = new Repository(repoPath, -1, null, false)
      assert.equal(repository.name, 'path')
    })

    it('handles repository at root of the drive', async () => {
      const repoPath = 'T:\\'
      const repository = new Repository(repoPath, -1, null, false)
      assert.equal(repository.name, 'T:\\')
    })
  })

  describe('folderId', () => {
    const inFolder = (folderId: number | null) =>
      new Repository(
        '/repo',
        1,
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

    it('defaults to null', () => {
      assert.strictEqual(new Repository('/repo', 1, null, false).folderId, null)
    })

    it('is part of the equality hash', () => {
      assert.notEqual(inFolder(1).hash, inFolder(null).hash)
      assert.equal(inFolder(1).hash, inFolder(1).hash)
    })
  })
})
