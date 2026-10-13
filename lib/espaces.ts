import { pathInArea, ROLE_HOME, type Role } from "./roles";

// Each role signs in through its own "espace" (/login/<slug>). Shared by the
// login pages, the login action and proxy.ts — keep it free of server imports.
export type EspaceSlug = "gerant" | "secretariat" | "moniteur" | "etudiant";

export type Espace = {
  slug: EspaceSlug;
  role: Role;
  label: string;
  /** "Espace gérant" */
  title: string;
  /** Short line for the chooser cards. */
  summary: string;
  headline: [string, string];
  description: string;
  features: [string, string, string];
  emailPlaceholder: string;
};

export const ESPACES: Espace[] = [
  {
    slug: "gerant",
    role: "direction",
    label: "Gérant",
    title: "Espace gérant",
    summary: "Activité de l'école, chiffre d'affaires, charge des moniteurs.",
    headline: ["Pilotez votre", "auto-école."],
    description: "Une vue d'ensemble en temps réel de l'activité, des encaissements et des examens à venir.",
    features: ["Indicateurs du mois et de la semaine", "Charge de travail de chaque moniteur", "Impayés et examens à venir"],
    emailPlaceholder: "gerant@exemple.tn",
  },
  {
    slug: "secretariat",
    role: "secretariat",
    label: "Secrétariat",
    title: "Espace secrétariat",
    summary: "Planification et gestion de tous les rendez-vous.",
    headline: ["Planifiez", "sans conflit."],
    description: "Créez, déplacez et annulez les rendez-vous. Les doublons de moniteur, d'élève ou de véhicule sont bloqués.",
    features: ["Agenda jour par jour", "Contrôle automatique des créneaux", "Fiches étudiants et soldes"],
    emailPlaceholder: "secretariat@exemple.tn",
  },
  {
    slug: "moniteur",
    role: "instructeur",
    label: "Moniteur",
    title: "Espace moniteur",
    summary: "Planning du jour et validation des leçons.",
    headline: ["Votre planning,", "leçon par leçon."],
    description: "Retrouvez vos leçons de la semaine et validez-les avec un bilan pour l'étudiant.",
    features: ["Leçons du jour et de la semaine", "Validation et bilan en un clic", "Suivi de vos étudiants"],
    emailPlaceholder: "prenom.nom@exemple.tn",
  },
  {
    slug: "etudiant",
    role: "eleve",
    label: "Étudiant",
    title: "Espace étudiant",
    summary: "Progression, rendez-vous et paiements.",
    headline: ["Suivez votre", "route vers le permis."],
    description: "Votre progression au code et à la conduite, vos prochains rendez-vous et vos paiements.",
    features: ["Progression code et conduite", "Prochaines leçons et examens", "Bilans de vos moniteurs"],
    emailPlaceholder: "vous@exemple.tn",
  },
];

export function getEspace(slug: string | undefined): Espace | undefined {
  return ESPACES.find((e) => e.slug === slug);
}

export function espaceForRole(role: Role): Espace {
  return ESPACES.find((e) => e.role === role)!;
}

/** The espace whose home a protected path belongs to, if unambiguous. */
export function espaceForPath(pathname: string): Espace | undefined {
  return ESPACES.find((e) => pathInArea(pathname, ROLE_HOME[e.role]));
}

export function loginHref(espace: Espace | undefined, next?: string) {
  const base = espace ? `/login/${espace.slug}` : "/login";
  return next ? `${base}?next=${encodeURIComponent(next)}` : base;
}
