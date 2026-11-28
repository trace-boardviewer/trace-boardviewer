# Boardview and photo synchronization

## Workflow

1. Open a PCB and show an attached image or PDF beside it. For a PDF, navigate to the page showing the physical board.
2. Choose **Align with board**. TRACE records the current board side and photo or PDF page. Mark at least three corresponding landmarks, alternating between boardview and document. Spread the points across the board and avoid a straight line.
3. Review numbered markers and the fit error. Add more pairs to improve coverage, undo the last point to correct a click, or cancel. Confirm to save and enable **Sync views**. The same controls let the user replace or clear one side's alignment.
4. Drag or zoom either pane. The other follows its centre and physical scale. Wheel zoom remains cursor centred in the pane receiving the gesture. Each pane retains its own rotation. If the mapped centre is outside the target's bounds or its zoom is limited, the target uses its nearest supported view. The next gesture recalculates from the pane receiving it.

Controls, picking and status announcements use the existing localization and accessibility conventions. During alignment, keyboard users can place a point at the centre of either pane after panning with the keyboard.

## Fitting and page selection

Use the existing similarity fit with the board side's mirror convention. Two distinct pairs mathematically determine translation, rotation and uniform scale. Require three non-collinear pairs so the fit has spare observations and TRACE can show disagreement. Accept additional pairs up to the existing registration library's point limit. Show residual error and ask the user to review a poor fit. Reject degenerate point sets. For photos taken at an angle, alignment can drift toward the edges. Perspective correction is outside this version's scope.

Store a separate alignment for each board side, with its document and, for a PDF, its page number. The two sides may use different pages of the same PDF, different documents, or different regions of the same page. PDF points use coordinates in the original unrotated page, independent of zoom and display rotation. Image points use original image pixels.

When the user flips the board in an active linked split view, open the saved document and page for the new side if available. If there is no usable alignment, pause synchronization. Manually browsing to another PDF page also pauses synchronization until the matching page is shown again. The last user gesture drives the link. Camera updates caused by following that gesture do not drive it back.

## Storage

Store the point pairs and sync preference in a versioned JSON sidecar named after the exact PCB filename, for example `board.brd.trace-alignment.json` beside `board.brd`. Store the PCB content identity and each alignment's document content identity, side and page number. Use board-relative paths as lookup hints so moving the whole folder preserves the links. Recompute the transform from the stored pairs.

Validate the sidecar before use. A different PCB or replacement document must never inherit a mapping. A temporarily missing document suspends synchronization and can resume when the same bytes are found. Ignore an invalid entry while keeping valid entries usable. Save atomically. If the PCB has no writable local path, allow session-only alignment and show that it cannot be saved beside the file. If a save fails, retain the last saved copy and report the failure.

## Acceptance

- Register a board against an image and against a PDF page using three or more pairs. Confirm that both panes can drive pan and zoom.
- Use one PDF with top and bottom on different pages, then use one page with both sides shown. Flip the board and check that the correct page and alignment are selected each time.
- Navigate away from a linked PDF page and back. Disable and re-enable sync. Confirm that manual navigation and alignment editing remain available.
- Reopen the board and move the PCB, sidecar and PDF together. Confirm that both side alignments restore. Check missing, changed, malformed and unwritable cases.
- Use synthetic PCB and PDF fixtures for the workflow and run the repository's prescribed checks before proposing a pull request.
