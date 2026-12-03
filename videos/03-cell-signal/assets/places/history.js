// History places (owner: history). St. Louis 1946, Manhattan at night in the late 1960s, the Bell Labs rooms
// (1947 desk, 1970s switching room, 1972 drafting table, Engel's 1973 office), and New York on 3 April 1973
// (Sixth Avenue, the rooftop base station, Manhattan from above). The builders live in ./history/.
import { buildBell47, buildBellSwitch, buildBell72, buildBell73 } from "./history/bell.js";
import { buildStLouis } from "./history/stlouis.js";
import { buildMidtown } from "./history/midtown.js";

export const assets = {
  models: ["desk_lamp_arm_01", "metal_office_desk", "wooden_bookshelf_worn", "dining_chair_02"],
  tex: ["plastered_wall", "wood_floor", "white_plaster_02", "laminate_floor", "red_brick_03", "concrete_wall_008", "asphalt_02", "concrete_pavement", "gravel_concrete"],
  img: { sky: "assets/ph/sky/kloofendal_48d_sky.jpg" },
  hdr: { day: "assets/ph/hdri/kloofendal_48d_partly_cloudy_puresky_2k.hdr" },
};

export const worlds = {
  stlouis: (r) => buildStLouis(r),
  manhattan: (r) => buildMidtown(r, true),
  nyc73: (r) => buildMidtown(r, false),
  bell47: (r) => buildBell47(r),
  bellswitch: (r) => buildBellSwitch(r),
  bell72: (r) => buildBell72(r),
  bell73: (r) => buildBell73(r),
};
