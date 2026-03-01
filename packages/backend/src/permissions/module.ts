import { createBackendModule } from '@backstage/backend-plugin-api';
import { policyExtensionPoint } from '@backstage/plugin-permission-node/alpha';
import { RbacPermissionPolicy } from './policy';

/**
 * Registers the custom RBAC permission policy with the permission plugin.
 * Replace `plugin-permission-backend-module-allow-all-policy` with this in index.ts.
 */
export const permissionModuleRbacPolicy = createBackendModule({
  pluginId: 'permission',
  moduleId: 'rbac-policy',
  register(reg) {
    reg.registerInit({
      deps: { policy: policyExtensionPoint },
      async init({ policy }) {
        policy.setPolicy(new RbacPermissionPolicy());
      },
    });
  },
});
