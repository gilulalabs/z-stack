#!/usr/bin/env bash
# z-stack 1-command installer for Claude Code, Google Antigravity, Gemini CLI, and Codex.
# Transparent local file copy: no network calls, no hidden hooks, no settings mutations.
# Each copied skill folder, and the scripts folder, gets a .z-stack-manifest listing the
# checksum of every file copied, so re-running or uninstalling never deletes someone's edits.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILLS_SRC="${SCRIPT_DIR}/skills"
SCRIPTS_SRC="${SCRIPT_DIR}/scripts"
SCRIPTS_DEST="${ZSTACK_SCRIPTS_DIR:-${HOME}/.z-stack/scripts}"

CLAUDE_DIR="${CLAUDE_SKILLS_DIR:-${HOME}/.claude/skills}"
ANTIGRAVITY_DIR="${ANTIGRAVITY_SKILLS_DIR:-${HOME}/.gemini/config/skills}"
GEMINI_DIR="${GEMINI_SKILLS_DIR:-${HOME}/.gemini/skills}"
CODEX_DIR="${CODEX_SKILLS_DIR:-${HOME}/.agents/skills}"

SKILLS=(
  "z-boundary-test"
  "z-waste-audit"
  "z-circuit-breakers"
  "z-fleet-align"
  "z-lesson-capture"
  "z-weekly-gc"
  "z-ship-clean"
  "z-proof-checks"
  "z-screenshot-proof"
  "z-seed-undo-sql"
  "z-before-asking"
  "z-link-claim-check"
)

INSTALL_CLAUDE=0
INSTALL_ANTIGRAVITY=0
INSTALL_GEMINI=0
INSTALL_CODEX=0
DRY_RUN=0
UNINSTALL=0
MANIFEST=".z-stack-manifest"
KEPT_COUNT=0

usage() {
  cat <<EOF
z-stack installer: Install the 12 z-stack skills + the zero-dependency CLI scripts.

Usage:
  ./install.sh [targets...] [options]

Targets (pick one or more):
  --claude        Install skills into ${CLAUDE_DIR}
  --antigravity   Install skills into ${ANTIGRAVITY_DIR}
  --gemini        Install skills into ${GEMINI_DIR}
  --codex         Install skills into ${CODEX_DIR}
  --all           Install into all four skill directories

Options:
  --dry-run       Preview every file copy/removal without modifying disk
  --uninstall     Remove installed z-stack skills and scripts from the selected target(s)
  -h, --help      Show this help message

Scripts:
  Every CLI script in scripts/ is also synced to ${SCRIPTS_DEST} so installed
  skills work from any repo.

Your changes are kept:
  A skill folder or script that changed after the installer copied it, or that it
  cannot prove it copied, is left as it is on install and on --uninstall and named
  in a "kept" line. Move it aside and re-run to install the shipped version.

Examples:
  ./install.sh --claude
  ./install.sh --antigravity --codex
  ./install.sh --all --dry-run
  ./install.sh --all --uninstall
EOF
}

if [[ $# -eq 0 ]]; then
  usage
  exit 0
fi

while [[ $# -gt 0 ]]; do
  case "$1" in
    --claude)
      INSTALL_CLAUDE=1
      ;;
    --antigravity)
      INSTALL_ANTIGRAVITY=1
      ;;
    --gemini)
      INSTALL_GEMINI=1
      ;;
    --codex)
      INSTALL_CODEX=1
      ;;
    --all)
      INSTALL_CLAUDE=1
      INSTALL_ANTIGRAVITY=1
      INSTALL_GEMINI=1
      INSTALL_CODEX=1
      ;;
    --dry-run)
      DRY_RUN=1
      ;;
    --uninstall)
      UNINSTALL=1
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Error: Unknown flag '$1'" >&2
      echo "" >&2
      usage >&2
      exit 1
      ;;
  esac
  shift
done

if [[ $((INSTALL_CLAUDE + INSTALL_ANTIGRAVITY + INSTALL_GEMINI + INSTALL_CODEX)) -eq 0 ]]; then
  echo "Error: Select at least one target (--claude, --antigravity, --gemini, --codex, or --all)." >&2
  exit 1
fi

if command -v sha256sum >/dev/null 2>&1; then
  hash_file() { sha256sum < "$1" | awk '{print $1}'; }
elif command -v shasum >/dev/null 2>&1; then
  hash_file() { shasum -a 256 < "$1" | awk '{print $1}'; }
else
  hash_file() { cksum < "$1" | awk '{print $1 "-" $2}'; }
fi

