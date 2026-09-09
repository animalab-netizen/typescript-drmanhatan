export type Attributes = Readonly<Record<string, string>>;

function mergeAttributes(...parts: Array<Attributes | undefined>): Readonly<Record<string, string>> {
  const merged: Record<string, string> = {};

  for (const part of parts) {
    if (!part) {
      continue;
    }

    Object.assign(merged, part);
  }

  return Object.freeze(merged);
}

export class Event {
  public readonly name: string;
  public readonly attributes: Readonly<Record<string, string>>;

  public constructor(name: string, attributes: Attributes = {}) {
    this.name = name;
    this.attributes = mergeAttributes(attributes);
  }

  public withAttribute(key: string, value: string): Event {
    return new Event(this.name, mergeAttributes(this.attributes, { [key]: value }));
  }

  public withAttributes(values: Attributes): Event {
    return new Event(this.name, mergeAttributes(this.attributes, values));
  }
}

export interface EventObserver {
  onEvent(event: Event): void;
}

export interface EventEnricher {
  enrich(event: Event): Event;
}

export interface EventBus {
  subscribe(observer: EventObserver): void;
  unsubscribe(observer: EventObserver): void;
  publish(event: Event): void;
}

export type ObserverErrorHandler = (observer: EventObserver, event: Event, error: unknown) => void;

export class DefaultEventBus implements EventBus {
  private readonly observers: EventObserver[] = [];
  private readonly enrichers: readonly EventEnricher[];
  private readonly onObserverError: ObserverErrorHandler | undefined;

  public constructor(options: {
    enrichers?: readonly EventEnricher[];
    onObserverError?: ObserverErrorHandler;
  } = {}) {
    this.enrichers = options.enrichers ?? [];
    this.onObserverError = options.onObserverError;
  }

  public subscribe(observer: EventObserver): void {
    this.observers.push(observer);
  }

  public unsubscribe(observer: EventObserver): void {
    const index = this.observers.indexOf(observer);
    if (index >= 0) {
      this.observers.splice(index, 1);
    }
  }

  public publish(event: Event): void {
    const enrichedEvent = this.enrichers.reduce((current, enricher) => enricher.enrich(current), event);

    for (const observer of [...this.observers]) {
      try {
        observer.onEvent(enrichedEvent);
      } catch (error) {
        this.onObserverError?.(observer, enrichedEvent, error);
      }
    }
  }
}

export class CommonMetadata {
  public readonly appVersion: string;
  public readonly platform: string | undefined;
  public readonly environment: string | undefined;
  public readonly extra: Readonly<Record<string, string>>;

  public constructor(
    appVersion: string,
    options: {
      platform?: string;
      environment?: string;
      extra?: Attributes;
    } = {}
  ) {
    this.appVersion = appVersion;
    this.platform = options.platform;
    this.environment = options.environment;
    this.extra = mergeAttributes(options.extra);
  }

  public asAttributes(): Readonly<Record<string, string>> {
    const attributes: Record<string, string> = {
      "app.version": this.appVersion
    };

    if (this.platform) {
      attributes["platform"] = this.platform;
    }

    if (this.environment) {
      attributes["environment"] = this.environment;
    }

    Object.assign(attributes, this.extra);
    return Object.freeze(attributes);
  }
}

export class CommonMetadataEnricher implements EventEnricher {
  private readonly metadata: CommonMetadata;

  public constructor(metadata: CommonMetadata) {
    this.metadata = metadata;
  }

  public enrich(event: Event): Event {
    return event.withAttributes(this.metadata.asAttributes());
  }
}

export class HttpError {
  public readonly code: number;
  public readonly type: string | undefined;
  public readonly message: string | undefined;

  public constructor(code: number, options: { type?: string; message?: string } = {}) {
    this.code = code;
    this.type = options.type;
    this.message = options.message;
  }
}

export class Protocol {
  public static readonly Http: Protocol = new Protocol("http");
  public static readonly WebSocket: Protocol = new Protocol("websocket");
  public static readonly ServerSentEvents: Protocol = new Protocol("sse");
  public static readonly Grpc: Protocol = new Protocol("grpc");
  public static readonly Mqtt: Protocol = new Protocol("mqtt");
  public static readonly Tcp: Protocol = new Protocol("tcp");
  public static readonly Udp: Protocol = new Protocol("udp");

  public readonly name: string;

  public constructor(name: string) {
    this.name = name;
  }
}

export class ProtocolEndpoint {
  public readonly name: string;
  public readonly address: string | undefined;
  public readonly channel: string | undefined;

