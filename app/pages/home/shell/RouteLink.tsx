// jeff-ui's Link, navigating inside the app: a plain click changes the route
// without a page load; Ctrl/middle click still opens a new tab.

import { Link, type LinkProps } from "jeff-ui";
import { useHref, useLinkClickHandler, type To } from "react-router";

export interface RouteLinkProps extends Omit<LinkProps, "href"> {
  to: To;
}

export function RouteLink({ to, onClick, ...rest }: RouteLinkProps) {
  const href = useHref(to);
  const go = useLinkClickHandler(to);
  return (
    <Link
      {...rest}
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) go(e);
      }}
    />
  );
}
