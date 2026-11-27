import { IRepositoryFolder } from '../models/repository-folder'
import {
  Repository,
  isRepositoryWithGitHubRepository,
} from '../models/repository'
import { caseInsensitiveCompare, caseInsensitiveEquals } from './compare'

/** A folder positioned in the depth-first repository folder tree. */
export interface IFlattenedRepositoryFolder {
  /** The folder at this position in the tree. */
  readonly folder: IRepositoryFolder

  /** The nesting depth of the folder, 0 for top-level folders. */
  readonly depth: number

  /** Folder names from the top-level folder down to and including this one. */
  readonly path: ReadonlyArray<string>

  /** The ancestors of this folder, top-level folder first. */
  readonly ancestors: ReadonlyArray<IRepositoryFolder>
}

/**
 * Flatten folders into depth-first order with siblings sorted by name.
 *
 * Folders whose parent no longer exists are treated as top-level folders.
 */
export function flattenRepositoryFolders(
  folders: ReadonlyArray<IRepositoryFolder>
): ReadonlyArray<IFlattenedRepositoryFolder> {
  const ids = new Set(folders.map(f => f.id))
  const childrenByParent = new Map<number | null, Array<IRepositoryFolder>>()

  for (const folder of folders) {
    const parentId =
      folder.parentId !== null && ids.has(folder.parentId)
        ? folder.parentId
        : null
    const children = childrenByParent.get(parentId) ?? []
    children.push(folder)
    childrenByParent.set(parentId, children)
  }

  const result = new Array<IFlattenedRepositoryFolder>()
  const visited = new Set<number>()

  const visit = (
    parentId: number | null,
    ancestors: ReadonlyArray<IRepositoryFolder>
  ) => {
    const children = [...(childrenByParent.get(parentId) ?? [])].sort((x, y) =>
      caseInsensitiveCompare(x.name, y.name)
    )

    for (const folder of children) {
      // Emit each folder at most once. Folders whose parents form a cycle in
      // corrupted data are unreachable from the top level and are omitted.
      if (visited.has(folder.id)) {
        continue
      }
      visited.add(folder.id)

      result.push({
        folder,
        depth: ancestors.length,
        path: [...ancestors.map(a => a.name), folder.name],
        ancestors,
      })
      visit(folder.id, [...ancestors, folder])
    }
  }

  visit(null, [])
  return result
}

/**
 * Get a user-readable error for a proposed folder name, or null if it's valid.
 *
 * @param siblings The other folders that would share the folder's parent.
 */
export function getRepositoryFolderNameError(
  name: string,
  siblings: ReadonlyArray<IRepositoryFolder>
): string | null {
  const trimmed = name.trim()

  if (trimmed.length === 0) {
    return 'Folder name cannot be empty.'
  }

  if (siblings.some(f => caseInsensitiveEquals(f.name, trimmed))) {
    return `A folder named "${trimmed}" already exists here.`
  }

  return null
}

/** Whether the repository can be organized into repository folders. */
export function canMoveRepositoryToFolder(repository: Repository): boolean {
  return !isRepositoryWithGitHubRepository(repository)
}
