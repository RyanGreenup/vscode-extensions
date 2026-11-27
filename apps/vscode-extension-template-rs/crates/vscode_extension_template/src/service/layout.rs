//! Measuring and resizing one editor group inside a layout tree.

use crate::domain::{EditorLayout, LayoutNode};

/// A split needs at least this many nodes before one of them can be resized.
const MIN_SIBLINGS_TO_RESIZE: usize = 2;

fn count_leaves(node: &LayoutNode) -> usize {
    if node.groups.is_empty() {
        1
    } else {
        node.groups.iter().map(count_leaves).sum()
    }
}

fn total_size(nodes: &[LayoutNode]) -> f64 {
    nodes.iter().filter_map(|node| node.size).sum()
}

/// Finds the child indices that lead from `siblings` down to the nth leaf.
///
/// Leaves are counted depth first, which is the order VS Code lists its
/// editor groups in.
fn find_leaf_path(siblings: &[LayoutNode], leaf_index: usize) -> Option<Vec<usize>> {
    let mut offset = 0;
    for (index, child) in siblings.iter().enumerate() {
        let leaves = count_leaves(child);
        if leaf_index < offset + leaves {
            let mut path = vec![index];
            if !child.groups.is_empty() {
                path.extend(find_leaf_path(&child.groups, leaf_index - offset)?);
            }
            return Some(path);
        }
        offset += leaves;
    }
    None
}

/// Splits a leaf path into the path of its parent and its index in that parent.
fn split_path(path: &[usize]) -> Option<(&[usize], usize)> {
    let (&index, parents) = path.split_last()?;
    Some((parents, index))
}

fn siblings_at<'a>(siblings: &'a [LayoutNode], parents: &[usize]) -> &'a [LayoutNode] {
    parents
        .iter()
        .fold(siblings, |nodes, &index| nodes[index].groups.as_slice())
}

fn siblings_at_mut<'a>(
    siblings: &'a mut Vec<LayoutNode>,
    parents: &[usize],
) -> &'a mut Vec<LayoutNode> {
    parents
        .iter()
        .fold(siblings, |nodes, &index| &mut nodes[index].groups)
}

/// Gives the node at `index` the share `ratio` of the total size. The other
/// nodes keep their proportions relative to each other.
fn rescale(siblings: &mut [LayoutNode], index: usize, ratio: f64) {
    let total = total_size(siblings);
    let sum = if total > 0.0 { total } else { 1.0 };
    let others = sum - siblings[index].size.unwrap_or(0.0);
    let remainder = sum * (1.0 - ratio);
    let even_share = remainder / f64::from(u32::try_from(siblings.len() - 1).unwrap_or(u32::MAX));
    for (position, node) in siblings.iter_mut().enumerate() {
        node.size = Some(if position == index {
            sum * ratio
        } else if others > 0.0 {
            node.size.unwrap_or(0.0) / others * remainder
        } else {
            even_share
        });
    }
}

/// Measures the share that an editor group takes of its parent split.
///
/// `leaf_index` counts editor groups depth first. Returns `None` when the
/// group does not exist or has no sibling, so there is nothing to resize.
///
/// # Examples
///
/// ```
/// use vscode_extension_template::{EditorLayout, leaf_ratio};
///
/// let layout: EditorLayout =
///     serde_json::from_str(r#"{"orientation":0,"groups":[{"size":600},{"size":400}]}"#).unwrap();
/// assert_eq!(leaf_ratio(&layout, 0), Some(0.6));
/// assert_eq!(leaf_ratio(&layout, 5), None);
/// ```
pub fn leaf_ratio(layout: &EditorLayout, leaf_index: usize) -> Option<f64> {
    let path = find_leaf_path(&layout.groups, leaf_index)?;
    let (parents, index) = split_path(&path)?;
    let siblings = siblings_at(&layout.groups, parents);
    let sum = total_size(siblings);
    if siblings.len() < MIN_SIBLINGS_TO_RESIZE || sum <= 0.0 {
        return None;
    }
    Some(siblings[index].size.unwrap_or(0.0) / sum)
}

