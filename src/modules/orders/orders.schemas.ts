import { z } from "zod/v4";

const phoneRegex = /^[0-9\s+\-()]+$/;

export const createOrderItemSchema = z
  .object({
    variantId: z.string().min(1).max(64),
    quantity: z.number().int().min(1).max(10),
    lookBundleId: z.string().min(1).max(64).optional(),
  })
  .strict();

const shippingFields = {
  shippingName: z.string().trim().min(2).max(80),
  shippingPhone: z.string().trim().min(7).max(20).regex(phoneRegex, "Invalid phone number"),
  shippingAddress: z.string().trim().min(5).max(200),
  shippingCity: z.string().trim().min(2).max(60),
};

export const shippingFormSchema = z.object(shippingFields).strict();

export const createOrderSchema = z
  .object({
    items: z.array(createOrderItemSchema).min(1).max(50),
    paymentMethod: z.enum(["COD", "IBAN"]),
    dekontUrl: z.url().optional(),
    ...shippingFields,
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.paymentMethod === "IBAN" && value.dekontUrl === undefined) {
      ctx.addIssue({ code: "custom", path: ["dekontUrl"], message: "Dekont is required for IBAN payment" });
    }
    if (value.paymentMethod === "COD" && value.dekontUrl !== undefined) {
      ctx.addIssue({ code: "custom", path: ["dekontUrl"], message: "Dekont is not allowed for cash on delivery" });
    }
  });

export const reuploadDekontSchema = z.object({ dekontUrl: z.url() }).strict();

export const customerOrderPatchSchema = z.object({ action: z.literal("CANCEL") }).strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type CreateOrderItemInput = z.infer<typeof createOrderItemSchema>;
export type ShippingFormInput = z.infer<typeof shippingFormSchema>;