# One sorted "<checksum>  ./path" line per file under a folder. Skips the manifest itself
# and .DS_Store, which macOS Finder writes into any folder a person opens; counting it
# would make every browsed skill look edited and block its upgrades forever.
list_files() {
  (
    cd "$1" || exit 1
    find . ! -type d ! -name "${MANIFEST}" ! -name '.DS_Store' | LC_ALL=C sort |
      while IFS= read -r f; do
        if [[ -f "${f}" && -r "${f}" ]]; then
          printf '%s  %s\n' "$(hash_file "${f}")" "${f}"
        else
          printf 'unreadable  %s\n' "${f}"
        fi
      done
  )
}

# A skill folder may be replaced or removed only when its files match either the manifest
# written when it was installed or the copy about to be installed; anything else may hold
# someone's work. Folders installed before manifests existed only pass the second test.
skill_is_untouched() {
  local dest="$1" src="$2" current
  [[ -d "${dest}" && ! -L "${dest}" ]] || return 1
  current="$(list_files "${dest}")" || return 1
  if [[ -f "${dest}/${MANIFEST}" && "${current}" == "$(cat "${dest}/${MANIFEST}")" ]]; then
    return 0
  fi
  [[ "${current}" == "$(list_files "${src}")" ]]
}

# Args: the kept path, and 1 when an install record covers it (0 when it predates records).
keep() {
  local path="$1" recorded="$2" why hint
  KEPT_COUNT=$((KEPT_COUNT + 1))
  if [[ -L "${path}" ]]; then
    why="it is a link the installer did not make"
  elif [[ "${recorded}" -eq 1 ]]; then
    why="it changed after the installer copied it"
  else
    why="it has no install record and differs from this version, so it may hold edits"
  fi
  if [[ ${UNINSTALL} -eq 1 ]]; then
    hint="Delete it yourself if you no longer need it."
  else
    hint="To install the shipped version, move it aside and re-run."
  fi
  if [[ ${DRY_RUN} -eq 1 ]]; then
    echo "  [dry-run] keep ${path}: ${why}. ${hint}"
  else
    echo "  kept ${path}: ${why}. ${hint}"
  fi
}

install_target() {
  local label="$1"
  local dest_root="$2"
  echo "Target: ${label} -> ${dest_root}"

  for skill in "${SKILLS[@]}"; do
    local src="${SKILLS_SRC}/${skill}"
    local dest="${dest_root}/${skill}"
    local manifest

    if [[ ! -f "${src}/SKILL.md" ]]; then
      echo "  Error: Missing skill source ${src}/SKILL.md" >&2
      exit 1
    fi

    if [[ -e "${dest}" || -L "${dest}" ]] && ! skill_is_untouched "${dest}" "${src}"; then
      if [[ -f "${dest}/${MANIFEST}" ]]; then keep "${dest}" 1; else keep "${dest}" 0; fi
      continue
    fi

    if [[ ${UNINSTALL} -eq 1 ]]; then
      if [[ ${DRY_RUN} -eq 1 ]]; then
        echo "  [dry-run] remove ${dest}"
      else
        rm -rf "${dest}"
        echo "  removed ${dest}"
      fi
    else
      if [[ ${DRY_RUN} -eq 1 ]]; then
        echo "  [dry-run] copy ${src} -> ${dest}"
      else
        mkdir -p "${dest_root}"
        rm -rf "${dest}"
        cp -R "${src}" "${dest}"
        manifest="$(list_files "${dest}")"
        printf '%s\n' "${manifest}" > "${dest}/${MANIFEST}"
        echo "  installed ${skill} -> ${dest}"
      fi
    fi
  done
}

# Prints the checksum the scripts manifest recorded for one script, or nothing.
recorded_hash() {
  local name="$1" hash entry
  if [[ -f "${SCRIPTS_DEST}/${MANIFEST}" ]]; then
    while read -r hash entry; do
      if [[ "${entry}" == "${name}" ]]; then
        echo "${hash}"
        return 0
      fi
    done < "${SCRIPTS_DEST}/${MANIFEST}"
  fi
}

script_is_untouched() {
  local name="$1" dest="${SCRIPTS_DEST}/$1" current
  [[ -f "${dest}" && -r "${dest}" && ! -L "${dest}" ]] || return 1
  current="$(hash_file "${dest}")" || return 1
  [[ "${current}" == "$(recorded_hash "${name}")" ]] && return 0
  [[ -f "${SCRIPTS_SRC}/${name}" && "${current}" == "$(hash_file "${SCRIPTS_SRC}/${name}")" ]]
}