  public constructor(name: string, options: { address?: string; channel?: string } = {}) {
    this.name = name;
    this.address = options.address;
    this.channel = options.channel;
  }

  public asAttributes(): Readonly<Record<string, string>> {
    const attributes: Record<string, string> = {
      "endpoint.name": this.name
    };

    if (this.address) {
      attributes["endpoint.address"] = this.address;
    }

    if (this.channel) {
      attributes["endpoint.channel"] = this.channel;
    }

    return Object.freeze(attributes);
  }
}

export enum ProtocolMessageDirection {
  INBOUND = "inbound",
  OUTBOUND = "outbound"
}

export class ProtocolMessage {
  public readonly direction: ProtocolMessageDirection;
  public readonly operation: string | undefined;
  public readonly type: string | undefined;
  public readonly correlationId: string | undefined;
  public readonly sizeBytes: number | undefined;
  public readonly attributes: Readonly<Record<string, string>>;

  public constructor(
    direction: ProtocolMessageDirection,
    options: {
      operation?: string;
      type?: string;
      correlationId?: string;
      sizeBytes?: number;
      attributes?: Attributes;
    } = {}
  ) {
    this.direction = direction;
    this.operation = options.operation;
    this.type = options.type;
    this.correlationId = options.correlationId;
    this.sizeBytes = options.sizeBytes;
    this.attributes = mergeAttributes(options.attributes);
  }

  public asAttributes(): Readonly<Record<string, string>> {
    const attributes: Record<string, string> = {
      "message.direction": this.direction
    };

    if (this.operation) {
      attributes["message.operation"] = this.operation;
    }

    if (this.type) {
      attributes["message.type"] = this.type;
    }

    if (this.correlationId) {
      attributes["message.correlation_id"] = this.correlationId;
    }

    if (this.sizeBytes !== undefined) {
      attributes["message.size_bytes"] = String(this.sizeBytes);
    }

    Object.assign(attributes, this.attributes);
    return Object.freeze(attributes);
  }
}

export class ProtocolFailure {
  public readonly code: string | undefined;
  public readonly type: string | undefined;
  public readonly message: string | undefined;
  public readonly retryable: boolean | undefined;
  public readonly attributes: Readonly<Record<string, string>>;

  public constructor(options: {
    code?: string;
    type?: string;
    message?: string;
    retryable?: boolean;
    attributes?: Attributes;
  } = {}) {
    this.code = options.code;
    this.type = options.type;
    this.message = options.message;
    this.retryable = options.retryable;
    this.attributes = mergeAttributes(options.attributes);
  }

  public asAttributes(): Readonly<Record<string, string>> {
    const attributes: Record<string, string> = {};

    if (this.code) {
      attributes["error.code"] = this.code;
    }

    if (this.type) {
      attributes["error.type"] = this.type;
    }

    if (this.message) {
      attributes["error.message"] = this.message;
    }

    if (this.retryable !== undefined) {
      attributes["error.retryable"] = String(this.retryable);
    }

    Object.assign(attributes, this.attributes);
    return Object.freeze(attributes);
  }
}

export class ProtocolClose {
  public readonly code: number | undefined;
  public readonly reason: string | undefined;
  public readonly graceful: boolean | undefined;
  public readonly attributes: Readonly<Record<string, string>>;

  public constructor(options: {
    code?: number;
    reason?: string;
    graceful?: boolean;
    attributes?: Attributes;
  } = {}) {
    this.code = options.code;
    this.reason = options.reason;
    this.graceful = options.graceful;
    this.attributes = mergeAttributes(options.attributes);
  }

  public asAttributes(): Readonly<Record<string, string>> {
    const attributes: Record<string, string> = {};

    if (this.code !== undefined) {
      attributes["close.code"] = String(this.code);
    }

    if (this.reason) {
      attributes["close.reason"] = this.reason;
    }

    if (this.graceful !== undefined) {
      attributes["close.graceful"] = String(this.graceful);
    }

    Object.assign(attributes, this.attributes);
    return Object.freeze(attributes);
  }
}

export class EventFactory {
  private readonly enrichers: readonly EventEnricher[];

  public constructor(options: {
    metadata?: CommonMetadata;
    customEnrichers?: readonly EventEnricher[];
  } = {}) {
    const enrichers: EventEnricher[] = [];

    if (options.metadata) {
      enrichers.push(new CommonMetadataEnricher(options.metadata));
    }

    if (options.customEnrichers) {
      enrichers.push(...options.customEnrichers);
    }

    this.enrichers = enrichers;
  }

