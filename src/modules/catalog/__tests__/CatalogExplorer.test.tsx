import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductDto } from "../catalog.types";
import { CatalogExplorer } from "../components/CatalogExplorer";

const mockAddItem = vi.fn();
const mockAddLookBundle = vi.fn();
const mockSetIsOpen = vi.fn();

vi.mock("@/modules/cart/CartProvider", () => ({
  useCart: () => ({
    lines: [],
    addItem: mockAddItem,
    addLookBundle: mockAddLookBundle,
    removeItem: vi.fn(),
    updateQty: vi.fn(),
    clearCart: vi.fn(),
    isOpen: false,
    setIsOpen: mockSetIsOpen,
  }),
}));

const sampleProducts: ProductDto[] = [
  {
    id: "p-hoodie-1",
    slug: "studio-heavy-hoodie",
    name: "Studio Heavy Hoodie",
    description: "480gsm brushed cotton fleece in studio charcoal.",
    category: "HOODIE",
    priceCents: 19500,
    imageUrl: "https://example.com/hoodie.png",
    secondaryImageUrls: [],
    variants: [
      { id: "v-hoodie-s", size: "S", stock: 0 },
      { id: "v-hoodie-m", size: "M", stock: 4 },
      { id: "v-hoodie-l", size: "L", stock: 2 },
    ],
  },
  {
    id: "p-tee-1",
    slug: "boxy-studio-tee",
    name: "Boxy Studio Tee",
    description: "Heavyweight combed jersey tee.",
    category: "TEE",
    priceCents: 8500,
    imageUrl: "https://example.com/tee.png",
    secondaryImageUrls: [],
    variants: [
      { id: "v-tee-s", size: "S", stock: 0 },
      { id: "v-tee-m", size: "M", stock: 5 },
    ],
  },
  {
    id: "p-sneaker-1",
    slug: "runner-12-ivory",
    name: "Runner 12 Ivory",
    description: "Sculpted sole studio sneaker.",
    category: "SNEAKER",
    priceCents: 24000,
    imageUrl: "https://example.com/sneaker.png",
    secondaryImageUrls: [],
    variants: [
      { id: "v-snk-41", size: "41", stock: 0 },
      { id: "v-snk-42", size: "42", stock: 3 },
    ],
  },
];

describe("CatalogExplorer Stage <-> Grid toggle & stock guards", () => {
  beforeEach(() => {
    mockAddItem.mockReset();
    mockAddLookBundle.mockReset();
    mockSetIsOpen.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders HangingRailStage for HOODIE/TEE/PANTS, toggles to Grid View, and disables 0-stock sizes", async () => {
    const user = userEvent.setup();
    const onAddToCart = vi.fn();

    render(
      <CatalogExplorer
        products={sampleProducts}
        initialCategory="HOODIE"
        initialView="stage"
        onAddToCart={onAddToCart}
      />
    );

    expect(screen.getByTestId("hanging-rail-stage")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "S" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "M" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: /add to bag/i }));
    expect(mockAddItem).toHaveBeenCalledWith(
      expect.objectContaining({
        variantId: "v-hoodie-m",
        productId: "p-hoodie-1",
        size: "M",
        unitPriceCents: 19500,
        quantity: 1,
      })
    );
    expect(mockSetIsOpen).toHaveBeenCalledWith(true);
    expect(onAddToCart).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /grid view/i }));
    expect(screen.getByTestId("product-grid-view")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "S" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "M" })).toBeEnabled();
  });

  it("switches to FloatingSneakerStage for SNEAKER category and disables 0-stock sneaker sizes", async () => {
    const user = userEvent.setup();

    render(
      <CatalogExplorer
        products={sampleProducts}
        initialCategory="HOODIE"
        initialView="stage"
      />
    );

    await user.click(screen.getByRole("tab", { name: /sneakers/i }));

    expect(screen.getByTestId("floating-sneaker-stage")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "41" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "42" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: /grid view/i }));
    expect(screen.getByTestId("product-grid-view")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /stage view/i }));
    expect(screen.getByTestId("floating-sneaker-stage")).toBeInTheDocument();
  });

  it("renders ProductGridView on All tab and enters Stage View when toggled", async () => {
    const user = userEvent.setup();

    render(
      <CatalogExplorer
        products={sampleProducts}
        initialCategory="ALL"
        initialView="grid"
      />
    );

    expect(screen.getByTestId("product-grid-view")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /stage view/i }));
    expect(screen.getByTestId("hanging-rail-stage")).toBeInTheDocument();
  });

  it("renders friendly empty state without crashing when a category has 0 items", () => {
    render(
      <CatalogExplorer
        products={[]}
        initialCategory="PANTS"
        initialView="stage"
        onAddToCart={vi.fn()}
      />
    );

    expect(
      screen.getByText(/no pieces in this category/i)
    ).toBeInTheDocument();
    expect(screen.queryByTestId("hanging-rail-stage")).not.toBeInTheDocument();
  });

  it("renders error state with retry action when initialError is provided", () => {
    render(
      <CatalogExplorer
        products={[]}
        initialCategory="ALL"
        initialView="grid"
        initialError="Database temporarily unavailable"
      />
    );

    expect(
      screen.getByText(/database temporarily unavailable/i)
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeEnabled();
  });
});
