// Mirrors the Supabase-generated types. Regenerate after every migration:
//   npx supabase gen types typescript --project-id <ref> > src/types/database.ts
// Note: nullable save_product arguments are widened by hand (the generator cannot express them).

import type { City } from "@/lib/cities";

type Table<Row, Required extends keyof Row, Relationships extends unknown[] = []> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Row>;
  Update: Partial<Row>;
  Relationships: Relationships;
};

type ProductRef<Name extends string, OneToOne extends boolean> = {
  foreignKeyName: Name;
  columns: ["product_id"];
  isOneToOne: OneToOne;
  referencedRelation: "products";
  referencedColumns: ["id"];
};

type SubmissionRef<Name extends string> = {
  foreignKeyName: Name;
  columns: ["submission_id"];
  isOneToOne: false;
  referencedRelation: "submissions";
  referencedColumns: ["id"];
};

export type ProductStatus = "draft" | "published" | "sold";
export type ProductCondition = "like_new" | "good" | "fair";
export type SubmissionStatus = "pending" | "approved" | "rejected";
export type ProductSource = "dubizzle";
export type { City };

/** One item of import_listings' p_items. Image values are full https:// URLs. */
export type ImportedListing = {
  source_id: string;
  source_url: string;
  title: string;
  description: string;
  price: number | null;
  is_negotiable: boolean;
  condition: ProductCondition;
  area: string;
  city: City | null;
  category_id: string;
  published_at: string | null;
  images: { full: string; thumb: string }[];
};

export type Database = {
  public: {
    Tables: {
      admins: Table<{ user_id: string; created_at: string }, "user_id">;
      categories: Table<
        {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        },
        "name" | "slug"
      >;
      products: Table<
        {
          id: string;
          title: string;
          title_normalized: string | null;
          description: string;
          price: number | null;
          is_negotiable: boolean;
          condition: ProductCondition;
          area: string;
          city: City | null;
          category_id: string;
          status: ProductStatus;
          created_at: string;
          updated_at: string;
          published_at: string | null;
          source: ProductSource | null;
          source_id: string | null;
          source_url: string | null;
          last_seen_at: string | null;
        },
        "title" | "description" | "condition" | "area" | "category_id",
        [
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ]
      >;
      product_contacts: Table<
        {
          product_id: string;
          contact_name: string | null;
          contact_phone: string;
          contact_whatsapp: string | null;
        },
        "product_id" | "contact_phone",
        [ProductRef<"product_contacts_product_id_fkey", true>]
      >;
      product_images: Table<
        {
          id: string;
          product_id: string;
          storage_path: string;
          thumbnail_path: string;
          display_order: number;
          created_at: string;
        },
        "product_id" | "storage_path" | "thumbnail_path",
        [ProductRef<"product_images_product_id_fkey", false>]
      >;
      daily_visitors: Table<{ day: string; visitor: string; views: number }, "day" | "visitor">;
      daily_product_views: Table<
        { day: string; product_id: string; views: number },
        "day" | "product_id",
        [ProductRef<"daily_product_views_product_id_fkey", false>]
      >;
      site_settings: Table<
        { id: number; admin_whatsapp: string | null; updated_at: string },
        never
      >;
      submissions: Table<
        {
          id: string;
          title: string;
          description: string;
          price: number | null;
          is_negotiable: boolean;
          condition: ProductCondition;
          area: string;
          city: City | null;
          category_id: string;
          contact_name: string | null;
          contact_phone: string;
          contact_whatsapp: string | null;
          status: SubmissionStatus;
          reject_reason: string | null;
          product_id: string | null;
          created_at: string;
          reviewed_at: string | null;
        },
        "title" | "description" | "condition" | "area" | "category_id" | "contact_phone",
        [
          {
            foreignKeyName: "submissions_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "submissions_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ]
      >;
      submission_images: Table<
        {
          id: string;
          submission_id: string;
          storage_path: string;
          thumbnail_path: string;
          display_order: number;
          created_at: string;
        },
        "submission_id" | "storage_path" | "thumbnail_path",
        [SubmissionRef<"submission_images_submission_id_fkey">]
      >;
    };
    Views: Record<never, never>;
    Functions: {
      normalize_arabic: { Args: { value: string }; Returns: string };
      submit_listing: {
        Args: {
          p_title: string;
          p_description: string;
          p_price: number | null;
          p_is_negotiable: boolean;
          p_condition: ProductCondition;
          p_area: string;
          p_category_id: string;
          p_contact_name: string | null;
          p_contact_phone: string;
          p_contact_whatsapp: string | null;
          p_city?: City | null;
        };
        Returns: string;
      };
      submit_listing_image: {
        Args: {
          p_submission_id: string;
          p_image_id: string;
          p_extension: string;
          p_display_order: number;
        };
        Returns: undefined;
      };
      save_product: {
        Args: {
          p_id: string | null;
          p_title: string;
          p_description: string;
          p_price: number | null;
          p_is_negotiable: boolean;
          p_condition: ProductCondition;
          p_area: string;
          p_category_id: string;
          p_status: ProductStatus;
          p_contact_name: string | null;
          p_contact_phone: string;
          p_contact_whatsapp: string | null;
          p_city?: City | null;
        };
        Returns: string;
      };
      set_main_image: { Args: { p_image_id: string }; Returns: undefined };
      record_visit: {
        Args: { p_visitor: string; p_product_id?: string | null };
        Returns: undefined;
      };
      visit_stats: {
        Args: { p_days: number };
        Returns: { day: string; visitors: number; views: number }[];
      };
      top_viewed_products: {
        Args: { p_days: number; p_limit?: number };
        Returns: { product_id: string; title: string; views: number }[];
      };
      import_listings: {
        Args: { p_source: ProductSource; p_items: ImportedListing[] };
        Returns: { created: number; updated: number; failed: number }[];
      };
      hide_missing_imports: {
        Args: { p_source: ProductSource; p_seen_before: string };
        Returns: number;
      };
    };
    Enums: {
      product_status: ProductStatus;
      product_condition: ProductCondition;
      submission_status: SubmissionStatus;
    };
    CompositeTypes: Record<never, never>;
  };
};