  public screenViewed(screenName: string): Event {
    return this.enrich(new Event("screen_viewed", { "screen.name": screenName }));
  }

  public tap(screenName: string, action: string): Event {
    return this.enrich(new Event("tap", { "screen.name": screenName, "event.action": action }));
  }

  public httpError(screenName: string, error: HttpError): Event {
    const attributes: Record<string, string> = {
      "screen.name": screenName,
      "error.code": String(error.code)
    };

    if (error.type) {
      attributes["error.type"] = error.type;
    }

    if (error.message) {
      attributes["error.message"] = error.message;
    }

    return this.enrich(new Event("http_error", attributes));
  }

  public custom(name: string, attributes: Attributes = {}): Event {
    return this.enrich(new Event(name, attributes));
  }

  public protocolConnectionStarted(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    sessionId?: string,
    attributes: Attributes = {}
  ): Event {
    return this.enrichProtocolEvent("protocol_connection_started", protocol, endpoint, sessionId, attributes);
  }

  public protocolConnectionOpened(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    sessionId?: string,
    attributes: Attributes = {}
  ): Event {
    return this.enrichProtocolEvent("protocol_connection_opened", protocol, endpoint, sessionId, attributes);
  }

  public protocolMessage(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    message: ProtocolMessage,
    sessionId?: string
  ): Event {
    return this.enrichProtocolEvent("protocol_message", protocol, endpoint, sessionId, message.asAttributes());
  }

  public protocolConnectionClosed(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    close: ProtocolClose = new ProtocolClose(),
    sessionId?: string
  ): Event {
    return this.enrichProtocolEvent("protocol_connection_closed", protocol, endpoint, sessionId, close.asAttributes());
  }

  public protocolFailure(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    failure: ProtocolFailure,
    sessionId?: string
  ): Event {
    return this.enrichProtocolEvent("protocol_failure", protocol, endpoint, sessionId, failure.asAttributes());
  }

  public protocolReconnectScheduled(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    attempt: number,
    delayMillis: number,
    reason?: string,
    sessionId?: string,
    attributes: Attributes = {}
  ): Event {
    const reconnectAttributes: Record<string, string> = {
      "reconnect.attempt": String(attempt),
      "reconnect.delay_ms": String(delayMillis)
    };

    if (reason) {
      reconnectAttributes["reconnect.reason"] = reason;
    }

    Object.assign(reconnectAttributes, attributes);

    return this.enrichProtocolEvent(
      "protocol_reconnect_scheduled",
      protocol,
      endpoint,
      sessionId,
      reconnectAttributes
    );
  }

  public webSocketConnectionStarted(endpoint: ProtocolEndpoint, sessionId?: string, attributes: Attributes = {}): Event {
    return this.protocolConnectionStarted(Protocol.WebSocket, endpoint, sessionId, attributes);
  }

  public webSocketConnectionOpened(endpoint: ProtocolEndpoint, sessionId?: string, attributes: Attributes = {}): Event {
    return this.protocolConnectionOpened(Protocol.WebSocket, endpoint, sessionId, attributes);
  }

  public webSocketMessageSent(
    endpoint: ProtocolEndpoint,
    options: {
      operation?: string;
      type?: string;
      correlationId?: string;
      sizeBytes?: number;
      sessionId?: string;
      attributes?: Attributes;
    } = {}
  ): Event {
    return this.protocolMessage(
      Protocol.WebSocket,
      endpoint,
      new ProtocolMessage(ProtocolMessageDirection.OUTBOUND, options),
      options.sessionId
    );
  }

  public webSocketMessageReceived(
    endpoint: ProtocolEndpoint,
    options: {
      operation?: string;
      type?: string;
      correlationId?: string;
      sizeBytes?: number;
      sessionId?: string;
      attributes?: Attributes;
    } = {}
  ): Event {
    return this.protocolMessage(
      Protocol.WebSocket,
      endpoint,
      new ProtocolMessage(ProtocolMessageDirection.INBOUND, options),
      options.sessionId
    );
  }

  public webSocketConnectionClosed(
    endpoint: ProtocolEndpoint,
    close: ProtocolClose = new ProtocolClose(),
    sessionId?: string
  ): Event {
    return this.protocolConnectionClosed(Protocol.WebSocket, endpoint, close, sessionId);
  }

  public webSocketFailure(endpoint: ProtocolEndpoint, failure: ProtocolFailure, sessionId?: string): Event {
    return this.protocolFailure(Protocol.WebSocket, endpoint, failure, sessionId);
  }

