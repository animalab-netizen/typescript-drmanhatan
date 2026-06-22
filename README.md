# @animalab-netizen/typescript-drmanhatan

`@animalab-netizen/typescript-drmanhatan` is the TypeScript member of the DrManhatan observability family.

Its purpose is to preserve the same event vocabulary already established in `kotlin-drmanhatan` while adapting naturally to web and server-side TypeScript.

## Scope

- immutable `Event`
- observer-based delivery
- enricher pipeline
- protocol lifecycle telemetry
- session-oriented tracking for stateful channels
- WebSocket-focused convenience helpers in the core runtime

## Coordinates

- package: `@animalab-netizen/typescript-drmanhatan`
- repository: `typescript-drmanhatan`
- version: `0.1.0`

Installation:

```bash
npm install @animalab-netizen/typescript-drmanhatan
```

## Public API

- `Event`
- `EventObserver`
- `EventEnricher`
- `EventBus`
- `DefaultEventBus`
- `CommonMetadata`
- `CommonMetadataEnricher`
- `HttpError`
- `Protocol`
- `ProtocolEndpoint`
- `ProtocolMessage`
- `ProtocolMessageDirection`
- `ProtocolFailure`
- `ProtocolClose`
- `EventFactory`
- `DrManhatan`
- `ProtocolSessionTracker`
- `WebSocketSessionTracker`

## Basic Example

```ts
import {
  CommonMetadata,
  DefaultEventBus,
  DrManhatan,
  EventFactory,
  HttpError,
} from "@animalab-netizen/typescript-drmanhatan";

const bus = new DefaultEventBus();
bus.subscribe({
  onEvent(event) {
    console.log(event.name, event.attributes);
  },
});

const tracker = new DrManhatan(
  bus,
  new EventFactory({
    metadata: new CommonMetadata("1.0.0", {
      platform: "web",
      environment: "prod",
    }),
  })
);

tracker.screenViewed("Home");
tracker.httpError("Checkout", new HttpError(500, { type: "server_error" }));
```

## Session Example

```ts
import {
  DefaultEventBus,
  DrManhatan,
  EventFactory,
  Protocol,
  ProtocolEndpoint,
} from "@animalab-netizen/typescript-drmanhatan";

const tracker = new DrManhatan(new DefaultEventBus(), new EventFactory());

const session = tracker.protocolSession(
  Protocol.Mqtt,
  new ProtocolEndpoint("broker"),
  "mqtt-9"
);

session.connectionStarted();
session.heartbeatSent("hb-out-1");
session.reconnectScheduled(2, 1500, "network_lost");
```

## Validation

```bash
npm test
```

## Notes

- semantic parity with `kotlin-drmanhatan` matters more than textual symmetry
- browser and Node adapters should stay optional
