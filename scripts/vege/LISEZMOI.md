# Données de /vege

`src/data/vege-lyon.json` : plats sans viande lus sur les cartes relevées en septembre 2026.

1. Lancer `requete.sql` sur la prod (lecture seule), enregistrer la colonne `j` dans un fichier.
2. `python3 -I scripts/vege/construire.py export.json src/data/vege-lyon.json`

Trois niveaux : annoncé vegan, annoncé végé, ou « sans viande d'après son nom » (à confirmer
sur place : bouillon, présure, lardons oubliés sur la carte). Un nom ambigu est écarté.
