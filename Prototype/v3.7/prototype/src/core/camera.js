// Caméra à la troisième personne, en orbite autour du joueur.
window.ASTREA = window.ASTREA || {};

ASTREA.ThirdPersonCamera = function (camera) {
  this.camera = camera;
  this.yaw = 0;        // rotation horizontale (radians)
  this.pitch = 0.35;   // inclinaison (radians)
  this.distance = 8;
  this.minDist = 3;
  this.maxDist = 20;
  this.target = new THREE.Vector3();
  this._tmp = new THREE.Vector3();
  this.firstPerson = false;   // vue à la première personne (touche V / bouton « Vue »)
  this.fpPitch = 0;           // inclinaison de la tête en vue 1re personne (radians, + = regarder en haut)
  this.eyeHeight = 1.6;
};

// Bascule entre vue 3e et 1re personne. Le cap (yaw) est conservé : la direction regardée ne saute pas.
ASTREA.ThirdPersonCamera.prototype.toggleView = function () {
  this.firstPerson = !this.firstPerson;
  if (this.firstPerson) this.fpPitch = 0;
  return this.firstPerson;
};

ASTREA.ThirdPersonCamera.prototype.update = function (dt, look, zoom, followPos) {
  if (this.firstPerson) {
    // Caméra aux yeux du personnage. Glisser vers le bas = regarder vers le bas ; vers la droite = tourner à droite.
    const o = ASTREA.Options ? ASTREA.Options.get() : { cameraSensitivity: 1, invertY: false };
    this.yaw -= look.dx * 0.005 * o.cameraSensitivity;
    this.fpPitch = Math.min(1.45, Math.max(-1.45, this.fpPitch - look.dy * 0.004 * o.cameraSensitivity * (o.invertY ? -1 : 1)));
    this._tmp.set(followPos.x, followPos.y + this.eyeHeight, followPos.z);
    this.target.copy(this._tmp);            // garde la cible synchronisée pour un retour sans saut en 3e personne
    this.camera.position.copy(this._tmp);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.fpPitch, this.yaw, 0);
    return;
  }
  const o = ASTREA.Options ? ASTREA.Options.get() : { cameraSensitivity: 1, invertY: false };
  this.yaw -= look.dx * 0.005 * o.cameraSensitivity;
  this.pitch = Math.min(1.2, Math.max(0.05, this.pitch + look.dy * 0.004 * o.cameraSensitivity * (o.invertY ? -1 : 1)));
  this.distance = Math.min(this.maxDist, Math.max(this.minDist, this.distance + zoom));

  this._tmp.set(followPos.x, followPos.y + 1.6, followPos.z);
  this.target.lerp(this._tmp, Math.min(1, dt * 10));

  const cp = Math.cos(this.pitch);
  this.camera.position.set(
    this.target.x + Math.sin(this.yaw) * cp * this.distance,
    this.target.y + Math.sin(this.pitch) * this.distance,
    this.target.z + Math.cos(this.yaw) * cp * this.distance
  );
  this.camera.lookAt(this.target);
};
