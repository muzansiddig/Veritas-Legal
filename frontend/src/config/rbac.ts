export type DesignationKey =
    | 'Judge'
    | 'Managing Partner'
    | 'Lawyer'
    | 'Legal Assistant'
    | 'Paralegal'
    | 'Audit Officer'
    | 'Admin'
    | 'Owner';

export interface RoleProfile {
    role: DesignationKey;
    personaParam: 'judge' | 'managing_partner' | 'lawyer' | 'legal_assistant' | 'audit_officer' | 'admin';
    workspaceTitle: string;
    arabicLabel: string;
    scopeSummary: string;
    badgeColor: string;
    permissions: string[];
    highlights: string[];
}

export const ROLE_PROFILES: Record<string, RoleProfile> = {
    Judge: {
        role: 'Judge',
        personaParam: 'judge',
        workspaceTitle: 'Judicial Oversight Bench',
        arabicLabel: 'القاضي — منصة الحكم والرقابة القضائية',
        scopeSummary: 'Bench rulings, Decision Drafts, Case Locking, Evidence Verification & Conflict Review.',
        badgeColor: 'bg-primary text-white',
        permissions: [
            'cases:read', 'cases:create', 'cases:update', 'cases:decision_draft', 'cases:lock', 'cases:export',
            'evidence:read', 'evidence:upload', 'evidence:verify', 'ai:run', 'ai:read',
            'tasks:read', 'tasks:write', 'calendar:read', 'calendar:write',
            'analytics:read', 'audit:read', 'audit:verify',
        ],
        highlights: ['Decision Drafts & Rulings', 'Cryptographic Case Lock', 'Evidence Admissibility', 'XAI Conflict Alerts'],
    },
    'Managing Partner': {
        role: 'Managing Partner',
        personaParam: 'managing_partner',
        workspaceTitle: 'Executive Firm & Financial Command',
        arabicLabel: 'الشريك المدير — القيادة التنفيذية والمالية',
        scopeSummary: 'Firm revenue & ledger, high-risk matter portfolio, team RBAC provisioning & case locks.',
        badgeColor: 'bg-amber-600 text-white',
        permissions: [
            'cases:read', 'cases:create', 'cases:update', 'cases:lock', 'cases:export',
            'evidence:read', 'evidence:upload', 'evidence:verify', 'ai:run', 'ai:read',
            'tasks:read', 'tasks:write', 'calendar:read', 'calendar:write',
            'billing:read', 'billing:write', 'analytics:read',
            'audit:read', 'audit:verify', 'admin:read', 'admin:manage_users',
        ],
        highlights: ['Financial Ledger & Billing', 'Portfolio Risk Exposure', 'Team RBAC Provisioning', 'Executive Analytics'],
    },
    Lawyer: {
        role: 'Lawyer',
        personaParam: 'lawyer',
        workspaceTitle: 'Litigation & Case Preparation Desk',
        arabicLabel: 'المحامي — إدارة المرافعات والعقود والأدلة',
        scopeSummary: 'Case preparation, contract XAI analysis, exhibit filing, deadlines & client disbursements.',
        badgeColor: 'bg-sky-700 text-white',
        permissions: [
            'cases:read', 'cases:create', 'cases:update', 'cases:export',
            'evidence:read', 'evidence:upload', 'ai:run', 'ai:read',
            'tasks:read', 'tasks:write', 'calendar:read', 'calendar:write',
            'billing:read', 'billing:write',
        ],
        highlights: ['Case Preparation & Filing', 'Contract XAI & Redlines', 'Exhibit Upload', 'Client Billing'],
    },
    'Legal Assistant': {
        role: 'Legal Assistant',
        personaParam: 'legal_assistant',
        workspaceTitle: 'Operations & Filing Coordination Desk',
        arabicLabel: 'المساعد القانوني — تجهيز الملفات والأرشفة والمواعيد',
        scopeSummary: 'Exhibit ingestion & OCR, filing deadlines, hearing schedule coordination (no billing/admin).',
        badgeColor: 'bg-emerald-700 text-white',
        permissions: [
            'cases:read', 'cases:export',
            'evidence:read', 'evidence:upload', 'ai:run', 'ai:read',
            'tasks:read', 'tasks:write', 'calendar:read', 'calendar:write',
        ],
        highlights: ['Exhibit OCR Upload', 'Deadlines & Kanban Tasks', 'Court Calendar Sync', 'Dossier Export'],
    },
    Paralegal: {
        role: 'Paralegal',
        personaParam: 'legal_assistant',
        workspaceTitle: 'Operations & Filing Coordination Desk',
        arabicLabel: 'مساعد قانوني — تجهيز الأدلة والمواعيد',
        scopeSummary: 'Exhibit ingestion & OCR, filing deadlines, hearing schedule coordination.',
        badgeColor: 'bg-emerald-700 text-white',
        permissions: [
            'cases:read', 'cases:export',
            'evidence:read', 'evidence:upload', 'ai:run', 'ai:read',
            'tasks:read', 'tasks:write', 'calendar:read', 'calendar:write',
        ],
        highlights: ['Exhibit OCR Upload', 'Deadlines & Kanban Tasks', 'Court Calendar Sync', 'Dossier Export'],
    },
    'Audit Officer': {
        role: 'Audit Officer',
        personaParam: 'audit_officer',
        workspaceTitle: 'Compliance & Cryptographic Audit Desk',
        arabicLabel: 'مسؤول التدقيق — فحص النزاهة وسلسلة SHA-256 (قراءة فقط)',
        scopeSummary: 'Read-only forensic oversight: SHA-256 chain verification, XAI conflict audits & compliance analytics.',
        badgeColor: 'bg-rose-700 text-white',
        permissions: [
            'cases:read', 'cases:export', 'evidence:read', 'ai:read',
            'analytics:read', 'billing:read', 'audit:read', 'audit:verify', 'admin:read',
        ],
        highlights: ['SHA-256 Chain Verification', 'Read-Only Compliance Scope', 'Forensic Conflict Review', 'Audit Export'],
    },
    Admin: {
        role: 'Admin',
        personaParam: 'admin',
        workspaceTitle: 'Enterprise System Control Center',
        arabicLabel: 'مدير النظام — الحوكمة الكاملة وتعدد المستأجرين',
        scopeSummary: 'Full multi-tenant platform administration, RBAC provisioning, system telemetry & all modules.',
        badgeColor: 'bg-slate-900 text-white',
        permissions: [
            'cases:read', 'cases:create', 'cases:update', 'cases:decision_draft', 'cases:lock', 'cases:export',
            'evidence:read', 'evidence:upload', 'evidence:verify', 'ai:run', 'ai:read',
            'tasks:read', 'tasks:write', 'calendar:read', 'calendar:write',
            'billing:read', 'billing:write', 'analytics:read',
            'audit:read', 'audit:verify', 'admin:read', 'admin:manage_users',
        ],
        highlights: ['Full RBAC Governance', 'Multi-Tenant Isolation', 'Audit Chain Control', 'All Modules Unlocked'],
    },
    Owner: {
        role: 'Owner',
        personaParam: 'admin',
        workspaceTitle: 'Enterprise System Control Center',
        arabicLabel: 'مالك المنصة — صلاحيات كاملة',
        scopeSummary: 'Full platform ownership across all judicial, financial, AI, and security modules.',
        badgeColor: 'bg-slate-900 text-white',
        permissions: [
            'cases:read', 'cases:create', 'cases:update', 'cases:decision_draft', 'cases:lock', 'cases:export',
            'evidence:read', 'evidence:upload', 'evidence:verify', 'ai:run', 'ai:read',
            'tasks:read', 'tasks:write', 'calendar:read', 'calendar:write',
            'billing:read', 'billing:write', 'analytics:read',
            'audit:read', 'audit:verify', 'admin:read', 'admin:manage_users',
        ],
        highlights: ['Full RBAC Governance', 'Multi-Tenant Isolation', 'Audit Chain Control', 'All Modules Unlocked'],
    },
};

export const PRIMARY_DESIGNATIONS: DesignationKey[] = [
    'Judge',
    'Managing Partner',
    'Lawyer',
    'Legal Assistant',
    'Audit Officer',
    'Admin',
];

export function getRoleProfile(role?: string): RoleProfile {
    if (role && ROLE_PROFILES[role]) return ROLE_PROFILES[role];
    return ROLE_PROFILES.Judge;
}

export function userHasPermission(
    user: { role?: string; permissions?: string[] } | null | undefined,
    permission: string
): boolean {
    if (!user) return false;
    const perms = user.permissions && user.permissions.length > 0
        ? user.permissions
        : getRoleProfile(user.role).permissions;
    if (perms.includes(permission)) return true;
    if (permission === 'ai:read' && perms.includes('ai:run')) return true;
    return false;
}
