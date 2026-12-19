// Same-origin API bridge: keeps reader sessions first-party on the Pages domain.
const API_ORIGIN = "https://jj-the-one-api.johnhoseph007.workers.dev";

export async function onRequest({ request }) {
  const incoming = new URL(request.url);
  const upstream = new URL(incoming.pathname + incoming.search, API_ORIGIN);
  const forwarded = new Request(upstream, request);
  return fetch(forwarded);
}
