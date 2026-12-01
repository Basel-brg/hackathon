import { z } from "zod/v4";

const phoneRegex = /^[0-9\s+\-()]+$/;

const phoneField = z.string().trim().min(7).max(20).regex(phoneRegex, "Invalid phone number");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value.length > 0 ? value : null))
    .nullable()
    .optional();

const addressFields = {
  label: optionalText(40),
  fullName: z.string().trim().min(2).max(80),
  phone: phoneField,
  addressLine: z.string().trim().min(5).max(200),
  city: z.string().trim().min(2).max(60),
  postalCode: optionalText(12),
  isDefault: z.boolean().optional(),
};

export const addressInputSchema = z.object(addressFields).strict();

export const addressPatchSchema = z
  .object({
    label: addressFields.label,
    fullName: addressFields.fullName.optional(),
    phone: addressFields.phone.optional(),
    addressLine: addressFields.addressLine.optional(),
    city: addressFields.city.optional(),
    postalCode: addressFields.postalCode,
    isDefault: addressFields.isDefault,
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update" });

export const profilePatchSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: phoneField.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update" });

export type AddressInput = z.infer<typeof addressInputSchema>;
export type AddressPatch = z.infer<typeof addressPatchSchema>;
export type ProfilePatch = z.infer<typeof profilePatchSchema>;
