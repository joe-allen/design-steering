# Changelog

## [0.6.0](https://github.com/joe-allen/design-steering/compare/v0.5.0...v0.6.0) (2026-12-31)


### Features

* **viewer:** confirm when a run is saved ([#31](https://github.com/joe-allen/design-steering/issues/31)) ([bfe06b5](https://github.com/joe-allen/design-steering/commit/bfe06b50068afe860ef360769e1680578dcd45a2))


### Bug Fixes

* **viewer:** stop reporting missing project folders after a run ([#34](https://github.com/joe-allen/design-steering/issues/34)) ([1e5f5e4](https://github.com/joe-allen/design-steering/commit/1e5f5e4e22bce640adfbf6c919ac004234858524))

## [0.5.0](https://github.com/joe-allen/design-steering/compare/v0.4.0...v0.5.0) (2026-12-22)


### Features

* add critique PDF export and fix slow fetch and viewer layout ([#23](https://github.com/joe-allen/design-steering/issues/23)) ([c2b2538](https://github.com/joe-allen/design-steering/commit/c2b2538aa1fc2ace17d460171950aa82b64fef16))
* polish UI with dialogs, sticky toolbars and shadcn controls ([#30](https://github.com/joe-allen/design-steering/issues/30)) ([ec63d65](https://github.com/joe-allen/design-steering/commit/ec63d654819248ccf5ea75100f5f4d652357578e))
* **settings:** add button sounds toggle and credit ([#28](https://github.com/joe-allen/design-steering/issues/28)) ([3c804e4](https://github.com/joe-allen/design-steering/commit/3c804e488afba0c70c4fcd91030aee04e81c9efb))
* **settings:** add English/Spanish interface language picker with Wu… ([#21](https://github.com/joe-allen/design-steering/issues/21)) ([86bb1a2](https://github.com/joe-allen/design-steering/commit/86bb1a2f04112cef94ae941f2c79008b9e904185))


### Bug Fixes

* **viewer:** keep images whole in PDF export and polish the critique screen ([#29](https://github.com/joe-allen/design-steering/issues/29)) ([39eb6e8](https://github.com/joe-allen/design-steering/commit/39eb6e8c4192137e045ed36c5cd2ea5722c56395))
* **viewer:** tidy sidebar scrolling, pointer cursor, run list order a… ([#25](https://github.com/joe-allen/design-steering/issues/25)) ([c2c1038](https://github.com/joe-allen/design-steering/commit/c2c1038f06afb4a9910a8ea24cbc5b0911da99e6))

## [0.4.0](https://github.com/joe-allen/design-steering/compare/v0.3.0...v0.4.0) (2026-12-01)


### Features

* **runner:** order frames by lowest pin, show app version, fold titl… ([#17](https://github.com/joe-allen/design-steering/issues/17)) ([158299d](https://github.com/joe-allen/design-steering/commit/158299dca63a084199e300adb331a51e662e9f43))
* **viewer:** draw pin circles over clean frame images ([#15](https://github.com/joe-allen/design-steering/issues/15)) ([ac02535](https://github.com/joe-allen/design-steering/commit/ac025352d63df4252f27ab81040ac46b9bb22ff2))

## [0.3.0](https://github.com/joe-allen/design-steering/compare/v0.2.0...v0.3.0) (2026-11-25)


### Features

* **viewer:** view frame images full size and review changes in a mod… ([#14](https://github.com/joe-allen/design-steering/issues/14)) ([0ea5031](https://github.com/joe-allen/design-steering/commit/0ea50319870ef1b8869cdf79789b9e062d1d4909))


### Bug Fixes

* **runner:** match Figma pins with page-scoped layer reads ([#12](https://github.com/joe-allen/design-steering/issues/12)) ([1b95ec4](https://github.com/joe-allen/design-steering/commit/1b95ec46f41049ea539b5673d455e7e4c23a54cc))

## [0.2.0](https://github.com/joe-allen/design-steering/compare/v0.1.1...v0.2.0) (2026-11-23)


### Features

* **viewer:** push replies to Figma ([#9](https://github.com/joe-allen/design-steering/issues/9)) ([ad6a363](https://github.com/joe-allen/design-steering/commit/ad6a363f6cea5caba1f1ee84d59a986f627f382c))

## [0.1.1](https://github.com/joe-allen/design-steering/compare/v0.1.0...v0.1.1) (2026-11-19)


### Bug Fixes

* **packaging:** ad-hoc sign the macOS app so macOS no longer says it is damaged ([#7](https://github.com/joe-allen/design-steering/issues/7)) ([f5e2924](https://github.com/joe-allen/design-steering/commit/f5e29244780ccce3039b1211d0effb0db601f33e))

## 0.1.0 (2026-11-19)

First release of Design Steering. It pulls the comments from one Figma page and turns them into a markdown design critique, with a screenshot of each commented frame marked with numbered pins. Use it as a desktop app for macOS and Windows, or run the same two scripts from the command line.

- Get comments for a Figma page, see the critique rendered, and sync it again later
- Browse, search and remove past runs in History
- Download a run's markdown, comments and images as a folder
- Settings for the Figma token, frame images, comment authors and the Node path, with the app version shown

Requires Node.js 22.9 or later. The installers are not signed; see the README for first-launch steps. **The Windows installer is built and checked automatically but has not yet been tested on a Windows PC.**
