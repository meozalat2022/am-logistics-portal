
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

const GENERAL_DOCUMENT_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "OPERATIONS_MANAGER",
];

const DOCUMENT_MANAGEMENT_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "OPERATIONS_MANAGER",
];

const QUOTATION_VIEW_ROLES = [
  "SUPER_ADMIN",
  "SALES_EXECUTIVE",
  "OPERATIONS_SPECIALIST",
  "FINANCE",
];

const ALL_DOCUMENT_LINKS_EMPTY = {
  companyLinks: { none: {} },
  rfqLinks: { none: {} },
  quotationLinks: { none: {} },
  operationLinks: { none: {} },
};

/**
 * Gets the authenticated, active user from the current session.
 * The database role is used as the authoritative role.
 */
/**
 * Gets the authenticated, active user from the current session.
 * The shared API authentication helper validates:
 * - Authentication
 * - Account active status
 * - Session version
 * - Mandatory password change
 *
 * The database role remains authoritative.
 */
export async function getDocumentAccessContext() {
  const { user: authenticatedUser, response } =
    await requireApiUser();

  if (response) {
    return {
      user: null,
      status: response.status,
      message: "Unauthorized or password change required.",
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: authenticatedUser.id },
    select: {
      id: true,
      role: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) {
    return {
      user: null,
      status: 401,
      message: "Your account is inactive or unavailable.",
    };
  }

  return {
    user,
    status: null,
    message: null,
  };
}

/**
 * Roles allowed to manage documents.
 * FINANCE and VIEWER are read-only or have no management access.
 */
export function canManageDocuments(user) {
  return Boolean(
    user && DOCUMENT_MANAGEMENT_ROLES.includes(user.role)
  );
}

/**
 * Permanent deletion is restricted to SUPER_ADMIN.
 */
export function canPermanentlyDeleteDocuments(user) {
  return user?.role === "SUPER_ADMIN";
}

/**
 * Builds a Prisma Document where condition containing only
 * documents accessible to the supplied user.
 *
 * A document linked to multiple records is accessible when
 * at least one of its links is accessible to the user.
 * Other restricted links must be filtered separately before
 * returning association details to the client.
 */
export function buildDocumentAccessWhere(user) {
  if (!user) {
    return { id: "__NO_ACCESS__" };
  }

  const conditions = [];

  // General documents with no record associations.
  if (GENERAL_DOCUMENT_ROLES.includes(user.role)) {
    conditions.push({
      AND: [
        ALL_DOCUMENT_LINKS_EMPTY,
      ],
    });
  }

  // Company documents.
  if (
    ["SUPER_ADMIN", "OPERATIONS_SPECIALIST", "OPERATIONS_MANAGER"]
      .includes(user.role)
  ) {
    conditions.push({
      companyLinks: {
        some: {},
      },
    });
  } else if (user.role === "SALES_EXECUTIVE") {
    conditions.push({
      companyLinks: {
        some: {
          company: {
            salesExecutiveAssignments: {
              some: {
                salesExecutiveId: user.id,
                unassignedAt: null,
              },
            },
          },
        },
      },
    });
  }

  // RFQ documents follow existing RFQ viewing permissions.
  if (
    ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"].includes(user.role)
  ) {
    conditions.push({
      rfqLinks: {
        some: {},
      },
    });
  } else if (user.role === "SALES_EXECUTIVE") {
    conditions.push({
      rfqLinks: {
        some: {
          rfq: {
            createdById: user.id,
          },
        },
      },
    });
  }

  // Quotation documents follow existing quotation viewing permissions.
  if (QUOTATION_VIEW_ROLES.includes(user.role)) {
    conditions.push({
      quotationLinks: {
        some: {},
      },
    });
  }

  // Documents-specific Operations access.
  if (
    ["SUPER_ADMIN", "OPERATIONS_SPECIALIST", "OPERATIONS_MANAGER"]
      .includes(user.role)
  ) {
    conditions.push({
      operationLinks: {
        some: {},
      },
    });
  }

  if (conditions.length === 0) {
    return { id: "__NO_ACCESS__" };
  }

  return {
    OR: conditions,
  };
}
