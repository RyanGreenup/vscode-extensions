check:
    pnpm install
    turbo run format fix
    turbo run build lint check-types test

check-ro:
    turbo run build lint check-types test

# Throwaway editor profile, so the dev window never touches your real settings or extensions.
codium_profile := justfile_directory() / ".codium-dev"
extension_dir := justfile_directory() / "apps/vscode-extension-template/extension"

# Open codium with the extension loaded. Extra arguments go to codium, e.g. `just run-extension ~/some/folder`.
run-extension *args:
    pnpm exec turbo run build --filter=vscode-extension-template-extension
    codium --new-window \
        --user-data-dir "{{ codium_profile }}/data" \
        --extensions-dir "{{ codium_profile }}/extensions" \
        --extensionDevelopmentPath "{{ extension_dir }}" \
        {{ args }}

# Delete the throwaway editor profile.
clean-codium-profile:
    rm -rf "{{ codium_profile }}"
