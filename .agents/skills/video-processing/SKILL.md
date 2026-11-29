---
name: video-processing
description: Implement video upload, S3/CloudFront, BullMQ recovery, FFmpeg HLS and secure playback.
---
# Video Processing

Read VIDEO_PROCESSING, SECURITY and media endpoints. Authorize lesson ownership via Core, validate actual size, use scoped direct upload. Persist job intent, stable queue ID and recovery; worker uses safe argument arrays, temp cleanup, bounded retries and output verification. Sign each HLS segment or scoped local URL; never expose storage directory. Test with actual MP4 and unauthorized access.

## Completion
Report files changed, commands run, actual results, blockers and any contract deviations. Respect AGENTS.md file ownership. Use official SDK documentation when a version-specific API is uncertain.
