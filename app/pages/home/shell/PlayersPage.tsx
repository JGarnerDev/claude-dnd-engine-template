// The Players view (/players, /players/<pc>): every player's guide to their own
// PC, over meta/player-guides/*.md (virtual:player-guides). The URL names the PC
// shown; /players shows the first. Player-safe, so it carries no DM chrome and
// sits outside any campaign.

import files from "virtual:player-guides";
import { Navigate, useNavigate, useParams } from "react-router";
import { PlayerGuide } from "../player/PlayerGuide.js";
import { parseGuide } from "../player/guide-file.js";
import { urlId } from "./campaigns.js";

export function Component() {
  const { pc: slug } = useParams();
  const navigate = useNavigate();
  const pcs = files.map((f) => parseGuide(f).pc);
  const pc = pcs.find((name) => urlId(name) === slug);
  if (slug !== undefined && !pc) return <Navigate replace to="/players" />;
  return (
    <>
      <title>{pc ? `${pc} Player Guide` : "Player Guide"}</title>
      <PlayerGuide files={files} pc={pc} onPick={(next) => navigate(`/players/${urlId(next)}`)} />
    </>
  );
}
