export type PlanKey = "free" | "starter" | "pro" | "enterprise";

export interface PlanLimits {
  contactsLimit: number;
  teamMembersLimit: number;
  aiAgentsLimit: number;
  channelsLimit: number;
  messagesLimit: number;
}

export interface PlanFeatures {
  canUseCampaigns: boolean;
  canUseWebhooks: boolean;
  canUseAdvancedAutomations: boolean;
  canUseApiAccess: boolean;
  canUseDataExport: boolean;
  canUseMultiWorkspace: boolean;
  canUseWhatsAppBusiness: boolean;
  canUseBulkSending: boolean;
  requiresOmniflowBranding: boolean;
  canUseCustomIntegrations: boolean;
}

export interface PlanConfig extends PlanLimits, PlanFeatures {
  name: string;
  trialDays: number;
}

export const PLAN_CONFIG: Record<PlanKey, PlanConfig> = {
  free: {
    name: "Free",
    contactsLimit: 100,
    teamMembersLimit: 1,
    aiAgentsLimit: 1,
    channelsLimit: 1,
    messagesLimit: 300,
    trialDays: 0,
    canUseCampaigns: false,
    canUseWebhooks: false,
    canUseAdvancedAutomations: false,
    canUseApiAccess: false,
    canUseDataExport: false,
    canUseMultiWorkspace: false,
    canUseWhatsAppBusiness: false,
    canUseBulkSending: false,
    requiresOmniflowBranding: true,
    canUseCustomIntegrations: false,
  },
  starter: {
    name: "Starter",
    contactsLimit: 1000,
    teamMembersLimit: 5,
    aiAgentsLimit: 3,
    channelsLimit: 3,
    messagesLimit: 5000,
    trialDays: 0,
    canUseCampaigns: true,
    canUseWebhooks: false,
    canUseAdvancedAutomations: false,
    canUseApiAccess: false,
    canUseDataExport: true,
    canUseMultiWorkspace: false,
    canUseWhatsAppBusiness: true,
    canUseBulkSending: true,
    requiresOmniflowBranding: false,
    canUseCustomIntegrations: false,
  },
  pro: {
    name: "Pro",
    contactsLimit: 10000,
    teamMembersLimit: 25,
    aiAgentsLimit: 10,
    channelsLimit: 10,
    messagesLimit: 50000,
    trialDays: 14,
    canUseCampaigns: true,
    canUseWebhooks: true,
    canUseAdvancedAutomations: true,
    canUseApiAccess: true,
    canUseDataExport: true,
    canUseMultiWorkspace: false,
    canUseWhatsAppBusiness: true,
    canUseBulkSending: true,
    requiresOmniflowBranding: false,
    canUseCustomIntegrations: true,
  },
  enterprise: {
    name: "Enterprise",
    contactsLimit: 999999,
    teamMembersLimit: 999,
    aiAgentsLimit: 99,
    channelsLimit: 99,
    messagesLimit: 999999,
    trialDays: 0,
    canUseCampaigns: true,
    canUseWebhooks: true,
    canUseAdvancedAutomations: true,
    canUseApiAccess: true,
    canUseDataExport: true,
    canUseMultiWorkspace: true,
    canUseWhatsAppBusiness: true,
    canUseBulkSending: true,
    requiresOmniflowBranding: false,
    canUseCustomIntegrations: true,
  },
};

export function getLimitsForPlan(plan: PlanKey): PlanLimits {
  const cfg = PLAN_CONFIG[plan] ?? PLAN_CONFIG.free;
  return {
    contactsLimit: cfg.contactsLimit,
    teamMembersLimit: cfg.teamMembersLimit,
    aiAgentsLimit: cfg.aiAgentsLimit,
    channelsLimit: cfg.channelsLimit,
    messagesLimit: cfg.messagesLimit,
  };
}

export function getPlanFeatures(plan: PlanKey): PlanFeatures {
  return PLAN_CONFIG[plan] ?? PLAN_CONFIG.free;
}

export const TRIAL_PLAN: PlanKey = "pro";
export const TRIAL_DAYS = 14;
export const TRIAL_MESSAGE_LIMIT = 5000;
