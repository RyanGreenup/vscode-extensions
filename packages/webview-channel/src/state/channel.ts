// The channel: typed events and requests over a transport, with every
// incoming payload validated against the protocol's schemas.
//
// The host side queues what it sends until the page reports that it is
// ready, so nothing is lost while the page loads. The webview side sends
// at once: the extension is always listening.

import type { Envelope } from "../core/envelope.js";
import type { Protocol, Side } from "../core/protocol.js";
import type { Dispatcher } from "./dispatch.js";
import type { PendingRequests } from "./requests.js";
import type { Transport } from "./transport.js";
import type {
  Channel,
  ChannelOptions,
  HostChannel,
  WebviewChannel,
} from "./types.js";

import {
  eventEnvelope,
  readyEnvelope,
  requestEnvelope,
  responseEnvelope,
  toEnvelope,
} from "../core/envelope.js";
import { createDispatcher } from "./dispatch.js";
import { createPendingRequests } from "./requests.js";
import { ChannelError } from "./types.js";

const DEFAULT_TIMEOUT_MS = 10_000;

/** A channel before the protocol types are put on it. */
interface Endpoint {
  readonly channel: Channel<Side, Side>;
  readonly attach: (transport: Transport, open: boolean) => void;
  readonly detach: () => void;
  readonly isOpen: () => boolean;
  readonly sendNow: (envelope: Envelope) => void;
}

interface Link {
  transport: Transport | undefined;
  unlisten: () => void;
  open: boolean;
  queue: Envelope[];
  nextId: number;
}

const defaultOnError = (error: ChannelError): void => {
  // The default only; pass onError to route these elsewhere.
  // oxlint-disable-next-line no-console
  console.error(error);
};

const notListening = (): void => {
  // Not listening yet.
};

const isRequest = (envelope: Envelope, id?: number): boolean =>
  envelope.kind === "request" && (id === undefined || envelope.id === id);

/**
 * Make the handler for whatever arrives on the transport.
 *
 * @param parts - Where each kind of envelope goes.
 * @returns The handler.
 */
const createReceiver =
  (parts: {
    readonly dispatcher: Dispatcher;
    readonly pending: PendingRequests;
    readonly open: () => void;
    readonly sendNow: (envelope: Envelope) => void;
  }) =>
  async (message: unknown): Promise<void> => {
    const envelope = toEnvelope(message);
    if (envelope?.kind === "ready") {
      parts.open();
    } else if (envelope?.kind === "event") {
      await parts.dispatcher.event(envelope.type, envelope.payload);
    } else if (envelope?.kind === "request") {
      const answer = await parts.dispatcher.request(
        envelope.type,
        envelope.payload,
      );
      parts.sendNow(responseEnvelope(envelope.id, answer));
    } else if (envelope?.kind === "response") {
      await parts.pending.answer(envelope.id, envelope);
    }
  };

/**
 * Put the public methods on the parts of an endpoint.
 *
 * @param parts - The pieces the methods use.
 * @returns The loosely typed channel.
 */
const createMethods = (parts: {
  readonly outgoing: Side;
  readonly dispatcher: Dispatcher;
  readonly pending: PendingRequests;
  readonly nextId: () => number;
  readonly send: (envelope: Envelope) => void;
  readonly dispose: () => void;
}): Channel<Side, Side> => ({
  dispose: parts.dispose,
  handle: (type, handler) => parts.dispatcher.handle(type, handler),
  on: (type, listener) => parts.dispatcher.on(type, listener),
  request: async (type, ...[params]) => {
    const spec = parts.outgoing.requests[type];
    if (spec === undefined) {
      throw new ChannelError(`Unknown request "${type}"`);
    }
    const id = parts.nextId();
    const answer = parts.pending.wait(id, type, spec.result);
    parts.send(requestEnvelope(id, type, params));
    // Awaited here so a rejection carries this frame in its stack.
    const result = await answer;
    return result;
  },
  send: (type, ...[payload]) => {
    parts.send(eventEnvelope(type, payload));
  },
});

/**
 * The sending half of a link: straight out when open, queued otherwise.
 *
 * @param link - The link to send on.
 * @returns The send functions.
 */
