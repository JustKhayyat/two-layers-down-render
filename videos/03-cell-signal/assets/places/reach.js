// Reach: the globe and the flight between the cities, the coast and the sea, the data centre (outside and its hall),
// and inside the fibre. Each world is built in its own file under places/reach/.
import { buildGlobe } from "./reach/globe.js";
import { buildCoast } from "./reach/coast.js";
import { buildDC } from "./reach/dc.js";
import { buildFibre } from "./reach/fibre.js";

export const assets = {
  tex: ["coast_sand_01", "rock_face", "sparse_grass", "concrete_floor_02", "gravel_concrete", "red_brick_03", "plastered_wall", "white_plaster_02", "concrete_wall_008", "asphalt_02", "metal_plate", "concrete_pavement", "excavated_soil_wall"],
  img: { blueMarble: "assets/nasa/blue-marble.jpg", blackMarble: "assets/nasa/black-marble.jpg", sky: "assets/ph/sky/kloofendal_48d_sky.jpg" },
  hdr: { day: "assets/ph/hdri/kloofendal_48d_partly_cloudy_puresky_2k.hdr" },
};
export const worlds = {
  globe: (r) => buildGlobe(r),
  coast: (r) => buildCoast(r),
  datacentre: (r) => buildDC(r),
  fibre: (r) => buildFibre(r),
};
