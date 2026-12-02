export interface Organization {
  id: string;
  name: string;
  slug: string;
  code: string;
  contactEmail: string;
  contactPhone?: string | null;
  address?: string | null;
  geofenceRadius: number;
  currency: string;
  timezone: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrganizationInput {
  name: string;
  slug: string;
  code: string;
  contactEmail: string;
  contactPhone?: string;
  address?: string;
  geofenceRadius?: number;
  currency?: string;
  timezone?: string;
}

export interface UpdateOrganizationInput {
  name?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  geofenceRadius?: number;
  currency?: string;
  timezone?: string;
  isActive?: boolean;
}

/** Must match FEATURE_CATALOG in backend/src/common/services/features-storage.service.ts. */
export interface AppFeatures {
  doctorManagement: boolean;
  chemistManagement: boolean;
  distributorManagement: boolean;
  geomapping: boolean;
  liveTracking: boolean;
  tourPlanning: boolean;
  dcrFiling: boolean;
  visualAids: boolean;
  sampleTracking: boolean;
  productPresence: boolean;
  campaigns: boolean;
  surveys: boolean;
  orderBooking: boolean;
  collections: boolean;
  invoices: boolean;
  salesTargets: boolean;
  leaveManagement: boolean;
  expenseManagement: boolean;
  chatAndCalling: boolean;
  training: boolean;
  reports: boolean;
}

export const DEFAULT_APP_FEATURES: AppFeatures = {
  doctorManagement: true,
  chemistManagement: true,
  distributorManagement: true,
  geomapping: true,
  liveTracking: true,
  tourPlanning: true,
  dcrFiling: true,
  visualAids: true,
  sampleTracking: true,
  productPresence: true,
  campaigns: true,
  surveys: true,
  orderBooking: true,
  collections: true,
  invoices: true,
  salesTargets: true,
  leaveManagement: true,
  expenseManagement: true,
  chatAndCalling: true,
  training: true,
  reports: true,
};

export type FeatureCategory = "Customer Network" | "Field GPS & Tracking" | "Detailing & Marketing" | "Sales & Finance" | "Team & HR" | "Insights";

export interface FeatureMeta {
  key: keyof AppFeatures;
  title: string;
  category: FeatureCategory;
  description: string;
  icon: string;
}

export const APP_FEATURES_METADATA: FeatureMeta[] = [
  { key: "doctorManagement", title: "Doctor Management", category: "Customer Network", description: "Add and edit doctors, specialties, qualifications and clinic locations.", icon: "Stethoscope" },
  { key: "chemistManagement", title: "Chemist & Pharmacy Master", category: "Customer Network", description: "Onboard and edit retail chemists and pharmacies.", icon: "Building2" },
  { key: "distributorManagement", title: "Stockists & Distributors", category: "Customer Network", description: "Add and edit stockists, distributors and secondary sales uploads.", icon: "Truck" },
  { key: "geomapping", title: "GPS Visit Verification", category: "Field GPS & Tracking", description: "MRs must be inside the customer geofence before a visit can start. Off: visits start without a GPS check.", icon: "MapPin" },
  { key: "liveTracking", title: "Live Location Tracking", category: "Field GPS & Tracking", description: "Live MR location, route history, and GPS-off alerts to admins.", icon: "Navigation" },
  { key: "tourPlanning", title: "Monthly Tour Plans (MTP)", category: "Field GPS & Tracking", description: "Monthly route planning with manager approval. Sets each MR's daily call target.", icon: "Calendar" },
  { key: "dcrFiling", title: "Daily Call Reports (DCR)", category: "Field GPS & Tracking", description: "End-of-day call report submission and manager review.", icon: "FileCheck" },
  { key: "visualAids", title: "Visual Aids & e-Detailing", category: "Detailing & Marketing", description: "Visual aid library, offline downloads and in-visit slideshows.", icon: "Presentation" },
  { key: "sampleTracking", title: "Samples & Promotional Items", category: "Detailing & Marketing", description: "Sample stock, dispatches and distribution to doctors.", icon: "Gift" },
  { key: "productPresence", title: "Product Presence Audits", category: "Detailing & Marketing", description: "Chemist shelf audits, stock checks and competitor presence.", icon: "Package" },
  { key: "campaigns", title: "Campaigns", category: "Detailing & Marketing", description: "Doctor campaigns and focus initiatives.", icon: "Megaphone" },
  { key: "surveys", title: "Surveys & Feedback", category: "Detailing & Marketing", description: "Physician surveys and responses.", icon: "ClipboardList" },
  { key: "orderBooking", title: "Order Booking", category: "Sales & Finance", description: "Capture orders for chemists and stockists.", icon: "ShoppingCart" },
  { key: "collections", title: "Collections & Receipts", category: "Sales & Finance", description: "Record cash and cheque payments and outstanding balances.", icon: "Receipt" },
  { key: "invoices", title: "Invoices", category: "Sales & Finance", description: "Generate and track invoices.", icon: "FileText" },
  { key: "salesTargets", title: "Sales Targets", category: "Sales & Finance", description: "Monthly sales targets and achievement tracking.", icon: "Target" },
  { key: "leaveManagement", title: "Leave Management", category: "Team & HR", description: "Leave requests and approvals. Punch in/out attendance always stays on.", icon: "Clock" },
  { key: "expenseManagement", title: "Expense Claims (TA/DA)", category: "Team & HR", description: "Travel, lodging and daily allowance claims with approvals.", icon: "DollarSign" },
  { key: "chatAndCalling", title: "Team Chat & Calls", category: "Team & HR", description: "In-app team chat with audio and video calls.", icon: "Phone" },
  { key: "training", title: "Training & Quizzes", category: "Team & HR", description: "Product training modules and certification quizzes.", icon: "GraduationCap" },
  { key: "reports", title: "Reports & Analytics", category: "Insights", description: "360° reports, analytics and exports. The home dashboard always stays on.", icon: "BarChart3" },
];
