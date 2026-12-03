// Shot files, one per owner (each a default-exported array of shots). Loaded dynamically: a dev render skips a
// file that fails to load (and says so); the full film fails loudly.
export const FILES = ["./town.js", "./town2.js", "./town3.js", "./studio.js", "./sam.js", "./history.js", "./country.js", "./reach.js", "./montage.js"];
export const load = (path) => import(path);
