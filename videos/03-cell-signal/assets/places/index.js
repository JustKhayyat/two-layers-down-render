// Every place module the film uses. Each exports
//   assets: { models: [Poly Haven ids], tex: [ids], img: { key: path }, hdr: { key: path } }  (merged, loaded once)
//   worlds: { name: (renderer) => world }   a world is { scene, reset(t, S), near?, far?, beforeRender?(S), ...handles }
// A module may hold several worlds and add more at any time. Modules load dynamically: a dev render (?worlds=a,b)
// builds only those worlds and loads only their modules' assets, and a module that fails to load is skipped with a
// warning; the full film (no ?worlds) builds everything and fails loudly.
export const MODULES = [
  "./town.js",    // set kit town: café, street, rooftop, inside the building, under the street, city from above
  "./studio.js",  // the "two layers down" cutaway and the logo stings
  "./sam.js",     // Sam's city (morning) and Sam's flat
  "./history.js", // St. Louis 1946, Manhattan 1960s and 1973, Bell Labs rooms
  "./country.js", // countryside, the train, pine hillside, downtown, stadium
  "./reach.js",   // the globe and the flight, coast and sea, the data centre, inside the fibre
];
export const load = (path) => import(path);
