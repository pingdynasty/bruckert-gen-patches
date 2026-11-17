# Design template

Every model's `patches/<model>/DESIGN.md` follows this template (DEL2, G2; decision D2 in
[decisions.md](decisions.md)). Copy the skeleton below, keep the headings exactly as they are, in this order, and
fill each section. `scripts/check-design.py` (in `make check`) checks the headings, that the Parameters table
lists every parameter of `params.json` with its OWL id, that `docs/mappings.md` has a row for every parameter on
every device, and that every decision a DESIGN.md cites exists.

What goes in each section:

- **Model**: what the model does, in a paragraph a player can read: the sound, the signal path, what it is
  good for. Name the source (`dsp/<model>.dsp`, the gendsp) and anything surprising found while porting.
- **Parameters**: one row per parameter of `params.json` (by id is clearest): name, OWL id, range and unit, default,
  taper (`linear` or `log`, see D4), what it does. The ids are those of both routes (`scripts/check-patches.py`).
- **Inputs and outputs**: what the model expects at audio in 1, 2 and gives at out 1, 2; extra outputs or
  inputs and where they go (G1 adaptations); CV and gate use.
- **Devices**: one subsection per device, in this order: Modular, Genius, Witch, Magus, Lich. For each: which
  controls suit which parameter and why, what is lost (parameters fixed at their default, no CV) or gained (CV
  on every parameter, a screen), and how it plays. Use the controls and ids of
  [devices.md](devices.md) and the platform rules of D1.
- **Mapping**: one table, a row per parameter, a column per device, naming the control (`Knob 1 + CV in 1`,
  `Encoder 1 (at load)`, `none (default 50)`); for an adapted model also a row per routed output (D54: its name
  ending with `>`, its params.json `"to"` as the id, the jack on each device, `CV out 1`, `Trigger out A`). It summarises the model's rows of
  [mappings.md](mappings.md), which carries the OwlProgram ids; the two must agree.
- **Adaptations**: every change from the source model and port for OWL, with the decision that settles it
  (`D<n>`): ranges, tapers, id order, mix-downs, inputs made parameters. "None" if there are none.
- **Route**: the route chosen (Faust or Gen) and why, from `results/native.md` (agreement, CPU) and the builds
  (sizes against the platform limits: OWL1 64K, OWL2 144K, OWL3 512K), and the device results when there are
  some. Say if the choice is provisional, and what would settle it.

## Skeleton

```markdown
# <model>: design

MIT notice: derived from Max Bruckert's GEN-patches and Stéphane Letz's Faust port (faust-gen-patches
`5600be9`); see ../../LICENSE-MIT and ../../ATTRIBUTIONS.md.

## Model

## Parameters

| Parameter | OWL id | Range | Unit | Default | Taper | What it does |
|---|---|---|---|---|---|---|

## Inputs and outputs

## Devices

### Modular

### Genius

### Witch

### Magus

### Lich

## Mapping

| Parameter | OWL id | Modular | Genius | Witch | Magus | Lich |
|---|---|---|---|---|---|---|

## Adaptations

## Route
```

## Rules shared by every model

From [decisions.md](decisions.md); repeat them in a DESIGN.md only where a model departs from them.

- A parameter not on a control of a device stays at its default there (D2).
- Input parameters use `A`..`E`, then `AA`, `AB`, ...: `F` and `G` are the CV outputs of the Witch and Lich
  (D3).
- A frequency or rate parameter over two decades or more has a `log` taper on both routes (D4).
- On the Genius, the first two parameters in alphabetical order take CV A in and CV B in (D11); encoder 1
  and 2 select `A` and `B` at load.
