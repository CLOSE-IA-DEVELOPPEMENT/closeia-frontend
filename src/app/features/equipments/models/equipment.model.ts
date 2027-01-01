export interface EquipmentDocument {
  id: string;
  sourceKey: string;
  title: string;
  version: number;
  mimeType: string;
}

export interface EquipmentStep {
  id: string;
  title: string;
  instruction: string;
  warning: string | null;
  proof: (EquipmentDocument & { page: number | null }) | null;
}

export interface Equipment {
  id: string;
  spaceId: string;
  name: string;
  description: string | null;
  location: string | null;
  qrPayload: string;
  documents: EquipmentDocument[];
  steps: EquipmentStep[];
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentStepPayload {
  id?: string;
  title: string;
  instruction: string;
  warning: string;
  sourceKey: string | null;
  page: number | null;
}

export interface EquipmentPayload {
  name: string;
  description: string;
  location: string;
  sourceKeys: string[];
  steps: EquipmentStepPayload[];
}
