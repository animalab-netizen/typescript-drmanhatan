# @animalab-netizen/typescript-drmanhattan

`@animalab-netizen/typescript-drmanhattan` is the TypeScript member of the DrManhattan observability family.

Its purpose is to preserve the same event vocabulary already established in `kotlin-drmanhattan` while adapting naturally to web and server-side TypeScript.

The package provides a compact runtime for:

- immutable `Event`
- observer-based delivery
- enricher pipeline
- protocol lifecycle telemetry
- session-oriented tracking for stateful channels
- WebSocket-focused convenience helpers in the core runtime

The goal is to make event flow easier to standardize, easier to reason about, and less vulnerable to common mistakes around vendor coupling, protocol lifecycle tracking, retry visibility and message-oriented observability.

## Why Use DrManhattan

`@animalab-netizen/typescript-drmanhattan` is useful when a system needs observability but should not let transport or telemetry concerns leak into business code.

Typical gains include:

- a single event vocabulary across UI, network and protocol layers
- lower coupling to analytics, logging and monitoring vendors
- easier migration between providers because the domain emits neutral events
- more explicit communication timelines for stateful protocols
- better operational visibility during failures, retries and reconnect flows

In practice, this means teams can treat observability as part of architecture instead of as scattered implementation detail.

## Asynchronous Work

The package is especially useful in asynchronous and message-oriented systems.

Asynchrony usually makes systems harder to interpret because cause and effect are separated in time:

- a connection starts in one place
- a message arrives later in another place
- a retry is scheduled elsewhere
- an error is observed after the original action has already left the current call stack

`@animalab-netizen/typescript-drmanhattan` improves this by giving those steps a shared event model and a shared session context.

This helps teams:

- reconstruct communication timelines more reliably
- track retries and reconnects without inventing ad hoc logging everywhere
- correlate outbound intent with inbound outcomes
- expose protocol failures with enough metadata to support analysis and debugging
- keep asynchronous work observable without forcing domain code to know the final monitoring backend

## What DrManhattan Does Not Claim

`@animalab-netizen/typescript-drmanhattan` does not try to replace your network stack, your analytics provider or your monitoring backend.

It does not open WebSocket connections, execute HTTP calls or guarantee that every team will model events with identical naming conventions. The package is intentionally narrower than that: it standardizes event construction, enrichment and publication so the rest of the system can evolve without forcing the domain layer to know too much about the final destination of those events.

The reason is pragmatic: a communication observability package should make transport and vendor integration easier, not become another hard dependency that application code cannot escape later.

## Repository

