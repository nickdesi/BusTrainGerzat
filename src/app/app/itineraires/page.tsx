import ItinerairesClientPage from './ItinerairesClientPage';
import AppSeoFooter from '@/components/AppSeoFooter';
import { PageStructuredData } from '@/components/StructuredData';

export default function ItinerairesPage() {
  return (
    <>
      <PageStructuredData
        pageUrl="https://gerzatlive.desimone.fr/app/itineraires"
        breadcrumbs={[
          { name: 'Accueil', url: 'https://gerzatlive.desimone.fr' },
          { name: 'Départs', url: 'https://gerzatlive.desimone.fr/app' },
          { name: 'Itinéraires', url: 'https://gerzatlive.desimone.fr/app/itineraires' },
        ]}
      />
      <ItinerairesClientPage />
      <AppSeoFooter />
    </>
  );
}
