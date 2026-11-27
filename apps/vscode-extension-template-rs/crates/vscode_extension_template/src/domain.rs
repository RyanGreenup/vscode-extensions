//! Data types that the library returns. The lowest layer: it imports no other layer.

use serde::{Deserialize, Serialize};

/// The two inputs of an addition with the resulting total.
///
/// The type derives the serde traits, so a caller can write it in any format
/// that serde supports.
///
/// This is just an exemplar for Serde JSON.
///
/// # Examples
///
/// ```
/// let sum = vscode_extension_template::add(2, 3);
/// assert_eq!(serde_json::to_string(&sum).unwrap(), r#"{"left":2,"right":3,"total":5}"#);
/// ```
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Sum {
    /// First number.
    pub left: u64,
    /// Second number.
    pub right: u64,
    /// `left` plus `right`.
    pub total: u64,
}

/// One node of an editor layout tree. A node without `groups` is an editor group.
///
/// Sizes are relative weights among siblings, so any positive numbers work.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct LayoutNode {
    /// Weight of this node among its siblings.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub size: Option<f64>,
    /// Child nodes. Empty for an editor group.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub groups: Vec<LayoutNode>,
}

/// The root of an editor layout tree, in the JSON shape that VS Code's
/// `vscode.getEditorLayout` and `vscode.setEditorLayout` commands exchange.
///
/// # Examples
///
/// ```
/// use vscode_extension_template::EditorLayout;
///
/// let json = r#"{"orientation":0,"groups":[{"size":600.0},{"size":400.0}]}"#;
/// let layout: EditorLayout = serde_json::from_str(json).unwrap();
/// assert_eq!(layout.groups.len(), 2);
/// assert_eq!(serde_json::to_string(&layout).unwrap(), json);
/// ```
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct EditorLayout {
    /// 0 when the groups sit side by side, 1 when they are stacked.
    pub orientation: u8,
    /// The top-level nodes.
    pub groups: Vec<LayoutNode>,
}

/// What to resize, and how.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResizeRequest {
    /// The layout as it is now.
    pub layout: EditorLayout,
    /// Position of the editor group to resize, counting leaves depth first.
    pub leaf_index: usize,
    /// Share of its parent split (0 to 1) the group should take. `None` moves
    /// it on to the next preset share.
    pub ratio: Option<f64>,
    /// Number of animation frames to plan. Zero is treated as one.
    pub frames: u32,
}

/// The result of planning a resize.
///
/// Serializes with a `status` tag, so a caller in another language can tell
/// the two cases apart: `{"status":"no-split"}` or
/// `{"status":"planned","from":...,"to":...,"frames":[...]}`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum ResizeOutcome {
    /// The editor group has no sibling, so there is nothing to resize.
    NoSplit,
    /// The layouts to apply, one per animation frame.
    Planned(ResizePlan),
}

/// The layouts that take an editor group from one share of its split to another.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct ResizePlan {
    /// Share of the split that the group takes before the resize.
    pub from: f64,
    /// Share of the split that the group takes after the last frame.
    pub to: f64,
    /// One layout per animation frame. The last one is the final layout.
    pub frames: Vec<EditorLayout>,
}
