export { defineProtocol } from "./core/protocol.js";
export type {
  Input,
  Output,
  PayloadArgs,
  Protocol,
  RequestSpec,
  Side,
} from "./core/protocol.js";
export type { StandardSchemaV1 } from "./core/standard-schema.js";
export { createHostChannel, createWebviewChannel } from "./state/channel.js";
export { ChannelError } from "./state/types.js";
export type {
  Channel,
  ChannelOptions,
  HostChannel,
  WebviewChannel,
} from "./state/types.js";
export {
  createTransportPair,
  vsCodeApiTransport,
  webviewTransport,
} from "./state/transport.js";
export type {
  MessageTarget,
  Transport,
  VsCodeApiLike,
  WebviewLike,
} from "./state/transport.js";