/// Returns a copy of `layout` in which one editor group takes the share
/// `ratio` (0 to 1) of its parent split.
///
/// The siblings of the group keep their proportions relative to each other.
/// The layout comes back unchanged when the group does not exist or has no
/// sibling.
///
/// # Examples
///
/// ```
/// use vscode_extension_template::{EditorLayout, leaf_ratio, with_leaf_ratio};
///
/// let layout: EditorLayout =
///     serde_json::from_str(r#"{"orientation":0,"groups":[{"size":600},{"size":400}]}"#).unwrap();
/// let resized = with_leaf_ratio(&layout, 0, 0.25);
/// assert_eq!(leaf_ratio(&resized, 0), Some(0.25));
/// ```
pub fn with_leaf_ratio(layout: &EditorLayout, leaf_index: usize, ratio: f64) -> EditorLayout {
    let mut resized = layout.clone();
    let Some(path) = find_leaf_path(&resized.groups, leaf_index) else {
        return resized;
    };
    let Some((parents, index)) = split_path(&path) else {
        return resized;
    };
    let siblings = siblings_at_mut(&mut resized.groups, parents);
    if siblings.len() >= MIN_SIBLINGS_TO_RESIZE {
        rescale(siblings, index, ratio);
    }
    resized
}

#[cfg(test)]
mod tests {
    use super::*;

    fn leaf(size: f64) -> LayoutNode {
        LayoutNode {
            size: Some(size),
            groups: Vec::new(),
        }
    }

    fn sizes(nodes: &[LayoutNode]) -> Vec<Option<f64>> {
        nodes.iter().map(|node| node.size).collect()
    }

    /// A 600 wide group next to a 400 wide column of two groups, 100 and 300 high.
    fn nested() -> EditorLayout {
        EditorLayout {
            orientation: 0,
            groups: vec![
                leaf(600.0),
                LayoutNode {
                    size: Some(400.0),
                    groups: vec![leaf(100.0), leaf(300.0)],
                },
            ],
        }
    }

    #[test]
    fn leaf_ratio_reads_the_share_within_the_parent_split() {
        assert_eq!(leaf_ratio(&nested(), 0), Some(0.6));
        assert_eq!(leaf_ratio(&nested(), 2), Some(0.75));
    }

    #[test]
    fn leaf_ratio_is_none_without_a_sibling_or_without_the_group() {
        let single = EditorLayout {
            orientation: 0,
            groups: vec![leaf(1.0)],
        };
        assert_eq!(leaf_ratio(&single, 0), None);
        assert_eq!(leaf_ratio(&nested(), 9), None);
    }

    #[test]
    fn with_leaf_ratio_resizes_a_nested_group_and_keeps_its_parent() {
        let resized = with_leaf_ratio(&nested(), 1, 0.5);
        assert_eq!(sizes(&resized.groups), [Some(600.0), Some(400.0)]);
        assert_eq!(sizes(&resized.groups[1].groups), [Some(200.0), Some(200.0)]);
    }

    #[test]
    fn with_leaf_ratio_keeps_the_proportions_of_the_other_siblings() {
        let layout = EditorLayout {
            orientation: 0,
            groups: vec![leaf(200.0), leaf(600.0), leaf(200.0)],
        };
        let resized = with_leaf_ratio(&layout, 0, 0.6);
        assert_eq!(
            sizes(&resized.groups),
            [Some(600.0), Some(300.0), Some(100.0)]
        );
    }

    #[test]
    fn with_leaf_ratio_shares_the_remainder_when_siblings_have_no_size() {
        let layout = EditorLayout {
            orientation: 0,
            groups: vec![leaf(100.0), LayoutNode::default(), LayoutNode::default()],
        };
        let resized = with_leaf_ratio(&layout, 0, 0.5);
        assert_eq!(sizes(&resized.groups), [Some(50.0), Some(25.0), Some(25.0)]);
    }

    #[test]
    fn with_leaf_ratio_returns_the_layout_when_there_is_nothing_to_resize() {
        assert_eq!(with_leaf_ratio(&nested(), 9, 0.5), nested());
    }
}
