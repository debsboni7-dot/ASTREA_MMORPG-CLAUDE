// Textes de l'interface. Langue actuelle : français. Ajouter une langue = ajouter un bloc dans LANGS.
window.ASTREA = window.ASTREA || {};
ASTREA.I18n = (function () {
  const LANGS = {
    fr: {
      'select.title': 'ASTREA', 'select.sub': 'Choisissez votre personnage',
      'select.create': 'Créer un personnage', 'select.play': 'Jouer', 'select.delete': 'Supprimer',
      'select.unavailable': 'Indisponible : la création et la suppression de personnages ne sont pas encore implémentées.',
      'select.level': 'Niv. 1', 'select.choose': 'Choisissez un personnage',
      'cls.0': 'Guerrier', 'cls.1': 'Mage', 'cls.2': 'Rôdeuse', 'cls.3': 'Paladin', 'cls.4': 'Assassin',
      'char.n': 'Personnage {n}',
      'hud.label': 'ASTREA – prototype (modèle temporaire)',
      'hud.hp': 'PV', 'hud.mana': 'Mana', 'hud.end': 'Endurance',
      'hud.quests': 'Quêtes actives', 'hud.noquest': 'Aucune quête active',
      'hud.map': 'Carte (M)', 'hud.inv': 'Inventaire (I)',
      'hud.noskill': 'Aucune technique équipée : les techniques ne sont pas encore implémentées.',
      'hud.act': 'Interagir', 'hud.view': 'Vue (V)',
      'hud.view.fp': 'Vue à la première personne', 'hud.view.tp': 'Vue à la troisième personne',
      'inv.title': 'Inventaire', 'inv.equip': 'Équipement', 'inv.consum': 'Consommables',
      'inv.res': 'Ressources', 'inv.misc': 'Divers', 'inv.gold': 'Or', 'inv.cap': 'Capacité',
      'inv.sort': 'Trier', 'inv.equipbtn': 'Équiper',
      'inv.unavail': 'Indisponible : le système d\'objets n\'est pas encore implémenté.',
      'inv.empty': 'Aucun objet',
      'map.title': 'Carte du monde', 'map.zones': 'Zones', 'map.quests': 'Afficher les quêtes',
      'map.zonesbtn': 'Afficher les zones', 'map.you': 'Vous', 'map.none': 'Sélectionnez une zone',
      'zone.house1': 'Maison 1', 'zone.house2': 'Maison 2', 'zone.bridge': 'Pont', 'zone.rocks': 'Roches',
      'close': 'Fermer', 'ui.ok': 'OK'
    }
  };
  let lang = 'fr';
  function t(key, vars) {
    let s = (LANGS[lang] && LANGS[lang][key]) || key;
    if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }
  function apply(root) {
    (root || document).querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    (root || document).querySelectorAll('[data-i18n-title]').forEach(function (el) { el.title = t(el.getAttribute('data-i18n-title')); });
  }
  return { t: t, apply: apply, setLang: function (l) { if (LANGS[l]) lang = l; }, langs: Object.keys(LANGS) };
})();
