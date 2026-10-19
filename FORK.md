# Fork notes

Personal fork of [jonaslsaa/pi-optchat](https://github.com/jonaslsaa/pi-optchat).

- `origin` — this fork. Pushes go here.
- `upstream` — jonaslsaa/pi-optchat.

Local modifications, if any, live as ordinary commits on `main`; their intent is
documented in the commit messages.

## Local changes on `main`

- **Dialable memory budget** (`memory:` commits): the four budget constants are
  read once, at import, from the environment instead of being fixed in
  `src/memory.ts`: `OPTCHAT_NODE`, `OPTCHAT_VIEW`, `OPTCHAT_CAP`, `OPTCHAT_PAGE`
  (upstream defaults 512 / 128000 / 30000 / 25000 stay the defaults, so an
  existing install is unchanged). A value that is not a whole number of bytes
  above zero falls back to its default with one warning at startup; a view that
  cannot hold one node is raised to a node, and a page over the capped text is
  lowered to it, each with a warning. The inspector's **Activity** page prints
  the budgets in force, marking each value the environment dialled away with its
  default. Why: the companion robot runs OptChat on a headless phone with a small
  local model, where a 128 KB view is not viable — the budget has to be dialled
  down by configuration on the device, not by editing source on the phone. The
  phone sets, in its shell profile:
  `OPTCHAT_VIEW=8000 OPTCHAT_CAP=4000 OPTCHAT_PAGE=3500`.
- **Group-accessible modes** (`memory:` commits): directories are created
  `0o770` and files `0o660` (sockets stay `0o600`), so the machine owner's
  shared group (on pc1: human `nog` via group `agentuser`) can read/write what
  the plugin creates under `~/.optchat`. Upstream creates everything
  owner-only (`0o700`/`0o600`), which locked the human out on every new
  profile / memory generation. Runtime bridge until a pin bump picks this up:
  `~/.hermes/scripts/optchat-nog-access.sh` (mode-based `g+rwX` sweep — never
  ACLs; a POSIX ACL mask is reset by later chmods).

## Taking an upstream update (deliberately)

```sh
git fetch upstream --tags
git merge upstream/main          # or a release tag, e.g. git merge v0.9.0
npm ci && npm run check && npm test
git push origin main
```

Consumers pin this fork at a specific commit
(`git:github.com/EmanuelNog/pi-optchat@<sha>`) and bump the pin only after the
merge above passes its tests.
