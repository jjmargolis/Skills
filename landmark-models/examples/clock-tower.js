// An invented market hall with a clock tower on its corner: the hall follows an outline, the tower carries the detail.
const HALL = [[-15, 6], [5, 6], [5, -8], [-9, -8], [-9, -3], [-15, -3]];      // an L, traced from the map
const EAVES = 8;

function clock(k, close) {
  k.lean(90, () => k.spin(0, 0, 0, [[1.5, 0, 'stone2'], [1.5, .2, 'stone2'], [1.25, .2, 'white'], [0, .2]], 'white', { sides: close ? 24 : 10, smooth: false }));
  if (!close) return;
  k.bar([0, 0, .28], [0, 1, .28], .06, 'dark');
  k.bar([0, 0, .28], [.6, -.35, .28], .08, 'dark');
}

function tower(k, close) {
  k.box(0, 0, 0, 6.4, 1.2, 6.4, 'stone2');
  k.box(0, 1.2, 0, 5.6, 17.8, 5.6, 'brick');
  k.box(0, 19, 0, 6.6, .6, 6.6, 'chalk');
  for (let side = 0; side < 4; side++) k.place(0, 0, 0, side * 90, () => {
    k.place(0, 16.4, 2.8, 0, () => clock(k, close));
    if (!close) return;
    for (const y of [4, 8, 12]) k.openings(0, y, 2.8, 3, 3, .8, 1.6);
    for (const x of [-2.6, 2.6]) k.box(x, 1.2, 2.6, .7, 17.8, .7, 'chalk');
  });
  // The open belfry and its copper cap.
  for (const x of [-2, 2]) for (const z of [-2, 2]) k.box(x, 19.6, z, .8, 3.4, .8, 'chalk');
  if (close) k.spin(0, 20.4, 0, [[.9, 0], [.75, .5], [.5, 1.3], [0, 1.6]], 'bronze', { sides: 14 });
  k.box(0, 23, 0, 5.4, .5, 5.4, 'chalk');
  k.place(0, 23.5, 0, 45, () => k.spin(0, 0, 0, [[3.4, 0], [2, 2], [.5, 5.5], [0, 6]], 'copper', { sides: close ? 8 : 4, smooth: false }));
  k.rod(0, 29.4, 0, .08, 2.6, 'gold', { sides: 6 });
}

export default {
  id: 'clock-tower', place: 'market-hall', name: 'Market hall and clock tower',
  at: [0, 0], turn: 30, reach: 17, level: 'street', clears: [[-16, 7], [10, 7], [10, -9], [-16, -9]],
  icon: { yaw: 30, pitch: 20, draw: k => tower(k, true) },
  draw(k, close) {
    k.prism(HALL, 0, EAVES, 'plaster', { top: 'clay' });
    HALL.forEach((_, i) => k.wall(HALL, i, width => {
      k.openings(0, .4, 0, width, 3.4, 2, 3.4, 'glass2');
      if (!close) return;
      k.box(0, 5.6, .1, width, .25, .3, 'chalk');
      k.box(0, EAVES, -.1, width, .5, .7, 'chalk');
      k.openings(0, 6.2, 0, width, 1.7, .9, 1.1, 'glass2', false);
    }));
    k.place(6.5, 0, 4.5, 0, () => tower(k, close));
    if (close) { k.person(-4, 9, 'red', 20); k.person(-5.2, 9.4, 'blue', -60); k.person(11, 9, 'yellow', 180); }
  },
};
