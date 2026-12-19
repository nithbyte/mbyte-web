export type DoctorTier = "A_PLUS" | "A" | "B";
export type DoctorCategory = "DOCTOR" | "PURCHASING_DOCTOR";
export type DoctorApprovalStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED";

export type PracticeType = "CLINIC" | "HOSPITAL" | "NURSING_HOME";

export interface DoctorTaggedProduct {
  productId: string;
  brandName: string;
  genericName: string;
  dosageForm?: string;
  imageUrl?: string | null;
}

export interface Doctor {
  id: string;
  practiceType?: PracticeType;
  hospitalName?: string | null;
  isCore?: boolean;
  taggedProducts?: DoctorTaggedProduct[];
  productIds?: string[];
  organizationId: string;
  name: string;
  specialty: string;
  qualification?: string;
  registrationNo?: string;
  clinicName: string;
  address: string;
  phone: string;
  email?: string;
  territoryId: string;
  territoryName: string;
  tier: DoctorTier;
  doctorCategory?: DoctorCategory;
  visitFrequency: number; // calls per month
  lastVisitDate?: string;
  latitude: number;
  longitude: number;
  tags?: string[];
  isActive?: boolean;
  approvalStatus?: DoctorApprovalStatus;
  createdById?: string;
  createdBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
  reviewedById?: string;
  reviewedBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DoctorInput {
  name: string;
  specialty: string;
  qualification?: string;
  clinicName: string;
  address: string;
  phone: string;
  email?: string;
  territoryId: string;
  tier: DoctorTier;
  doctorCategory?: DoctorCategory;
  visitFrequency: number;
  latitude: number;
  longitude: number;
  practiceType?: PracticeType;
  hospitalName?: string;
  isCore?: boolean;
  /** Brands tagged to this doctor; only these are shown to the MR during a visit. */
  productIds?: string[];
}

export interface Pharmacy {
  id: string;
  organizationId: string;
  name: string;
  contactPerson: string; // owner
  phone: string;
  email?: string;
  address: string;
  drugLicenseNumber: string;
  gstNumber?: string;
  territoryId: string;
  territoryName: string;
  creditLimit?: number;
  outstandingBalance?: number;
  latitude: number;
  longitude: number;
  isActive?: boolean;
  approvalStatus?: DoctorApprovalStatus;
  createdById?: string;
  createdBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
  reviewedById?: string;
  reviewedBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PharmacyInput {
  name: string;
  contactPerson: string; // owner
  phone: string;
  email?: string;
  address: string;
  drugLicenseNumber: string;
  gstNumber?: string;
  creditLimit?: number;
  territoryId: string;
  latitude: number;
  longitude: number;
}

export interface Distributor {
  id: string;
  organizationId: string;
  name: string;
  contactPerson: string; // contact
  phone: string;
  email?: string;
  address: string;
  dlNumber: string;
  gstin: string;
  territoryId: string;
  territoryName: string;
  creditLimit?: number;
  paymentTerms?: string;
  isActive?: boolean;
}

export interface DistributorInput {
  name: string;
  contactPerson: string;
  phone: string;
  email?: string;
  address: string;
  dlNumber: string;
  gstin: string;
  territoryId: string;
}

export interface CustomerHistoryItem {
  id: string;
  date: string;
  type: "VISIT" | "ORDER" | "COLLECTION" | "AUDIT" | "CREATION";
  title: string;
  subtitle: string;
  status?: string;
  amount?: number;
  notes?: string;
  mrName?: string;
}

export interface StockInwardInput {
  distributorId: string;
  productId: string;
  quantity: number;
  status?: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
  batchNumber?: string;
  expiryDate?: string;
  notes?: string;
  mrId?: string;
  /** ADD = stock received, REMOVE = damaged / expired / returned, SET = physical count. */
  mode?: "ADD" | "REMOVE" | "SET";
}
