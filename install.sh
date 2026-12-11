#!/usr/bin/env bash
# z-stack 1-command installer for Claude Code, Google Antigravity, Gemini CLI, and Codex.
# Transparent local file copy: no network calls, no hidden hooks, no settings mutations.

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
)

INSTALL_CLAUDE=0
INSTALL_ANTIGRAVITY=0
INSTALL_GEMINI=0
INSTALL_CODEX=0
DRY_RUN=0
UNINSTALL=0

usage() {
  cat <<EOF
z-stack installer: Install the 7 z-stack skills + 4 zero-dependency CLI scripts.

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
  --uninstall     Remove installed z-stack skills from the selected target(s)
  -h, --help      Show this help message

Scripts:
  CLI scripts (boundary-test.mjs, waste-audit.mjs, sync-truth-bus.mjs, pr-watchdog.mjs) are
  also synced to ${SCRIPTS_DEST} so installed skills work from any repo.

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

install_target() {
  local label="$1"
  local dest_root="$2"
  echo "Target: ${label} -> ${dest_root}"

  for skill in "${SKILLS[@]}"; do
    local src="${SKILLS_SRC}/${skill}"
    local dest="${dest_root}/${skill}"

    if [[ ! -f "${src}/SKILL.md" ]]; then
      echo "  Error: Missing skill source ${src}/SKILL.md" >&2
      exit 1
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
        echo "  installed ${skill} -> ${dest}"
      fi
    fi
  done
}

sync_scripts() {
  echo "CLI Scripts -> ${SCRIPTS_DEST}"
  if [[ ${UNINSTALL} -eq 1 ]]; then
    if [[ ${DRY_RUN} -eq 1 ]]; then
      echo "  [dry-run] remove ${SCRIPTS_DEST}"
    else
      rm -rf "${SCRIPTS_DEST}"
      echo "  removed ${SCRIPTS_DEST}"
    fi
    return
  fi

  if [[ ${DRY_RUN} -eq 1 ]]; then
    echo "  [dry-run] copy ${SCRIPTS_SRC}/*.mjs -> ${SCRIPTS_DEST}/"
  else
    mkdir -p "${SCRIPTS_DEST}"
    cp "${SCRIPTS_SRC}"/*.mjs "${SCRIPTS_DEST}/"
    chmod +x "${SCRIPTS_DEST}"/*.mjs
    echo "  installed boundary-test.mjs, waste-audit.mjs, sync-truth-bus.mjs, pr-watchdog.mjs -> ${SCRIPTS_DEST}/"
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
