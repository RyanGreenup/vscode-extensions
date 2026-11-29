import type { VaultFolder, VaultNode, VaultNote } from "./types";

/* Async data source contract (SPEC A.0.1). The primitive owns navigation
 * and UI state only; the consumer owns the data. Mutations are optional:
 * omitting one disables the feature and its keybindings (feature
 * detection, no runtime errors). */
export interface RangerDataSource {
  /* null parentId means root. */
  getChildren: (parentId: string | null) => Promise<VaultNode[]>;
  /* Ancestor chain for reveal; root-first, excludes the node itself. */
  getPathTo: (id: string) => Promise<VaultNode[]>;
  createNote?: (parentId: string | null, name: string) => Promise<VaultNote>;
  createFolder?: (
    parentId: string | null,
    name: string,
  ) => Promise<VaultFolder>;
  rename?: (id: string, name: string) => Promise<void>;
  remove?: (ids: string[]) => Promise<void>;
  move?: (ids: string[], targetFolderId: string | null) => Promise<void>;
}
