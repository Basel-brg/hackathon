export interface AddressDto {
  id: string;
  label: string | null;
  fullName: string;
  phone: string;
  addressLine: string;
  city: string;
  postalCode: string | null;
  isDefault: boolean;
  createdAt: string;
}

export interface ProfileDto {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  createdAt: string;
}
