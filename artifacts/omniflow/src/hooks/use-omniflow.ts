import { useQueryClient, useMutation } from "@tanstack/react-query";
import { useToast } from "./use-toast";
import {
  useCreateContact as useOrvalCreateContact,
  useUpdateContact as useOrvalUpdateContact,
  useDeleteContact as useOrvalDeleteContact,
  getListContactsQueryKey,
  
  useCreateLead as useOrvalCreateLead,
  useUpdateLead as useOrvalUpdateLead,
  getListLeadsQueryKey,
  
  useCreateDeal as useOrvalCreateDeal,
  useUpdateDeal as useOrvalUpdateDeal,
  useDeleteDeal as useOrvalDeleteDeal,
  getListDealsQueryKey,
  
  useCreateCampaign as useOrvalCreateCampaign,
  useUpdateCampaign as useOrvalUpdateCampaign,
  useDeleteCampaign as useOrvalDeleteCampaign,
  useSendCampaign as useOrvalSendCampaign,
  getListCampaignsQueryKey,
  
  useCreateAiAgent as useOrvalCreateAiAgent,
  useUpdateAiAgent as useOrvalUpdateAiAgent,
  getListAiAgentsQueryKey,
  
  useSendMessage as useOrvalSendMessage,
  getGetConversationQueryKey,
  
  useGenerateAiReply as useOrvalGenerateAiReply,
  
  useUpdateConversation as useOrvalUpdateConversation,
  getListConversationsQueryKey
} from "@workspace/api-client-react";

// Wrapped hooks to provide automatic cache invalidation and toast notifications

export function useCreateContact() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalCreateContact({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        toast({ title: "Contact created successfully" });
      },
      onError: (err: any) => toast({ title: "Error creating contact", description: err.message, variant: "destructive" })
    }
  });
}

export function useUpdateContact() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalUpdateContact({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        toast({ title: "Contact updated successfully" });
      },
      onError: (err: any) => toast({ title: "Error updating contact", description: err.message, variant: "destructive" })
    }
  });
}

export function useDeleteContact() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalDeleteContact({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        toast({ title: "Contact deleted" });
      }
    }
  });
}

export function useCreateLead() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalCreateLead({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListLeadsQueryKey() });
        toast({ title: "Lead created successfully" });
      }
    }
  });
}

export function useUpdateLead() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalUpdateLead({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListLeadsQueryKey() });
        toast({ title: "Lead updated" });
      }
    }
  });
}

export function useCreateDeal() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalCreateDeal({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDealsQueryKey() });
        toast({ title: "Deal created successfully" });
      }
    }
  });
}

export function useUpdateDeal() {
  const queryClient = useQueryClient();
  return useOrvalUpdateDeal({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDealsQueryKey() });
      }
    }
  });
}

export function useDeleteDeal() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalDeleteDeal({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDealsQueryKey() });
        toast({ title: "Deal deleted" });
      }
    }
  });
}

export function useCreateCampaign() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalCreateCampaign({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCampaignsQueryKey() });
        toast({ title: "Campaign created" });
      }
    }
  });
}

export function useUpdateCampaign() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalUpdateCampaign({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCampaignsQueryKey() });
        toast({ title: "Campaign updated" });
      }
    }
  });
}

export function useDeleteCampaign() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalDeleteCampaign({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCampaignsQueryKey() });
        toast({ title: "Campaign deleted" });
      }
    }
  });
}

export function useSendCampaign() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalSendCampaign({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCampaignsQueryKey() });
        toast({ title: "Campaign launched!" });
      }
    }
  });
}

export function useCreateAiAgent() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalCreateAiAgent({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAiAgentsQueryKey() });
        toast({ title: "AI Agent created" });
      }
    }
  });
}

export function useUpdateAiAgent() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useOrvalUpdateAiAgent({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAiAgentsQueryKey() });
        toast({ title: "AI Agent updated" });
      }
    }
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  return useOrvalSendMessage({
    mutation: {
      onSuccess: (_, variables) => {
        queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(variables.id) });
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      }
    }
  });
}

export function useGenerateAiReply() {
  return useOrvalGenerateAiReply();
}

export function useUpdateConversation() {
  const queryClient = useQueryClient();
  return useOrvalUpdateConversation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      }
    }
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      toast({ title: "Conversación eliminada" });
    },
    onError: () => {
      toast({ title: "Error al eliminar", variant: "destructive" });
    }
  });
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ conversationId, messageId }: { conversationId: number; messageId: number }) => {
      const res = await fetch(`/api/conversations/${conversationId}/messages/${messageId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(variables.conversationId) });
    }
  });
}