  public webSocketReconnectScheduled(
    endpoint: ProtocolEndpoint,
    attempt: number,
    delayMillis: number,
    reason?: string,
    sessionId?: string,
    attributes: Attributes = {}
  ): Event {
    return this.protocolReconnectScheduled(
      Protocol.WebSocket,
      endpoint,
      attempt,
      delayMillis,
      reason,
      sessionId,
      attributes
    );
  }

  private enrich(event: Event): Event {
    return this.enrichers.reduce((current, enricher) => enricher.enrich(current), event);
  }

  private enrichProtocolEvent(
    name: string,
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    sessionId: string | undefined,
    attributes: Attributes
  ): Event {
    const protocolAttributes: Record<string, string> = {
      "protocol.name": protocol.name,
      ...endpoint.asAttributes(),
      ...attributes
    };

    if (sessionId) {
      protocolAttributes["session.id"] = sessionId;
    }

    return this.enrich(new Event(name, protocolAttributes));
  }
}

export class DrManhattan {
  private readonly bus: EventBus;
  private readonly factory: EventFactory;

  public constructor(bus: EventBus, factory: EventFactory) {
    this.bus = bus;
    this.factory = factory;
  }

  public publish(event: Event): void {
    this.bus.publish(event);
  }

  public screenViewed(screenName: string): void {
    this.publish(this.factory.screenViewed(screenName));
  }

  public tap(screenName: string, action: string): void {
    this.publish(this.factory.tap(screenName, action));
  }

  public httpError(screenName: string, error: HttpError): void {
    this.publish(this.factory.httpError(screenName, error));
  }

  public custom(name: string, attributes: Attributes = {}): void {
    this.publish(this.factory.custom(name, attributes));
  }

  public protocolConnectionStarted(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    sessionId?: string,
    attributes: Attributes = {}
  ): void {
    this.publish(this.factory.protocolConnectionStarted(protocol, endpoint, sessionId, attributes));
  }

  public protocolConnectionOpened(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    sessionId?: string,
    attributes: Attributes = {}
  ): void {
    this.publish(this.factory.protocolConnectionOpened(protocol, endpoint, sessionId, attributes));
  }

  public protocolMessage(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    message: ProtocolMessage,
    sessionId?: string
  ): void {
    this.publish(this.factory.protocolMessage(protocol, endpoint, message, sessionId));
  }

  public protocolConnectionClosed(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    close: ProtocolClose = new ProtocolClose(),
    sessionId?: string
  ): void {
    this.publish(this.factory.protocolConnectionClosed(protocol, endpoint, close, sessionId));
  }

  public protocolFailure(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    failure: ProtocolFailure,
    sessionId?: string
  ): void {
    this.publish(this.factory.protocolFailure(protocol, endpoint, failure, sessionId));
  }

  public protocolReconnectScheduled(
    protocol: Protocol,
    endpoint: ProtocolEndpoint,
    attempt: number,
    delayMillis: number,
    reason?: string,
    sessionId?: string,
    attributes: Attributes = {}
  ): void {
    this.publish(
      this.factory.protocolReconnectScheduled(protocol, endpoint, attempt, delayMillis, reason, sessionId, attributes)
    );
  }

  public webSocketConnectionStarted(endpoint: ProtocolEndpoint, sessionId?: string, attributes: Attributes = {}): void {
    this.publish(this.factory.webSocketConnectionStarted(endpoint, sessionId, attributes));
  }

  public webSocketConnectionOpened(endpoint: ProtocolEndpoint, sessionId?: string, attributes: Attributes = {}): void {
    this.publish(this.factory.webSocketConnectionOpened(endpoint, sessionId, attributes));
  }

  public webSocketMessageSent(
    endpoint: ProtocolEndpoint,
    options: {
      operation?: string;
      type?: string;
      correlationId?: string;
      sizeBytes?: number;
      sessionId?: string;
      attributes?: Attributes;
    } = {}
  ): void {
    this.publish(this.factory.webSocketMessageSent(endpoint, options));
  }

  public webSocketMessageReceived(
    endpoint: ProtocolEndpoint,
    options: {
      operation?: string;
      type?: string;
      correlationId?: string;
      sizeBytes?: number;
      sessionId?: string;
      attributes?: Attributes;
    } = {}
  ): void {
    this.publish(this.factory.webSocketMessageReceived(endpoint, options));
  }

