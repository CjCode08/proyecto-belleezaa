export type UserRole = "admin" | "personal" | "vendedor" | "cajero" | "dueno";

export type ImageType = "almacen" | "catalogo";

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          role: UserRole;
          is_active: boolean | null;
          username: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          role?: UserRole;
          is_active?: boolean | null;
          username?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          role?: UserRole;
          is_active?: boolean | null;
          username?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          category: string | null;
          audiences: string[];
          unit_price: number | null;
          sku_base: string | null;
          catalog_visible: boolean;
          promo_price: number | null;
          wholesale_price: number | null;
          status: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          category?: string | null;
          audiences?: string[];
          unit_price?: number | null;
          sku_base?: string | null;
          catalog_visible?: boolean;
          promo_price?: number | null;
          wholesale_price?: number | null;
          status?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          category?: string | null;
          audiences?: string[];
          unit_price?: number | null;
          sku_base?: string | null;
          catalog_visible?: boolean;
          promo_price?: number | null;
          wholesale_price?: number | null;
          status?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      product_variants: {
        Row: {
          id: string;
          product_id: string;
          size: string;
          color: string;
          sku: string | null;
          sku_color_code: string | null;
          stock: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          size: string;
          color: string;
          sku?: string | null;
          sku_color_code?: string | null;
          stock?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          size?: string;
          color?: string;
          sku?: string | null;
          sku_color_code?: string | null;
          stock?: number;
          created_at?: string;
        };
        Relationships: [{
          foreignKeyName: "product_variants_product_id_fkey";
          columns: ["product_id"];
          isOneToOne: false;
          referencedRelation: "products";
          referencedColumns: ["id"];
        }];
      };
      inventory_product_prices: {
        Row: {
          product_id: string;
          payment_category: "bolivares" | "divisas";
          unit_price_usd: number | null;
          promotion_price_usd: number | null;
          promotion_quantity: number | null;
          promotion_description: string | null;
          bundle_price_usd: number | null;
          needs_review: boolean;
        };
        Insert: never;
        Update: never;
        Relationships: [{
          foreignKeyName: "inventory_product_prices_product_id_fkey";
          columns: ["product_id"];
          isOneToOne: false;
          referencedRelation: "products";
          referencedColumns: ["id"];
        }];
      };
      inventory_bundles: {
        Row: {
          id: string;
          product_id: string;
          assortment_description: string;
          stock: number;
        };
        Insert: never;
        Update: never;
        Relationships: [{
          foreignKeyName: "inventory_bundles_product_id_fkey";
          columns: ["product_id"];
          isOneToOne: false;
          referencedRelation: "products";
          referencedColumns: ["id"];
        }];
      };
      product_images: {
        Row: {
          id: string;
          product_id: string;
          image_url: string;
          image_type: ImageType;
          display_order: number | null;
          is_primary: boolean | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          image_url: string;
          image_type?: ImageType;
          display_order?: number | null;
          is_primary?: boolean | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          image_url?: string;
          image_type?: ImageType;
          display_order?: number | null;
          is_primary?: boolean | null;
          created_at?: string;
        };
        Relationships: [{
          foreignKeyName: "product_images_product_id_fkey";
          columns: ["product_id"];
          isOneToOne: false;
          referencedRelation: "products";
          referencedColumns: ["id"];
        }];
      };
      inventory_movements: {
        Row: {
          id: string;
          product_id: string | null;
          variant_id: string | null;
          user_id: string;
          action_type: string;
          quantity_change: number | null;
          comment: string | null;
          product_snapshot: string | null;
          variant_snapshot: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id?: string | null;
          variant_id?: string | null;
          user_id: string;
          action_type: string;
          quantity_change?: number | null;
          comment?: string | null;
          product_snapshot?: string | null;
          variant_snapshot?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string | null;
          variant_id?: string | null;
          user_id?: string;
          action_type?: string;
          quantity_change?: number | null;
          comment?: string | null;
          product_snapshot?: string | null;
          variant_snapshot?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_movements_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_movements_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_movements_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      catalog_current_rate: {
        Args: Record<string, never>;
        Returns: { rate: string; effective_date: string }[];
      };
      catalog_product_images: {
        Args: { p_product_ids: string[] };
        Returns: { product_id: string; image_url: string; display_order: number | null; is_primary: boolean | null }[];
      };
      catalog_manage_images: {
        Args: { p_product_id: string };
        Returns: { id: string; image_url: string; display_order: number | null; is_primary: boolean | null }[];
      };
      catalog_add_image: {
        Args: { p_product_id: string; p_path: string; p_comment: string };
        Returns: undefined;
      };
      catalog_remove_image: {
        Args: { p_product_id: string; p_image_id: string; p_comment: string };
        Returns: string;
      };
      catalog_delete_product: {
        Args: { p_product_id: string; p_comment: string };
        Returns: { warehouse_paths: string[]; catalog_paths: string[] }[];
      };
      catalog_list_products: {
        Args: { p_search: string; p_offset: number };
        Returns: {
          id: string;
          name: string;
          description: string | null;
          category: string | null;
          unit_price: number;
          promo_price: number | null;
          wholesale_price: number | null;
          variants: Json;
        }[];
      };
      catalog_filter_categories: { Args: Record<string, never>; Returns: string[] };
      catalog_commercial_products: {
        Args: { p_search: string; p_offset: number; p_audience: string; p_category: string };
        Returns: { id: string; name: string; description: string | null; category: string | null; variants: Json; prices: Json; bundles: Json }[];
      };
      sellers_catalog_products: {
        Args: { p_search: string; p_offset: number };
        Returns: Database["public"]["Functions"]["catalog_commercial_products"]["Returns"];
      };
      sellers_inventory_images: {
        Args: { p_product_ids: string[] };
        Returns: { product_id: string; image_url: string }[];
      };
      sellers_create_order: {
        Args: { p_key: string; p_payment_method: string; p_customer_name: string; p_customer_id: string; p_items: Json; p_attention_channel: string };
        Returns: { order_id: string; status: string; total_usd: number; total_ves: number | null; exchange_rate: number | null; rate_date: string | null; expires_at: string; reused: boolean }[];
      };
      sellers_list_orders: {
        Args: { p_status: string; p_offset: number };
        Returns: { id: string; customer_name: string | null; customer_id: string | null; attention_channel: string | null; deleted_at: string | null; deleted_by_name: string | null; deleted_by_role: string | null; status: string; payment_method: string; total_usd: number; total_ves: number | null; exchange_rate: number | null; created_at: string; expires_at: string; items: Json }[];
      };
      pos_list_orders: { Args: { p_completed: boolean; p_search: string; p_offset: number }; Returns: Json };
      pos_list_receipts_filtered: { Args: { p_search: string; p_from: string | null; p_to: string | null; p_currency: string | null; p_offset: number }; Returns: Json };
      pos_list_transactions: {
        Args: { p_from: string | null; p_to: string | null; p_offset: number };
        Returns: { receipt_id: string; order_id: string; paid_on: string; currency: string; method: string; amount: number; reference: string | null; comment: string; registered_at: string }[];
      };
      pos_list_money_movements: {
        Args: { p_from: string | null; p_to: string | null; p_offset: number };
        Returns: { movement_type: string; receipt_id: string; order_id: string; paid_on: string; currency: string; method: string; amount: number | null; reference: string | null; comment: string; registered_at: string }[];
      };
      pos_list_money_movements_filtered: {
        Args: { p_from: string | null; p_to: string | null; p_currency: string | null; p_seller: string | null; p_cashier: string | null; p_offset: number };
        Returns: { movement_type: string; receipt_id: string; order_id: string; paid_on: string; currency: string; method: string; amount: number | null; reference: string | null; comment: string; registered_at: string; cashier_name: string | null; cashier_username: string | null; advisor_name: string | null; advisor_username: string | null }[];
      };
      pos_list_transaction_cashiers: {
        Args: Record<string, never>;
        Returns: { cashier_id: string; cashier_name: string; cashier_username: string }[];
      };
      pos_list_transaction_sellers: {
        Args: Record<string, never>;
        Returns: { seller_id: string; seller_name: string; seller_username: string }[];
      };
      pos_get_money_movement_summary: {
        Args: { p_from: string | null; p_to: string | null; p_currency: string | null; p_seller: string | null; p_cashier: string | null };
        Returns: Json;
      };
      pos_preview_cash_closure: {
        Args: { p_date: string; p_cashier?: string | null };
        Returns: Json;
      };
      pos_create_cash_closure: {
        Args: { p_date: string; p_key: string; p_ves_declared: number; p_usd_declared: number; p_comment: string; p_cashier?: string | null };
        Returns: Json;
      };
      pos_list_closure_cashiers: {
        Args: Record<string, never>;
        Returns: { cashier_id: string; cashier_name: string; cashier_username: string }[];
      };
      pos_list_cash_closures: {
        Args: { p_from: string | null; p_to: string | null; p_offset: number };
        Returns: {
          id: string;
          closure_date: string;
          status: "exacto" | "diferencia";
          ves_expected: number;
          usd_expected: number;
          ves_declared: number;
          usd_declared: number;
          ves_difference: number;
          usd_difference: number;
          comment: string;
          created_at: string;
          cashier_name: string;
          cashier_username: string;
        }[];
      };
      pos_get_cash_closure: {
        Args: { p_closure: string };
        Returns: Json;
      };
      pos_get_order: { Args: { p_order: string }; Returns: Json };
      pos_catalog_products: { Args: { p_search: string; p_offset: number }; Returns: Json };
      pos_catalog_products_for_order: { Args: { p_order: string; p_search: string; p_offset: number }; Returns: Json };
      pos_order_availability: { Args: { p_order: string }; Returns: Json };
      pos_save_order: { Args: { p_order: string; p_revision: number; p_currency: string; p_items: Json }; Returns: Json };
      pos_close_order: {
        Args: { p_order: string; p_revision: number; p_key: string; p_currency: string; p_method: string; p_reference: string; p_paid_on: string; p_comment: string; p_amount: number };
        Returns: Json;
      };
      pos_close_order_with_tender: {
        Args: { p_order: string; p_revision: number; p_key: string; p_currency: string; p_method: string; p_reference: string; p_paid_on: string; p_comment: string; p_amount: number; p_received: number | null };
        Returns: Json;
      };
      pos_close_order_with_excess: {
        Args: { p_order: string; p_revision: number; p_key: string; p_currency: string; p_method: string; p_reference: string; p_paid_on: string; p_comment: string; p_amount: number; p_received: number | null; p_excess_confirmed: boolean };
        Returns: Json;
      };
      pos_delete_expired_order: { Args: { p_order: string; p_revision: number }; Returns: Json };
      admin_sales_dashboard: { Args: { p_period: string; p_anchor: string }; Returns: Json };
      admin_sales_dashboard_range: { Args: { p_period: string; p_range_start: string; p_range_end: string }; Returns: Json };
      admin_sales_history: { Args: { p_from: string; p_to: string; p_offset: number }; Returns: Json };
      admin_weekly_commissions: { Args: { p_anchor: string }; Returns: Json };
      admin_commission_pending: { Args: { p_range_start: string; p_range_end: string }; Returns: Json };
      admin_process_commission: { Args: { p_seller_id: string; p_range_start: string; p_range_end: string }; Returns: Json };
      admin_commission_processed: { Args: { p_offset: number }; Returns: Json };
      inventory_update_product_pos_safe: {
        Args: Database["public"]["Functions"]["inventory_update_product_commercial"]["Args"] & { p_stock_snapshot: Json };
        Returns: string[];
      };
      catalog_filtered_products: {
        Args: { p_search: string; p_offset: number; p_audience: string; p_category: string };
        Returns: Database["public"]["Functions"]["catalog_list_products"]["Returns"];
      };
      inventory_exchange_rate_context: {
        Args: Record<string, never>;
        Returns: { rate: string; effective_date: string; updated_at: string; actor_name: string; comment: string | null; is_today: boolean }[];
      };
      inventory_exchange_rate_history: {
        Args: { p_offset: number };
        Returns: { rate_id: number; rate: string; effective_date: string; updated_at: string; actor_name: string; comment: string | null; total_count: number }[];
      };
      inventory_set_exchange_rate_for_date: {
        Args: { p_rate: string; p_comment: string; p_effective_date: string };
        Returns: undefined;
      };
      inventory_edit_exchange_rate: {
        Args: { p_id: number; p_expected_updated_at: string; p_rate: string; p_comment: string; p_effective_date: string };
        Returns: undefined;
      };
      inventory_delete_exchange_rate: {
        Args: { p_id: number; p_expected_updated_at: string; p_reason: string };
        Returns: undefined;
      };
      inventory_exchange_rate_movements: {
        Args: { p_offset: number };
        Returns: { id: number; action: string; actor_name: string; occurred_at: string; old_date: string | null; old_rate: string | null; old_comment: string | null; new_date: string | null; new_rate: string | null; new_comment: string | null; reason: string; total_count: number }[];
      };
      inventory_create_product_v2: {
        Args: {
          p_product_id: string;
          p_name: string;
          p_description: string;
          p_category: string;
          p_unit_price: number;
          p_promo_price: number;
          p_wholesale_price: number;
          p_variants: Json;
          p_image_paths: string[];
          p_comment: string;
        };
        Returns: string;
      };
      inventory_create_product_commercial: {
        Args: {
          p_product_id: string;
          p_name: string;
          p_description: string;
          p_category: string;
          p_audiences: string[];
          p_variants: Json;
          p_image_paths: string[];
          p_sku_base: string | null;
          p_prices: Json;
          p_bundles: Json;
          p_comment: string;
        };
        Returns: string;
      };
      inventory_update_product_commercial: {
        Args: Omit<Database["public"]["Functions"]["inventory_create_product_commercial"]["Args"], "p_image_paths"> & {
          p_add_image_paths: string[];
          p_remove_image_ids: string[];
        };
        Returns: string[];
      };
      inventory_list_categories: { Args: Record<string, never>; Returns: string[] };
      inventory_delete_category: { Args: { p_name: string }; Returns: undefined };
      inventory_create_product_v3: {
        Args: Database["public"]["Functions"]["inventory_create_product_v2"]["Args"] & { p_audiences: string[] };
        Returns: string;
      };
      inventory_update_product_v2: {
        Args: Database["public"]["Functions"]["inventory_update_product"]["Args"] & { p_audiences: string[] };
        Returns: string[];
      };
      inventory_update_product: {
        Args: {
          p_product_id: string;
          p_name: string;
          p_description: string;
          p_category: string;
          p_unit_price: number;
          p_promo_price: number;
          p_wholesale_price: number;
          p_variants: Json;
          p_add_image_paths: string[];
          p_remove_image_ids: string[];
          p_comment: string;
        };
        Returns: string[];
      };
      inventory_set_product_status: {
        Args: { p_product_id: string; p_status: string; p_comment: string };
        Returns: undefined;
      };
      inventory_set_catalog_visibility: {
        Args: { p_product_id: string; p_visible: boolean; p_comment: string };
        Returns: undefined;
      };
      inventory_delete_product: {
        Args: { p_product_id: string; p_comment: string };
        Returns: string[];
      };
      inventory_audit_list: {
        Args: { p_offset?: number };
        Returns: {
          id: string;
          action_type: string;
          comment: string | null;
          quantity_change: number | null;
          created_at: string;
          actor_name: string;
          product_name: string | null;
          variant_size: string | null;
          variant_color: string | null;
          total_count: number;
        }[];
      };
      inventory_audit_users: {
        Args: Record<string, never>;
        Returns: { id: string; full_name: string }[];
      };
      inventory_audit_list_filtered: {
        Args: { p_offset?: number; p_month?: string | null; p_user_id?: string | null };
        Returns: {
          id: string;
          action_type: string;
          comment: string | null;
          quantity_change: number | null;
          created_at: string;
          actor_id: string;
          actor_name: string;
          product_name: string | null;
          variant_size: string | null;
          variant_color: string | null;
          total_count: number;
        }[];
      };
      inventory_create_product: {
        Args: {
          p_name: string;
          p_description: string;
          p_category: string;
          p_unit_price: number;
          p_promo_price: number;
          p_wholesale_price: number;
          p_variants: Json;
          p_comment: string;
        };
        Returns: string;
      };
    };
    Enums: {
      user_role: UserRole;
      image_type: ImageType;
    };
    CompositeTypes: Record<string, never>;
  };
};