# Scripts this installer may own: every shipped script plus every name the manifest
# recorded, so uninstall also finds scripts an older version shipped. Manifest names
# holding a slash are ignored so an altered manifest cannot point outside the folder.
script_names() {
  local f hash entry
  {
    for f in "${SCRIPTS_SRC}"/*.mjs; do
      echo "${f##*/}"
    done
    if [[ -f "${SCRIPTS_DEST}/${MANIFEST}" ]]; then
      while read -r hash entry; do
        if [[ -n "${entry}" && "${entry}" != */* ]]; then
          echo "${entry}"
        fi
      done < "${SCRIPTS_DEST}/${MANIFEST}"
    fi
  } | LC_ALL=C sort -u
}

# Scripts are handled one file at a time because the scripts folder can be any folder
# (ZSTACK_SCRIPTS_DIR), so it may hold files z-stack never put there.
sync_scripts() {
  echo "CLI Scripts -> ${SCRIPTS_DEST}"
  local name src dest hash names="" record=""

  if [[ ${UNINSTALL} -eq 1 ]]; then
    while IFS= read -r name; do
      dest="${SCRIPTS_DEST}/${name}"
      [[ -e "${dest}" || -L "${dest}" ]] || continue
      if script_is_untouched "${name}"; then
        [[ ${DRY_RUN} -eq 1 ]] || rm -f "${dest}"
        names+=" ${name}"
      elif [[ -n "$(recorded_hash "${name}")" ]]; then
        keep "${dest}" 1
      else
        keep "${dest}" 0
      fi
    done < <(script_names)
    if [[ ${DRY_RUN} -eq 1 ]]; then
      [[ -z "${names}" ]] || echo "  [dry-run] remove${names} from ${SCRIPTS_DEST}/"
      return
    fi
    [[ -z "${names}" ]] || echo "  removed${names} from ${SCRIPTS_DEST}/"
    rm -f "${SCRIPTS_DEST}/${MANIFEST}"
    if rmdir "${SCRIPTS_DEST}" 2>/dev/null; then
      echo "  removed ${SCRIPTS_DEST}"
    fi
    return
  fi

  [[ ${DRY_RUN} -eq 1 ]] || mkdir -p "${SCRIPTS_DEST}"
  while IFS= read -r name; do
    src="${SCRIPTS_SRC}/${name}"
    dest="${SCRIPTS_DEST}/${name}"
    if [[ ! -f "${src}" ]]; then
      # Shipped by an older version only: keep its manifest line so uninstall can still remove it.
      hash="$(recorded_hash "${name}")"
      if [[ -n "${hash}" ]]; then
        record+="${hash}  ${name}"$'\n'
      fi
      continue
    fi
    if [[ -e "${dest}" || -L "${dest}" ]] && ! script_is_untouched "${name}"; then
      # Its old checksum stays recorded so the next run still sees the edit.
      hash="$(recorded_hash "${name}")"
      if [[ -n "${hash}" ]]; then
        record+="${hash}  ${name}"$'\n'
        keep "${dest}" 1
      else
        keep "${dest}" 0
      fi
      continue
    fi
    if [[ ${DRY_RUN} -eq 0 ]]; then
      cp "${src}" "${dest}"
      chmod +x "${dest}"
      record+="$(hash_file "${dest}")  ${name}"$'\n'
    fi
    names+=" ${name}"
  done < <(script_names)

  if [[ ${DRY_RUN} -eq 1 ]]; then
    [[ -z "${names}" ]] || echo "  [dry-run] copy${names} -> ${SCRIPTS_DEST}/"
  else
    printf '%s' "${record}" > "${SCRIPTS_DEST}/${MANIFEST}"
    [[ -z "${names}" ]] || echo "  installed${names} -> ${SCRIPTS_DEST}/"
  fi
}

if [[ ${DRY_RUN} -eq 1 ]]; then
  echo "=== z-stack installer (DRY RUN: zero files will be modified) ==="
else
  echo "=== z-stack installer ==="
fi

[[ ${INSTALL_CLAUDE} -eq 1 ]] && install_target "Claude Code" "${CLAUDE_DIR}"
[[ ${INSTALL_ANTIGRAVITY} -eq 1 ]] && install_target "Google Antigravity" "${ANTIGRAVITY_DIR}"
[[ ${INSTALL_GEMINI} -eq 1 ]] && install_target "Gemini CLI" "${GEMINI_DIR}"
[[ ${INSTALL_CODEX} -eq 1 ]] && install_target "Codex" "${CODEX_DIR}"

sync_scripts

echo ""
if [[ ${DRY_RUN} -eq 1 ]]; then
  echo "Dry run complete. Re-run without --dry-run to apply."
elif [[ ${UNINSTALL} -eq 1 ]]; then
  echo "Uninstall complete."
else
  echo "Install complete. Try running:"
  echo "  node ${SCRIPTS_DEST}/boundary-test.mjs . --count=50"
  echo "  node ${SCRIPTS_DEST}/waste-audit.mjs ."
fi

if [[ ${KEPT_COUNT} -gt 0 ]]; then
  echo ""
  echo "Left ${KEPT_COUNT} item(s) as they were; each is named in a kept line above."
fi
