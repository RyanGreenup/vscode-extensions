//! End-to-end tests that run the compiled `vscode-extension-template` binary.

use std::io::Write;
use std::process::{Command, Output, Stdio};

use vscode_extension_template::{ResizeOutcome, Sum, add, leaf_ratio};

/// Name of the binary under test.
const NAME: &str = "vscode-extension-template";

/// Path to the binary, which cargo builds before integration tests run.
const BIN: &str = env!("CARGO_BIN_EXE_vscode-extension-template");

fn cli(arguments: &[&str]) -> Output {
    Command::new(BIN).args(arguments).output().unwrap()
}

/// Runs the binary with `input` on its stdin.
fn cli_with_stdin(arguments: &[&str], input: &str) -> Output {
    let mut child = Command::new(BIN)
        .args(arguments)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    child
        .stdin
        .take()
        .unwrap()
        .write_all(input.as_bytes())
        .unwrap();
    child.wait_with_output().unwrap()
}

fn stdout(output: &Output) -> String {
    String::from_utf8(output.stdout.clone()).unwrap()
}

fn stderr(output: &Output) -> String {
    String::from_utf8(output.stderr.clone()).unwrap()
}

#[test]
fn add_prints_the_sum() {
    let output = cli(&["add", "2", "3"]);
    assert!(output.status.success(), "{}", stderr(&output));
    assert_eq!(stdout(&output), "5\n");
}

#[test]
fn add_prints_the_sum_as_json() {
    let output = cli(&["add", "2", "3", "--format", "json"]);
    assert!(output.status.success(), "{}", stderr(&output));
    let sum: Sum = serde_json::from_str(&stdout(&output)).unwrap();
    assert_eq!(sum, add(2, 3));
}

#[test]
fn add_rejects_a_non_number() {
    let output = cli(&["add", "2", "three"]);
    assert_eq!(output.status.code(), Some(2));
    assert!(stderr(&output).contains("invalid value 'three'"));
}

#[test]
fn no_arguments_prints_help_and_fails() {
    let output = cli(&[]);
    assert_eq!(output.status.code(), Some(2));
    assert!(stderr(&output).contains(&format!("Usage: {NAME}")));
}

#[test]
fn completions_name_the_binary() {
    let output = cli(&["completions", "bash"]);
    assert!(output.status.success(), "{}", stderr(&output));
    assert!(stdout(&output).contains(NAME));
}

/// Two editor groups of equal width, as VS Code reports them.
const TWO_GROUPS: &str = r#"{"orientation":0,"groups":[{"size":500},{"size":500}]}"#;

#[test]
fn resize_plan_prints_the_frames_as_json() {
    let arguments = [
        "resize-plan",
        "--leaf-index",
        "0",
        "--ratio",
        "0.75",
        "--frames",
        "4",
        "--format",
        "json",
    ];
    let output = cli_with_stdin(&arguments, TWO_GROUPS);
    assert!(output.status.success(), "{}", stderr(&output));
    let ResizeOutcome::Planned(plan) = serde_json::from_str(&stdout(&output)).unwrap() else {
        panic!("expected a plan: {}", stdout(&output));
    };
    assert_eq!(plan.frames.len(), 4);
    assert_eq!(leaf_ratio(&plan.frames[3], 0), Some(0.75));
}

#[test]
fn resize_plan_summarizes_the_plan_as_text() {
    let output = cli_with_stdin(&["resize-plan", "--leaf-index", "0"], TWO_GROUPS);
    assert!(output.status.success(), "{}", stderr(&output));
    assert_eq!(stdout(&output), "0.500 -> 0.700 in 12 frames\n");
}

#[test]
fn resize_plan_reports_a_layout_without_a_split() {
    let single = r#"{"orientation":0,"groups":[{"size":1000}]}"#;
    let output = cli_with_stdin(
        &["resize-plan", "--leaf-index", "0", "--format", "json"],
        single,
    );
    assert!(output.status.success(), "{}", stderr(&output));
    assert_eq!(stdout(&output), "{\"status\":\"no-split\"}\n");
}

#[test]
fn resize_plan_rejects_input_that_is_not_a_layout() {
    let output = cli_with_stdin(&["resize-plan", "--leaf-index", "0"], "not json");
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr(&output).contains("stdin must hold an editor layout as JSON"));
}
