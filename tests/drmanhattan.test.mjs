import test from "node:test";
import assert from "node:assert/strict";

import {
  CommonMetadata,
  DefaultEventBus,
  DrManhattan,
  Event,
  EventFactory,
  HttpError,
  Protocol,
  ProtocolClose,
  ProtocolEndpoint,
  ProtocolFailure
} from "../dist/index.js";

test("event factory enriches common metadata and custom attributes", () => {
  const factory = new EventFactory({
    metadata: new CommonMetadata("1.0.0", {
      platform: "web",
      environment: "prod"
    })
  });

  const event = factory.custom("custom_event", { feature: "chat" });

  assert.equal(event.name, "custom_event");
  assert.equal(event.attributes["feature"], "chat");
  assert.equal(event.attributes["app.version"], "1.0.0");
  assert.equal(event.attributes["platform"], "web");
  assert.equal(event.attributes["environment"], "prod");
});

test("default event bus keeps observer order and isolates observer failure", () => {
  const deliveries = [];
  const errors = [];
  const bus = new DefaultEventBus({
    onObserverError: (_observer, _event, error) => errors.push(error)
  });

  bus.subscribe({
    onEvent() {
      deliveries.push("first");
      throw new Error("boom");
    }
  });
  bus.subscribe({
    onEvent() {
      deliveries.push("second");
    }
  });

  bus.publish(new Event("ordered"));

  assert.deepEqual(deliveries, ["first", "second"]);
  assert.equal(errors.length, 1);
});

test("drmanhattan publishes websocket lifecycle and failure events", () => {
  const events = [];
  const bus = new DefaultEventBus();
  bus.subscribe({
    onEvent(event) {
      events.push(event);
    }
  });

  const tracker = new DrManhattan(
    bus,
    new EventFactory({
      metadata: new CommonMetadata("1.0.0")
    })
  );

  const endpoint = new ProtocolEndpoint("chat", {
    address: "wss://socket.example.com",
    channel: "rooms/general"
  });

  tracker.webSocketConnectionStarted(endpoint, "ws-42");
  tracker.webSocketMessageSent(endpoint, {
    operation: "join_room",
    type: "json",
    correlationId: "corr-1",
    sessionId: "ws-42"
  });
  tracker.webSocketFailure(
    endpoint,
    new ProtocolFailure({
      code: "WS_TIMEOUT",
      type: "transport",
      message: "heartbeat timeout",
      retryable: true
    }),
    "ws-42"
  );

  assert.equal(events.length, 3);
  assert.equal(events[0].name, "protocol_connection_started");
  assert.equal(events[1].attributes["message.direction"], "outbound");
  assert.equal(events[1].attributes["message.operation"], "join_room");
  assert.equal(events[2].name, "protocol_failure");
  assert.equal(events[2].attributes["error.retryable"], "true");
});

test("protocol session tracker emits heartbeat and reconnect events", () => {
  const events = [];
  const bus = new DefaultEventBus();
  bus.subscribe({
    onEvent(event) {
      events.push(event);
    }
  });

  const tracker = new DrManhattan(bus, new EventFactory());
  const session = tracker.protocolSession(
    Protocol.Mqtt,
    new ProtocolEndpoint("broker"),
    "mqtt-9"
  );

  session.heartbeatSent("hb-out-1");
  session.heartbeatReceived("hb-in-1");
  session.reconnectScheduled(2, 1500, "network_lost");
  session.closed(
    new ProtocolClose({
      code: 1001,
      reason: "going away",
      graceful: false
    })
  );

  assert.equal(events.length, 4);
  assert.equal(events[0].attributes["message.operation"], "heartbeat");
  assert.equal(events[0].attributes["message.direction"], "outbound");
  assert.equal(events[1].attributes["message.direction"], "inbound");
  assert.equal(events[2].attributes["reconnect.attempt"], "2");
  assert.equal(events[3].attributes["close.code"], "1001");
});

test("http error maps screen and error attributes", () => {
  const event = new EventFactory().httpError(
    "Checkout",
    new HttpError(503, {
      type: "maintenance",
      message: "temporarily unavailable"
    })
  );

  assert.equal(event.name, "http_error");
  assert.equal(event.attributes["screen.name"], "Checkout");
  assert.equal(event.attributes["error.code"], "503");
  assert.equal(event.attributes["error.type"], "maintenance");
});
