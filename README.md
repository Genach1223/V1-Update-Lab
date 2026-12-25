# Wi-Fi 3D Optimizer V1 Update Lab


A dedicated development and testing environment for future updates to Wi-Fi 3D Optimizer V1.

Purpose

This repository is used to develop, test, and validate new features and improvements before integrating them into the official Japanese and English V1 editions.

It is intended to protect the stability of the public releases while allowing independent experimentation.

Development Targets

Planned Improvements

* Interactive 3D dimension display
* Building-wide width, depth, and height measurements
* Individual block dimension measurements
* Double-tap interaction for showing and hiding dimensions
* Automatic dimension display dismissal
* Improved smartphone usability
* UI and interaction refinements

Development Policy

* Keep the official V1 repositories separate from this testing environment.
* Test new features before integrating them into public releases.
* Verify both desktop and smartphone behavior.
* Maintain functional consistency between Japanese and English editions.
* Avoid introducing regressions to existing features.
* Preserve compatibility with existing project data and export formats.

Release Policy

Features developed here are not considered officially released until they have been reviewed, tested, and integrated into the official V1 repositories.

This repository is a development environment, not an official public release.

Project Relationship

* Japanese V1: https://genach1223.github.io/wifi-3d-optimizer/
* English V1: https://genach1223.github.io/Wi-Fi-3D-Optimizer-English-Edition-/
* V2 Development: https://genach1223.github.io/wifi-3d-optimizer-v2/

Disclaimer

Wi-Fi 3D Optimizer is an independent planning and estimation tool. Its calculations do not replace professional wireless network design, on-site measurements, or performance guarantees.

Copyright

Copyright (c) 2026 Genach1223. All Rights Reserved.

This repository contains development and testing materials for Wi-Fi 3D Optimizer V1.

Dimension Display Update

Current Update Scope

* 2D Floor View: Tapping a zone displays its width, depth, and area.
* 3D Building View: The overall building width, depth, and height are displayed with automatically positioned dimension lines, arrows, and labels.
* Existing 3D rotation gestures remain unchanged.
* Double-tap gestures are not included in this update.

Future Extension Possibility

3D double-tap interaction may be considered in a future update to display detailed dimensions for individual floors or zones.

This feature is reserved for future consideration and is not part of the current implementation scope.
