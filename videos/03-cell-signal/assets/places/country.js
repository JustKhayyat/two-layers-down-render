// The country worlds (owner: country). Built in assets/places/country/:
//   country   farmland with a farm road and a lattice tower on a hill, the huge rural cell (S031, S084)
//   rail      the high-speed line: station, fields, the honeycomb with its towers, the train (S127, S129-S134, S136, S137)
//   carriage  inside Sam's carriage, the country streaming past the windows (S128, S135)
//   downtown  tall buildings, small cells on the streets, a lamp-post small cell (S085, S086)
//   pines     a pine hillside in Colorado with a monopine (S087)
//   stadium   a stadium concert, 70,000 people (S089-S091)
import { buildRail } from "./country/rail.js";
import { buildCarriage } from "./country/carriage.js";
import { buildCountry } from "./country/countryside.js";
import { buildDowntown } from "./country/downtown.js";
import { buildPines } from "./country/pines.js";
import { buildStadium } from "./country/stadium.js";

export const assets = {
  models: ["rock_07", "street_lamp_01"],
  tex: ["sparse_grass", "gravel_concrete", "asphalt_02", "concrete_pavement", "concrete_wall_008", "red_brick_03", "plastered_wall", "white_plaster_02"],
  img: { sky: "assets/ph/sky/kloofendal_48d_sky.jpg" },
  hdr: { day: "assets/ph/hdri/kloofendal_48d_partly_cloudy_puresky_2k.hdr" },
};

export const worlds = {
  rail: (r) => buildRail(r),
  carriage: (r) => buildCarriage(r),
  country: (r) => buildCountry(r),
  downtown: (r) => buildDowntown(r),
  pines: (r) => buildPines(r),
  stadium: (r) => buildStadium(r),
};
