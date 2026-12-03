# Assembly drag jumps on first preview and snaps back on release

Reproduced with `mitcad-cli 0.80.0` on Windows. Open `snap-back.mitcad` to inspect the synthetic assembly. It contains three cylinders, one grounded base, a limited slider joint, and three plane alignments between the stem and cap. There are no Move features, captured positions, contacts, or return-on-release settings.

## Reproduce

Download the design and both JSON files into one directory. Run from that directory with MITCAD's CLI on your path.

```sh
mitcad-cli run observe-start.json --open snap-back.mitcad
mitcad-cli run check-drag.json --open snap-back.mitcad
```

1. **First preview.** The cap center initially sits at Z = 5.584080 mm. The first script asks for a drag preview with identical grab and target coordinates on the cap's top face. The predicted center is Z = 1.600000 mm. The stem turns upside down. The script exits 0 when it observes the reported behavior.
2. **Release.** In a fresh open of the same file the second script asks for a 1 mm downward drag. It first verifies the previewed cap transform, which puts the center at Z = 1.392575 mm. The release command succeeds. The assertion immediately after release fails at step index 3 (exit 1) because the rebuilt center is back at Z = 5.584080 mm. Running just the release command exits 0.

The slider already reports `solved: false` at the timeline marker while its feature status is `ok`. This fixture exercises handling of that inconsistent pose. With an unchanged pointer the preview should preserve the displayed pose or explain why a drag cannot start. A successful ordinary release should reproduce the preview, within tolerance. A rejected release should identify the conflicting feature.

## Relevant 0.80.0 code

- The desktop obtains its preview from `joint_drag` and sends `drag_occurrence` on release. [Preview](https://github.com/mitcad/Mitcad/blob/81a8af7d8effa993b94afdfabe5cb87f3bb7dcb5/app/MainWindowJoints.cpp#L394-L408) · [Release](https://github.com/mitcad/Mitcad/blob/81a8af7d8effa993b94afdfabe5cb87f3bb7dcb5/app/MainWindowJoints.cpp#L484-L501)
- For an assembly without contacts, even equal grab and target coordinates invoke the drag solver. It builds a mechanism from active joints and constraints, solves it, then returns the placement changes. In this fixture the starting pose violates a joint, so the first solve can reorient the stem before any pointer travel. [Preview dispatch](https://github.com/mitcad/Mitcad/blob/81a8af7d8effa993b94afdfabe5cb87f3bb7dcb5/core/model/src/document/joints.rs#L321-L342) · [Mechanism solve](https://github.com/mitcad/Mitcad/blob/81a8af7d8effa993b94afdfabe5cb87f3bb7dcb5/core/model/src/joints.rs#L4263-L4314)
- Release obtains its candidate from the same preview calculation. After timeline recomputation, the explicit pose comparison visits only occurrences selected by `positioning_features`. That list is empty in this fixture. The remaining guard looks for newly failed feature statuses. It does not check the rebuilt cap transform. The successful return carries the candidate placements. [Release entry](https://github.com/mitcad/Mitcad/blob/81a8af7d8effa993b94afdfabe5cb87f3bb7dcb5/core/model/src/document/joints.rs#L588-L596) · [Occurrence filter](https://github.com/mitcad/Mitcad/blob/81a8af7d8effa993b94afdfabe5cb87f3bb7dcb5/core/model/src/document/components.rs#L195-L210) · [Recompute and return](https://github.com/mitcad/Mitcad/blob/81a8af7d8effa993b94afdfabe5cb87f3bb7dcb5/core/model/src/document/joints.rs#L873-L931) · [Status check](https://github.com/mitcad/Mitcad/blob/81a8af7d8effa993b94afdfabe5cb87f3bb7dcb5/core/model/src/document/joints.rs#L981-L1001)
