// Pure functions over the editor layout tree. No state and no editor API.

interface RescaleInput {
  index: number;
  ratio: number;
  siblings: readonly LayoutNode[];
}

interface ResizeAtInput {
  path: readonly number[];
  ratio: number;
  siblings: readonly LayoutNode[];
}

const MIN_SIBLINGS_TO_RESIZE = 2;
// VS Code does not take a size of 0 as "as small as possible": a layout with
// one jumps to other sizes. Keeping every sibling a little above 0 lets VS
// Code's minimum group size do the limiting instead.
const MAX_FOCUS_RATIO = 0.99;

const childrenOf = (node: LayoutNode): readonly LayoutNode[] =>
  node.groups ?? [];

const countLeaves = (node: LayoutNode): number => {
  const children = childrenOf(node);

  return children.length === 0
    ? 1
    : children.reduce((sum, child) => sum + countLeaves(child), 0);
};

const totalSize = (nodes: readonly LayoutNode[]): number =>
  nodes.reduce((sum, node) => sum + (node.size ?? 0), 0);

/**
 * Find the child indices that lead from a list of siblings down to the nth
 * leaf. Leaves are counted depth first, which is the order VS Code lists its
 * editor groups in.
 */
const findLeafPath = (
  siblings: readonly LayoutNode[],
  leafIndex: number,
): readonly number[] | undefined => {
  const leafCounts = siblings.map((node) => countLeaves(node));
  const offsets = leafCounts.map((_count, index) =>
    leafCounts.slice(0, index).reduce((sum, count) => sum + count, 0),
  );
  const index = siblings.findIndex(
    (_node, position) =>
      leafIndex >= (offsets[position] ?? 0) &&
      leafIndex < (offsets[position] ?? 0) + (leafCounts[position] ?? 0),
  );
  const child = siblings[index];
  if (child === undefined) {
    return undefined;
  }
  const children = childrenOf(child);
  if (children.length === 0) {
    return [index];
  }
  const rest = findLeafPath(children, leafIndex - (offsets[index] ?? 0));

  return rest === undefined ? undefined : [index, ...rest];
};

const siblingsAt = (
  siblings: readonly LayoutNode[],
  path: readonly number[],
): readonly LayoutNode[] => {
  const [head, ...rest] = path;
  const child = head === undefined ? undefined : siblings[head];

  return rest.length === 0 || child === undefined
    ? siblings
    : siblingsAt(childrenOf(child), rest);
};

const withSize = (node: LayoutNode, size: number): LayoutNode => ({
  ...node,
  size,
});

const withGroups = (
  node: LayoutNode,
  groups: readonly LayoutNode[],
): LayoutNode => ({ ...node, groups });

const rescale = (input: RescaleInput): readonly LayoutNode[] => {
  const { index, ratio, siblings } = input;
  const sum = totalSize(siblings) || 1;
  const others = sum - (siblings[index]?.size ?? 0);
  const remainder = sum * (1 - ratio);

  return siblings.map((node, position) => {
    if (position === index) {
      return withSize(node, sum * ratio);
    }

    return withSize(
      node,
      others > 0
        ? ((node.size ?? 0) / others) * remainder
        : remainder / (siblings.length - 1),
    );
  });
};

const resizeAt = (input: ResizeAtInput): readonly LayoutNode[] => {
  const { path, ratio, siblings } = input;
  const [head, ...rest] = path;
  if (head === undefined) {
    return siblings;
  }
  if (rest.length === 0) {
    return siblings.length < MIN_SIBLINGS_TO_RESIZE
      ? siblings
      : rescale({ index: head, ratio, siblings });
  }

  return siblings.map((node, position) =>
    position === head
      ? withGroups(
          node,
          resizeAt({ path: rest, ratio, siblings: childrenOf(node) }),
        )
      : node,
  );
};

const focusAt = (input: ResizeAtInput): readonly LayoutNode[] => {
  const { path, ratio, siblings } = input;
  const [head, ...rest] = path;
  if (head === undefined) {
    return siblings;
  }
  const scaled =
    siblings.length < MIN_SIBLINGS_TO_RESIZE
      ? siblings
      : rescale({ index: head, ratio, siblings });

  return scaled.map((node, position) =>
    position === head && rest.length > 0
      ? withGroups(
          node,
          focusAt({ path: rest, ratio, siblings: childrenOf(node) }),
        )
      : node,
  );
};

const sameShape = (
  left: readonly LayoutNode[],
  right: readonly LayoutNode[],
): boolean =>
  left.length === right.length &&
  left.every((node, index) => {
    const other = right[index];
    return (
      other !== undefined && sameShape(childrenOf(node), childrenOf(other))
    );
  });