- source: [github.com/animalab-netizen/typescript-drmanhattan](https://github.com/animalab-netizen/typescript-drmanhattan)

## Status

`@animalab-netizen/typescript-drmanhattan` is in early public release stage and evolving through incremental compatibility-safe improvements.

The API is usable and already validated through a separate consumer project, but it is still under refinement. Expect incremental improvements in publication maturity, adapter coverage and protocol semantics as the package evolves.

## Coordinates

- package: `@animalab-netizen/typescript-drmanhattan`
- repository: `typescript-drmanhattan`
- version: `0.1.2`

Installation:

```bash
npm install @animalab-netizen/typescript-drmanhattan
```

## API Stability Notes

Current guidance:

- prefer matching on explicit event names and attributes instead of coupling to transport callbacks directly
- keep telemetry vocabulary neutral so application code does not depend on a specific vendor
- use `ProtocolSessionTracker` when the important thing is the whole communication timeline rather than one isolated event
- do not treat internal packaging or workflow details as part of the product contract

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
- `DrManhattan`
- `ProtocolSessionTracker`
- `WebSocketSessionTracker`

Internal publication details, local scripts and workflow implementation details are intentionally not part of the product contract and may change without notice.

## Core Concepts

### 1. Event

`Event` is the immutable unit of observation in the package.

It gives the system:

- a stable event name
- explicit string attributes
- a simple representation that can be forwarded to logs, analytics, metrics or custom observers

### 2. Enricher

`EventEnricher` adds context without requiring the producer to know the final destination of the event.

Typical usage includes:

- app version
- platform
- environment
- protocol metadata
- transport-specific attributes

### 3. EventBus

`EventBus` publishes events to one or more observers.

This keeps event production separate from event handling, so application code does not need to bind directly to a specific monitoring vendor or output mechanism.

`DefaultEventBus` delivers observers in subscription order and isolates observer exceptions so a failing observer does not prevent later observers from receiving the same event. An optional error callback can be used to report those failures.

### 4. EventFactory

`EventFactory` is the main construction layer for common event categories.

It provides helpers for:

- screen events
- tap events
- HTTP failures
- protocol connection lifecycle
- message-oriented communication events
- WebSocket-specific convenience builders

### 5. Protocol Sessions

`ProtocolSessionTracker` and `WebSocketSessionTracker` provide a higher-level model for stateful communication.

This is the preferred abstraction when the important thing is not one isolated event, but the whole communication timeline:

- connection started
- connection opened
- inbound and outbound messages
- heartbeat signals
- reconnect scheduling
- failure
- close

## Protocol Coverage

`@animalab-netizen/typescript-drmanhattan` covers stateful and message-oriented protocols without depending on a specific transport engine.

This includes use cases such as:

- WebSocket
- SSE
- gRPC streaming
- MQTT
- custom TCP/UDP communication channels

The purpose is not transport execution. The purpose is observability of protocol lifecycle and message flow.

## Basic Example

```ts
import {
  CommonMetadata,
  DefaultEventBus,
  DrManhattan,
  EventFactory,
  HttpError,
} from "@animalab-netizen/typescript-drmanhattan";

const bus = new DefaultEventBus();
bus.subscribe({
  onEvent(event) {
    console.log(event.name, event.attributes);
  },
});

const tracker = new DrManhattan(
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

## WebSocket Example

```ts
import {
  CommonMetadata,
  DefaultEventBus,
  DrManhattan,
  EventFactory,
  ProtocolClose,
  ProtocolEndpoint,
  ProtocolFailure,
} from "@animalab-netizen/typescript-drmanhattan";

const bus = new DefaultEventBus();
bus.subscribe({
  onEvent(event) {
    console.log(`${event.name} ->`, event.attributes);
  },
});

const tracker = new DrManhattan(
  bus,
  new EventFactory({
    metadata: new CommonMetadata("1.0.0", {
      platform: "node",
      environment: "prod",
    }),
  })
);

const endpoint = new ProtocolEndpoint("chat", {
  address: "wss://socket.example.com",
  channel: "rooms/general",
});

tracker.webSocketConnectionStarted(endpoint, "ws-42");
tracker.webSocketConnectionOpened(endpoint, "ws-42");
tracker.webSocketMessageSent(endpoint, {
  operation: "join_room",
  type: "json",
  correlationId: "corr-1",
  sessionId: "ws-42",
});
tracker.webSocketMessageReceived(endpoint, {
  operation: "chat_message",
  type: "json",
  sizeBytes: 512,
  sessionId: "ws-42",
});
tracker.webSocketFailure(
  endpoint,
  new ProtocolFailure({
    code: "WS_TIMEOUT",
    type: "transport",
    message: "heartbeat timeout",
    retryable: true,
  }),
  "ws-42"
);
tracker.webSocketConnectionClosed(
  endpoint,
  new ProtocolClose({
    code: 1001,
    reason: "going away",
    graceful: false,
  }),
  "ws-42"
);
```

## Session Example

```ts
import {
  DefaultEventBus,
  DrManhattan,
  EventFactory,
  Protocol,
  ProtocolEndpoint,
} from "@animalab-netizen/typescript-drmanhattan";

const tracker = new DrManhattan(new DefaultEventBus(), new EventFactory());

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

## Consumer Project

The separate consumer project lives locally in this workspace at [typescript-drmanhattan-consumer](/Users/caiosanchezchristino/Desktop/drmanhattan-projects/typescript-drmanhattan-consumer).

Its purpose is to validate the real adoption mode:

- the package is installed through formal dependency resolution
- consumer code imports the package instead of reusing source files directly
- examples stay outside the core package boundary

## Publishing

See [PUBLICATION.md](/Users/caiosanchezchristino/Desktop/drmanhattan-projects/typescript-drmanhattan/PUBLICATION.md).

## Contributing

See [CONTRIBUTING.md](/Users/caiosanchezchristino/Desktop/drmanhattan-projects/typescript-drmanhattan/CONTRIBUTING.md).

## Changelog

See [CHANGELOG.md](/Users/caiosanchezchristino/Desktop/drmanhattan-projects/typescript-drmanhattan/CHANGELOG.md).

## License

Apache-2.0. See [LICENSE](/Users/caiosanchezchristino/Desktop/drmanhattan-projects/typescript-drmanhattan/LICENSE).

## Notes

- semantic parity with `kotlin-drmanhattan` matters more than textual symmetry
- browser and Node adapters should stay optional
