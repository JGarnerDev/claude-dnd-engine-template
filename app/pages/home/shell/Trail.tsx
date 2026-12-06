// The trail under the top bar (crumbs.ts): each DM page adds itself with
// useTrailStep(label); <Trail /> shows the current campaign's crumbs, earlier ones
// as links, the page you're on last.

import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from "react";
import { Row, Text } from "jeff-ui";
import { useLocation } from "react-router";
import { useCampaign } from "./CampaignContext.js";
import { RouteLink } from "./RouteLink.js";
import { type Crumb, campaignTrail, stepTrail } from "./crumbs.js";

interface TrailCtx {
  trail: readonly Crumb[];
  step: (crumb: Crumb) => void;
}

const TrailContext = createContext<TrailCtx | null>(null);

export function TrailProvider({ children }: { children: ReactNode }) {
  const [trail, setTrail] = useState<readonly Crumb[]>([]);
  const step = (crumb: Crumb) => setTrail((t) => stepTrail(t, crumb));
  return <TrailContext value={{ trail, step }}>{children}</TrailContext>;
}

function useTrail(): TrailCtx {
  const ctx = useContext(TrailContext);
  if (!ctx) throw new Error("useTrail needs a <TrailProvider> above it.");
  return ctx;
}

// Puts the page at the current path on the trail, under `label`.
export function useTrailStep(label: string): void {
  const { pathname } = useLocation();
  const { step } = useTrail();
  useEffect(() => {
    step({ to: pathname, label });
  }, [pathname, label, step]);
}

export function Trail() {
  const { current } = useCampaign();
  const crumbs = campaignTrail(useTrail().trail, current.id);
  if (crumbs.length < 2) return null;
  return (
    <Row as="nav" aria-label="Trail" gap={1} align="center" className="shell-trail">
      {crumbs.map((c, i) => (
        <Fragment key={c.to}>
          {i > 0 && (
            <Text as="span" size="sm" tone="muted" aria-hidden>
              ›
            </Text>
          )}
          {i < crumbs.length - 1 ? (
            <RouteLink to={c.to} variant="nav">
              {c.label}
            </RouteLink>
          ) : (
            <Text as="span" size="sm" aria-current="page">
              {c.label}
            </Text>
          )}
        </Fragment>
      ))}
    </Row>
  );
}
