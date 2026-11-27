//! Planning the animation frames of a resize.

use crate::domain::{ResizeOutcome, ResizePlan, ResizeRequest};

use super::layout::{leaf_ratio, with_leaf_ratio};

/// Shares of the parent split that a resize without a ratio cycles through.
const PRESETS: [f64; 3] = [0.5, 0.7, 0.3];
/// The smallest share a group may be resized to.
const MIN_RATIO: f64 = 0.1;
/// The largest share a group may be resized to.
const MAX_RATIO: f64 = 0.9;

/// Eases a progress value (0 to 1): a slow start, a fast middle, a slow end.
fn ease_in_out_cubic(progress: f64) -> f64 {
    if progress < 0.5 {
        4.0 * progress.powi(3)
    } else {
        1.0 - (-2.0 * progress + 2.0).powi(3) / 2.0
    }
}

/// Picks the preset that follows the one closest to `current`.
fn next_preset(current: f64) -> f64 {
    let nearest = PRESETS
        .iter()
        .enumerate()
        .min_by(|(_, left), (_, right)| {
            (*left - current).abs().total_cmp(&(*right - current).abs())
        })
        .map_or(0, |(index, _)| index);
    PRESETS[(nearest + 1) % PRESETS.len()]
}

/// Plans the layouts that animate one editor group to a new share of its split.
///
/// The frames are eased, and the last one is the final layout. A request
/// without a ratio moves the group on to the next preset share (50%, 70%, 30%).
/// The target share is kept between 10% and 90%.
///
/// # Examples
///
/// ```
/// use vscode_extension_template::{ResizeOutcome, ResizeRequest, leaf_ratio, plan_resize};
///
/// let request: ResizeRequest = serde_json::from_str(
///     r#"{
///         "layout": {"orientation": 0, "groups": [{"size": 500}, {"size": 500}]},
///         "leafIndex": 0,
///         "ratio": 0.75,
///         "frames": 4
///     }"#,
/// )
/// .unwrap();
///
/// let ResizeOutcome::Planned(plan) = plan_resize(&request) else {
///     panic!("the layout has a split");
/// };
/// assert_eq!(plan.frames.len(), 4);
/// assert_eq!(leaf_ratio(&plan.frames[3], 0), Some(0.75));
/// ```
pub fn plan_resize(request: &ResizeRequest) -> ResizeOutcome {
    let Some(from) = leaf_ratio(&request.layout, request.leaf_index) else {
        return ResizeOutcome::NoSplit;
    };
    let to = request
        .ratio
        .unwrap_or_else(|| next_preset(from))
        .clamp(MIN_RATIO, MAX_RATIO);
    let count = request.frames.max(1);
    let frames = (1..=count)
        .map(|frame| {
            let progress = f64::from(frame) / f64::from(count);
            let ratio = from + (to - from) * ease_in_out_cubic(progress);
            with_leaf_ratio(&request.layout, request.leaf_index, ratio)
        })
        .collect();
    ResizeOutcome::Planned(ResizePlan { from, to, frames })
}

#[cfg(test)]
mod tests {
    use crate::domain::{EditorLayout, LayoutNode};

    use super::*;

    /// Tolerance for comparing shares that went through floating point maths.
    const EPSILON: f64 = 1e-9;

    fn request(sizes: &[f64], ratio: Option<f64>, frames: u32) -> ResizeRequest {
        ResizeRequest {
            layout: EditorLayout {
                orientation: 0,
                groups: sizes
                    .iter()
                    .map(|&size| LayoutNode {
                        size: Some(size),
                        groups: Vec::new(),
                    })
                    .collect(),
            },
            leaf_index: 0,
            ratio,
            frames,
        }
    }

    fn planned(request: &ResizeRequest) -> ResizePlan {
        match plan_resize(request) {
            ResizeOutcome::Planned(plan) => plan,
            ResizeOutcome::NoSplit => panic!("expected a plan"),
        }
    }

    fn shares(plan: &ResizePlan) -> Vec<f64> {
        plan.frames
            .iter()
            .filter_map(|frame| leaf_ratio(frame, 0))
            .collect()
    }

    fn assert_close(actual: f64, expected: f64) {
        assert!(
            (actual - expected).abs() < EPSILON,
            "{actual} is not {expected}"
        );
    }

    #[test]
    fn plans_rising_frames_that_end_on_the_target() {
        let plan = planned(&request(&[500.0, 500.0], Some(0.7), 8));
        let shares = shares(&plan);
        assert_eq!(shares.len(), 8);
        assert!(shares.is_sorted());
        assert_close(plan.from, 0.5);
        assert_close(shares[7], 0.7);
    }

    #[test]
    fn cycles_through_the_presets_without_a_ratio() {
        assert_close(planned(&request(&[500.0, 500.0], None, 1)).to, 0.7);
        assert_close(planned(&request(&[700.0, 300.0], None, 1)).to, 0.3);
        assert_close(planned(&request(&[300.0, 700.0], None, 1)).to, 0.5);
    }

    #[test]
    fn clamps_the_target_share() {
        assert_close(planned(&request(&[500.0, 500.0], Some(5.0), 1)).to, 0.9);
        assert_close(planned(&request(&[500.0, 500.0], Some(-1.0), 1)).to, 0.1);
    }

    #[test]
    fn treats_zero_frames_as_one() {
        assert_eq!(
            planned(&request(&[500.0, 500.0], Some(0.7), 0))
                .frames
                .len(),
            1
        );
    }

    #[test]
    fn reports_a_layout_without_a_split() {
        assert_eq!(
            plan_resize(&request(&[1000.0], None, 4)),
            ResizeOutcome::NoSplit
        );
    }

    #[test]
    fn the_outcome_serializes_with_a_status_tag() {
        let no_split = serde_json::to_string(&ResizeOutcome::NoSplit).unwrap();
        assert_eq!(no_split, r#"{"status":"no-split"}"#);
        let plan =
            serde_json::to_string(&plan_resize(&request(&[1.0, 1.0], Some(0.5), 1))).unwrap();
        assert!(
            plan.starts_with(r#"{"status":"planned","from":0.5,"to":0.5,"frames":["#),
            "{plan}"
        );
    }
}
