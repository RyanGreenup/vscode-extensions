-- Only ever loaded by the vscode-neovim extension.
--
-- The keys mirror LazyVim (https://www.lazyvim.org/keymaps) and my own
-- ~/.config/nvim keymaps, mapped to the matching VS Code commands, so the same
-- muscle memory works in both editors. No mapping may be the start of a longer
-- one, or Neovim waits `timeoutlen` before running it; tests/keymaps.test.ts
-- enforces this.
vim.g.mapleader = " "
vim.g.maplocalleader = ","

vim.opt.clipboard = "unnamedplus"
vim.opt.ignorecase = true
vim.opt.smartcase = true
vim.opt.incsearch = true
vim.opt.hlsearch = true
vim.opt.timeoutlen = 400
vim.opt.undofile = true

-- Returns a function that runs a VS Code command, with optional arguments.
local function vsc(cmd, args)
  return function()
    require("vscode").action(cmd, { args = args })
  end
end

local map = vim.keymap.set
local opts = { silent = true }

-- Find
map("n", "<leader><space>", vsc("workbench.action.quickOpen"), opts)
map("n", "<leader>,", vsc("workbench.action.showAllEditorsByMostRecentlyUsed"), opts)
map("n", "<leader>e", vsc("workbench.view.explorer"), opts)
map("n", "<leader>-", vsc("ranger.toggle"), opts)
map("n", "<leader>ff", vsc("workbench.action.quickOpen"), opts)
map("n", "<leader>fg", vsc("workbench.action.findInFiles"), opts)
map("n", "<leader>fr", vsc("workbench.action.openRecent"), opts)
map("n", "<leader>fn", vsc("workbench.action.files.newUntitledFile"), opts)
map("n", "<leader>fc", vsc("workbench.action.openSettingsJson"), opts)
map("n", "<leader>fs", vsc("workbench.action.files.save"), opts)
map("n", "<leader>p", vsc("workbench.action.showCommands"), opts)

-- Search
map("n", "<leader>/", vsc("workbench.action.findInFiles"), opts)
map("n", "<leader>sg", vsc("workbench.action.findInFiles"), opts)
map("n", "<leader>sw", function()
  require("vscode").action("workbench.action.findInFiles", {
    args = { query = vim.fn.expand("<cword>") },
  })
end, opts)
map("n", "<leader>sr", vsc("workbench.action.replaceInFiles"), opts)
map("n", "<leader>sb", vsc("actions.find"), opts)
map("n", "<leader>ss", vsc("workbench.action.gotoSymbol"), opts)
map("n", "<leader>sS", vsc("workbench.action.showAllSymbols"), opts)
map("n", "<leader>sk", vsc("workbench.action.openGlobalKeybindings"), opts)
map("n", "<leader>sC", vsc("workbench.action.showCommands"), opts)
map("n", "<leader>sd", vsc("workbench.actions.view.problems"), opts)
map("n", "<leader>xx", vsc("workbench.actions.view.problems"), opts)
map("n", "<Esc>", "<cmd>nohlsearch<CR>", opts)

-- Buffers (VS Code editors)
map("n", "H", vsc("workbench.action.previousEditor"), opts)
map("n", "L", vsc("workbench.action.nextEditor"), opts)
map("n", "<leader>bb", vsc("workbench.action.openPreviousRecentlyUsedEditor"), opts)
map("n", "<leader>`", vsc("workbench.action.openPreviousRecentlyUsedEditor"), opts)
map("n", "<leader>bd", vsc("workbench.action.closeActiveEditor"), opts)
map("n", "<leader>bo", vsc("workbench.action.closeOtherEditors"), opts)
map("n", "<leader>bl", vsc("workbench.action.closeEditorsToTheLeft"), opts)
map("n", "<leader>br", vsc("workbench.action.closeEditorsToTheRight"), opts)
map("n", "<leader>bp", vsc("workbench.action.pinEditor"), opts)

-- Windows (VS Code editor groups). v puts the new editor beside, s below, as
-- Vim's <C-w>v and <C-w>s do.
map("n", "<C-h>", vsc("workbench.action.navigateLeft"), opts)
map("n", "<C-j>", vsc("workbench.action.navigateDown"), opts)
map("n", "<C-k>", vsc("workbench.action.navigateUp"), opts)
map("n", "<C-l>", vsc("workbench.action.navigateRight"), opts)
map("n", "<leader>wv", vsc("workbench.action.splitEditorRight"), opts)
map("n", "<leader>ws", vsc("workbench.action.splitEditorDown"), opts)
map("n", "<leader>|", vsc("workbench.action.splitEditorRight"), opts)
map("n", "<leader>wd", vsc("workbench.action.closeGroup"), opts)
map("n", "<leader>wm", vsc("workbench.action.toggleMaximizeEditorGroup"), opts)
map("n", "<leader>wM", vsc("workbench.action.toggleMaximizeEditorGroup"), opts)

-- UI and terminal
map("n", "<leader>uz", vsc("workbench.action.toggleZenMode"), opts)
map("n", "<leader>uZ", vsc("workbench.action.toggleMaximizeEditorGroup"), opts)
map("n", "<leader>uw", vsc("editor.action.toggleWordWrap"), opts)
map("n", "<leader>ft", vsc("workbench.action.terminal.toggleTerminal"), opts)
map("n", "<leader>fT", vsc("workbench.action.terminal.toggleTerminal"), opts)
map("n", "<leader>tt", vsc("workbench.action.terminal.toggleTerminal"), opts)
map("n", "<leader>qq", vsc("workbench.action.closeWindow"), opts)
map("n", "<leader>hrr", vsc("workbench.action.reloadWindow"), opts)

-- Code. vscode-neovim maps gc and gcc to VS Code comments itself.
map("n", "gd", vsc("editor.action.revealDefinition"), opts)
map("n", "gD", vsc("editor.action.peekDefinition"), opts)
map("n", "gI", vsc("editor.action.goToImplementation"), opts)
map("n", "gr", vsc("editor.action.goToReferences"), opts)
map("n", "gy", vsc("editor.action.goToTypeDefinition"), opts)
map("n", "K", vsc("editor.action.showHover"), opts)
map("n", "gK", vsc("editor.action.triggerParameterHints"), opts)
map("n", "<leader>ca", vsc("editor.action.quickFix"), opts)
map("n", "<leader>cA", vsc("editor.action.sourceAction"), opts)
map("n", "<leader>cr", vsc("editor.action.rename"), opts)
map("n", "<leader>rn", vsc("editor.action.rename"), opts)
map("n", "<leader>cf", vsc("editor.action.formatDocument"), opts)
map("n", "<leader>co", vsc("editor.action.organizeImports"), opts)
map("n", "<leader>ch", vsc("references-view.showCallHierarchy"), opts)
map("n", "<leader>cp", vsc("copyRelativeFilePath"), opts)
map("n", "<leader>cP", vsc("copyFilePath"), opts)
map("n", "]d", vsc("editor.action.marker.next"), opts)
map("n", "[d", vsc("editor.action.marker.prev"), opts)
map("n", "]]", vsc("editor.action.wordHighlight.next"), opts)
map("n", "[[", vsc("editor.action.wordHighlight.prev"), opts)

-- Refactor: the code-action menu filtered to one kind.
map({ "n", "x" }, "<leader>rr", vsc("editor.action.refactor"), opts)
map({ "n", "x" }, "<leader>re", vsc("editor.action.codeAction", { kind = "refactor.extract" }), opts)
map({ "n", "x" }, "<leader>ri", vsc("editor.action.codeAction", { kind = "refactor.inline" }), opts)
map({ "n", "x" }, "<leader>rw", vsc("editor.action.codeAction", { kind = "refactor.rewrite" }), opts)

-- Git
map("n", "<leader>gg", vsc("workbench.view.scm"), opts)
map("n", "<leader>gb", vsc("git.blame.toggleEditorDecoration"), opts)
map("n", "<leader>gd", vsc("git.openChange"), opts)
map("n", "]h", vsc("workbench.action.editor.nextChange"), opts)
map("n", "[h", vsc("workbench.action.editor.previousChange"), opts)
map("n", "]c", vsc("workbench.action.editor.nextChange"), opts)
map("n", "[c", vsc("workbench.action.editor.previousChange"), opts)

-- Open elsewhere
map("n", "<leader>on", vsc("ryans-extensions.openInNeovide"), opts)

-- Fold
map("n", "zc", vsc("editor.fold"), opts)
map("n", "zo", vsc("editor.unfold"), opts)
map("n", "za", vsc("editor.toggleFold"), opts)
map("n", "zM", vsc("editor.foldAll"), opts)
map("n", "zR", vsc("editor.unfoldAll"), opts)

-- Keep visual selection after indent
map("x", "<", "<gv", opts)
map("x", ">", ">gv", opts)
-- Move lines
map("x", "J", ":m '>+1<CR>gv=gv", opts)
map("x", "K", ":m '<-2<CR>gv=gv", opts)

-- Markdown org mode: leaving insert mode lines up the table under the cursor,
-- as markdown-org-mode.nvim does. The command checks the language itself and
-- says nothing off a table. Its other keys are VS Code keybindings, which
-- reach the extension in every mode; the <C-c> chords need ctrl+c left out of
-- vscode-neovim.ctrlKeysForNormalMode, which package.json does.
vim.api.nvim_create_autocmd("InsertLeave", {
  group = vim.api.nvim_create_augroup("markdown_org_mode", { clear = true }),
  callback = function()
    require("vscode").action("markdown-cursor-info.formatTableQuiet")
  end,
})

-- Highlight on yank, as LazyVim does.
vim.api.nvim_create_autocmd("TextYankPost", {
  group = vim.api.nvim_create_augroup("highlight_yank", { clear = true }),
  callback = function()
    vim.hl.on_yank()
  end,
})
