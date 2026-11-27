import assert from 'node:assert'
import { after, before, describe, it } from 'node:test'
import * as React from 'react'
import { IRepositoryFolder } from '../../../src/models/repository-folder'
import { RepositoryFolderNameDialog } from '../../../src/ui/repository-folders/repository-folder-name-dialog'
import { ConfirmDeleteRepositoryFolderDialog } from '../../../src/ui/repository-folders/confirm-delete-repository-folder-dialog'
import { createMockDispatcher } from '../../helpers/mock-dispatcher'
import { fireEvent, render, screen, waitFor } from '../../helpers/ui/render'

const work: IRepositoryFolder = {
  id: 1,
  name: 'Work',
  parentId: null,
  isCollapsed: false,
}
const purple: IRepositoryFolder = {
  id: 2,
  name: 'Purple',
  parentId: 1,
  isCollapsed: false,
}

function findButton(view: ReturnType<typeof render>, label: string) {
  const button = Array.from(view.container.querySelectorAll('button')).find(
    b => b.textContent === label
  )
  assert.notEqual(button, undefined, `no "${label}" button`)
  return button!
}

let restoreIpcSend = () => {}

before(async () => {
  const electron = await import('electron')
  const previousSend = electron.ipcRenderer.send
  electron.ipcRenderer.send = () => {}
  restoreIpcSend = () => {
    electron.ipcRenderer.send = previousSend
  }
})

after(() => restoreIpcSend())

describe('RepositoryFolderNameDialog', () => {
  it('rejects a duplicate sibling name and creates a valid folder', async () => {
    const calls = new Array<[string, number | null, unknown]>()
    const dispatcher = createMockDispatcher({
      createRepositoryFolder: async (name, parentId, repository) => {
        calls.push([name, parentId, repository])
      },
    })
    const view = render(
      <RepositoryFolderNameDialog
        dispatcher={dispatcher}
        operation={{ kind: 'create', parentId: null, repository: null }}
        folders={[work, purple]}
        onDismissed={() => {}}
      />
    )
    const input = view.container.querySelector('input')!

    fireEvent.change(input, { target: { value: 'work' } })
    // The error is also mirrored in an sr-only aria-live region, so check the
    // visible one.
    await waitFor(() =>
      assert.equal(
        view.container.querySelector('.input-description-content')?.textContent,
        'A folder named "work" already exists here.'
      )
    )
    assert.equal(
      findButton(view, 'Create').getAttribute('aria-disabled'),
      'true'
    )

    // "Purple" is only taken inside "Work", so it's valid at the top level.
    fireEvent.change(input, { target: { value: 'Purple' } })
    await waitFor(() =>
      assert.equal(
        findButton(view, 'Create').getAttribute('aria-disabled'),
        null
      )
    )
    fireEvent.click(findButton(view, 'Create'))

    await waitFor(() => assert.deepStrictEqual(calls, [['Purple', null, null]]))
  })

  it('renames a folder', async () => {
    const calls = new Array<[number, string]>()
    const dispatcher = createMockDispatcher({
      renameRepositoryFolder: async (folderId, name) => {
        calls.push([folderId, name])
      },
    })
    const view = render(
      <RepositoryFolderNameDialog
        dispatcher={dispatcher}
        operation={{ kind: 'rename', folder: work }}
        folders={[work, purple]}
        onDismissed={() => {}}
      />
    )
    const input = view.container.querySelector('input')!
    assert.equal(input.value, 'Work')

    fireEvent.change(input, { target: { value: 'Job' } })
    fireEvent.click(findButton(view, 'Rename'))

    await waitFor(() => assert.deepStrictEqual(calls, [[1, 'Job']]))
  })
})

describe('ConfirmDeleteRepositoryFolderDialog', () => {
  it('explains where the contents go and deletes the folder', async () => {
    const deleted = new Array<number>()
    const dispatcher = createMockDispatcher({
      deleteRepositoryFolder: async folderId => {
        deleted.push(folderId)
      },
    })
    const view = render(
      <ConfirmDeleteRepositoryFolderDialog
        dispatcher={dispatcher}
        folder={purple}
        folders={[work, purple]}
        onDismissed={() => {}}
      />
    )

    assert.ok(screen.getByText(/will be moved to "Work"/))
    fireEvent.click(findButton(view, 'Delete'))

    await waitFor(() => assert.deepStrictEqual(deleted, [2]))
  })
})
