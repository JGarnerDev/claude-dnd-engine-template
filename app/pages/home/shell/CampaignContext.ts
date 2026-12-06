// The campaign the current URL is under (/<id>/…), and every campaign the app
// knows, for any page below a /:campaign route.

import { createContext, useContext } from "react";
import type { Campaign } from "./campaigns.js";

export interface CampaignState {
  campaigns: Campaign[];
  current: Campaign;
}

export const CampaignContext = createContext<CampaignState | null>(null);

export function useCampaign(): CampaignState {
  const state = useContext(CampaignContext);
  if (!state) throw new Error("useCampaign() needs a page under a /:campaign route");
  return state;
}
