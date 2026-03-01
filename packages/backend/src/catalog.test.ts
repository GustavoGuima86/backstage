/**
 * Tests validating that all catalog YAML files are well-formed
 * and contain the expected entity structures.
 */
import * as fs from 'fs';
import * as path from 'path';

// Helper to load and parse a multi-document YAML file
function loadYamlDocuments(filePath: string): string[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  return content.split(/\n---\n/).filter(doc => doc.trim().length > 0);
}

function resolveFromRoot(...segments: string[]): string {
  return path.resolve(__dirname, '..', '..', '..', ...segments);
}

describe('Catalog YAML Validation', () => {
  describe('examples/entities.yaml', () => {
    it('should exist and be readable', () => {
      const filePath = resolveFromRoot('examples', 'entities.yaml');
      expect(fs.existsSync(filePath)).toBe(true);
      const content = fs.readFileSync(filePath, 'utf-8');
      expect(content).toContain('apiVersion');
      expect(content).toContain('kind');
    });
  });

  describe('examples/org.yaml', () => {
    it('should contain User and Group entities', () => {
      const filePath = resolveFromRoot('examples', 'org.yaml');
      expect(fs.existsSync(filePath)).toBe(true);
      const content = fs.readFileSync(filePath, 'utf-8');
      expect(content).toContain('kind: User');
      expect(content).toContain('kind: Group');
    });

    it('should contain platform-team group', () => {
      const filePath = resolveFromRoot('examples', 'org.yaml');
      const content = fs.readFileSync(filePath, 'utf-8');
      expect(content).toContain('name: platform-team');
    });
  });

  describe('examples/catalog/platform-system.yaml', () => {
    it('should contain Domain and System entities', () => {
      const filePath = resolveFromRoot('examples', 'catalog', 'platform-system.yaml');
      expect(fs.existsSync(filePath)).toBe(true);
      const content = fs.readFileSync(filePath, 'utf-8');
      expect(content).toContain('kind: Domain');
      expect(content).toContain('kind: System');
    });
  });

  describe('examples/catalog/aws-resources.yaml', () => {
    it('should contain Resource entities for AWS infrastructure', () => {
      const filePath = resolveFromRoot('examples', 'catalog', 'aws-resources.yaml');
      expect(fs.existsSync(filePath)).toBe(true);
      const content = fs.readFileSync(filePath, 'utf-8');
      expect(content).toContain('kind: Resource');
      // Should have various AWS resource types
      expect(content).toContain('eks-cluster');
    });
  });

  describe('examples/catalog/k8s-services.yaml', () => {
    it('should contain Component entities for Kubernetes services', () => {
      const filePath = resolveFromRoot('examples', 'catalog', 'k8s-services.yaml');
      expect(fs.existsSync(filePath)).toBe(true);
      const content = fs.readFileSync(filePath, 'utf-8');
      expect(content).toContain('kind: Component');
    });
  });

  describe('Software templates', () => {
    const templates = [
      { name: 'java-springboot', dir: 'examples/templates/java-springboot' },
      { name: 'angular', dir: 'examples/templates/angular' },
      { name: 'python', dir: 'examples/templates/python' },
      { name: 'terraform-module', dir: 'examples/templates/terraform-module' },
    ];

    it.each(templates)(
      '$name template.yaml should exist and be a valid Template',
      ({ dir }) => {
        const filePath = resolveFromRoot(dir, 'template.yaml');
        expect(fs.existsSync(filePath)).toBe(true);
        const content = fs.readFileSync(filePath, 'utf-8');
        expect(content).toContain('kind: Template');
        expect(content).toContain('apiVersion: scaffolder.backstage.io/v1beta3');
        expect(content).toContain('spec:');
        expect(content).toContain('steps:');
      },
    );

    it.each(templates)(
      '$name should have a content directory',
      ({ dir }) => {
        const contentDir = resolveFromRoot(dir, 'content');
        expect(fs.existsSync(contentDir)).toBe(true);
      },
    );
  });

  describe('All YAML entities should have required fields', () => {
    const catalogFiles = [
      'examples/catalog/platform-system.yaml',
      'examples/catalog/aws-resources.yaml',
      'examples/catalog/k8s-services.yaml',
    ];

    it.each(catalogFiles)(
      '%s should have apiVersion, kind, and metadata.name in all entities',
      (file) => {
        const filePath = resolveFromRoot(file);
        const docs = loadYamlDocuments(filePath);
        expect(docs.length).toBeGreaterThan(0);
        for (const doc of docs) {
          expect(doc).toContain('apiVersion:');
          expect(doc).toContain('kind:');
          expect(doc).toMatch(/metadata:\s*\n\s+name:/);
        }
      },
    );
  });
});