const createOutbox = (
  link: Link,
): {
  readonly open: () => void;
  readonly send: (envelope: Envelope) => void;
  readonly sendNow: (envelope: Envelope) => void;
} => {
  const sendNow = (envelope: Envelope): void => {
    link.transport?.post(envelope);
  };
  return {
    open: () => {
      link.open = true;
      const queued = link.queue;
      link.queue = [];
      for (const envelope of queued) {
        sendNow(envelope);
      }
    },
    send: (envelope) => {
      if (link.open) {
        sendNow(envelope);
      } else {
        link.queue.push(envelope);
      }
    },
    sendNow,
  };
};

const createEndpoint = (
  incoming: Side,
  outgoing: Side,
  options: ChannelOptions,
): Endpoint => {
  const onError = options.onError ?? defaultOnError;
  const link: Link = {
    nextId: 0,
    open: false,
    queue: [],
    transport: undefined,
    unlisten: notListening,
  };
  const dispatcher = createDispatcher(incoming, onError);
  const pending = createPendingRequests(
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    (id) => {
      link.queue = link.queue.filter((envelope) => !isRequest(envelope, id));
    },
  );

  const { open, send, sendNow } = createOutbox(link);

  const detach = (): void => {
    link.unlisten();
    Object.assign(link, {
      open: false,
      transport: undefined,
      unlisten: notListening,
    });
    pending.failAll("The webview went away");
    // Requests that were never sent have nobody to fail them now.
    link.queue = link.queue.filter((envelope) => !isRequest(envelope));
  };

  const attach = (transport: Transport, startOpen: boolean): void => {
    detach();
    link.transport = transport;
    const receive = createReceiver({ dispatcher, open, pending, sendNow });
    link.unlisten = transport.listen((message) => {
      receive(message).catch((error: unknown) => {
        onError(new ChannelError(String(error)));
      });
    });
    if (startOpen) {
      open();
    }
  };

  const channel = createMethods({
    dispatcher,
    dispose: () => {
      detach();
      link.queue = [];
      dispatcher.clear();
    },
    nextId: () => {
      link.nextId += 1;
      return link.nextId;
    },
    outgoing,
    pending,
    send,
  });

  return { attach, channel, detach, isOpen: () => link.open, sendNow };
};

/**
 * Make the extension's end of a protocol. Create it once, attach each
 * webview when VS Code resolves it, and detach when the webview is disposed.
 * Messages sent while no page is ready wait for the next one.
 *
 * @param protocol - The protocol both sides share.
 * @param options - Error reporting and request timeout.
 * @returns The channel.
 */
const createHostChannel = <P extends Protocol>(
  protocol: P,
  options: ChannelOptions = {},
): HostChannel<P> => {
  const endpoint = createEndpoint(protocol.host, protocol.webview, options);
  // Loosely typed inside; the protocol types it for the caller.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const channel = endpoint.channel as unknown as Channel<
    P["host"],
    P["webview"]
  >;
  return {
    ...channel,
    attach: (transport) => {
      endpoint.attach(transport, false);
    },
    detach: endpoint.detach,
    isOpen: endpoint.isOpen,
  };
};

/**
 * Make the page's end of a protocol.
 *
 * @param protocol - The protocol both sides share.
 * @param transport - Usually vsCodeApiTransport(acquireVsCodeApi(), window).
 * @param options - Error reporting and request timeout.
 * @returns The channel. Call ready() once its handlers are registered.
 */
const createWebviewChannel = <P extends Protocol>(
  protocol: P,
  transport: Transport,
  options: ChannelOptions = {},
): WebviewChannel<P> => {
  const endpoint = createEndpoint(protocol.webview, protocol.host, options);
  endpoint.attach(transport, true);
  // Loosely typed inside; the protocol types it for the caller.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const channel = endpoint.channel as unknown as Channel<
    P["webview"],
    P["host"]
  >;
  return {
    ...channel,
    ready: () => {
      endpoint.sendNow(readyEnvelope);
    },
  };
};

export { createHostChannel, createWebviewChannel };
