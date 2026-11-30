#!/usr/bin/env python3
"""Open GitHub's fine-grained token form, pre-filled for one repository.

GitHub has no API that creates a fine-grained personal access token, so this
script builds the documented template URL and opens it in the browser. The
form arrives with the name, description, resource owner, expiry and
permissions already set.

The template URL cannot select repositories. On the page, choose
"Only select repositories", pick the repository, then press "Generate token".

Usage:
    scripts/github-token.py                    # repository of the current checkout
    scripts/github-token.py owner/repo         # any repository
    scripts/github-token.py --access read --days 30
    scripts/github-token.py -p pull_requests=write -p workflows=write
    scripts/github-token.py --print-only       # print the URL, do not open it
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
import webbrowser
from urllib.parse import urlencode

FORM_URL = "https://github.com/settings/personal-access-tokens/new"
MAX_NAME_LENGTH = 40
MAX_DESCRIPTION_LENGTH = 1024
LEVELS = ("read", "write", "admin")

# Matches https://github.com/owner/repo(.git), git@github.com:owner/repo(.git)
# and a bare owner/repo.
REPO_PATTERN = re.compile(
    r"^(?:(?:https?://|ssh://git@|git@)github\.com[:/])?"
    r"(?P<owner>[\w.-]+)/(?P<repo>[\w.-]+?)(?:\.git)?/?$"
)


def parse_repo(text: str) -> tuple[str, str]:
    """Return (owner, repo) from a GitHub URL or an owner/repo slug."""
    match = REPO_PATTERN.match(text.strip())
    if match is None:
        raise ValueError(f"not a GitHub repository: {text!r}")
    return match["owner"], match["repo"]


def origin_url() -> str:
    """Return the URL of the `origin` remote of the current checkout."""
    result = subprocess.run(
        ["git", "remote", "get-url", "origin"],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        raise ValueError(
            "no repository given and the current directory has no `origin` remote"
        )
    return result.stdout.strip()


def parse_permission(text: str) -> tuple[str, str]:
    """Return (name, level) from a `name=level` argument."""
    name, separator, level = text.partition("=")
    if not separator or not name or level not in LEVELS:
        raise argparse.ArgumentTypeError(
            f"expected NAME=LEVEL with LEVEL in {', '.join(LEVELS)}, got {text!r}"
        )
    return name, level


def parse_days(text: str) -> str:
    """Validate the expiry: 1 to 366 days, or `none`."""
    if text == "none":
        return text
    if not text.isdigit() or not 1 <= int(text) <= 366:
        raise argparse.ArgumentTypeError("expected 1 to 366, or none")
    return text


def build_url(
    owner: str,
    name: str,
    description: str,
    days: str,
    permissions: dict[str, str],
) -> str:
    """Build the pre-filled token form URL."""
    query = {
        "name": name[:MAX_NAME_LENGTH],
        "description": description[:MAX_DESCRIPTION_LENGTH],
        "target_name": owner,
        "expires_in": days,
        **permissions,
    }
    return f"{FORM_URL}?{urlencode(query)}"


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Open GitHub's fine-grained token form, pre-filled for one repository."
    )
    parser.add_argument(
        "repo",
        nargs="?",
        help="owner/repo or a GitHub URL (default: the `origin` remote)",
    )
    parser.add_argument(
        "--device",
        default="work-laptop",
        help="label for the machine that will hold the token (default: %(default)s)",
    )
    parser.add_argument("--name", help="token name (default: <device>-<repo>)")
    parser.add_argument(
        "--access",
        choices=("read", "write"),
        default="write",
        help="repository contents access: read to clone and pull, write to push "
        "(default: %(default)s)",
    )
    parser.add_argument(
        "--days",
        type=parse_days,
        default="90",
        help="days until the token expires, 1 to 366, or none (default: %(default)s)",
    )
    parser.add_argument(
        "-p",
        "--permission",
        type=parse_permission,
        action="append",
        default=[],
        metavar="NAME=LEVEL",
        help="extra permission, repeatable, for example pull_requests=write",
    )
    parser.add_argument(
        "--print-only",
        action="store_true",
        help="print the URL and do not open the browser",
    )
    return parser.parse_args(argv)


def main(argv: list[str]) -> int:
    args = parse_args(argv)
    try:
        owner, repo = parse_repo(args.repo or origin_url())
    except ValueError as error:
        print(f"error: {error}", file=sys.stderr)
        return 1

    # Metadata read is added by GitHub to every repository token.
    permissions = {"contents": args.access, **dict(args.permission)}
    name = args.name or f"{args.device}-{repo}"
    granted = ", ".join(f"{key}:{level}" for key, level in permissions.items())
    description = f"{args.device} access to {owner}/{repo} ({granted})"
    url = build_url(owner, name, description, args.days, permissions)

    print(url)
    print(file=sys.stderr)
    print("The form cannot be pre-filled with a repository. On the page:", file=sys.stderr)
    print('  1. Under "Repository access", choose "Only select repositories".', file=sys.stderr)
    print(f"  2. Select {owner}/{repo}.", file=sys.stderr)
    print('  3. Check the permissions, then press "Generate token".', file=sys.stderr)
    print("  4. Copy the token now. GitHub shows it only once.", file=sys.stderr)

    if not args.print_only and not webbrowser.open(url):
        print("Could not open a browser. Open the URL above by hand.", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
