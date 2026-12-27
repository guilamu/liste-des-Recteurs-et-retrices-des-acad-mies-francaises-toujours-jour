# Liste des Recteurs et Rectrices des Académies Françaises 🇫🇷

Une liste actualisée quotidiennement des recteurs et rectrices des académies françaises, générée automatiquement depuis l'API ouverte de l'annuaire Service-Public.

[Accéder à la liste](https://guilamu.github.io/liste-des-Recteurs-et-retrices-des-acad-mies-francaises-toujours-jour/)

## 📋 À propos

Ce projet maintient une liste à jour de tous les recteurs et rectrices d'académie en France. Les données sont automatiquement extraites et mises à jour chaque jour via GitHub Actions, garantissant que les informations sont toujours actuelles.

Les recteurs d'académie sont des hauts fonctionnaires nommés par décret du Président de la République, responsables de la mise en œuvre de la politique éducative dans leur académie, de la maternelle à l'enseignement supérieur.

## 🎯 Utilisation

### Format JSON

Les données sont disponibles au format JSON dans le fichier [`recteurs.json`](./recteurs.json).

**Structure des données :**
```
{
"academie": "Aix-Marseille",
"genre": "M.",
"nom": "Benoît Delaunay",
"adresse": "Place Lucien Paye 13100 Aix-en-Provence",
"telephone": "04 42 91 70 00",
"email": "-",
"url": "https://www.ac-aix-marseille.fr/",
"updated_at": "2026-12-27T12:46:39.758Z",
"source_date": "2026-09-10T16:02:16+00:00"
}
```
### Accès direct

**URL du fichier JSON :**

https://raw.githubusercontent.com/guilamu/liste-des-Recteurs-et-retrices-des-acad-mies-francaises-toujours-jour/main/recteurs.json

## 🔄 Mise à jour automatique

Les données sont automatiquement mises à jour **tous les jours** grâce à GitHub Actions:

- **Fréquence :** Quotidienne (le matin, avec parfois quelques heures de retard côté GitHub)
- **Source :** [API de l'annuaire Service-Public](https://api-lannuaire.service-public.gouv.fr/) (DILA)
- **Contrôle :** le run échoue si moins de 90 % des académies sont confirmées. Une fiche de l'annuaire plus ancienne que la donnée publiée ne la remplace pas.

## 📂 Structure du projet

```
├── recteurs.json # Liste des recteurs au format JSON
├── index.html # Tableau HTML des recteurs
├── scraper.js # Script de mise à jour Node.js (sans dépendance)
├── .github/
│ └── workflows/
│ └── daily-scrape.yml # Configuration GitHub Actions
├── package.json # Dépendances Node.js
└── README.md # Documentation
```

## 📊 Données disponibles

Pour chaque académie, les informations suivantes sont disponibles[web:31][web:35]:

- **Académie** : Nom de l'académie
- **Genre** : Civilité (M. ou Mme)
- **Nom** : Nom complet du recteur ou de la rectrice
- **URL** : Lien vers la page officielle de l'académie
- **Adresse** : Adresse postale du rectorat
- **Téléphone** : Numéro de téléphone standard
- **Email** : Adresse électronique de contact (ou "-" si non disponible)
- **Date de mise à jour** (`updated_at`) : dernière fois où l'annuaire a confirmé la donnée
- **Date de la source** (`source_date`) : dernière modification de la fiche dans l'annuaire

## 🤝 Contribution

Les contributions sont les bienvenues ! N'hésitez pas à :

- Signaler des erreurs via les [Issues](https://github.com/guilamu/liste-des-Recteurs-et-retrices-des-acad-mies-francaises-toujours-jour/issues)
- Proposer des améliorations via des Pull Requests
- Suggérer de nouvelles fonctionnalités

## 🔗 Ressources

- [Site officiel du Ministère de l'Éducation nationale](https://www.education.gouv.fr/)
- [Liste des académies françaises](https://www.education.gouv.fr/les-regions-academiques-academies-et-services-departementaux-de-l-education-nationale-6557)

## 📧 Contact

Pour toute question ou suggestion, n'hésitez pas à ouvrir une issue sur ce dépôt.

## ⚖️ Licence

Ce projet est publié sous licence GNU AGPL.
