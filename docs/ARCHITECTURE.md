# Architecture
- `lib/geo`: pure math/time. `lib/data`: destinations. `lib/tracking`: schedule + engine (pure functions of UTC ms). `lib/providers`: TrackingProvider implementations (simulation now; official later).
- `hooks/useTracking.ts`: provider + clock (real/demo, saved in localStorage) -> TrackingState every 250ms.
- `components/map|dashboard|tracking|christmas|navigation`: UI only; no tracking math in components.
- Data flow: provider.getState(nowMs) -> TrackingState -> page -> map/dashboard/feed.
