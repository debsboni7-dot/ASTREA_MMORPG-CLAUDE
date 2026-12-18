# Comparaison des tests avant et après l'intégration du lot 1

Avant : résultats enregistrés sur la copie de travail avant toute modification (19 tests, 16 vérifications statiques).
Après : résultats de l'exécution finale sur le code intégré (trois séries : bureau/prototype, bureau/intégration, mobile).

| Test existant | Profil | Avant | Après | Test |
|---|---|---|---|---|
| GLB absent : le placeholder reste, sans erreur bloquante | desktop | réussi | réussi | adapté (voir note) |
| caméra : rotation par glissement et zoom à la molette | desktop | réussi | réussi | identique |
| caméra suit le personnage et reste au-dessus de lui | desktop | réussi | réussi | identique |
| chargement sans erreur JavaScript | desktop | réussi | réussi | identique |
| déplacement clavier (W) et orientation relative à la caméra | desktop | réussi | réussi | identique |
| le monde 3D s'affiche (capture non uniforme) | desktop | réussi | réussi | identique |
| le personnage est présent et visible à l'écran | desktop | réussi | réussi | identique |
| moteur 3D initialisé avec WebGL | desktop | réussi | réussi | identique |
| performance : FPS mesuré dans cet environnement | desktop | réussi | réussi | identique |
| GLB absent : le placeholder reste, sans erreur bloquante | mobile | réussi | réussi | adapté (voir note) |
| caméra : rotation par glissement et zoom à la molette | mobile | réussi | réussi | identique |
| caméra suit le personnage et reste au-dessus de lui | mobile | réussi | réussi | identique |
| chargement sans erreur JavaScript | mobile | réussi | réussi | identique |
| déplacement clavier (W) et orientation relative à la caméra | mobile | réussi | réussi | identique |
| joystick tactile déplace le personnage (mobile) | mobile | réussi | réussi | identique |
| le monde 3D s'affiche (capture non uniforme) | mobile | réussi | réussi | identique |
| le personnage est présent et visible à l'écran | mobile | réussi | réussi | identique |
| moteur 3D initialisé avec WebGL | mobile | réussi | réussi | identique |
| performance : FPS mesuré dans cet environnement | mobile | réussi | réussi | identique |

Tests existants conservés : 19 ; réussis après intégration : 19 sur 19.

## Tests ajoutés (intégration des modèles)
- captures et mesures de rendu du monde avec décor [desktop] : réussi
- captures et mesures de rendu du monde avec décor [mobile] : réussi
- coffre : ouverture du couvercle [desktop] : réussi
- collision : une roche arrête le personnage [desktop] : réussi
- décor : modèles chargés, placés et enregistrés [desktop] : réussi
- décor : modèles chargés, placés et enregistrés [mobile] : réussi
- maison : porte fermée bloque, ouverte laisse passer, plancher et marches [desktop] : réussi
- mobile : le bouton Interagir apparaît près de la porte et l'ouvre [mobile] : réussi
- personnage : modèle GLB animé (Idle au repos, Walk en marchant) [desktop] : réussi
- personnage : modèle GLB animé (Idle au repos, Walk en marchant) [mobile] : réussi
- pont : monter la rampe jusqu'au tablier, rester dessous en passant sous l'arche, parapets [desktop] : réussi
- porte : fermeture refusée dans l'ouverture, acceptée ensuite [desktop] : réussi

## Notes sur les tests existants modifiés
- « GLB absent… » : le modèle du personnage existe désormais ; le test simule son absence (requête refusée) pour vérifier le repli sur le cylindre. L'intention du test est conservée.
- « caméra : rotation… molette » : l'attente utilise désormais une condition (distance modifiée) au lieu d'une durée fixe, et le chargement attend que 6 images de jeu soient rendues (rendu logiciel lent). Aucune assertion n'a été assouplie.
- Un compteur d'images (`ASTREA.debug.frames`) a été ajouté à la boucle de jeu pour ces attentes.
