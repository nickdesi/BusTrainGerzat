import ArriveesClientPage from './ArriveesClientPage';
import AppSeoFooter from '@/components/AppSeoFooter';
import { PageStructuredData } from '@/components/StructuredData';

export default function ArriveesPage() {
  return (
    <>
      <PageStructuredData
        pageUrl="https://gerzatlive.desimone.fr/app/arrivees"
        breadcrumbs={[
          { name: 'Accueil', url: 'https://gerzatlive.desimone.fr' },
          { name: 'Départs', url: 'https://gerzatlive.desimone.fr/app' },
          { name: 'Arrivées', url: 'https://gerzatlive.desimone.fr/app/arrivees' },
        ]}
      />
      <ArriveesClientPage />
      <AppSeoFooter />
    </>
  );
}
