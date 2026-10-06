// Mock data for the student dashboard. Replace with an API call / server
// action — every component receives these values through props.

export type Person = {
  name: string;
  avatarUrl?: string;
};

export type Lesson = {
  start: string; // ISO 8601
  end: string; // ISO 8601
  instructor: Person;
  vehicle: string;
  location: string;
};

export type FormationBreakdownItem = {
  label: string;
  value: number; // 0–100
  tone: "brand" | "muted";
};

export type DossierTileId = "documents" | "heures" | "evaluations";

export type DossierTile = {
  id: DossierTileId;
  label: string;
  detail?: string;
};

export type Transaction = {
  id: string;
  label: string;
  date: string; // ISO 8601
  amount: number; // negative = charge, positive = payment
};

export type DashboardData = {
  school: {
    name: string;
    phone: string;
    phoneHref: string;
  };
  student: Person & { unreadNotifications: number };
  formation: {
    overall: number;
    breakdown: FormationBreakdownItem[];
  };
  nextLesson: Lesson | null;
  codeTraining: {
    progress: number;
    scoreHistory: number[];
  };
  dossier: DossierTile[];
  payments: {
    currency: string;
    transactions: Transaction[];
    balance: number;
  };
};

export const dashboardData: DashboardData = {
  school: {
    name: "Auto École Anis",
    phone: "24 27 56 54",
    phoneHref: "tel:+21624275654",
  },
  student: {
    name: "Thomas",
    unreadNotifications: 1,
  },
  formation: {
    overall: 65,
    breakdown: [
      { label: "Code", value: 65, tone: "brand" },
      { label: "Conduite", value: 30, tone: "muted" },
    ],
  },
  nextLesson: {
    start: "2024-03-16T18:00:00+01:00",
    end: "2024-03-16T20:00:00+01:00",
    instructor: { name: "Jean P." },
    vehicle: "Renault Clio",
    location: "Agence centre-ville",
  },
  codeTraining: {
    progress: 75,
    scoreHistory: [76, 79, 85, 88],
  },
  dossier: [
    { id: "documents", label: "Statut documents", detail: "3/4 validés" },
    { id: "heures", label: "Heures complétées", detail: "12 h / 20 h" },
    { id: "evaluations", label: "Évaluations", detail: "4 bilans" },
  ],
  payments: {
    currency: "DT",
    transactions: [
      { id: "tx-1", label: "Forfait permis B", date: "2023-07-08", amount: -1500 },
      { id: "tx-2", label: "Versement espèces", date: "2023-08-08", amount: 1470 },
    ],
    balance: -30,
  },
};
