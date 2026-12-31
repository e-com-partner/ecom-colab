import type { Metadata } from "next";
import { TermsOfUseView } from "@/components/legal/terms-content";

export const metadata: Metadata = {
  title: "Conditions d'utilisation",
  description:
    "Règles de fonctionnement de la plateforme EcomPartner pour la gestion des commandes COD et des comptes partenaires.",
};

export default function ConditionsUtilisationPage() {
  return <TermsOfUseView />;
}
