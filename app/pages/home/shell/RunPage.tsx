// The Table view: the session runner, full screen. /<campaign>/run runs the
// default session (the next planned one, or $SESSION); /<campaign>/run/<n> runs
// session n. The loader fetches the session from the session-data plugin
// (/__session, backed by scripts/session-cards.py); an unknown session is a 404.
// Loaded lazily, so the timeline doesn't pay for the runner.

import { data, useLoaderData, type LoaderFunctionArgs } from "react-router";
import { Runner } from "../session/Runner.js";
import type { SessionData } from "../session/types.js";
import { useCampaign } from "./CampaignContext.js";

export async function loader({ params, request }: LoaderFunctionArgs): Promise<SessionData | null> {
  const query = params.session ? `?session=${encodeURIComponent(params.session)}` : "";
  const res = await fetch(`/__session${query}`, { signal: request.signal });
  if (res.status === 404) throw data(`No session ${params.session}`, { status: 404 });
  if (!res.ok) throw new Error(`Couldn't load the session (${res.status})`);
  return (await res.json()) as SessionData | null;
}

export function Component() {
  const session = useLoaderData<typeof loader>();
  const { current } = useCampaign();
  return (
    <>
      <title>Session Runner</title>
      <Runner data={session} home={`/${current.id}`} />
    </>
  );
}
