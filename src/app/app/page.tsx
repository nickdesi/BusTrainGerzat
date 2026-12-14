import DeparturesClientPage from './DeparturesClientPage';
import AppSeoFooter from '@/components/AppSeoFooter';
import { PageStructuredData } from '@/components/StructuredData';

export default function AppDeparturesPage() {
  return (
    <>
      <PageStructuredData
        pageUrl="https://gerzatlive.desimone.fr/app"
        breadcrumbs={[
          { name: 'Accueil', url: 'https://gerzatlive.desimone.fr' },
          { name: 'Tableau des Départs', url: 'https://gerzatlive.desimone.fr/app' },
        ]}
      />
      <DeparturesClientPage />
      <AppSeoFooter />
    </>
  );
}
