import {
    Content,
    Header,
    InfoCard,
    Page,
} from '@backstage/core-components';
import { Grid } from '@material-ui/core';

export const KubernetesPage = () => {
  return (
    <Page themeId="tool">
      <Header
        title="Kubernetes Clusters"
        subtitle="Overview of your Kubernetes clusters and resources"
      />
      <Content>
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <InfoCard title="Connected Clusters">
              <div style={{ padding: '16px' }}>
                <p><strong>Cluster:</strong> minikube</p>
                <p><strong>Status:</strong> Connected</p>
                <p><strong>URL:</strong> https://127.0.0.1:62923</p>
              </div>
            </InfoCard>
          </Grid>
          <Grid item xs={12} md={6}>
            <InfoCard title="Quick Info">
              <div style={{ padding: '16px' }}>
                <p>View Kubernetes resources for components by:</p>
                <ul>
                  <li>Adding <code>backstage.io/kubernetes-id</code> annotation to your catalog entities</li>
                  <li>Adding <code>backstage.io/kubernetes-namespace</code> annotation (optional)</li>
                  <li>Labeling your Kubernetes resources with matching <code>backstage.io/kubernetes-id</code> label</li>
                </ul>
              </div>
            </InfoCard>
          </Grid>
          <Grid item xs={12}>
            <InfoCard title="Resources">
              <div style={{ padding: '16px' }}>
                <p>To view Kubernetes resources:</p>
                <ol>
                  <li>Navigate to any component in the catalog</li>
                  <li>Click the "Kubernetes" tab</li>
                  <li>View pods, deployments, services, and more</li>
                </ol>
              </div>
            </InfoCard>
          </Grid>
        </Grid>
      </Content>
    </Page>
  );
};
