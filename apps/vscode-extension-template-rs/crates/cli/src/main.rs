//! Command line entry point for `vscode-extension-template`.
//!
//! This crate stays thin: it parses arguments, calls into the
//! `vscode_extension_template` library and prints the result.

mod args;

use std::io;

use anyhow::{Context, Result};
use clap::{CommandFactory, Parser};

use vscode_extension_template::{ResizeOutcome, ResizeRequest, add, plan_resize};

use crate::args::{Cli, Command, Format};

fn main() -> Result<()> {
    let cli = Cli::parse();
    let _ = (cli.git_dir, cli.verbose, cli.token);
    match cli.command {
        Command::Add { a, b } => {
            let sum = add(a, b);
            match cli.format {
                Format::Text => println!("{}", sum.total),
                Format::Json => println!("{}", serde_json::to_string(&sum)?),
            }
        }
        Command::ResizePlan {
            leaf_index,
            ratio,
            frames,
        } => {
            let layout = serde_json::from_reader(io::stdin().lock())
                .context("stdin must hold an editor layout as JSON")?;
            let outcome = plan_resize(&ResizeRequest {
                layout,
                leaf_index,
                ratio,
                frames,
            });
            match cli.format {
                Format::Text => println!("{}", describe(&outcome)),
                Format::Json => println!("{}", serde_json::to_string(&outcome)?),
            }
        }
        Command::Push { dir: _, quiet: _ } => todo!(),
        Command::Completions { shell } => {
            clap_complete::generate(
                shell,
                &mut Cli::command(),
                env!("CARGO_BIN_NAME"),
                &mut io::stdout(),
            );
        }
    }
    Ok(())
}

/// Summarizes a resize outcome for the text format.
fn describe(outcome: &ResizeOutcome) -> String {
    match outcome {
        ResizeOutcome::NoSplit => "no split to resize".to_owned(),
        ResizeOutcome::Planned(plan) => format!(
            "{:.3} -> {:.3} in {} frames",
            plan.from,
            plan.to,
            plan.frames.len()
        ),
    }
}
