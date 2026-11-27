import { Repository } from './repository'

/**
 * A user-defined folder used to organize repositories that aren't hosted on
 * GitHub in the repository list.
 */
export interface IRepositoryFolder {
  /** The database id of the folder. */
  readonly id: number

  /** The display name of the folder. */
  readonly name: string

  /** The id of the parent folder, or null for a top-level folder. */
  readonly parentId: number | null

  /** Whether the folder is collapsed in the repository list. */
  readonly isCollapsed: boolean
}

/** The change a repository folder name dialog makes when submitted. */
export type RepositoryFolderNameOperation =
  | {
      readonly kind: 'create'
      /** The parent folder id, or null for a top-level folder. */
      readonly parentId: number | null
      /** A repository to move into the new folder, if any. */
      readonly repository: Repository | null
    }
  | {
      readonly kind: 'rename'
      /** The folder to rename. */
      readonly folder: IRepositoryFolder
    }
