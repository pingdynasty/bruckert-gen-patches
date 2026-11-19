# Release checklist

How to publish this repository on GitHub as it is (DEL7, the release), and what is still open. Checked on
2026-11-19 against the repository's own checks (`make check`: licenses, READMEs, designs, patches, web data).
GPLv3, as the other docs.

## Before pushing

1. `make check` passes (`scripts/check.sh`; no hardware, a few minutes). `scripts/check-license.py` (part of it)
   says every committed file is under a license rule, with its notice: [ATTRIBUTIONS.md](../ATTRIBUTIONS.md).
2. Check the external links the repository makes, which nothing here can verify:
   - README.md's introduction links the agent loop that built the repository,
     `https://github.com/pingdynasty/10km`: keep it if that repository is public, or drop the link and keep the
     sentence.
   - `web/index.html`'s footer links the models as `https://github.com/mxbrckrt/GEN-patches`; faust-gen-patches
     links them only relatively (`../GEN-patches`). Check the address, or link
     [faust-gen-patches](https://github.com/sletz/faust-gen-patches) instead.
3. The docs keep their decision history, citing the development loop's tasks, cycles and issue ids (eight hex
   digits). README.md's "Decisions and mappings" says what they are; the issue tracker itself is not published.

## Creating the repository and pushing

1. Create an empty GitHub repository (no README, license or `.gitignore`: the repository has its own `LICENSE`,
   GPLv3, which GitHub detects).
2. Add it as a remote and push the branch that holds the release as `main`. Nothing else is needed: no
   submodules, no LFS, no generated file left to build. The committed binaries are the web assets
   (`web/patches/*.js`, 3.5 MB, the OwlProgram web builds of every model and route) and the CPU guard's empty
   patches (`tools/owl/idle-*.bin`).
3. Set the repository's description and topics if wanted (OWL, Rebel Technology, Faust, gen~, Max/MSP).

## The web page

`web/` is static: `index.html`, `app.js`, `devices.js`, `owl-worklet.js`, `style.css`, `data/models.json` and
`patches/*.js`, all fetched by relative paths, so it works from any directory of any static host.

- It must be served over http(s), not opened as a file (it fetches its data and runs an AudioWorklet), and from a
  secure context (https, or `localhost` / `127.0.0.1`) for the AudioWorklet and the microphone input.
- GitHub Pages from the repository's root on `main` serves it at `https://<owner>.github.io/<repository>/web/`.
  Serving `web/` as the site's root would need it moved or a Pages workflow; neither is set up.
- Locally: `cd web && python3 -m http.server --bind 127.0.0.1 8770`, then http://127.0.0.1:8770/.
- Tested in headless Chrome and Firefox (`tools/webtest`, all 250 views); not tested in Safari, whose
  automation needs an administrator's password: [web/README.md](../web/README.md) has a checklist to test it by
  hand.

## OwlProgram: the upstream pull request (ESC1)

The OWL and web builds need OwlProgram's `feature/bruckert` branch: 11 commits on upstream `develop`
(`e8fcb701`), listed by `git log --no-merges develop..feature/bruckert` in OwlProgram (the Gen parameter map,
stepped and logarithmic parameters, up to 48 Faust controls, output parameters, 40 parameters in the patch
metadata, the web build's lookup tables, genlib's `spline6_interp`). Decided (ESC1): an upstream pull request
from `feature/bruckert` to RebelTechnology/OwlProgram `develop`, opened by the publisher; not pushed, forked or
vendored here. Until it is merged, README.md (Building) and every `patches/<model>/README.md` say the builds
need `feature/bruckert`, "pending an upstream pull request". Once it is merged, those statements are stale.

## The OWL server (ESC4)

[owlserver.md](owlserver.md) says how each model builds on Rebel Technology's OWL server and what its patch
record must list. Three changes are on the server's side, not this repository's, and are open (ESC4): the patch
page's device control sends the wrong control change for parameter ids past `H`; the server passes no
per-model Faust options (`faustflags`, a longer faust timeout) and no `PLATFORM=OWL3`; the record has no place
for the push button, ranges or defaults. The recommendation there: report the first two to Rebel Technology
with the OwlProgram pull request, and meanwhile publish only the Gen route of aether-particle and ufo on the
server. Nothing in this repository waits on it.

## Device results still missing

[results/](../results/) has native results for every model and route, and device results from one Genius only
(OWL3, firmware v22.4.0, block 128):

- **Genius rows not run** (no device was connected when they were due): ufo-core (both routes) and
  delays-delays (both routes, its lighter adaptation), whose routes in their `DESIGN.md` (Faust) are provisional
  on these rows; and a rerun of ufo and ufo-core-simple, whose Genius rows predate their Gen route reading the
  button (`ButtonA`).
- **No OWL2 device so far**: no Witch, Magus or Lich (168 MHz, OWL2 firmware) has been measured, so their CPU
  budget is estimated from the Genius and the host only (ufo's route is provisional on an OWL2 row).
- **No Modular** (OWL1).

README.md says so in its Results section ("No device results yet for: Modular, Witch, Magus, Lich") and in the
models table ("not run"). None of these blocks publishing; adding them later is a new `results/device-*.json`
(one file per device) and `scripts/readme.py`.

## For the publisher to decide

- The two links in "Before pushing" (step 2).
- Whether to open the OwlProgram pull request (ESC1) before or after publishing: the README already points to
  `feature/bruckert`, which only exists in a local OwlProgram checkout until that branch is public. Until then a
  reader cannot build the patches with the documented changes; publishing the branch (the pull request) at the
  same time as this repository avoids that (ESC5, issue 0182261b).
- ESC4: whether to report the server changes to Rebel Technology.
