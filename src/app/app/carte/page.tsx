import CarteClientPage from './CarteClientPage';
import AppSeoFooter from '@/components/AppSeoFooter';
import { PageStructuredData } from '@/components/StructuredData';

export default function CartePage() {
  return (
    <>
      <PageStructuredData
        pageUrl="https://gerzatlive.desimone.fr/app/carte"
        breadcrumbs={[
          { name: 'Accueil', url: 'https://gerzatlive.desimone.fr' },
          { name: 'Départs', url: 'https://gerzatlive.desimone.fr/app' },
          { name: 'Carte Interactive', url: 'https://gerzatlive.desimone.fr/app/carte' },
        ]}
      />
      <CarteClientPage />
      <AppSeoFooter />
    </>
  );
}
