-- Only ever loaded by the vscode-neovim extension.
vim.g.mapleader = " "
vim.g.maplocalleader = ","

vim.opt.clipboard = "unnamedplus"
vim.opt.ignorecase = true
vim.opt.smartcase = true
vim.opt.incsearch = true
vim.opt.hlsearch = true
vim.opt.timeoutlen = 400
vim.opt.undofile = true

local function vsc(cmd)
  return function()
    require("vscode").action(cmd)
  end
end

local map = vim.keymap.set
local opts = { silent = true }

-- Editor
map("n", "<leader>q", vsc("workbench.action.closeActiveEditor"), opts)
map("n", "<leader>e", vsc("workbench.view.explorer"), opts)
map("n", "<leader>ff", vsc("workbench.action.quickOpen"), opts)
map("n", "<leader>fg", vsc("workbench.action.findInFiles"), opts)
map("n", "<leader>fs", vsc("workbench.action.files.save"), opts)
map("n", "<leader>ss", vsc("workbench.action.gotoSymbol"), opts)
map("n", "<leader>sS", vsc("workbench.action.showAllSymbols"), opts)
map("n", "<leader>b", vsc("workbench.action.showAllEditors"), opts)
map("n", "<leader>p", vsc("workbench.action.showCommands"), opts)
map("n", "<leader>t", vsc("workbench.action.terminal.toggleTerminal"), opts)
map("n", "<leader>z", vsc("workbench.action.toggleZenMode"), opts)
map("n", "<leader>/", vsc("editor.action.commentLine"), opts)
map("x", "<leader>/", vsc("editor.action.commentLine"), opts)
map("n", "<Esc>", "<cmd>nohlsearch<CR>", opts)

-- LSP
map("n", "gd", vsc("editor.action.revealDefinition"), opts)
map("n", "gD", vsc("editor.action.peekDefinition"), opts)
map("n", "gi", vsc("editor.action.goToImplementation"), opts)
map("n", "gr", vsc("editor.action.goToReferences"), opts)
map("n", "gy", vsc("editor.action.goToTypeDefinition"), opts)
map("n", "K", vsc("editor.action.showHover"), opts)
map("n", "<leader>rn", vsc("editor.action.rename"), opts)
map("n", "<leader>ca", vsc("editor.action.quickFix"), opts)
map("n", "<leader>cf", vsc("editor.action.formatDocument"), opts)
map("n", "]d", vsc("editor.action.marker.next"), opts)
map("n", "[d", vsc("editor.action.marker.prev"), opts)
map("n", "]c", vsc("workbench.action.editor.nextChange"), opts)
map("n", "[c", vsc("workbench.action.editor.previousChange"), opts)

-- Git
map("n", "<leader>gg", vsc("workbench.view.scm"), opts)
map("n", "<leader>gb", vsc("git.blame.toggleEditorDecoration"), opts)

-- Splits and tabs
map("n", "<C-h>", vsc("workbench.action.navigateLeft"), opts)
map("n", "<C-j>", vsc("workbench.action.navigateDown"), opts)
map("n", "<C-k>", vsc("workbench.action.navigateUp"), opts)
map("n", "<C-l>", vsc("workbench.action.navigateRight"), opts)
map("n", "<leader>v", vsc("workbench.action.splitEditorRight"), opts)
-- As Vim's <C-w>v and <C-w>s: v puts the new editor beside, s below.
map("n", "<leader>wv", vsc("workbench.action.splitEditorRight"), opts)
map("n", "<leader>ws", vsc("workbench.action.splitEditorDown"), opts)
map("n", "L", vsc("workbench.action.nextEditor"), opts)
map("n", "H", vsc("workbench.action.previousEditor"), opts)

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
