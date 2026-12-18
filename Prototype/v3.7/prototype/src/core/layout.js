// Disposition du monde : emplacements des bâtiments, ponts et roches (données seulement).
// Les rotations (yaw) sont des multiples de 90° afin que les collisions restent des rectangles alignés sur les axes.
window.ASTREA = window.ASTREA || {};

ASTREA.Layout = {
  houses: [
    { model: 'house_medieval_01', x: 22, z: -20, yaw: 0 },
    { model: 'house_medieval_01', x: -30, z: -22, yaw: Math.PI / 2 }
  ],
  bridges: [
    { model: 'bridge_stone_01', x: -4, z: 46, yaw: Math.PI / 2 }
  ],
  rocks: [
    { model: 'rock_large_01', x: -14, z: -12, yaw: 0.4 },
    { model: 'rock_medium_01', x: 9, z: -9, yaw: 1.2 },
    { model: 'rock_small_01', x: 5, z: -7, yaw: 2.0 },
    { model: 'rock_medium_01', x: -8, z: 14, yaw: 0.7 },
    { model: 'rock_large_01', x: 32, z: 10, yaw: 2.6 },
    { model: 'rock_small_01', x: -20, z: 6, yaw: 1.7 },
    { model: 'rock_medium_01', x: 14, z: 18, yaw: 3.0 },
    { model: 'rock_small_01', x: -4, z: -18, yaw: 0.2 },
    { model: 'rock_large_01', x: 48, z: -34, yaw: 1.1 },
    { model: 'rock_medium_01', x: -46, z: 26, yaw: 2.2 }
  ]
};

// --- Décor ajouté (modèles générés en code, voir gameplay/scenery.js) ---
// Chemins de terre : suites de points (x, z). Hameau, moulin, château et ruines : emplacements.
ASTREA.Layout.paths = [
  [[-4, 33], [-3, 24], [-1, 16], [2, 5], [8, -3], [16, -9], [22, -13]],                              // pont -> première maison
  [[-1, 16], [-12, 17], [-26, 17.5], [-42, 17], [-55, 16], [-62, 16]],                                 // vers le hameau
  [[2, 5], [9, 13], [16, 21], [22, 27]],                                                                // vers le moulin
  [[22, -13], [34, -26], [48, -40], [62, -58], [78, -75], [94, -88], [108, -91], [110, -83]],         // vers le château
  [[-4, 59], [-5, 68], [-9, 78], [-12, 88]]                                                             // rive sud
];
ASTREA.Layout.dirt = [{ x: -66, z: 16, r: 10 }];   // place de terre battue du hameau
ASTREA.Layout.hamlet = {
  x: -66, z: 16,
  cottages: [[-15, -9, 0], [2, -15, 0], [16, -8, 3 * Math.PI / 2], [-17, 8, Math.PI / 2], [3, 13, Math.PI]],   // dx, dz, yaw (multiples de 90°)
  plots: [[-6, 1, 0], [10, 3, 0]]                                                                                // potagers : dx, dz, yaw
};
ASTREA.Layout.windmill = { x: 24, z: 30, yaw: 2.6 };
ASTREA.Layout.castle = { x: 110, z: -105 };
ASTREA.Layout.ruins = { x: 58, z: -50, yaw: 0.5 };
