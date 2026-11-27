//! Operations on the domain types. This layer may import `domain`, not the reverse.

mod layout;
mod resize;

use crate::domain::Sum;

pub use self::layout::{leaf_ratio, with_leaf_ratio};
pub use self::resize::plan_resize;

/// Adds `left` and `right` and returns the inputs with their total.
///
/// # Examples
///
/// ```
/// assert_eq!(vscode_extension_template::add(2, 2).total, 4);
/// ```
pub fn add(left: u64, right: u64) -> Sum {
    Sum {
        left,
        right,
        total: left + right,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn add_keeps_the_inputs_and_the_total() {
        let expected = Sum {
            left: 2,
            right: 3,
            total: 5,
        };
        assert_eq!(add(2, 3), expected);
    }
}
