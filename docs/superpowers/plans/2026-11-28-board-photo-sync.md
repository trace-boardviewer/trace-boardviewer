# Board photo synchronization implementation

- Add versioned sidecar persistence through the native board grant and preload. Validate each side independently and save atomically.
- Add the split-view controller for draft point pairs, fitting, document identity, side switching and camera mapping.
- Connect board, image and PDF picking and centre cameras using their existing coordinate transforms. Add localized controls and point markers.
- Check types and exercise camera mapping, side switching and persistence with synthetic content before proposing an upstream PR.
