import images from "./images.json";

/**
 * TOUT LE CONTENU DU SITE EST ICI.
 *
 * Ajouter une réalisation :
 *  1. déposer l'image dans public/works
 *  2. lancer `npm run images`
 *  3. ajouter une ligne dans `projects` avec le nom exact du fichier
 * La première image est celle de la spirale, les suivantes apparaissent dans la fiche.
 */
export type Visuel = { w: number; h: number; original: string; carte: string; hd: string };
export type Project = {
  slug: string;
  titre: string;
  type: string;
  client: string;
  texte: string;
  visuels: Visuel[];
};

export const site = {
  nom: "Stency",
  metier: "Directeur Artistique",
  accroche: "Des images qui ont la bougeotte.",
  /** Adresse publique, utilisée pour l'aperçu des liens partagés (image : app/opengraph-image.jpg). */
  url: "https://stencyfrancylyengonga.com",
  copyright: "© 2026 Stency Engonga",
  credit: "Site réalisé par Nkoukou Ndzogo Cevérine-Elisée, décembre 2026",
  description:
    "Portfolio de Stency, directeur artistique : direction créative, campagnes 360°, identité visuelle et production audiovisuelle.",
  /** Le grand titre 3D de la fin. Une entrée par ligne. Majuscules, chiffres et ? ! . & - ' ° uniquement. */
  final: ["ON CRÉE", "ENSEMBLE ?"],
  invitation: "Une idée, un projet ? Parlons-en.",
  /** Laisser vide pour ne pas afficher d'adresse email. */
  email: "stencyengonga@gmail.com",
  reseaux: [
    { nom: "WhatsApp", detail: "+241 74 07 27 97", url: "https://wa.me/24174072797?s=p" },
    { nom: "Instagram", detail: "@stency.1", url: "https://www.instagram.com/stency.1?hvrq=MjN6eDl1NHg2Nnlm" },
    { nom: "LinkedIn", detail: "Stency Engonga", url: "https://www.linkedin.com/in/stency-engonga-768454264?utm_source=share_via&utm_content=profile&utm_medium=member_android" },
  ],
};

/** `mot` est affiché en 3D dans le tunnel : même jeu de caractères que `final`, \n pour aller à la ligne. */
export const services = [
  { mot: "DIRECTION\nCRÉATIVE", texte: "Une idée forte, et une équipe créative réunie autour d’elle." },
  { mot: "CAMPAGNES\n360°", texte: "Le même concept, de l’affiche au téléphone." },
  { mot: "IDENTITÉ\nVISUELLE", texte: "Des marques qui se reconnaissent de loin." },
  { mot: "AUDIO\nVISUEL", texte: "Des images qui bougent, de l’idée à la production." },
];

export const apropos = {
  /** Portrait détouré (fond transparent), la spirale tourne autour. */
  portrait: "/portrait.webp",
  titre: "Créer au-delà de l’esthétique.",
  texte: [
    "Directeur Artistique Senior avec près de 10 ans d’expérience dans les domaines de la publicité, du branding et de la communication visuelle, j’allie créativité, réflexion stratégique et innovation pour donner vie à des concepts forts et mémorables.",
    "Mon parcours en agence m’a permis de développer une expertise en direction créative, conception de campagnes 360°, identité visuelle, production audiovisuelle et management d’équipes créatives.",
    "Passionné par l’image et les nouvelles technologies, notamment l’intelligence artificielle générative, je place l’innovation, l’exigence et le sens du détail au cœur de mon travail.",
    "Ma vision est de créer au-delà de l’esthétique, en transformant les enjeux des marques en expériences visuelles singulières, pertinentes et impactantes.",
  ],
};

const p = (
  slug: string, titre: string, type: string, client: string, texte: string, ...fichiers: (keyof typeof images)[]
): Project => ({ slug, titre, type, client, texte, visuels: fichiers.map((f) => images[f]) });

const MOOV = "Moov Africa Gabon Telecom";

