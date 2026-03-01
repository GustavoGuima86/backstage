import {
  type PermissionPolicy,
  type PolicyQuery,
  type PolicyQueryUser,
} from '@backstage/plugin-permission-node';
import { AuthorizeResult, type PolicyDecision } from '@backstage/plugin-permission-common';

// ---------------------------------------------------------------------------
// Permission name constants
// ---------------------------------------------------------------------------
const CATALOG_ENTITY_DELETE = 'catalog.entity.delete';
const CATALOG_ENTITY_REFRESH = 'catalog.entity.refresh';
const CATALOG_LOCATION_CREATE = 'catalog.location.create';
const CATALOG_LOCATION_DELETE = 'catalog.location.delete';
const SCAFFOLDER_TASK_CREATE = 'scaffolder.task.create';
const SCAFFOLDER_TASK_CANCEL = 'scaffolder.task.cancel';

// ---------------------------------------------------------------------------
// Access matrix
//
//  Permission                   | guest | developer | devops | platform | admin
//  ─────────────────────────────|───────|───────────|────────|──────────|──────
//  catalog.*  read              |  ✅   |    ✅     |   ✅   |    ✅    |  ✅
//  catalog.entity.refresh       |  ❌   |    ✅     |   ✅   |    ✅    |  ✅
//  catalog.entity.delete        |  ❌   |    ❌     |   ❌   |    ✅    |  ✅
//  catalog.location.create      |  ❌   |    ❌     |   ✅   |    ✅    |  ✅
//  catalog.location.delete      |  ❌   |    ❌     |   ❌   |    ✅    |  ✅
//  scaffolder.task.create       |  ❌   |    ✅     |   ✅   |    ✅    |  ✅
//  scaffolder.task.cancel       |  ❌   |    ❌     |   ✅   |    ✅    |  ✅
// ---------------------------------------------------------------------------

function getGroups(user: PolicyQueryUser): string[] {
  return user.identity.ownershipEntityRefs
    .filter(ref => ref.startsWith('group:'))
    .map(ref => ref.split('/').pop() ?? '');
}

export class RbacPermissionPolicy implements PermissionPolicy {
  async handle(
    request: PolicyQuery,
    user?: PolicyQueryUser,
  ): Promise<PolicyDecision> {
    const name = request.permission.name;

    // ── Unauthenticated / guest (no session token) ────────────────────────
    if (!user) {
      if (
        name === CATALOG_ENTITY_DELETE ||
        name === CATALOG_ENTITY_REFRESH ||
        name === CATALOG_LOCATION_CREATE ||
        name === CATALOG_LOCATION_DELETE ||
        name === SCAFFOLDER_TASK_CREATE ||
        name === SCAFFOLDER_TASK_CANCEL
      ) {
        return { result: AuthorizeResult.DENY };
      }
      return { result: AuthorizeResult.ALLOW };
    }

    const groups = getGroups(user);

    // ── Administrators — unrestricted ──────────────────────────────────────
    if (groups.includes('administrators')) {
      return { result: AuthorizeResult.ALLOW };
    }

    // ── Platform engineers — all ops except nothing (same as admins here) ─
    if (groups.includes('platform-engineers')) {
      return { result: AuthorizeResult.ALLOW };
    }

    // ── DevOps engineers — cannot delete catalog entities/locations ────────
    if (groups.includes('devops-engineers')) {
      if (name === CATALOG_ENTITY_DELETE || name === CATALOG_LOCATION_DELETE) {
        return { result: AuthorizeResult.DENY };
      }
      return { result: AuthorizeResult.ALLOW };
    }

    // ── Developers — read + scaffolder create; no catalog mutations ────────
    if (groups.includes('developers')) {
      if (
        name === CATALOG_ENTITY_DELETE ||
        name === CATALOG_LOCATION_CREATE ||
        name === CATALOG_LOCATION_DELETE ||
        name === SCAFFOLDER_TASK_CANCEL
      ) {
        return { result: AuthorizeResult.DENY };
      }
      return { result: AuthorizeResult.ALLOW };
    }

    // ── Authenticated guests / unassigned users — read-only ────────────────
    if (
      name === CATALOG_ENTITY_DELETE ||
      name === CATALOG_ENTITY_REFRESH ||
      name === CATALOG_LOCATION_CREATE ||
      name === CATALOG_LOCATION_DELETE ||
      name === SCAFFOLDER_TASK_CREATE ||
      name === SCAFFOLDER_TASK_CANCEL
    ) {
      return { result: AuthorizeResult.DENY };
    }

    return { result: AuthorizeResult.ALLOW };
  }
}
