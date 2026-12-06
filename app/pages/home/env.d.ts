// Ambient type for the live-data virtual module supplied by campaign-data-plugin.
declare module "virtual:campaign-data" {
  import type { TimelineData } from "../../components/charts/_common/types.js";
  const data: TimelineData | null;
  export default data;
}

// Ambient type for the player guide page's data, supplied by player-guide-plugin.
declare module "virtual:player-guides" {
  import type { GuideFile } from "./player/guide-file.js";
  const files: GuideFile[];
  export default files;
}

// Ambient type for the palette's and entity pages' index, supplied by entity-index-plugin.
declare module "virtual:entity-index" {
  import type { EntityIndex } from "./shell/entities.js";
  const index: EntityIndex;
  export default index;
}
