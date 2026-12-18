// The three services that make videos and pictures, in one place.
//   '888'  888api.xin  — new-api gateway, CNY
//   'kie'  kie.ai      — its own task API, credits
//   'brioi' vip.brioi.com — new-api gateway, CNY
import { config } from './config.js';
import * as api from './api888.js';
import * as kie from './kie.js';
import * as brioi from './brioi.js';

export const PROVIDERS = ['888', 'kie', 'brioi'];
export const LABEL = { '888': '888API', kie: 'kie.ai', brioi: 'Brioi' };
export const label = (p) => LABEL[p] || LABEL['888'];

/** Has a key, so its models are offered. */
export function enabled(p) {
  if (p === 'kie') return kie.enabled();
  if (p === 'brioi') return brioi.enabled();
  return Boolean(config.apiKey);
}

/** The new-api client of a gateway provider ('888' or 'brioi'). */
export const gateway = (p) => (p === 'brioi' ? brioi : api);
export const isGateway = (p) => p !== 'kie';

/** Download a finished result of a job made by any provider. */
export function openRemote(provider, url, opts) {
  if (provider === 'kie') return kie.openResult(url, opts);
  return gateway(provider).openVideoStream(url, opts);
}

/** A link the browser can fetch the result from directly (faster than through this server), or null. */
export function directLink(provider, url, opts) {
  if (provider === 'kie') return kie.directLink(url, opts);
  return gateway(provider).directLink(url, opts);
}
