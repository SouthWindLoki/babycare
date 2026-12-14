# reusable-test-environment Specification

## Purpose

Provide a stable, isolated environment for repeated Babycare regression and browser validation through both the local and Autoloop entry points.

## Requirements

### Requirement: Reusable Babycare test image

Babycare SHALL provide a versioned Docker image that runs its regression and browser tests with pinned Node and Chromium toolchains, isolated candidate files and temporary test data.

#### Scenario: Run the same image on an existing candidate

- **WHEN** the developer runs validation twice for a fixed candidate commit on the same host
- **THEN** both runs use the same test image identity and return separate logs and browser artifacts
- **AND** neither run creates a work order or connects to the deployed service

#### Scenario: Reuse the image from Autoloop

- **WHEN** Autoloop receives an authorized Babycare candidate validation request
- **THEN** it uses the same pinned runtime and browser as local validation and preserves the candidate-specific evidence

#### Scenario: The test environment is unavailable

- **WHEN** the test image, local HTTP listener or bundled browser fails the preflight
- **THEN** the executor reports an environment error before running candidate assertions or emitting a candidate rework event