export const projects: Project[] = [
  p("bcash", "BCash", "Campagne de lancement", "BCEG", "La banque qui tient dans la main, au sens propre. Un fond vert sauge, un téléphone, et toute la place laissée au geste.", "BCEG-App.jpg", "BCEG-App-2.jpg"),
  p("compte-a-rebours", "Compte à rebours", "Jeu concours", MOOV, "Quatre jours, quatre quiz, des cadeaux cash. L’orange de la marque passe sur la chemise et le regard fait le reste.", "TOMBOLA-01.jpg.jpeg"),
  p("flag", "Flag", "Campagne publicitaire", "Flag Spéciale", "« Partout où l’on se retrouve, elle est là. » Une grotte pour cadre, la bouteille en pleine lumière, puis le comptoir pour la nouvelle Flag.", "FLAG-04.jpg.jpeg", "CHARTE-FLAG-VISUEL-ins.jpg.jpeg"),
  p("swap", "SWAP", "Campagne digitale", "SWAP", "Une application de transfert racontée en trois portraits : sur la route, à la maison, loin des files d’attente. Le violet relie les trois.", "SWAP JAN-FBK-02.jpg.jpeg", "SWAP JAN-02.jpg.jpeg", "SWAP JAN-01.jpg.jpeg"),
  p("my-moov", "My Moov", "Campagne d’application", MOOV, "Inviter ses amis et gagner du cash : le personnage sort littéralement du téléphone pour fêter ça.", "MY-MOOV-JEU.jpg.jpeg", "MY-MOOV•.jpg.jpeg"),
  p("cnee", "CNEE", "Campagne institutionnelle", "Conseil National de l’Eau et de l’Électricité", "L’eau et l’éclairage publics pour tous. Un regard droit, un casque, un pylône : le service public a un visage.", "CNEE-1.jpg"),
  p("femme-gabonaise", "Femme gabonaise", "Journée nationale", "MHédia", "Un portrait pour le 17 avril, le pagne en couronne et les couleurs du drapeau sur la joue.", "MHedia-visuels.jpg.jpeg"),
  p("kolo-kash", "Kolo Kash", "Campagne produit", "Moov Money", "Un prêt en cas d’urgence. Le sourire d’abord, l’offre juste à côté, le code à composer tout en bas.", "KOLO CASH-01.jpg.jpeg"),
  p("ngori-des-fetes", "Ngori des Fêtes", "Campagne de Noël", MOOV, "Guirlandes, sapin et petits prix : un même décor bleu nuit pour la MoovBox et les smartphones.", "MOOVBOX-PROMO-NOEL.jpg", "SAMRTPHONE-NOEL-2.jpg"),
  p("bon-decembre", "Bon décembre", "Visuel de saison", "MHédia", "Le mois de décembre vu depuis l’intérieur du carton cadeau, au moment où on l’ouvre.", "NEW---VISUELS.jpg.jpeg"),
  p("frutas", "Frutas", "Affiche publicitaire", "Sofavin Gabon", "Le plein de fruits, partagé à table. Une scène de famille lumineuse et la gamme alignée au premier plan.", "FRUTAS-.jpg"),
  p("mia", "MIA", "Campagne de service", MOOV, "Une assistante vocale qui répond même sans internet. Une onde bleue et orange traverse la cuisine, de la voix au téléphone.", "MIA-01.jpg.jpeg"),
  p("nos-couleurs", "Nos couleurs", "Journée du drapeau", "Moov Money", "Le drapeau gabonais en grand, le vent dedans, et presque rien d’autre.", "Untitled-2-01.jpg.jpeg"),
  p("forfait-flex", "Forfait Flex", "Campagne produit", MOOV, "Le crédit multiplié par cinq. Un cadre blanc, un personnage qui en déborde, un calcul qu’on lit d’un coup.", "FORFAIT-FLEX.jpg"),
  p("fete-des-meres", "Fête des mères", "Visuel événementiel", "ES Infographiste", "Mère et fille joue contre joue dans une lumière corail. Le mot « Mères » passe derrière et devant elles.", "FETE DES MERES@2x.jpg"),
  p("aid-el-fitr", "Aïd el-Fitr", "Carte de vœux", "BCEG", "Un croissant de lune entre deux arches, des lanternes allumées et beaucoup de silence.", "TABASKI-03.jpg"),
  p("centre-d-appels", "Centre d’appels", "Campagne de service", MOOV, "Sept façons de joindre le service client, disposées autour d’une seule personne qui écoute.", "CENTRE-D'APPEL.jpg.jpeg"),
  p("bons-plans", "Bons plans", "Campagne de Noël", "Moov Money", "Le père Noël a changé de cadeau : des transferts à 0 F, tendus dans un gant blanc.", "MOMO-0F-NOEL.jpg.jpeg"),
  p("akassi-ba", "Akassi Ba", "Carte de vœux", "Akassi Ba", "Une boule rouge posée dans une main, un ruban doré et un lettrage de fête.", "NOEL-01.jpg.jpeg"),
  p("e-tax", "E-Tax", "Campagne de service", "Moov Money", "Payer ses impôts depuis n’importe quel écran. Fond jaune franc et trois appareils pour le prouver.", "Sans-titre---1.jpg.jpeg"),
  p("satcon", "Tout Satcon", "Campagne promotionnelle", "Moov Money", "Sept jours d’offre, cinq bouquets, une grille de prix qui reste lisible à côté du téléphone.", "SATCON-3.jpg.jpeg"),
  p("sabrina-tryphene", "Sabrina & Tryphène", "Save the date", "Mariage", "Une annonce de mariage en or et en violet, avec un ruban qui relie le couple à son portrait en filigrane.", "SABRINA.jpg.jpeg"),
];