const blend = (
  from: readonly LayoutNode[],
  to: readonly LayoutNode[],
  progress: number,
): readonly LayoutNode[] =>
  to.map((node, index) => {
    const start = from[index] ?? node;
    const size =
      (start.size ?? 0) + ((node.size ?? 0) - (start.size ?? 0)) * progress;
    const children = childrenOf(node);

    return children.length === 0
      ? withSize(node, size)
      : withGroups(
          withSize(node, size),
          blend(childrenOf(start), children, progress),
        );
  });

/**
 * One node of the tree that VS Code's `vscode.getEditorLayout` and
 * `vscode.setEditorLayout` commands exchange. A node without `groups` is an
 * editor group. Sizes are relative weights among siblings: reading a layout
 * yields pixels, and writing one accepts any positive numbers.
 */
export interface LayoutNode {
  groups?: readonly LayoutNode[];
  size?: number;
}

/** The root of an editor layout tree. */
export interface EditorLayout extends LayoutNode {
  groups: readonly LayoutNode[];
  /** 0 when the groups sit side by side, 1 when they are stacked. */
  orientation: 0 | 1;
}

export interface LeafRatioInput {
  layout: EditorLayout;
  /** Position of the editor group, counting leaves depth first. */
  leafIndex: number;
}

export interface WithLeafRatioInput extends LeafRatioInput {
  /** Share of its parent split (0 to 1) that the editor group should take. */
  ratio: number;
}

/**
 * Measure the share that an editor group takes of its parent split.
 *
 * @param input - The layout, and which editor group to measure.
 * @returns The share, from 0 to 1, or undefined when the group has no sibling
 * and so there is nothing to resize.
 */
export const leafRatio = (input: LeafRatioInput): number | undefined => {
  const path = findLeafPath(input.layout.groups, input.leafIndex);
  const index = path?.at(-1);
  if (path === undefined || index === undefined) {
    return undefined;
  }
  const siblings = siblingsAt(input.layout.groups, path);
  const sum = totalSize(siblings);

  return siblings.length < MIN_SIBLINGS_TO_RESIZE || sum <= 0
    ? undefined
    : (siblings[index]?.size ?? 0) / sum;
};

/**
 * Build a copy of a layout in which one editor group takes the given share of
 * its parent split. Its siblings keep their proportions relative to each
 * other, and the input layout is left untouched.
 *
 * @param input - The layout, which editor group to resize, and its new share.
 * @returns The resized layout.
 */
export const withLeafRatio = (input: WithLeafRatioInput): EditorLayout => {
  const { layout, leafIndex, ratio } = input;
  const path = findLeafPath(layout.groups, leafIndex);

  return path === undefined
    ? layout
    : { ...layout, groups: resizeAt({ path, ratio, siblings: layout.groups }) };
};

export interface LerpLayoutInput {
  from: EditorLayout;
  /** How far along to go, from 0 (from) to 1 (to). */
  progress: number;
  to: EditorLayout;
}

/**
 * Build a copy of a layout in which one editor group takes the given share of
 * every split on its way to the root, so it fills that much of the editor
 * area. The ratio is capped at 0.99, because VS Code mishandles a size of 0;
 * at that ratio the other groups shrink to the smallest size VS Code allows.
 *
 * @param input - The layout, which editor group to grow, and its share.
 * @returns The focused layout. The input layout is left untouched.
 */
export const focusLeaf = (input: WithLeafRatioInput): EditorLayout => {
  const { layout, leafIndex } = input;
  const ratio = Math.min(input.ratio, MAX_FOCUS_RATIO);
  const path = findLeafPath(layout.groups, leafIndex);

  return path === undefined
    ? layout
    : { ...layout, groups: focusAt({ path, ratio, siblings: layout.groups }) };
};

/**
 * Check that two layouts have the same tree of groups, so that one can be
 * animated into the other.
 *
 * @param left - One layout.
 * @param right - The other layout.
 * @returns Whether orientation and nesting match; sizes may differ.
 */
export const sameLayoutShape = (
  left: EditorLayout,
  right: EditorLayout,
): boolean =>
  left.orientation === right.orientation &&
  sameShape(left.groups, right.groups);

/**
 * Interpolate every size between two layouts of the same shape.
 *
 * @param input - The two layouts and the progress between them.
 * @returns The layout at that progress, or `to` when the shapes differ.
 */
export const lerpLayout = (input: LerpLayoutInput): EditorLayout => {
  const { from, progress, to } = input;

  return sameLayoutShape(from, to)
    ? { ...to, groups: blend(from.groups, to.groups, progress) }
    : to;
};
