import type { VNodeChild } from "vue";

import type { RouteProbe } from "./dev-route";

export type BrokenRoute = Exclude<RouteProbe, { kind: "ready" }>;

export const ROUTE_FIXES: Record<BrokenRoute["kind"], () => VNodeChild> = {
  missing: () => (
    <>
      Add <code>tiksara()</code> from <code>tiksara/vite</code> to your Vite
      plugins, then restart the dev server.
    </>
  ),
  outdated: () => "Restart the dev server: it runs another version of Tiksara.",
  // Says no more than every refusal shares; the route's own words name the cause.
  refused: () => (
    <>
      The dev server’s Tiksara route refused this page. It answers only this
      machine, on localhost or a hostname listed in <code>allowedHosts</code> or{" "}
      <code>TIKSARA_HOSTS</code>, and only once its options are valid.
    </>
  ),
  unpaired: () => (
    <>
      This page couldn’t pair with the dev server: open it on the machine
      running the server, and let a Content-Security-Policy connect to{" "}
      <code>http://127.0.0.1:*</code>.
    </>
  ),
};

export function routeFixOf(route: BrokenRoute): VNodeChild {
  return route.kind === "refused" ? route.message : ROUTE_FIXES[route.kind]();
}
