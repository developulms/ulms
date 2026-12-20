import { Document } from "mongodb";

export interface TenantNotification extends Document {
  _id: string;
  tenantId: string;
  recipientSubjectId: string;
  senderSubjectId: string;
  title: string;
  body: string;
  category: "academic" | "finance" | "service" | "system";
  createdAt: Date;
  readAt: Date | null;
}

export interface CreateNotificationInput {
  recipientSubjectId: string;
  title: string;
  body: string;
  category: TenantNotification["category"];
}


export interface NotificationPreferences extends Document {
  _id: string;
  tenantId: string;
  actorId: string;
  mutedCategories: TenantNotification["category"][];
  updatedAt: Date;
}

export interface UpdateNotificationPreferencesInput {
  mutedCategories: TenantNotification["category"][];
}
