# Boardview and photo synchronization design

## Problem

When repairing a board, a technician may have a boardview and a photo of the physical PCB. Today they can open both in TRACE's split view, but panning or zooming one does not move the other to the same physical area. They must repeatedly locate the same components by eye.

The attached screenshot shows this side-by-side workflow. This feature is for a boardview paired with a photo of that same PCB, not for mapping a boardview to an electrical schematic.

## Decision and alternatives

The first version keeps the two panes and synchronizes their cameras after the user registers the photo to the boardview. This matches the shown workflow and the existing registration/composition library.

Two alternatives were considered:

1. **Draw the photo over the boardview.** This naturally shares one camera, but changes the user's side-by-side workflow and hides some of each view.
2. **Ship both linked panes and an overlay.** This provides more flexibility but adds a second display mode and its controls before the basic workflow is established.

The overlay remains a possible later feature. The first version only synchronizes separate panes.

## User workflow

1. Open a board and attach a photo of that same board as an image document.
2. Show the board and image in split view and choose **Align photo with board** from the image pane.
3. Add corresponding point pairs by clicking a recognizable pad, component corner, or other physical landmark in the boardview and then at the same place in the photo. The interface numbers and draws each pair so the user can verify it.
4. TRACE fits the registration using the existing `src/lib/overlay/registration.ts` model selection and quality diagnostics. It reports fit quality and actionable warnings, including insufficiently spread points, likely wrong side, or a likely mismatched point. An exactly determined fit is identified as such; it is not presented as independently verified accuracy.
5. The user confirms the alignment. They can add or remove pairs, clear the registration, or cancel without saving.
6. With **Sync views** enabled, panning or zooming either pane moves the other to the corresponding physical area. The zoom anchor remains on the same board point. A separate control turns synchronization off while retaining the registration.

Use the board's top/bottom orientation in the registration, including the board's mirrored bottom view. The source board and photo files are never modified.

## Architecture and data flow

- Reuse the existing registration math in `src/lib/overlay/registration.ts`, camera composition in `src/lib/overlay/compose.ts`, and image/board coordinate conversions. Do not add a geometry dependency.
- Add an alignment interaction that collects board millimetre and original-photo-pixel pairs. The registration library remains responsible for transform fitting and diagnostics; UI code must not implement another fitting algorithm.
- Keep the registration and matched points in the per-board workspace manifest, associated with the attached image's document identity and content key. Extend the renderer and Electron validators together, following the existing mirrored workspace-model contract.
- On restore, validate the stored record with `registrationFromRecord`. A missing image, changed image bytes, or removed attachment must not retain an alignment for another image. A newly opened board has its own manifest and must not inherit another board's registration.
- For synchronized navigation, treat board coordinates as the shared reference. A gesture in either pane maps its anchor into board space, updates the originating camera, and derives the other pane's center and local scale from the registration. Recognize camera echoes so the two panes cannot trigger an update loop.
- Preserve independent camera navigation when sync is off. Persist the registration and sync preference with the board workspace; camera persistence continues through the existing board/document camera paths.

## Failure handling and limits

- Keep alignment unavailable unless a board and a ready image document are both present.
- Reject degenerate registrations through the existing registration errors and show localized guidance; do not silently accept a fallback transform.
- Show mirror, poor-fit, outlier, and exact-fit information from the registration diagnostics. The user remains responsible for confirming that the chosen landmarks correspond.
- If the image content changes or is explicitly relinked to different bytes, clear its registration. Do not reuse a prior matrix based only on a file path.
- Do not add photo-on-board opacity controls, electrical-schematic spatial mapping, or automatic feature recognition in this version.

## Localization and accessibility

New controls, instructions, diagnostics, and status text must use the existing localization catalogs for all eight supported languages. Alignment must be operable with keyboard navigation as well as pointer input; current selection and point-pair status must be announced accessibly.

## Acceptance criteria

- A user can register a board photo using visible paired landmarks and explicitly confirm the result.
- The registration and sync preference survive closing and reopening the same board workspace.
- Pan and cursor-centred zoom initiated in either pane keep the same physical board region in view in the other pane, including when the photo is rotated and when the board is viewed from its mirrored bottom side.
- Turning sync off stops camera coupling without deleting the registration; turning it back on restores coupled navigation.
- Changed/relinked image bytes, a removed image, or a different board cannot silently reuse the old registration.
- Cancel, clear, malformed registration data, and poor-fit warnings leave the source files untouched and produce a recoverable UI state.
- Existing board and document navigation still work when registration is absent or sync is disabled.

## Verification plan

Add focused tests for paired-point registration state and persistence validation, bidirectional camera mapping (including zoom anchors, mirrored bottom view, and perspective maps), stale image identity handling, and UI accessibility/localization. Verify the split-view workflow manually with synthetic board/photo fixtures; do not add customer board files or identifying screenshots to the repository. Run the repository's prescribed test and build checks before preparing a pull request.
