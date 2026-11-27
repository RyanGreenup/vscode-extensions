# Change Log

All notable changes to the "ryans-extensions" extension pack are documented in
this file.

## [Unreleased]

- Initial release.
- Carry the full editor setup that used to live in home-manager's
  `vscodium.nix`: Open VSX extensions, settings, keybindings, the Neovim init
  file, and an Open in Neovide command.
- Move the keybindings into the `ryans-keybindings` workspace extension.
- Align the Neovim keys with LazyVim, and add a test that no mapping makes
  Neovim wait for a longer one.
- Hide the current-line highlight and use smart case in search, as in Neovim.
