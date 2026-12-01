export type Role = "CUSTOMER" | "ADMIN";

export interface AppUser {
  id: string;
  firebaseUid: string;
  email: string;
  name: string | null;
  role: Role;
}