  public webSocketConnectionClosed(
    endpoint: ProtocolEndpoint,
    close: ProtocolClose = new ProtocolClose(),
    sessionId?: string
  ): void {
    this.publish(this.factory.webSocketConnectionClosed(endpoint, close, sessionId));
  }

  public webSocketFailure(endpoint: ProtocolEndpoint, failure: ProtocolFailure, sessionId?: string): void {
    this.publish(this.factory.webSocketFailure(endpoint, failure, sessionId));
  }

  public webSocketReconnectScheduled(
    endpoint: ProtocolEndpoint,
    attempt: number,
    delayMillis: number,
    reason?: string,
    sessionId?: string,
    attributes: Attributes = {}
  ): void {
    this.publish(this.factory.webSocketReconnectScheduled(endpoint, attempt, delayMillis, reason, sessionId, attributes));
  }

  public protocolSession(protocol: Protocol, endpoint: ProtocolEndpoint, sessionId?: string): ProtocolSessionTracker {
    return new ProtocolSessionTracker(this, protocol, endpoint, sessionId);
  }

  public webSocketSession(endpoint: ProtocolEndpoint, sessionId?: string): WebSocketSessionTracker {
    return new WebSocketSessionTracker(this, endpoint, sessionId);
  }
}

export class ProtocolSessionTracker {
  protected readonly drManhattan: DrManhattan;
  protected readonly protocol: Protocol;
  public readonly endpoint: ProtocolEndpoint;
  public readonly sessionId: string | undefined;

  public constructor(drManhattan: DrManhattan, protocol: Protocol, endpoint: ProtocolEndpoint, sessionId?: string) {
    this.drManhattan = drManhattan;
    this.protocol = protocol;
    this.endpoint = endpoint;
    this.sessionId = sessionId;
  }

  public connectionStarted(attributes: Attributes = {}): void {
    this.drManhattan.protocolConnectionStarted(this.protocol, this.endpoint, this.sessionId, attributes);
  }

  public connectionOpened(attributes: Attributes = {}): void {
    this.drManhattan.protocolConnectionOpened(this.protocol, this.endpoint, this.sessionId, attributes);
  }

  public message(message: ProtocolMessage): void {
    this.drManhattan.protocolMessage(this.protocol, this.endpoint, message, this.sessionId);
  }

  public inboundMessage(
    options: {
      operation?: string;
      type?: string;
      correlationId?: string;
      sizeBytes?: number;
      attributes?: Attributes;
    } = {}
  ): void {
    this.message(new ProtocolMessage(ProtocolMessageDirection.INBOUND, options));
  }

  public outboundMessage(
    options: {
      operation?: string;
      type?: string;
      correlationId?: string;
      sizeBytes?: number;
      attributes?: Attributes;
    } = {}
  ): void {
    this.message(new ProtocolMessage(ProtocolMessageDirection.OUTBOUND, options));
  }

  public heartbeatSent(correlationId?: string, attributes: Attributes = {}): void {
    const options: {
      operation: string;
      type: string;
      correlationId?: string;
      attributes: Attributes;
    } = {
      operation: "heartbeat",
      type: "heartbeat",
      attributes
    };

    if (correlationId !== undefined) {
      options.correlationId = correlationId;
    }

    this.outboundMessage(options);
  }

  public heartbeatReceived(correlationId?: string, attributes: Attributes = {}): void {
    const options: {
      operation: string;
      type: string;
      correlationId?: string;
      attributes: Attributes;
    } = {
      operation: "heartbeat",
      type: "heartbeat",
      attributes
    };

    if (correlationId !== undefined) {
      options.correlationId = correlationId;
    }

    this.inboundMessage(options);
  }

  public reconnectScheduled(attempt: number, delayMillis: number, reason?: string, attributes: Attributes = {}): void {
    this.drManhattan.protocolReconnectScheduled(
      this.protocol,
      this.endpoint,
      attempt,
      delayMillis,
      reason,
      this.sessionId,
      attributes
    );
  }

  public failure(failure: ProtocolFailure): void {
    this.drManhattan.protocolFailure(this.protocol, this.endpoint, failure, this.sessionId);
  }

  public closed(close: ProtocolClose = new ProtocolClose()): void {
    this.drManhattan.protocolConnectionClosed(this.protocol, this.endpoint, close, this.sessionId);
  }
}

export class WebSocketSessionTracker extends ProtocolSessionTracker {
  public constructor(drManhattan: DrManhattan, endpoint: ProtocolEndpoint, sessionId?: string) {
    super(drManhattan, Protocol.WebSocket, endpoint, sessionId);
  }
}
